from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'assets' / 'icons' / 'icon-source-1254.png'
OUT = ROOT / 'assets' / 'icons'

icon = Image.open(SOURCE).convert('RGBA')
corner = icon.getpixel((8, 8))
if len(corner) == 4:
    corner = corner[:3] + (255,)

for size in (192, 512):
    icon.resize((size, size), Image.LANCZOS).save(OUT / f'icon-{size}.png')
icon.resize((180, 180), Image.LANCZOS).save(OUT / 'apple-touch-icon.png')
icon.resize((32, 32), Image.LANCZOS).save(OUT / 'favicon-32.png')

# Maskable icon: keep the artwork inside the safe zone on a solid brand background.
maskable = Image.new('RGBA', (512, 512), corner)
inner = icon.resize((410, 410), Image.LANCZOS)
maskable.paste(inner, (51, 51), inner)
maskable.save(OUT / 'icon-maskable-512.png')

# A vector wrapper keeps the existing icon.svg reference working while embedding the exact PNG.
import base64
encoded = base64.b64encode((OUT / 'icon-512.png').read_bytes()).decode('ascii')
(OUT / 'icon.svg').write_text(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="StudySprint">\n'
    f'  <image width="512" height="512" href="data:image/png;base64,{encoded}"/>\n'
    '</svg>\n'
)
print('brand icons generated from', SOURCE)
