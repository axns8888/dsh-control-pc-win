from PIL import Image, ImageDraw, ImageFont
import os
HERE = r'D:\Coding\Axns6666\dsh-control-pc-win\assets\market'
EXT = r'D:\Coding\Axns6666\dsh-control-pc-win\extension\icons'
S = 2048
k = S / 90.0

def build_symbol():
    m = Image.new('L', (S, S), 0)
    d = ImageDraw.Draw(m)
    # Same geometry as the preferred woven version: two circles r=21.2, centers 30.5/59.5, y=37
    for cx in (30.5*k, 59.5*k):
        cy, r = 37*k, 21.2*k
        d.ellipse((cx-r, cy-r, cx+r, cy+r), fill=255)
    # Two round holes r=8.0 at the same centers
    for cx in (30.5*k, 59.5*k):
        cy, r = 37*k, 15.2*k
        d.ellipse((cx-r, cy-r, cx+r, cy+r), fill=0)
    return m

alpha = build_symbol()
def compose(size, wordmark=True):
    canvas = Image.new('RGBA', (size, size), (0,0,0,0))
    tw = int(size * 0.88)
    th = max(1, int(alpha.height * tw / alpha.width))
    m = alpha.resize((tw, th), Image.Resampling.LANCZOS)
    layer = Image.merge('RGBA', (Image.new('L',m.size,0),Image.new('L',m.size,0),Image.new('L',m.size,0),m))
    y = int(size * (0.04 if wordmark else 0.16))
    canvas.alpha_composite(layer, ((size-tw)//2, y))
    if wordmark and size >= 64:
        d = ImageDraw.Draw(canvas)
        try: font = ImageFont.truetype(r'C:\Windows\Fonts\segoeui.ttf', max(8, int(size*0.060)))
        except Exception: font = ImageFont.load_default()
        text = 'L I M I T L E S S'
        bb = d.textbbox((0,0), text, font=font)
        d.text(((size-(bb[2]-bb[0]))//2, int(size*0.79)-(bb[3]-bb[1])//2), text, font=font, fill=(0,0,0,235))
    return canvas

black = compose(512)
black.save(os.path.join(HERE,'icon-512.png'))
a = black.getchannel('A')
Image.merge('RGBA',(Image.new('L',black.size,255),Image.new('L',black.size,255),Image.new('L',black.size,255),a)).save(os.path.join(HERE,'icon-white-512.png'))
compose(180).save(os.path.join(HERE,'icon-180.png'))
compose(128).save(os.path.join(EXT,'icon-128.png'))
compose(48,wordmark=False).save(os.path.join(EXT,'icon-48.png'))
compose(32,wordmark=False).save(os.path.join(EXT,'icon-32.png'))
compose(16,wordmark=False).save(os.path.join(EXT,'icon-16.png'))
print('solid double-ring infinity with preserved proportions')
