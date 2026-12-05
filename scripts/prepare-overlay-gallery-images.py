"""Create gallery WebP images from Electron captures. Requires Pillow.

Run after capture-overlay-gallery.cjs. PNG captures remain available for QA;
pass --clean to remove only those catalogued PNGs after successful conversion.
"""
from html import unescape
from pathlib import Path
import json
import os
import re
import sys
from PIL import Image, ImageChops

root = Path(__file__).resolve().parent.parent
catalog_path = Path(os.environ['GALLERY_CATALOG']) if os.environ.get('GALLERY_CATALOG') else root / 'docs/data/overlay-gallery.json'
catalog = json.loads(catalog_path.read_text(encoding='utf8'))
output = root / 'docs/images/overlay-gallery'
missing = []
for entry in catalog:
    source = output / (entry['id'] + '.png')
    if not source.exists():
        if not (root / 'docs' / entry['image']).exists():
            missing.append(entry['id'])
        continue
    with Image.open(source) as original:
        image = original.convert('RGB')
        image.thumbnail((1200, 800))
        image.save(root / 'docs' / entry['image'], 'WEBP', quality=86)
        # Trim the empty preview canvas, never the rendered overlay itself.
        background = image.getpixel((0, 0))
        difference = ImageChops.difference(image, Image.new('RGB', image.size, background))
        mask = difference.convert('L').point(lambda value: 255 if value > 12 else 0)
        box = mask.getbbox()
        if box:
            left, top, right, bottom = box
            image = image.crop((max(0,left-16), max(0,top-16), min(image.width,right+16), min(image.height,bottom+16)))
        image.thumbnail((800,480))
        canvas = Image.new('RGB',(800,480),'#172131')
        canvas.paste(image,((800-image.width)//2,(480-image.height)//2))
        canvas.save(output / (entry['id']+'-thumb.webp'),'WEBP',quality=85)
    if '--clean' in sys.argv:
        source.unlink()
if missing:
    print('Missing captures: ' + ', '.join(missing))
    sys.exit(1)
# The picker ships with small local examples so selecting a preset works offline.
picker = (root / 'popup.html').read_text(encoding='utf8').split('id="overlay-preset-select"', 1)[1].split('</select>', 1)[0]
choices = {unescape(path) for path in re.findall(r'<option value="([^"]+)"', picker)}
preview_dir = root / 'themes/previews/chat'
preview_dir.mkdir(parents=True, exist_ok=True)
for entry in catalog:
    for variant in entry.get('variants') or [entry]:
        if variant['path'] not in choices:
            continue
        with Image.open(root / 'docs' / variant['image']) as original:
            image = original.convert('RGB')
        background = Image.new('RGB', image.size, '#172131')
        mask = ImageChops.difference(image, background).convert('L').point(lambda v: 255 if v > 12 else 0)
        box = mask.getbbox()
        if box:
            image = image.crop(box)
            # Some presets keep their distinctive artwork above the chat, or on a settled row.
            crop_y = variant.get('pickerCropYPercent')
            if crop_y is not None:
                top, bottom = crop_y
                if not 0 <= top < bottom <= 100:
                    raise ValueError(f"Invalid pickerCropYPercent on {variant['path']}: {crop_y}")
                image = image.crop((0, round(image.height * top / 100), image.width, round(image.height * bottom / 100)))
            else:
                # Frame recent complete rows. Keep single cards and full scenes intact.
                rows = mask.crop(box).getprojection()[1]
                ideal_height = image.width / 3
                gap = variant.get('pickerRowGap', 1)
                starts = [y for y in range(gap, image.height) if rows[y] and not any(rows[y-gap:y])
                          and image.height - y >= ideal_height * .75]
                top = min([0] + starts, key=lambda y: abs(image.height - y - ideal_height))
                image = image.crop((0, top, image.width, image.height))
        scale = min(588 / image.width, 188 / image.height)
        image = image.resize((max(1, round(image.width * scale)), max(1, round(image.height * scale))), Image.Resampling.LANCZOS)
        canvas = Image.new('RGB', (600, 200), '#172131')
        canvas.paste(image, ((600 - image.width) // 2, (200 - image.height) // 2))
        name = re.sub(r'[^a-z0-9]+', '-', variant['path'].lower())
        canvas.save(preview_dir / (name + '.webp'), 'WEBP', quality=84)
print('Prepared ' + str(len(catalog)) + ' full screenshots and thumbnails')
