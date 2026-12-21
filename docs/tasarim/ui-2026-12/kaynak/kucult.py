# Shrinks the PNGs (256 color palette) so the folder stays small. Run last: python3 -I kucult.py
import pathlib
from PIL import Image
root = pathlib.Path(__file__).resolve().parent.parent
for f in root.rglob('*.png'):
    im = Image.open(f)
    if im.mode == 'P':
        continue
    im.convert('RGB').quantize(256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG).save(f, optimize=True)
