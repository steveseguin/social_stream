#!/usr/bin/env python3
"""Build the illustrated Multistream PDF from its HTML source.

Install the renderer in a local environment: python -m pip install weasyprint==68.1
Run from a checkout: python scripts/build-multistream-guide.py
"""
import argparse
from pathlib import Path
from urllib.parse import urljoin
from xml.etree import ElementTree as ET

import tinyhtml5  # A WeasyPrint dependency.
from weasyprint import HTML, CSS
from weasyprint.urls import URLFetcher


PDF_NAME = "SSN-App-OBS-YouTube-Twitch-Kick.pdf"
PAGE_URL = "https://socialstream.ninja/docs/video-restreaming.html"
PRINT_CSS = """
@page {
    size: A4;
    margin: 15mm 17mm 17mm;
    @bottom-left { content: "Social Stream Ninja  /  Multistream"; color: #4b5563; font: 9pt sans-serif; }
    @bottom-right { content: counter(page) " / " counter(pages); color: #4b5563; font: 9pt sans-serif; }
}
body { color: #182337; font: 10.5pt/1.4 sans-serif; }
h1, h2, h3, h4 { color: #102c56; line-height: 1.18; break-after: avoid; }
h1 { font-size: 28pt; margin: 0 0 11pt; }
h2 { font-size: 19pt; margin: 15pt 0 8pt; }
h3 { font-size: 13pt; margin: 10pt 0 4pt; }
h4 { font-size: 10.5pt; margin: 8pt 0 2pt; }
p, ol, ul { margin: 0 0 7pt; }
li { margin: 0 0 4pt; orphans: 2; widows: 2; }
ul, ol { padding-left: 19pt; }
a { color: #164b85; text-decoration: underline; }
code { font-size: 9.5pt; }
nav { margin: 14pt 0; padding: 8pt 12pt; border: 1pt solid #c3cfde; }
nav a { display: inline-block; margin: 3pt 9pt 3pt 0; }
.guide-step-layout { display: grid; grid-template-columns: 1.15fr 1fr; gap: 12pt; break-inside: avoid; }
figure { margin: 0; align-self: center; }
img { width: 100%; height: auto; display: block; }
.guide-card > img { margin: 8pt 0 !important; }
.guide-card:has(#youtube-feed), .guide-card:has(#obs-input) { break-before: page; }
"""


def build(source: Path, output: Path) -> None:
    with source.open("rb") as file:
        web = tinyhtml5.parse(file, namespace_html_elements=False)
    title = web.find(".//title").text
    intro = web.find('.//section[@class="page-hero"]/div')
    main = web.find(".//main")
    # Print only the guide, not site chrome or the PDF's download link.
    for paragraph in list(intro.findall("p")):
        if any(a.get("href") == PDF_NAME for a in paragraph.iter("a")):
            intro.remove(paragraph)
    for el in main.iter("details"):
        el.tag = "div"
        el.find("summary").tag = "h4"

    root = ET.Element("html", {"lang": "en"})
    head = ET.SubElement(root, "head")
    ET.SubElement(head, "meta", {"charset": "utf-8"})
    ET.SubElement(head, "title").text = title
    body = ET.SubElement(root, "body")
    body.append(intro)
    body.append(main)
    for link in body.iter("a"):
        href = link.get("href")
        if href and not href.startswith("#"):
            link.set("href", urljoin(PAGE_URL, href))

    # Render the checked-in illustrations; do not fetch CDN assets.
    for image in body.iter("img"):
        path = (source.parent / image.attrib["src"]).resolve(strict=True)
        if not path.is_relative_to(source.parent):
            raise ValueError(f"Illustration outside docs: {path}")
        image.set("src", path.as_uri())
        image.attrib.pop("height", None)
        image.attrib.pop("width", None)

    fetch = URLFetcher(allowed_protocols={"file"}, fail_on_errors=True)
    HTML(string=ET.tostring(root, encoding="unicode", method="html"), url_fetcher=fetch).write_pdf(
        output, stylesheets=[CSS(string=PRINT_CSS)], optimize_images=True,
    )


def main() -> None:
    docs = Path(__file__).resolve().parents[1] / "docs"
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, default=docs / "video-restreaming.html")
    parser.add_argument("--output", type=Path, default=docs / PDF_NAME)
    args = parser.parse_args()
    build(args.source.resolve(strict=True), args.output)


if __name__ == "__main__":
    main()
