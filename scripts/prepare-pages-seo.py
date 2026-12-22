#!/usr/bin/env python3
"""Maintain static SEO metadata, packaged favicons and the public sitemap.

Works on the checkout and the assembled Pages payload, including /beta/.
Only document heads are edited; body scripts and templates are preserved.
"""
import argparse
import html
import json
import os
import re
import subprocess
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import quote, unquote, urlsplit
from xml.sax.saxutils import escape as xml_escape

ORIGIN = "https://socialstream.ninja"
BRAND = "Social Stream Ninja"
LANGUAGE_LOCALES = {"es": "es_ES", "pt-br": "pt_BR", "ru": "ru_RU", "fr": "fr_FR", "de": "de_DE",
                    "ja": "ja_JP", "zh-cn": "zh_CN", "zh-tw": "zh_TW", "it": "it_IT", "pl": "pl_PL",
                    "ko": "ko_KR", "uk": "uk_UA", "ar": "ar_AR", "tr": "tr_TR", "cs": "cs_CZ", "th": "th_TH", "et": "et_EE"}
PUBLIC_ROOT_PAGES = {
    "index.html", "landing.html", "beta.html", "fonts.html", "privacy.html",
    "TOS.html", "streamelements-importer.html", "streamerbot.html", "overlays/index.html",
    "actions/getting-started.html", "actions/node-reference.html",
}
PUBLIC_GUIDE_FOLDERS = {"docs", "lite", "streamdeck"}
SKIP_DIRECTORIES = {
    "node_modules", "thirdparty", "vendor", "tests", "scripts", "tmp",
    "artifacts", "test-results", "playwright-report", "public-shop-assets", "webstore",
}
ALIASES = {"landing.html": "index.html"}
OVERRIDES = json.loads(Path(__file__).with_name("seo-pages.json").read_text(encoding="utf-8"))


class PageHead(HTMLParser):
    """Record source spans without matching markup inside scripts or templates."""
    def __init__(self, source):
        super().__init__(convert_charrefs=True)
        self.source = source
        self.offsets = [0] + [m.end() for m in re.finditer("\n", source)]
        self.html_tag = self.head_start = self.head_end = None
        self.title = self.title_start = None
        self.tags = []
        self.json_start = None
        self.json_blocks = []
        self.feed(source)

    def source_position(self):
        line, column = self.getpos()
        return self.offsets[line - 1] + column

    def handle_starttag(self, tag, attrs):
        start = self.source_position()
        end = start + len(self.get_starttag_text())
        attrs = dict(attrs)
        if tag == "html" and self.html_tag is None:
            self.html_tag = (start, end, attrs)
        if tag == "head" and self.head_start is None:
            self.head_start = end
        if self.head_start is None or self.head_end is not None:
            return
        if tag in {"meta", "link"}:
            self.tags.append((start, end, tag, attrs))
        elif tag == "title" and self.title_start is None:
            self.title_start = (start, end)
        elif tag == "script" and attrs.get("type", "").lower() == "application/ld+json":
            self.json_start = end

    def handle_endtag(self, tag):
        if self.head_start is None or self.head_end is not None:
            return
        if tag == "head":
            self.head_end = self.source_position()
        elif tag == "script" and self.json_start is not None:
            self.json_blocks.append((self.json_start, self.source_position()))
            self.json_start = None
        elif tag == "title" and self.title_start is not None and self.title is None:
            start, content_start = self.title_start
            content_end = self.source_position()
            end = self.source.find(">", content_end) + 1
            self.title = (start, end, content_start, content_end,
                          html.unescape(self.source[content_start:content_end]).strip())

    def meta(self, key):
        return [t for t in self.tags if t[2] == "meta" and
                str(t[3].get("name") or t[3].get("property") or "").lower() == key]

    def links(self, rel):
        return [t for t in self.tags if t[2] == "link" and
                rel in str(t[3].get("rel") or "").lower().split()]


def eligible(relative):
    return not any(p.startswith(".") or p in SKIP_DIRECTORIES or
                   p.startswith(("tmp-", "tmp_")) for p in relative.parts)


def is_public(relative):
    if relative.as_posix() in PUBLIC_ROOT_PAGES:
        return True
    if len(relative.parts) == 2 and relative.parts[0] in PUBLIC_GUIDE_FOLDERS:
        return True
    return relative.parent.as_posix() == "actions" and relative.name.endswith("-guide.html")


def site_url(value):
    """Accept a deployment URL, including a GitHub Pages project subdirectory."""
    url = urlsplit(value)
    if (url.scheme not in {"https", "http"} or not url.hostname or url.username or
            url.password or url.query or url.fragment or
            re.search(r'[\s<>"\\]', value) or
            any(part in {".", ".."} for part in unquote(url.path).split("/"))):
        raise ValueError("Site URL must be an absolute HTTP(S) URL without credentials, query or fragment.")
    return value.rstrip("/")


def canonical_url(relative, base_url=ORIGIN):
    path = ALIASES.get(relative.as_posix(), relative.as_posix())
    if path == "index.html":
        path = ""
    elif path.endswith("/index.html"):
        path = path[:-len("index.html")]
    return base_url + "/" + quote(path, safe="/")


def local_asset(root, page, href):
    url = urlsplit(href)
    if url.scheme or url.netloc or not url.path:
        return None
    target = (root / unquote(url.path.lstrip("/")) if url.path.startswith("/")
              else page.parent / unquote(url.path)).resolve()
    try:
        target.relative_to(root.resolve())
    except ValueError:
        return None
    return target if target.is_file() else None


def fallback_icon(root, page, content_root):
    # Relative paths work in file://, extension packages, Electron and /beta/.
    candidates = [content_root / "icons/favicon.ico", content_root / "favicon.ico"]
    if page.parent.name == "streamdeck":
        candidates.insert(0, page.parent / "images/favicon.ico")
    for candidate in candidates:
        if candidate.is_file():
            return Path(os.path.relpath(candidate, page.parent)).as_posix()
    raise ValueError("No packaged favicon for " + str(page.relative_to(root)))


def description_for(relative, title, head):
    override = OVERRIDES.get(relative.as_posix(), {}).get("description")
    if override:
        return override
    current = head.meta("description")
    if current and str(current[0][3].get("content") or "").strip():
        return current[0][3]["content"].strip()
    subject = re.sub(r"\s*[-|–—·]\s*Social Stream(?: Ninja)?\s*$", "", title, flags=re.I)
    subject = re.sub(r"^Social Stream(?: Ninja)?\s*[-|–—·]\s*", "", subject, flags=re.I)
    if relative.parts[0] == "themes":
        return f"{subject}: a Social Stream Ninja chat overlay for OBS. Use your session link to display live messages from your connected chat sources."
    if relative.parts[0] == "games":
        return f"{subject}: an interactive stream activity for Social Stream Ninja. Connect your chat session and add the game to your OBS scene."
    if relative.parts[0] == "sources":
        return f"{subject}: a chat source connection page for Social Stream Ninja. Use it with the app or extension to bring chat into your session."
    if is_public(relative):
        return f"{subject}. Setup instructions and practical help for using Social Stream Ninja with live chat, OBS and streaming tools."
    return f"{subject}. Part of the Social Stream Ninja toolkit for managing live chat, stream overlays and audience interactions."


def design_marker_matches(head, design_id):
    marker = head.meta("ssn-overlay-design")
    return bool(marker and marker[0][3].get("content") == design_id)


def published_studio_design(path):
    if not path.is_file():
        return False
    head = PageHead(path.read_bytes().decode("utf-8"))
    return design_marker_matches(head, path.parent.name) and not any(
        re.search(r"\b(noindex|none)\b", tag[3].get("content") or "", re.I) for tag in head.meta("robots"))


def prepare_page(root, path, base_url=ORIGIN):
    relative = path.relative_to(root)
    beta = relative.parts[0] == "beta"
    logical = Path(*relative.parts[1:]) if beta else relative
    content_root = root / "beta" if beta else root
    source = path.read_bytes().decode("utf-8")
    head = PageHead(source)
    if head.head_start is None or head.head_end is None:
        return source, None  # Fragments are not standalone pages.
    body_tail = source[head.head_end:]
    changes, additions = [], []
    # A design page is public only when both its directory and its catalog ID match.
    # The shared editor, OBS viewer and asset directories keep their existing rules.
    design = (len(logical.parts) == 3 and logical.parts[0] == "overlays" and
              logical.name == "index.html" and design_marker_matches(head, logical.parent.name))
    public = is_public(logical) or design
    language = logical.parts[0] if logical.parts[0] in LANGUAGE_LOCALES and head.meta("ssn-site-translation") else None
    if language:
        public = is_public(Path(*logical.parts[1:]))
    existing_robots = ",".join(str(t[3].get("content") or "") for t in head.meta("robots"))
    indexable = public and not beta and not re.search(r"\b(noindex|none)\b", existing_robots, re.I)

    def replace_tags(tags, markup):
        if tags:
            changes.append((tags[0][0], tags[0][1], markup))
            changes.extend((t[0], t[1], "") for t in tags[1:])
        elif markup:
            additions.append(markup)

    def meta(key, value, attribute="name"):
        replace_tags(head.meta(key), '<meta ' + attribute + '="' + key + '" content="' + html.escape(value, quote=True) + '">')

    title = OVERRIDES.get(logical.as_posix(), {}).get("title") or (head.title[4] if head.title else "")
    title = title or logical.stem.replace("_", " ").replace("-", " ").title() + " - " + BRAND
    if head.title:
        if title != head.title[4]:
            changes.append((head.title[2], head.title[3], html.escape(title)))
    else:
        additions.append("<title>" + html.escape(title) + "</title>")
    description = description_for(logical, title, head)
    meta("description", description)
    # Retain stricter authored directives, adding noindex for runtime/beta pages.
    if not public or beta:
        directives = [x.strip().lower() for x in existing_robots.split(",") if x.strip()]
        directives = [x for x in directives if x != "index"]
        if "noindex" not in directives and "none" not in directives:
            directives.insert(0, "noindex")
        meta("robots", ", ".join(dict.fromkeys(directives)))
    elif not head.meta("robots"):
        meta("robots", "index, follow, max-image-preview:large")
    canonical = canonical_url(logical, base_url)
    if beta and (language or (design and not published_studio_design(root / logical))):
        canonical = canonical_url(relative, base_url)
    replace_tags(head.links("canonical"), '<link rel="canonical" href="' + html.escape(canonical, quote=True) + '">' if public else "")

    # Rebase site identity in structured data without changing application URLs.
    if public and base_url != ORIGIN:
        def rebase(value):
            if isinstance(value, str) and (value == ORIGIN or value.startswith(ORIGIN + "/")):
                return base_url + value[len(ORIGIN):]
            if isinstance(value, list):
                return [rebase(item) for item in value]
            if isinstance(value, dict):
                return {key: rebase(item) for key, item in value.items()}
            return value
        for start, end in head.json_blocks:
            data = json.loads(source[start:end])
            updated = rebase(data)
            if updated != data:
                changes.append((start, end, "\n" + json.dumps(updated, ensure_ascii=False, indent=4).replace("<", "\\u003c") + "\n"))

    icons = head.links("icon")
    for start, end, tag, attrs in icons:
        href = str(attrs.get("href") or "")
        if href.startswith("data:image/") or local_asset(root, path, href):
            continue
        # Source tabs keep their platform branding using packaged images.
        provider_icon = content_root / "sources/images" / (logical.stem + ".png")
        if logical.parts[0] == "sources" and provider_icon.is_file():
            href = Path(os.path.relpath(provider_icon, path.parent)).as_posix()
            mime = "image/png"
        else:
            href, mime = fallback_icon(root, path, content_root), "image/x-icon"
        icon_id = ' id="' + html.escape(attrs["id"], quote=True) + '"' if attrs.get("id") else ""
        changes.append((start, end, '<link rel="icon"' + icon_id + ' href="' + href + '" type="' + mime + '">'))
    if not icons:
        additions.append('<link rel="icon" href="' + fallback_icon(root, path, content_root) + '" type="image/x-icon">')

    if public:
        # A page may name its own share picture in seo-pages.json ("image": {"path", "width", "height", "alt"}),
        # shared by its translations. The picture must be in the package; every other page uses the brand logo.
        original = Path(*logical.parts[1:]) if language else logical
        share = OVERRIDES.get(original.as_posix(), {}).get("image")
        pictures = head.links("image_src") if design else []
        if pictures:
            picture = pictures[0][3]
            # Hosted cards are excluded from extension ZIPs. Older Studio pages use a relative poster.
            asset = (local_asset(content_root, path, "/" + picture["data-asset"])
                     if picture.get("data-asset") else local_asset(root, path, picture["href"]))
            if asset and asset.is_relative_to(content_root):
                share = {"path": asset.relative_to(content_root).as_posix(), "width": picture["data-width"],
                         "height": picture["data-height"], "alt": picture["title"]}
        if share and not (content_root / share["path"]).is_file():
            share = None
        image_base = base_url + "/beta" if design and beta and share else base_url
        image = image_base + "/" + (quote(share["path"], safe="/") if share else "media/logo.png")
        image_alt = share["alt"] if share else "Social Stream Ninja logo"
        if pictures and picture.get("data-asset"):
            replace_tags(pictures,
                         '<link rel="image_src" href="' + html.escape(image) + '" data-asset="' + html.escape(picture["data-asset"]) +
                         '" data-width="' + html.escape(picture["data-width"]) + '" data-height="' + html.escape(picture["data-height"]) +
                         '" title="' + html.escape(picture["title"]) + '">')
        for key, value in {
            "og:type": "website", "og:site_name": BRAND, "og:locale": LANGUAGE_LOCALES.get(language, "en_US"),
            "og:url": canonical, "og:title": title, "og:description": description,
            "og:image": image, "og:image:width": str(share["width"]) if share else "1024",
            "og:image:height": str(share["height"]) if share else "1024", "og:image:alt": head.meta("og:image:alt")[0][3]["content"] if language and head.meta("og:image:alt") else image_alt,
        }.items():
            meta(key, value, "property")
        # The brand image is square, so it gets a summary card; a page's own wide picture gets the large one.
        for key, value in {
            "twitter:card": "summary_large_image" if share else "summary", "twitter:url": canonical,
            "twitter:title": title, "twitter:description": description,
            "twitter:image": image,
            "twitter:image:alt": head.meta("twitter:image:alt")[0][3]["content"] if language and head.meta("twitter:image:alt") else image_alt,
        }.items():
            meta(key, value)
    if head.html_tag and not head.html_tag[2].get("lang"):
        start, end, attrs = head.html_tag
        changes.append((start, end, source[start:end - 1] + ' lang="en">'))
    encoding_tags = [t for t in head.tags if t[2] == "meta" and (t[3].get("charset") or
                     (str(t[3].get("http-equiv") or "").lower() == "content-type" and
                      "charset=" in str(t[3].get("content") or "").lower()))]
    if not encoding_tags:
        additions.insert(0, '<meta charset="UTF-8">')
    elif additions:
        # The encoding declaration must stay in the first 1024 bytes, ahead of
        # social metadata and existing inline theme/bootstrap scripts.
        first = encoding_tags[0]
        additions.insert(0, source[first[0]:first[1]])
        changes.extend((t[0], t[1], "") for t in encoding_tags)
    if additions:
        newline = "\r\n" if "\r\n" in source else "\n"
        changes.append((head.head_start, head.head_start, newline + "    " + (newline + "    ").join(additions)))
    for start, end, value in sorted(changes, reverse=True):
        source = source[:start] + value + source[end:]
    # Moving encoding tags or removing duplicate metadata can leave indented
    # empty lines. Clean only the head; body/template bytes must stay intact.
    prefix = source[:-len(body_tail)]
    source = re.sub(r"(?m)^[\t ]+(?=\r?$)", "", prefix) + body_tail
    return source, {"path": relative.as_posix(), "title": title, "indexable": indexable,
                    "canonical": canonical if public else None, "description": description}


def sitemap(records):
    urls = sorted({r["canonical"] for r in records if r["indexable"]})
    lines = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    lines += ["  <url><loc>" + xml_escape(url) + "</loc></url>" for url in urls]
    return "\n".join(lines + ["</urlset>", ""])


def prepare(root, check=False, base_url=ORIGIN):
    base_url = site_url(base_url)
    records, changed = [], []
    if (root / ".git").exists():
        # The source checkout can contain private projects and generated site editions.
        names = subprocess.check_output(["git", "-C", str(root), "ls-files", "-z",
                                         "--cached", "--others", "--exclude-standard", "--", "*.html"])
        pages = (root / os.fsdecode(name) for name in names.split(b"\0") if name)
    else:
        # A Pages payload includes all generated translations, even those ignored in Git.
        pages = root.rglob("*.html")
    for path in sorted(pages):
        if not path.is_file():
            continue
        if not eligible(path.relative_to(root)):
            continue
        updated, record = prepare_page(root, path, base_url)
        if record:
            records.append(record)
        if updated.encode("utf-8") != path.read_bytes():
            changed.append(path.relative_to(root).as_posix())
            if not check:
                path.write_bytes(updated.encode("utf-8"))
    sitemap_path = root / "sitemap.xml"
    output = sitemap(records).encode("utf-8")
    if not sitemap_path.exists() or sitemap_path.read_bytes() != output:
        changed.append("sitemap.xml")
        if not check:
            sitemap_path.write_bytes(output)
    robots_path = root / "robots.txt"
    if robots_path.is_file():
        original = robots_path.read_bytes()
        robots = original.decode("utf-8")
        # Keep crawler rules and any additional sitemaps authored by the host.
        robots = re.sub(r"(?im)^Sitemap:[ \t]*https?://[^\s]+/sitemap\.xml[ \t]*(\r?)$",
                        lambda match: "Sitemap: " + base_url + "/sitemap.xml" + match[1], robots, count=1)
        if robots.encode("utf-8") != original:
            changed.append("robots.txt")
            if not check:
                robots_path.write_bytes(robots.encode("utf-8"))
    return changed, records


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, required=True)
    parser.add_argument("--check", action="store_true", help="Check for drift without modifying files.")
    parser.add_argument("--site-url", default=os.environ.get("SSN_SITE_URL", ORIGIN),
                        help="Public site URL, including any project subdirectory.")
    args = parser.parse_args()
    root = args.root.resolve()
    if not root.is_dir():
        parser.error(f"root does not exist: {root}")
    try:
        changed, records = prepare(root, args.check, args.site_url)
    except ValueError as error:
        parser.error(str(error))
    counts = Counter("indexable" if r["indexable"] else "noindex" for r in records)
    print(f"Checked {len(records)} pages: {counts['indexable']} indexable, {counts['noindex']} noindex.")
    print(f"{'Need updating' if args.check else 'Updated'}: {len(changed)} files (including sitemap).")
    if args.check and changed:
        for path in changed:
            print("  " + path)
        raise SystemExit(1)


if __name__ == "__main__":
    main()
