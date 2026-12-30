from PIL import Image, ImageFilter, ImageDraw, ImageFont
import numpy as np, os

SRC = r'C:\Users\nikos\.dsh\attachments\v1\objects\cb\cbaec35dcced4f8cec5973e1813e8c74730b4a900f4a678bac269a5514dd9f22'
HERE = r'D:\Coding\Axns6666\dsh-control-pc-win\assets\market'
EXT = r'D:\Coding\Axns6666\dsh-control-pc-win\extension\icons'

img = Image.open(SRC).convert('RGB')
arr = np.asarray(img).astype(np.float32)
# Crop only the woven infinity symbol (exclude LIMITLESS text and watermark)
crop = arr[205:505, 85:615]
bright = crop.mean(axis=2)
sat = crop.max(axis=2) - crop.min(axis=2)
alpha = np.clip((bright - 88) / 135.0, 0, 1) * np.clip((80 - sat) / 50.0, 0.2, 1)
alpha = (alpha * 255).astype(np.uint8)
mask = Image.fromarray(alpha, 'L').filter(ImageFilter.GaussianBlur(0.35))
bbox = mask.getbbox()
mask = mask.crop(bbox)

def compose(size, color=(0,0,0), bold=False, wordmark=True):
    canvas = Image.new('RGBA', (size, size), (0,0,0,0))
    m = mask.filter(ImageFilter.MaxFilter(5)) if bold else mask
    target_w = int(size * 0.74)
    target_h = max(1, int(m.height * target_w / m.width))
    if target_h > int(size * 0.48):
        target_h = int(size * 0.48)
        target_w = max(1, int(m.width * target_h / m.height))
    m = m.resize((target_w, target_h), Image.Resampling.LANCZOS)
    layer = Image.new('RGBA', m.size, color + (0,))
    layer.putalpha(m)
    y = int(size * (0.16 if wordmark else 0.26))
    canvas.alpha_composite(layer, ((size - target_w)//2, y))
    if wordmark and size >= 64:
        draw = ImageDraw.Draw(canvas)
        font_path = r'C:\Windows\Fonts\segoeui.ttf'
        try:
            font = ImageFont.truetype(font_path, max(8, int(size * 0.062)))
        except Exception:
            font = ImageFont.load_default()
        text = 'L I M I T L E S S'
        bb = draw.textbbox((0,0), text, font=font)
        tw, th = bb[2]-bb[0], bb[3]-bb[1]
        draw.text(((size-tw)//2, int(size*0.78) - th//2), text, font=font, fill=color + (235,))
    return canvas

compose(512, (0,0,0), wordmark=True).save(os.path.join(HERE, 'icon-512.png'))
compose(512, (255,255,255), wordmark=True).save(os.path.join(HERE, 'icon-white-512.png'))
compose(180, (0,0,0), wordmark=True).save(os.path.join(HERE, 'icon-180.png'))
compose(128, (0,0,0), wordmark=True).save(os.path.join(EXT, 'icon-128.png'))
compose(48, (0,0,0), bold=True, wordmark=False).save(os.path.join(EXT, 'icon-48.png'))
compose(32, (0,0,0), bold=True, wordmark=False).save(os.path.join(EXT, 'icon-32.png'))
compose(16, (0,0,0), bold=True, wordmark=False).save(os.path.join(EXT, 'icon-16.png'))
print('extracted and rendered LIMITLESS icons; source bbox=', bbox)
