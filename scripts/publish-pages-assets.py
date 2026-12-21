"""Publish versioned site assets shared by stable and beta."""
import argparse
import base64
import concurrent.futures
import hashlib
import json
import os
import re
import shutil
from pathlib import Path
import time
import urllib.error
import urllib.request
import urllib.parse

FOLDERS = ("thirdparty", "audio", "overlays/scenery")
# SSApp loads the background page and local AI workers from a static mirror
# without the asset worker. Keep relative URLs working alongside the CDN manifest.
MIRROR_ASSETS = {
    "thirdparty/webmidi3.js", "thirdparty/sentiment.js", "thirdparty/lunr.js",
    "thirdparty/xlsx.full.min.js", "thirdparty/vdoninja-sdk.js",
    "thirdparty/transformersjs/transformers.web.min.js",
    "thirdparty/transformersjs/ort/ort-wasm-simd-threaded.asyncify.mjs",
    "thirdparty/transformersjs/ort/ort-wasm-simd-threaded.asyncify.wasm",
}
PREFIX = "pages-assets/v1/"
BUCKET = "ssnlargefiles"
PUBLIC = "https://largefiles.socialstream.ninja/"
CACHE = "public, max-age=31536000, immutable"
TYPES = {
    ".bin": "application/octet-stream", ".data": "application/octet-stream",
    ".ftz": "application/octet-stream", ".onnx": "application/octet-stream",
    ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css",
    ".json": "application/json", ".geojson": "application/geo+json",
    ".wasm": "application/wasm", ".zip": "application/zip",
    ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".wav": "audio/wav",
    ".webp": "image/webp", ".mp4": "video/mp4", ".svg": "image/svg+xml",
    ".png": "image/png", ".ttf": "font/ttf", ".woff2": "font/woff2",
    ".jpeg": "image/jpeg", ".jpg": "image/jpeg", ".webm": "video/webm",
    ".gif": "image/gif", ".avif": "image/avif", ".m4a": "audio/mp4",
    ".txt": "text/plain", ".license": "text/plain", ".md": "text/markdown",
    ".markdown": "text/markdown",
}


def scan(site):
    """Only scan the final, filtered deployment tree. Never the working copy."""
    if not (site / ".nojekyll").is_file() or (site / ".git").exists():
        raise ValueError("Expected assembled Pages output before publication")
    objects, manifests = {}, {}
    for edition in (site, site / "beta"):
        files = {}
        if not (edition / "index.html").is_file() or edition.is_symlink():
            raise ValueError(f"Invalid Pages directory {edition}")
        for folder in FOLDERS:
            base = edition / folder
            if not base.is_dir() or base.is_symlink() or base.resolve() != base:
                raise ValueError(f"Missing or linked asset directory {base}")
            count = 0
            for path in sorted(base.rglob("*")):
                name = path.relative_to(edition).as_posix()
                if path.is_symlink():
                    raise ValueError(f"Linked asset {name}")
                if path.is_dir() or path.name == ".gitkeep":
                    continue
                if not path.is_file() or any(p.startswith(".") for p in path.relative_to(edition).parts):
                    raise ValueError(f"Unexpected asset {name}")
                ext = path.suffix.lower()
                if not ext:
                    ext = ".txt" if "LICENSE" in path.name or path.name == "NOTICE" else ".bin"
                if ext not in TYPES:
                    print(f"Leaving {name} on Pages until its media type is known")
                    continue
                if not 0 < path.stat().st_size <= 25 * 1024 * 1024:
                    raise ValueError(f"Unexpected Pages asset size for {name}")
                data = path.read_bytes()
                key = PREFIX + hashlib.sha256(data).hexdigest() + ext
                files[name] = key
                if key not in objects:
                    md5 = hashlib.md5(data, usedforsecurity=False).hexdigest()
                    objects[key] = (path, len(data), md5, TYPES[ext])
                count += 1
            if not count:
                raise ValueError(f"Empty asset directory {base}")
        missing = MIRROR_ASSETS - files.keys()
        if missing:
            raise ValueError(f"Missing mirror assets in {edition}: {sorted(missing)}")
        manifests[edition] = files
    return objects, manifests


def open_store():
    import boto3
    from botocore.config import Config

    account = os.environ.get("CLOUDFLARE_ACCOUNT_ID", "")
    if not re.fullmatch("[a-f0-9]{32}", account):
        raise ValueError("Missing R2 account ID")
    if not os.environ.get("SSN_R2_ACCESS_KEY_ID") or not os.environ.get("SSN_R2_SECRET_ACCESS_KEY"):
        raise ValueError("Missing bucket credentials")
    return boto3.client(
        "s3", region_name="auto",
        endpoint_url=f"https://{account}.r2.cloudflarestorage.com",
        aws_access_key_id=os.environ["SSN_R2_ACCESS_KEY_ID"],
        aws_secret_access_key=os.environ["SSN_R2_SECRET_ACCESS_KEY"],
        config=Config(request_checksum_calculation="when_required",
                      retries={"mode": "standard", "max_attempts": 3}),
    )


def inventory(store, objects):
    found = set()
    pages = store.get_paginator("list_objects_v2")
    for page in pages.paginate(Bucket=BUCKET, Prefix=PREFIX):
        for row in page.get("Contents", []):
            key = row["Key"]
            if key not in objects:
                continue
            _, size, digest, _ = objects[key]
            if row["Size"] != size or row["ETag"].strip('"') != digest:
                raise ValueError(f"Existing object differs from its content key: {key}")
            found.add(key)
    return found


def public_request(url, **options):
    # The CDN rejects urllib's default user agent. Identify the publisher on all public checks.
    request = urllib.request.Request(url, **options)
    request.add_header("User-Agent", "SocialStreamNinja-Pages/1.0 (+https://github.com/steveseguin/social_stream)")
    return request


def verify_public(key, size, mime):
    request = public_request(PUBLIC + key, headers={"Accept-Encoding": "identity"})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(request, timeout=45) as response:
                if response.status != 200 or response.url != request.full_url:
                    raise ValueError(f"Unexpected public response for {key}")
                if response.headers.get_content_type() != mime:
                    raise ValueError(f"Wrong content type for {key}")
                content = response.read(size + 1)
                if len(content) != size or hashlib.sha256(content).hexdigest() != Path(key).stem:
                    raise ValueError(f"Corrupt public response for {key}")
                return
        except (urllib.error.URLError, TimeoutError):
            if attempt == 2:
                raise
            time.sleep(2 ** attempt)


def check_routes(host, files):
    for folder, suffixes in zip(FOLDERS, ((".wasm",), (".mp3", ".wav", ".ogg"), (".mp4", ".webm"))):
        sample = next((name for name in files if name.startswith(folder + "/") and name.endswith(suffixes)), None)
        if not sample:
            raise ValueError(f"Stage {folder} at {host} before publishing")
        url = host + urllib.parse.quote(sample)
        mime = TYPES[Path(sample).suffix]
        media = mime.startswith(("audio/", "video/"))
        request = (public_request(url, headers={"Range": "bytes=1-1", "Accept-Encoding": "identity"})
                   if media else public_request(url, method="HEAD"))
        with urllib.request.urlopen(request, timeout=20) as response:
            if (response.status != (206 if media else 200) or response.url != url or
                    response.headers.get_content_type() != mime or
                    response.headers.get("X-SSN-Asset-SHA256") != Path(files[sample]).stem):
                raise ValueError(f"Asset routing not verified for {url}. Keep all files on Pages.")
            if media and (not re.fullmatch(r"bytes 1-1/[1-9]\d*", response.headers.get("Content-Range", "")) or
                          len(response.read(2)) != 1):
                raise ValueError(f"Media seeking not verified for {url}. Keep all files on Pages.")


def previous_assets():
    """Check both Pages directories and the alternate beta hostname against the same beta list."""
    known = set()
    root = "https://socialstream.ninja/"
    for edition in ("", "beta/"):
        host = root + edition
        url = host + "pages-assets.json"
        with urllib.request.urlopen(public_request(url), timeout=20) as response:
            manifest = json.load(response)
            if response.url != url or manifest.get("version") != 1:
                raise ValueError(f"Stage the asset list at {url} before publishing")
        files = manifest["files"]
        check_routes(host, files)
        if edition:
            check_routes("https://beta.socialstream.ninja/", files)
        known.update(files.values())
    return known


def sync(store, objects, mode, known=None):
    existing = inventory(store, objects)
    missing = sorted(objects.keys() - existing)
    if mode == "verify" and missing:
        raise ValueError(f"{len(missing)} missing objects, including {missing[0]}")

    def transfer(key):
        path, size, digest, mime = objects[key]
        if key not in existing:
            with path.open("rb") as stream:
                store.put_object(Bucket=BUCKET, Key=key, Body=stream, ContentType=mime,
                                 CacheControl=CACHE, IfNoneMatch="*",
                                 ContentMD5=base64.b64encode(bytes.fromhex(digest)).decode())
        verify_public(key, size, mime)

    # An interrupted upload can be present in the bucket but still need validation.
    trusted = known & existing if mode == "publish" and known else set()
    targets = sorted(objects.keys() - trusted)
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        for _ in pool.map(transfer, targets):
            pass
    if missing and inventory(store, objects) != objects.keys():
        raise ValueError("Incomplete asset upload")
    print(f"Reused {len(existing)}, uploaded {len(missing)}, checked {len(targets)} public files")


def write_manifests(manifests):
    for root, files in manifests.items():
        data = json.dumps({"version": 1, "files": files}, separators=(",", ":"), sort_keys=True)
        (root / "pages-assets.json").write_text(data + "\n", encoding="utf8")


def assemble(site, output, manifests):
    # Both editions share the static mirror's file limit. The translation builder
    # has already embedded each page's text in its HTML. Keep runtime dictionaries.
    exclude = set()
    for edition, files in manifests.items():
        exclude.update(edition / name for name in files if name not in MIRROR_ASSETS)
        exclude.update(edition.glob("translations/site/*-pages/*.json"))

    def omitted(folder, names):
        return [name for name in names if Path(folder) / name in exclude]

    shutil.copytree(site, output, symlinks=True, ignore=omitted)
    sizes = [p.stat().st_size for p in output.rglob("*") if p.is_file()]
    print(f"Pages output: {len(sizes):,} files, {sum(sizes):,} bytes")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("site", type=Path)
    parser.add_argument("--mode", choices=("plan", "stage", "verify", "publish"), default="plan")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    if (args.mode == "publish") != bool(args.output):
        parser.error("Only publish mode requires a separate --output directory")
    site = args.site.resolve()
    if args.output and (args.output.resolve().parent != site.parent or
                        args.output.exists() or args.output.is_symlink()):
        parser.error("Expected a new output directory next to the assembled site")
    objects, manifests = scan(site)
    size = sum(row[1] for row in objects.values())
    print(f"{sum(map(len, manifests.values()))} paths, {len(objects)} objects, {size:,} bytes")
    if args.mode == "plan":
        return
    known = previous_assets() if args.mode == "publish" else None
    sync(open_store(), objects, args.mode, known)
    if args.mode in ("stage", "publish"):
        write_manifests(manifests)
    if args.mode == "publish":
        assemble(site, args.output.resolve(), manifests)


if __name__ == "__main__":
    main()
