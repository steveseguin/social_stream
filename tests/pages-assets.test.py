"""Check the CDN manifests and the static site used by SSApp without publishing."""
import importlib.util
import json
import re
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location("publisher", ROOT / "scripts/publish-pages-assets.py")
PUBLISHER = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(PUBLISHER)


class BackgroundAssetsTest(unittest.TestCase):
    def test_static_mirror_keeps_each_editions_background_scripts(self):
        html = (ROOT / "background.html").read_text(encoding="utf8")
        scripts = set(re.findall(r'<script[^>]+src=["\'](?:\./)?(thirdparty/[^"\'?]+\.js)', html))
        scripts.add("thirdparty/vdoninja-sdk.js")  # Loaded on demand by background.js
        self.assertIn("thirdparty/webmidi3.js", scripts)
        with tempfile.TemporaryDirectory() as folder:
            site = Path(folder).resolve() / "site"
            output = site.with_name("slim")
            site.mkdir()
            (site / ".nojekyll").touch()
            published = [*scripts, "index.html", "es/docs/index.html", "es/docs/search-index.json",
                         "translations/es.json", "translations/site/runtime/index.html.json"]
            catalog = "translations/site/es-pages/index.html.json"
            for edition in (site, site / "beta"):
                for name in [*published, catalog, "thirdparty/model.bin", "audio/clip.mp3", "overlays/scenery/bg.mp4"]:
                    target = edition / name
                    target.parent.mkdir(parents=True, exist_ok=True)
                    target.write_text(f"{edition.name}/{name}", encoding="utf8")

            _, manifests = PUBLISHER.scan(site)
            PUBLISHER.write_manifests(manifests)
            PUBLISHER.assemble(site, output, manifests)
            for edition in (site, site / "beta"):
                mirror = output / edition.relative_to(site)
                files = json.loads((mirror / "pages-assets.json").read_text(encoding="utf8"))["files"]
                for name in scripts:
                    self.assertIn(name, files)
                for name in published:
                    self.assertEqual((mirror / name).read_bytes(), (edition / name).read_bytes())
                self.assertTrue((edition / catalog).is_file())
                self.assertFalse((mirror / catalog).exists())
                self.assertIn("thirdparty/model.bin", files)
                self.assertFalse((mirror / "thirdparty/model.bin").exists())

            (site / "beta/thirdparty/webmidi3.js").unlink()
            with self.assertRaisesRegex(ValueError, "webmidi3.js"):
                PUBLISHER.scan(site)


if __name__ == "__main__":
    unittest.main()
