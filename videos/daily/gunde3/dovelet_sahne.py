"""Moving Dovelet scenes on the live store screens: finger tap, a note arriving, a growing flower, chat lines appearing.
render(kind, out_dir, seconds) writes 30 fps 1080x1920 frames. Coordinates are pixels of the 1260 wide screenshots."""
import math, pathlib
from PIL import Image, ImageDraw, ImageFilter
ST = pathlib.Path("/tmp/claude-0/w/hf/dovelet/assets")
SHOT = {"tap":"s2","note":"s1","chat":"s4","grow":"s5","quest":"s3","loc":"s6"}
ease = lambda x: 1 - (1 - max(0.0, min(1.0, x))) ** 3

def render(kind, out, seconds):
    out = pathlib.Path(out); out.mkdir(parents=True, exist_ok=True)
    src = Image.open(ST / f"{SHOT[kind]}.jpg").convert("RGB")
    W, H = src.size
    y0 = 0 if kind == "loc" else int(0.19 * H)
    top = 430 if kind == "loc" else 500
    f = 1000 / W
    bg = src.getpixel((8, 8))
    X = lambda x: 40 + x * f
    Y = lambda y: top + (y - y0) * f
    def base(img):
        c = Image.new("RGB", (1080, 1920), bg)
        part = img.crop((0, y0, W, H)).resize((1000, round((H - y0) * f)), Image.LANCZOS)
        c.paste(part, (40, top))
        return c
    def finger(c, x, y, press):
        d = ImageDraw.Draw(c, "RGBA")
        r = 62 - 14 * press
        d.ellipse((x - r + 10, y - r + 16, x + r + 10, y + r + 16), fill=(60, 10, 20, 55))
        d.ellipse((x - r, y - r, x + r, y + r), fill=(255, 255, 255, 215), outline=(90, 20, 30, 255), width=6)
    def rings(c, x, y, t):
        d = ImageDraw.Draw(c, "RGBA")
        for k in (0.0, 0.22, 0.44):
            u = (t - k) / 0.8
            if 0 < u < 1:
                r = 130 + 330 * u
                d.ellipse((x - r, y - r, x + r, y + r), outline=(200, 30, 50, int(230 * (1 - u))), width=16)
    n = int(seconds * 30)
    if kind == "note":
        box = (175, 763, 1085, 1197)
        card = src.crop(box)
        hole = src.copy(); wall = src.getpixel((150, 1215))
        ImageDraw.Draw(hole).rounded_rectangle((box[0]-4, box[1]-4, box[2]+4, box[3]+4), 50, fill=wall)
    if kind == "grow":
        box = (455, 1155, 810, 1700)
        pot = src.crop(box)
        hole = src.copy(); ImageDraw.Draw(hole).rectangle(box, fill=src.getpixel((420, 1400)))
    if kind == "chat":
        paper = src.getpixel((630, 2000))
        steps = [(820, 1010), (1000, 1150), (1150, 1420), (1420, 1800), (1800, 2250)]
    for i in range(n):
        t = i / 30
        dx = 0
        if kind == "tap":
            c = base(src)
            bx, by = X(630), Y(878)
            u = ease(t / 0.45)
            fx, fy = 900 + (bx - 900) * u, 1600 + (by + 30 - 1600) * u
            press = 1.0 if 0.45 <= t < 0.65 else 0.0
            rings(c, bx, by, t - 0.5)
            if t >= 0.9:
                w = ease((t - 0.9) / 0.6); fx, fy = fx + 520 * w, fy + 700 * w
            if t < 1.45: finger(c, fx, fy, press)
            if 0.5 <= t < 1.2: dx = round(16 * math.sin(t * 75) * (1.2 - t))
            if t > 1.5:
                d = ImageDraw.Draw(c, "RGBA")
                a = int(120 + 100 * math.sin((t - 1.5) * 7))
                d.rounded_rectangle((X(150)-8, Y(1508)-8, X(1110)+8, Y(1645)+8), 18, outline=(200, 30, 50, max(0, a)), width=12)
        elif kind == "note":
            c = base(hole)
            u = 0.62 + 0.38 * ease(t / 0.6)
            bounce = math.sin(max(0, t - 0.65) * 22) * 18 * math.exp(-6 * max(0, t - 0.65))
            cw, ch = round((box[2]-box[0]) * f), round((box[3]-box[1]) * f)
            yy = -ch + (Y(box[1]) + ch) * u + bounce
            im = card.resize((cw, ch), Image.LANCZOS)
            m = Image.new("L", im.size, 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, cw-1, ch-1), 36, fill=255)
            sh = Image.new("RGBA", (cw + 80, ch + 80), (0, 0, 0, 0))
            ImageDraw.Draw(sh).rounded_rectangle((40, 52, cw+40, ch+52), 40, fill=(70, 20, 30, 90))
            sh = sh.filter(ImageFilter.GaussianBlur(16))
            c.paste(sh, (round(X(box[0])) - 40, round(yy) - 40), sh)
            c.paste(im, (round(X(box[0])), round(yy)), m)
        elif kind == "grow":
            c = base(hole)
            u = ease(t / min(2.6, seconds * 0.75))
            s = 0.25 + 0.75 * u + (0.02 * math.sin(t * 6) if u > 0.98 else 0)
            w0, h0 = (box[2]-box[0]) * f, (box[3]-box[1]) * f
            im = pot.resize((max(2, round(w0 * s)), max(2, round(h0 * s))), Image.LANCZOS)
            c.paste(im, (round(X((box[0]+box[2])/2) - im.width/2), round(Y(box[3]) - im.height)))
            d = ImageDraw.Draw(c, "RGBA")
            for k in range(10):
                v = (t * 1.1 + k / 10) % 1
                px = X(420 + (k * 137) % 420); py = Y(1650) - 520 * v * f
                if t > 0.2: d.ellipse((px-9, py-9, px+9, py+9), fill=(220, 60, 90, int(210 * (1 - v))))
        elif kind == "chat":
            img = src.copy(); d = ImageDraw.Draw(img)
            for k, (a, b) in enumerate(steps):
                if t < (k - 2) * 0.3:
                    d.rectangle((170, a, 1090, b), fill=paper)
            c = base(img)
        elif kind == "quest":
            c = base(src)
            box = (160, 784, 1110, 1285)
            u = ease(t / 0.35) * (1 if t < seconds - 0.6 else 1)
            s = 1.0 + 0.07 * u
            im = src.crop(box); cw, ch = round((box[2]-box[0]) * f * s), round((box[3]-box[1]) * f * s)
            im = im.resize((cw, ch), Image.LANCZOS)
            cx, cy = X((box[0]+box[2])/2), Y((box[1]+box[3])/2)
            sh = Image.new("RGBA", (cw + 100, ch + 100), (0, 0, 0, 0))
            ImageDraw.Draw(sh).rectangle((50, 66, cw+50, ch+66), fill=(70, 20, 30, 100)); sh = sh.filter(ImageFilter.GaussianBlur(20))
            c.paste(sh, (round(cx - cw/2) - 50, round(cy - ch/2) - 50), sh)
            c.paste(im, (round(cx - cw/2), round(cy - ch/2)))
            bx, by = X(630), Y(1135)
            v = ease((t - 1.2) / 0.7)
            if t > 1.2:
                rings(c, bx, by, t - 2.0)
                w = ease((t - 2.4) / 0.6)
                if t < 2.95: finger(c, 940 + (bx - 940) * v + 520 * w, 1650 + (by - 1650) * v + 700 * w, 1.0 if 1.95 <= t < 2.15 else 0.0)
        else:  # loc
            c = base(src)
            finger(c, 980 - 380 * ease(t / 1.0), 1700 - 330 * ease(t / 1.0), 1.0 if 1.1 <= t < 1.3 else 0.0)
        z = 1.0 + 0.035 * i / n
        big = c.resize((round(1080 * z), round(1920 * z)), Image.BICUBIC)
        frame = Image.new("RGB", (1080, 1920), bg)
        frame.paste(big, (round((1080 - big.width) / 2) + dx, round((1920 - big.height) * 0.35)))
        frame.save(out / f"{i:04d}.jpg", quality=92)
