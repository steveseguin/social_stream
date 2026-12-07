"""Run with: python tests/pages-seo.test.py (standard library only)."""
import importlib.util
import json
import re
import tempfile
import unittest
from collections import Counter
from pathlib import Path
from urllib.parse import unquote, urlsplit
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location("pages_seo", ROOT / "scripts/prepare-pages-seo.py")
SEO = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(SEO)


class MetadataTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name).resolve()
        self.write("icons/favicon.ico", "test icon")
        self.write("beta/icons/favicon.ico", "test beta icon")

    def write(self, path, content):
        target = self.root / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(content.encode("utf-8"))
        return target

    def page(self, path, head="", body="<h1>Example</h1>"):
        return self.write(path, '<!doctype html><html lang="en"><head>' + head + '</head><body>' + body + '</body></html>')

    def prepare(self, path):
        updated, record = SEO.prepare_page(self.root, path)
        path.write_bytes(updated.encode("utf-8"))
        return updated, SEO.PageHead(updated), record

    def test_static_metadata_duplicates_and_body_templates(self):
        body = '<textarea><html><head><title>Embedded template</title></head></html></textarea><script>var example = "<meta name=robots>";</script>'
        path = self.page("docs/example.html", '<title data-i18n="title">A &amp; B</title><meta name="description" content="A practical guide."><meta name="description" content="duplicate"><link rel="canonical" href="https://socialstream.ninja/"><meta name="twitter:title" content="old"><meta property="twitter:title" content="duplicate">', body)
        updated, head, record = self.prepare(path)
        self.assertIn(body, updated)
        self.assertEqual(head.title[4], "A & B")
        self.assertIn('data-i18n="title"', updated)
        self.assertEqual(len(head.meta("description")), 1)
        self.assertEqual(len(head.meta("twitter:title")), 1)
        self.assertEqual(head.meta("og:title")[0][3]["content"], "A & B")
        self.assertEqual(head.links("canonical")[0][3]["href"], "https://socialstream.ninja/docs/example.html")
        self.assertTrue(record["indexable"])
        self.assertEqual(SEO.prepare_page(self.root, path)[0], updated)

    def test_charset_stays_early_and_scripts_are_untouched(self):
        script = '<script>var literal="<head><meta name=description>";' + "/*" + "x" * 1500 + "*/</script>"
        path = self.page("docs/encoding.html", script + '<meta charset="UTF-8"><title>Encoding</title>')
        updated, head, _ = self.prepare(path)
        self.assertIn(script, updated)
        self.assertLess(updated.index('charset="UTF-8"'), 1024)
        self.assertEqual(sum(bool(t[3].get("charset")) for t in head.tags), 1)

    def test_runtime_directives_and_broken_icons(self):
        path = self.page("themes/nested/chat.html", '<title>Chat</title><meta name="robots" content="index,nofollow"><link rel="canonical" href="https://socialstream.ninja"><link rel="icon" id="favicon" href="missing.ico">')
        updated, head, record = self.prepare(path)
        self.assertFalse(record["indexable"])
        self.assertEqual(head.meta("robots")[0][3]["content"], "noindex, nofollow")
        self.assertFalse(head.links("canonical"))
        icon = head.links("icon")[0][3]
        self.assertEqual(icon["id"], "favicon")
        self.assertEqual(SEO.local_asset(self.root, path, icon["href"]), self.root / "icons/favicon.ico")

    def test_studio_design_requires_matching_id_and_uses_its_own_preview(self):
        markup = ('<meta name="ssn-overlay-design" content="clover">'
                  '<link rel="image_src" href="preview.jpg" data-width="960" data-height="540" title="Clover in a meadow">')
        base = "https://example.org/ssn"
        for channel in ("", "beta/"):
            self.write(channel + "overlays/clover/preview.jpg", "poster")
            page = self.page(channel + "overlays/clover/index.html", markup)
            updated, record = SEO.prepare_page(self.root, page, base)
            head = SEO.PageHead(updated)
            self.assertEqual(record["indexable"], not channel)
            self.assertEqual(record["canonical"], base + "/overlays/clover/")
            image = base + "/" + channel + "overlays/clover/preview.jpg"
            self.assertEqual(head.meta("og:image")[0][3]["content"], image)
            self.assertEqual(head.meta("twitter:image")[0][3]["content"], image)
        for path in ("overlays/view.html", "overlays/editor.html", "overlays/scenery/index.html"):
            _, _, record = self.prepare(self.page(path, markup))
            self.assertFalse(record["indexable"], path)

    def test_beta_uses_stable_canonical_but_local_beta_favicon(self):
        path = self.page("beta/docs/example.html", '<title>Beta guide</title>')
        _, head, record = self.prepare(path)
        self.assertFalse(record["indexable"])
        self.assertIn("noindex", head.meta("robots")[0][3]["content"])
        self.assertEqual(head.links("canonical")[0][3]["href"], "https://socialstream.ninja/docs/example.html")
        self.assertEqual(SEO.local_asset(self.root, path, head.links("icon")[0][3]["href"]), self.root / "beta/icons/favicon.ico")

    def test_beta_only_design_uses_its_published_address_until_promotion(self):
        base = "https://example.org/project"
        card = "docs/images/overlay-studio/share/clover.jpg"
        marker = '<meta name="ssn-overlay-design" content="clover">'
        picture = (f'<link rel="image_src" href="https://socialstream.ninja/{card}" data-asset="{card}" '
                   'data-width="1200" data-height="630" title="Clover preview">')
        self.write("beta/" + card, "beta card")
        beta = self.page("beta/overlays/clover/index.html", marker + picture)
        for stable_head, expected_channel in [
            (None, "beta/"),
            ('<meta name="ssn-overlay-design" content="other">', "beta/"),
            (marker + '<meta name="robots" content="noindex, follow">', "beta/"),
            (marker, ""),
        ]:
            with self.subTest(stable_head=stable_head):
                if stable_head is not None:
                    self.page("overlays/clover/index.html", stable_head)
                updated, record = SEO.prepare_page(self.root, beta, base)
                beta.write_text(updated, encoding="utf-8", newline="")
                head = SEO.PageHead(updated)
                expected = base + "/" + expected_channel + "overlays/clover/"
                self.assertEqual(head.links("canonical")[0][3]["href"], expected)
                for key in ("og:url", "twitter:url"):
                    self.assertEqual(head.meta(key)[0][3]["content"], expected)
                for key in ("og:image", "twitter:image"):
                    self.assertEqual(head.meta(key)[0][3]["content"], base + "/beta/" + card)
                self.assertEqual(head.links("image_src")[0][3]["href"], base + "/beta/" + card)
                self.assertFalse(record["indexable"])
                self.assertIn("noindex", head.meta("robots")[0][3]["content"])
                self.assertEqual(SEO.prepare_page(self.root, beta, base)[0], updated)

    def test_public_authored_noindex_is_respected(self):
        path = self.page("docs/private.html", '<meta name="robots" content="noindex,nofollow"><title>Private</title>')
        _, head, record = self.prepare(path)
        self.assertFalse(record["indexable"])
        self.assertEqual(head.meta("robots")[0][3]["content"], "noindex,nofollow")

    def test_provider_favicons_are_packaged_and_custom_icons_survive(self):
        self.write("sources/images/kick.png", "image")
        path = self.page("sources/websocket/kick.html", '<link rel="icon" href="https://kick.com/favicon.ico">')
        _, head, _ = self.prepare(path)
        self.assertEqual(head.links("icon")[0][3]["href"], "../images/kick.png")
        custom = 'data:image/svg+xml,%3Csvg%3E%3C/svg%3E'
        path = self.page("custom.html", '<link rel="icon" href="' + custom + '">')
        _, head, _ = self.prepare(path)
        self.assertEqual(head.links("icon")[0][3]["href"], custom)

    def test_a_page_can_name_its_own_share_picture(self):
        picture = "docs/images/overlay-studio/stream-celebrations-social.jpg"
        page = self.page("docs/stream-celebrations.html", "<title>Celebrations</title>")
        # Without the file in the package the brand logo is used, never a link to a picture that is not there.
        _, head, _ = self.prepare(page)
        self.assertEqual(head.meta("og:image")[0][3]["content"], "https://socialstream.ninja/media/logo.png")
        self.assertEqual(head.meta("twitter:card")[0][3]["content"], "summary")
        self.write(picture, "jpeg")
        _, head, _ = self.prepare(page)
        self.assertEqual(head.meta("og:image")[0][3]["content"], "https://socialstream.ninja/" + picture)
        self.assertEqual(head.meta("og:image:width")[0][3]["content"], "1200")
        self.assertEqual(head.meta("og:image:height")[0][3]["content"], "630")
        self.assertEqual(head.meta("twitter:card")[0][3]["content"], "summary_large_image")
        self.assertEqual(head.meta("twitter:image")[0][3]["content"], "https://socialstream.ninja/" + picture)
        self.assertIn("treasure chest", head.meta("og:image:alt")[0][3]["content"])
        self.assertEqual(len(head.meta("og:image")), 1)
        # Other pages keep the logo.
        _, other, _ = self.prepare(self.page("docs/other.html", "<title>Other</title>"))
        self.assertEqual(other.meta("og:image")[0][3]["content"], "https://socialstream.ninja/media/logo.png")

    def test_sitemap_aliases_and_page_classes(self):
        for name in ["index.html", "landing.html", "TOS.html", "docs/index.html", "docs/guide.html", "lite/index.html", "actions/event-flow-guide.html", "streamelements-importer.html", "dock.html", "affiliate.html", "404.html", "actions/index.html", "beta/docs/guide.html"]:
            self.page(name, '<title>Example</title>')
        SEO.prepare(self.root)
        tree = ElementTree.parse(self.root / "sitemap.xml")
        urls = [e.text for e in tree.findall("{*}url/{*}loc")]
        self.assertEqual(len(urls), len(set(urls)))
        self.assertIn("https://socialstream.ninja/TOS.html", urls)
        self.assertIn("https://socialstream.ninja/docs/", urls)
        self.assertIn("https://socialstream.ninja/lite/", urls)
        self.assertIn("https://socialstream.ninja/streamelements-importer.html", urls)
        for part in ["beta/", "dock.html", "affiliate.html", "404.html", "landing", "actions/index.html"]:
            self.assertFalse(any(part in url for url in urls), part)
        self.assertEqual(SEO.prepare(self.root, check=True)[0], [])

    def test_fragments_and_vendor_files_are_not_modified(self):
        path = self.write("fragment.html", '<div><script>var head="<head>";</script></div>')
        self.assertEqual(SEO.prepare_page(self.root, path), (path.read_text(), None))
        for name in ["tests/example.html", "thirdparty/example.html", "lite/vendor/example.html", ".cache/example.html", "scripts/fixtures/example.html", "webstore/3.50.10/example.html"]:
            self.assertFalse(SEO.eligible(Path(name)))

    def test_published_translations_keep_language_metadata_and_beta_exclusion(self):
        markup = '<meta name="ssn-site-translation" content="ru"><title>Настройка чата</title><meta name="description" content="Руководство по настройке чата."><meta property="og:image:alt" content="Логотип Social Stream Ninja"><meta name="twitter:image:alt" content="Логотип Social Stream Ninja">'
        self.page('ru/docs/getting-started.html', markup)
        self.page('beta/ru/docs/getting-started.html', markup)
        SEO.prepare(self.root)
        translated = SEO.PageHead((self.root / 'ru/docs/getting-started.html').read_text(encoding='utf-8'))
        self.assertEqual(translated.title[4], 'Настройка чата')
        self.assertEqual(translated.meta('og:locale')[0][3]['content'], 'ru_RU')
        self.assertEqual(translated.meta('description')[0][3]['content'], 'Руководство по настройке чата.')
        self.assertEqual(translated.meta('og:image:alt')[0][3]['content'], 'Логотип Social Stream Ninja')
        sitemap = (self.root / 'sitemap.xml').read_text(encoding='utf-8')
        self.assertIn('https://socialstream.ninja/ru/docs/getting-started.html', sitemap)
        self.assertNotIn('/beta/', sitemap)
        self.assertEqual(SEO.prepare(self.root,check=True)[0], [])


class RepositoryTests(unittest.TestCase):
    def test_overlay_source_and_license_notices(self):
        gallery = json.loads((ROOT / "docs/data/overlay-gallery.json").read_text(encoding="utf-8"))
        games = (ROOT / "games/catalog.js").read_text(encoding="utf-8")
        games = json.loads(games[games.index("["):games.rindex("]") + 1])
        community = {e["path"].split("?")[0] for e in gallery if e.get("tier") == "community"}
        pages = {e["path"].split("?")[0] for e in gallery + games}
        pages.update(("overlays/view.html", "overlays/editor.html", "overlays/index.html"))
        for page in sorted(pages):
            with self.subTest(page=page):
                source = (ROOT / page).read_text(encoding="utf-8")
                head = SEO.PageHead(source)
                self.assertEqual(head.meta("dcterms.source")[0][3]["content"],
                                 SEO.canonical_url(Path(page)))
                if page in community:
                    self.assertIn("Community overlay distributed by Social Stream Ninja", source)
                else:
                    self.assertIn("Copyright (c) Social Stream Ninja contributors.", source)
                    self.assertEqual(head.links("license")[0][3]["href"], "https://www.gnu.org/licenses/gpl-3.0.html")
        for pack in (ROOT / "overlays/templates").glob("*.js"):
            with self.subTest(pack=pack.name):
                header = pack.read_text(encoding="utf-8-sig").split("*/", 1)[0]
                self.assertIn("https://socialstream.ninja/", header)
                self.assertIn("SPDX-License-Identifier:", header)

    def test_every_page_has_metadata_and_resolvable_packaged_icons(self):
        changed, records = SEO.prepare(ROOT, check=True)
        self.assertEqual(changed, [], "Run python scripts/prepare-pages-seo.py --root .")
        urls = set()
        titles, descriptions = [], []
        for record in records:
            path = ROOT / record["path"]
            source = path.read_bytes().decode("utf-8")
            head = SEO.PageHead(source)
            self.assertTrue(head.title and head.title[4], record["path"])
            self.assertEqual(len(head.meta("description")), 1, record["path"])
            self.assertTrue(head.meta("description")[0][3]["content"], record["path"])
            icons = head.links("icon")
            self.assertTrue(icons, record["path"])
            for icon in icons:
                href = icon[3].get("href", "")
                self.assertTrue(href.startswith("data:image/") or SEO.local_asset(ROOT, path, href), (record["path"], href))
            if record["indexable"]:
                self.assertEqual(len(head.links("canonical")), 1, record["path"])
                self.assertEqual(head.meta("og:url")[0][3]["content"], record["canonical"])
                self.assertEqual(head.meta("og:description")[0][3]["content"], record["description"])
                target = ROOT / unquote(urlsplit(record["canonical"]).path.lstrip("/"))
                self.assertTrue(target.is_file() or (target / "index.html").is_file(), record["canonical"])
                urls.add(record["canonical"])
                titles.append(record["title"])
                descriptions.append(record["description"])
        self.assertFalse([t for t, count in Counter(titles).items() if count > 1], "Public titles must be distinct")
        self.assertFalse([d for d, count in Counter(descriptions).items() if count > 1], "Public descriptions must be distinct")
        actual = {e.text for e in ElementTree.parse(ROOT / "sitemap.xml").findall("{*}url/{*}loc")}
        self.assertEqual(actual, urls)


if __name__ == "__main__":
    unittest.main()
