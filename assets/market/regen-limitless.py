from PIL import Image, ImageDraw, ImageFont
import math, os

HERE = r'D:\Coding\Axns6666\dsh-control-pc-win\assets\market'
EXT = r'D:\Coding\Axns6666\dsh-control-pc-win\extension\icons'
S = 2048  # supersample canvas

def build_symbol(size):
    # Normalized 90x90 design space scaled to size
    k = size / 90.0
    layer = Image.new('RGBA', (size, size), (0,0,0,0))
    d = ImageDraw.Draw(layer)
    n = 50
    for cx, twist in ((30.5*k, 0.96), (59.5*k, -0.96)):
        cy = 37*k
        r_in, r_out = 8.0*k, 21.2*k
        for i in range(n):
            a0 = 2*math.pi*i/n
            pts = []
            for step in range(25):
                t = step/24.0
                r = r_in + (r_out-r_in)*t
                a = a0 + twist*(t**1.08)
                pts.append((cx + r*math.cos(a), cy + r*math.sin(a)))
            d.line(pts, fill=(0,0,0,195), width=max(1, round(1.0*k)))
    # outer rim accents
    for cx in (30.5*k, 59.5*k):
        d.ellipse((cx-21.2*k, 37*k-21.2*k, cx+21.2*k, 37*k+21.2*k), outline=(0,0,0,90), width=max(1, round(0.8*k)))
    return layer

symbol = build_symbol(S)
def compose(size, wordmark=True, bold=False):
    canvas = Image.new('RGBA', (size, size), (0,0,0,0))
    if bold:
        from PIL import ImageFilter
        src = symbol.filter(ImageFilter.MaxFilter(5))
    else:
        src = symbol
    tw = int(size * 0.86)
    th = max(1, int(src.height * tw / src.width))
    src = src.resize((tw, th), Image.Resampling.LANCZOS)
    y = int(size * (0.07 if wordmark else 0.20))
    canvas.alpha_composite(src, ((size-tw)//2, y))
    if wordmark and size >= 64:
        d = ImageDraw.Draw(canvas)
        try: font = ImageFont.truetype(r'C:\Windows\Fonts\segoeui.ttf', max(8, int(size*0.060)))
        except Exception: font = ImageFont.load_default()
        text = 'L I M I T L E S S'
        bb = d.textbbox((0,0), text, font=font)
        d.text(((size-(bb[2]-bb[0]))//2, int(size*0.79)-(bb[3]-bb[1])//2), text, font=font, fill=(0,0,0,235))
    return canvas

symbol.resize((1024,1024), Image.Resampling.LANCZOS).save(os.path.join(HERE,'symbol-preview.png'))
compose(512).save(os.path.join(HERE,'icon-512.png'))
white = compose(512)
px = white.load(); alpha = white.getchannel('A')
white = Image.merge('RGBA', (Image.new('L',white.size,255),Image.new('L',white.size,255),Image.new('L',white.size,255),alpha))
white.save(os.path.join(HERE,'icon-white-512.png'))
compose(180).save(os.path.join(HERE,'icon-180.png'))
compose(128).save(os.path.join(EXT,'icon-128.png'))
compose(48, wordmark=False, bold=True).save(os.path.join(EXT,'icon-48.png'))
compose(32, wordmark=False, bold=True).save(os.path.join(EXT,'icon-32.png'))
compose(16, wordmark=False, bold=True).save(os.path.join(EXT,'icon-16.png'))
print('rebuilt woven infinity symbol')
