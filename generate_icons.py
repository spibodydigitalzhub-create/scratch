#!/usr/bin/env python3
"""Generate Scratch PWA icons from the logo geometry (orange S, two white
heads = owner + second self, black scratch cut). Requires Pillow.
Run: python3 tools/generate_icons.py  (from package root or anywhere)"""
from PIL import Image, ImageDraw, ImageFont
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "icons"
OUT.mkdir(parents=True, exist_ok=True)
BLACK = (11, 11, 15); WHITE = (255, 255, 255)
SEGS = [((352,158),(330,104),(272,88),(226,104)),((226,104),(164,126),(146,182),(178,224)),
        ((178,224),(204,258),(252,264),(296,280)),((296,280),(352,300),(374,342),(348,392)),
        ((348,392),(322,442),(252,456),(202,430)),((202,430),(166,412),(148,384),(146,350))]

def logo(size=2048, maskable=False, rounded=True):
    img = Image.new("RGBA", (size, size), BLACK + (255,))
    d = ImageDraw.Draw(img)
    if rounded and not maskable:
        mask = Image.new("L", (size, size), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0,0,size,size], radius=int(size*112/512), fill=255)
        img.putalpha(mask); d = ImageDraw.Draw(img)
    scale = 0.78 if maskable else 1.0
    off = (1 - scale) / 2 * 512
    def T(x, y): return ((off + x*scale) * size/512, (off + y*scale) * size/512)
    pts = []
    for p0,p1,p2,p3 in SEGS:
        for i in range(201):
            t = i/200; mt = 1-t
            pts.append((mt**3*p0[0]+3*mt*mt*t*p1[0]+3*mt*t*t*p2[0]+t**3*p3[0],
                        mt**3*p0[1]+3*mt*mt*t*p1[1]+3*mt*t*t*p2[1]+t**3*p3[1]))
    r = 28*scale*size/512
    for i,(x,y) in enumerate(pts):
        f = i/(len(pts)-1); col = (255, int(122+32*f), int(26+35*f), 255)
        cx, cy = T(x,y); d.ellipse([cx-r,cy-r,cx+r,cy+r], fill=col)
    d.line([T(196,300), T(332,198)], fill=BLACK+(255,), width=max(2,int(15*scale*size/512)))
    for (x,y,rr) in [(360,138,36),(146,350,24)]:
        cx,cy = T(x,y); r = rr*scale*size/512
        d.ellipse([cx-r,cy-r,cx+r,cy+r], fill=WHITE+(255,))
    return img

def save(img, name, size):
    img.resize((size,size), Image.LANCZOS).save(OUT/name)
    print(name, size)

base = logo(); mask = logo(maskable=True)
for s in (192,512): save(base, f"icon-{s}.png", s)
save(mask, "icon-maskable-512.png", 512)
save(mask, "icon-maskable-192.png", 192)
save(logo(rounded=False), "apple-touch-icon.png", 180)
for s in (16,32,48): save(base, f"favicon-{s}.png", s)
base.resize((64,64), Image.LANCZOS).save(OUT/"favicon.ico", sizes=[(16,16),(32,32),(48,48)])
print("favicon.ico")

# Shortcut icons (96): simple white/orange glyphs on black tile
def shortcut(name, draw_fn):
    S=768; img=Image.new("RGBA",(S,S),BLACK+(255,)); d=ImageDraw.Draw(img)
    m=Image.new("L",(S,S),0); ImageDraw.Draw(m).rounded_rectangle([0,0,S,S],radius=168,fill=255); img.putalpha(m)
    d=ImageDraw.Draw(img); draw_fn(d,S)
    img.resize((96,96),Image.LANCZOS).save(OUT/name); print(name,96)
ORANGE=(255,122,26,255)
shortcut("shortcut-chat.png", lambda d,S: (d.rounded_rectangle([150,170,618,500],radius=90,outline=WHITE+(255,),width=44),
    d.polygon([(240,490),(240,620),(400,500)],fill=WHITE+(255,)),
    [d.ellipse([cx-34,300,cx+34,368],fill=ORANGE) for cx in (268,384,500)]))
def phone(d,S):
    # microphone: clear at 96px, means voice call
    d.rounded_rectangle([318,120,450,430],radius=66,fill=ORANGE)
    d.arc([218,230,550,560],start=0,end=180,fill=WHITE+(255,),width=44)
    d.line([(384,560),(384,650)],fill=WHITE+(255,),width=44)
    d.line([(282,650),(486,650)],fill=WHITE+(255,),width=44)
shortcut("shortcut-call.png", phone)
def globe(d,S):
    d.ellipse([150,150,618,618],outline=WHITE+(255,),width=42)
    d.line([(150,384),(618,384)],fill=ORANGE,width=36)
    d.ellipse([282,150,486,618],outline=ORANGE,width=36)
shortcut("shortcut-browser.png", globe)

# Open Graph image 1200x630
og = Image.new("RGB",(1200,630),BLACK); d=ImageDraw.Draw(og)
og.paste(logo(rounded=True).resize((400,400),Image.LANCZOS),(80,115),logo(rounded=True).resize((400,400),Image.LANCZOS))
def font(sz,bold=True):
    for p in ["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"]:
        try: return ImageFont.truetype(p,sz)
        except Exception: pass
    return ImageFont.load_default()
d.text((530,190),"Scratch",font=font(104),fill=WHITE)
d.text((534,320),"Your second self.",font=font(44,False),fill=(255,154,61))
d.text((534,382),"Built from scratch. Working while you sleep.",font=font(30,False),fill=(180,180,190))
d.text((534,452),"by Spibody Digitalz Hub",font=font(26),fill=(140,140,150))
og.save(ROOT/"assets"/"og-image.png"); print("og-image.png 1200x630")
