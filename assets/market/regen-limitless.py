from PIL import Image
import numpy as np, os
SRC = r'C:\Users\nikos\.dsh\attachments\v1\objects\a0\a0a87075d9792694bcf4297c2e576328fab426e56b09130e9405866e6c53b446'
HERE = r'D:\Coding\Axns6666\dsh-control-pc-win\assets\market'
EXT = r'D:\Coding\Axns6666\dsh-control-pc-win\extension\icons'

arr = np.asarray(Image.open(SRC).convert('RGB')).astype(np.float32)
r, g, b = arr[:,:,0], arr[:,:,1], arr[:,:,2]
redness = r - (g + b) / 2.0
alpha = np.clip((redness - 45.0) / 140.0, 0, 1) * np.clip((r - 140.0) / 80.0, 0, 1)
alpha = (alpha * 255).astype(np.uint8)
# sample dominant red from strong pixels
strong = redness > 170
color = tuple(int(round(v)) for v in np.median(arr[strong], axis=0)) if strong.any() else (255, 22, 75)
rgba = np.zeros((arr.shape[0], arr.shape[1], 4), dtype=np.uint8)
rgba[:,:,0], rgba[:,:,1], rgba[:,:,2], rgba[:,:,3] = color[0], color[1], color[2], alpha
mark = Image.fromarray(rgba, 'RGBA')
bbox = mark.getchannel('A').getbbox()
mark = mark.crop(bbox)
mark.save(os.path.join(HERE, 'icon-mark.png'))

def compose(size):
    canvas = Image.new('RGBA', (size, size), (0,0,0,0))
    tw = int(size * 0.86)
    th = max(1, int(mark.height * tw / mark.width))
    if th > int(size * 0.86):
        th = int(size * 0.86)
        tw = max(1, int(mark.width * th / mark.height))
    src = mark.resize((tw, th), Image.Resampling.LANCZOS)
    canvas.alpha_composite(src, ((size-tw)//2, (size-th)//2))
    return canvas

compose(512).save(os.path.join(HERE, 'icon-512.png'))
compose(180).save(os.path.join(HERE, 'icon-180.png'))
compose(128).save(os.path.join(EXT, 'icon-128.png'))
compose(48).save(os.path.join(EXT, 'icon-48.png'))
compose(32).save(os.path.join(EXT, 'icon-32.png'))
compose(16).save(os.path.join(EXT, 'icon-16.png'))
print('extracted red mark', color, 'bbox=', bbox)
