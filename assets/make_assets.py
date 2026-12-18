#!/usr/bin/env python3
"""CircleSave logo + preview (Bos headline standard: black bg, one glow
accent, product mockup right, bold type left, Introducing badge, pills)."""
import os
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
B = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
R = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
BG = (7, 4, 16); FG = (255, 255, 255); PUR = (124, 58, 237)
LAV = (196, 181, 253); MUT = (167, 139, 250); GRN = (74, 222, 128)
AMB = (251, 191, 36); CARD = (26, 16, 51); ROW = (18, 11, 36)

def font(p, s): return ImageFont.truetype(p, s)
def center(dr, cx, y, text, f, fill):
    w = dr.textlength(text, font=f)
    dr.text((cx - w / 2, y), text, font=f, fill=fill)

# ---- logo 1024 (no name text: ring of 4 members around Pi) ----
img = Image.new("RGB", (1024, 1024), BG)
dr = ImageDraw.Draw(img)
for r, col, wd in [(430, (38, 24, 74), 10), (360, (52, 32, 102), 10),
                   (290, (76, 47, 150), 10)]:
    dr.ellipse([512 - r, 512 - r, 512 + r, 512 + r], outline=col, width=wd)
import math
for deg in (45, 135, 225, 315):
    x = 512 + 290 * math.cos(math.radians(deg))
    y = 512 - 290 * math.sin(math.radians(deg))
    dr.ellipse([x - 78, y - 78, x + 78, y + 78], fill=PUR,
               outline=LAV, width=6)
center(dr, 512, 400, "π", font(B, 300), FG)
img.save(os.path.join(HERE, "logo-1024.png"))

# ---- preview 1600x900 ----
W, H = 1600, 900
img = Image.new("RGB", (W, H), BG)
dr = ImageDraw.Draw(img, "RGBA")
for r in range(620, 120, -70):  # glow rings behind phone
    dr.ellipse([1215 - r, 450 - r, 1215 + r, 450 + r],
               outline=(60, 35, 120, 90), width=26)
dr.rounded_rectangle([70, 70, 370, 130], radius=30, fill=PUR)
center(dr, 220, 84, "INTRODUCING", font(B, 34), FG)
y = 185
for line in ("SAVE", "TOGETHER.", "TAKE TURNS."):
    dr.text((70, y), line, font=font(B, 104), fill=FG); y += 118
dr.text((70, 560), "CircleSave — rotating group", font=font(R, 40), fill=LAV)
dr.text((70, 610), "savings with Pi payments.", font=font(R, 40), fill=LAV)
def pill(x, y, text):
    w = dr.textlength(text, font=font(B, 32)) + 56
    dr.rounded_rectangle([x, y, x + w, y + 62], radius=31,
                         outline=MUT, width=3)
    center(dr, x + w / 2, y + 12, text, font(B, 32), LAV)
    return x + w + 24
x = pill(70, 690, "5 Pi / round"); pill(x, 690, "20 Pi pot")
pill(70, 772, "Everyone receives once")
# phone mockup
dr.rounded_rectangle([980, 110, 1450, 800], radius=48, fill=CARD,
                     outline=MUT, width=4)
center(dr, 1215, 155, "CircleSave", font(B, 52), FG)
center(dr, 1215, 228, "Round 1 of 4", font(R, 34), LAV)
rows = [("Ana", "Paid", GRN), ("Budi", "Paid", GRN),
        ("Citra", "Due", AMB), ("Dedi", "Due", AMB)]
y = 315
for name, st, col in rows:
    dr.rounded_rectangle([1030, y, 1400, y + 78], radius=20, fill=ROW)
    dr.text((1062, y + 18), name, font=font(B, 36), fill=FG)
    w = dr.textlength(st, font=font(B, 36))
    dr.text((1368 - w, y + 18), st, font=font(B, 36), fill=col)
    y += 98
dr.rounded_rectangle([1030, 712, 1400, 782], radius=20, fill=PUR)
center(dr, 1215, 728, "Pay 5 Pi", font(B, 38), FG)
img.save(os.path.join(HERE, "preview-1600x900.png"))
print("assets done")
