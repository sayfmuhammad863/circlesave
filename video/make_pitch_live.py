#!/usr/bin/env python3
"""CircleSave pitch per Bos video standard 18 Dec 2026 (video-pitch-standard).
VO + live demo recording (real clicks, simulated payments labelled) +
real test output terminal, giant hook, push-in zoom, karaoke captions,
payoff (rotation) withheld to live segment, loop ending.
Honest: no real Pi moves yet; Developer Console registration + hosting next.
"""
import os, subprocess, textwrap
from PIL import Image, ImageDraw, ImageFont

OUT = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(OUT)
W, H = 1280, 720
BG = (11, 7, 20); FG = (243, 239, 255); ACC = (255, 213, 79)
PUR = (167, 139, 250); MUT = (150, 140, 175); GRN = (74, 222, 128)
RED = (248, 113, 113)
B = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
R = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
MONO = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"
MONOB = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf"

test_out = subprocess.run(["node", "--test", "test/arisan.test.mjs",
                           "test/pi-bridge.test.mjs"], cwd=ROOT,
                          capture_output=True, text=True)
assert test_out.returncode == 0, test_out.stdout[-500:]
assert "pass 11" in test_out.stdout

VO = [
 "Save together. Take turns. Everyone gets the pot. Meet Circle "
 "Save, rotating group savings built on Pi payments, for the Pi "
 "Next Hackathon. Watch the pot rotate, live.",
 "Millions already save this way, in cash, with a notebook and "
 "trust. Who paid, who is late, whose turn is next, all tracked by "
 "hand. One lost notebook, and the whole circle argues.",
 "Here is the live demo. Four members, five Pi each round, a twenty "
 "Pi pot. Watch each member pay, one by one. Nobody can settle "
 "early. Only when everyone has paid does the pot move, to Ana "
 "first, then the turn rotates to Budi. Payments here are simulated "
 "locally, and labelled that way on screen.",
 "The payoff is the guardrails. A duplicate payment is rejected. "
 "Settling before everyone paid is rejected. In Pi Browser, a "
 "contribution is recorded only after the backend confirms the real "
 "Pi payment. Cancel, and nothing is recorded.",
 "Eleven automated tests pass, covering the full rotation and the Pi "
 "payment handshake. Honestly, no real Pi moves yet. The app still "
 "needs Developer Console registration and hosting before listing.",
 "Next, register in the Pi Developer Console, host it, and submit. "
 "Save together. Take turns. Everyone gets the pot. That is Circle "
 "Save.",
]

def font(p, s): return ImageFont.truetype(p, s)

def base(kicker):
    img = Image.new("RGB", (W, H), BG)
    dr = ImageDraw.Draw(img, "RGBA")
    for y in range(H):
        t = y / H
        dr.line([(0, y), (W, y)], fill=(int(11+14*t), int(7+8*t), int(20+28*t)))
    dr.rectangle([0, 0, W, 8], fill=PUR)
    dr.text((70, 40), kicker.upper(), font=font(B, 24), fill=PUR)
    dr.text((70, H-44), "CircleSave · Pi Next Hackathon · rotating group savings on Pi",
            font=font(R, 20), fill=MUT)
    return img, dr

def big(dr, lines, y=150):
    for text, size, color, f in lines:
        for part in textwrap.wrap(text, width=max(10, int(1140/(size*0.52)))) or [""]:
            dr.text((70, y), part, font=font(f, size), fill=color)
            y += size + 16
        y += 12
    return y

def slide(n):
    if n == 1:
        img, dr = base("Pi Next Hackathon · CircleSave")
        big(dr, [("Save together. Take turns.", 64, FG, B),
                 ("Everyone gets the pot.", 64, ACC, B),
                 ("Rotating group savings on Pi payments", 34, PUR, B)])
    elif n == 2:
        img, dr = base("The problem")
        big(dr, [("Cash, a notebook,", 56, FG, B),
                 ("and trust.", 56, FG, B),
                 ("Who paid? Who is late? Whose turn?", 36, RED, B),
                 ("One lost notebook = one big argument.", 40, ACC, B)])
    elif n == 5:
        img, dr = base("Honest, tested")
        big(dr, [("11 tests passing", 64, GRN, B),
                 ("Full rotation + Pi payment handshake", 36, FG, R),
                 ("No real Pi moves yet — simulation labelled", 36, FG, R),
                 ("Next: Developer Console + hosting", 38, ACC, B)])
    else:
        img, dr = base("Roadmap")
        big(dr, [("Register, host, submit.", 60, FG, B),
                 ("Save together. Take turns.", 52, ACC, B),
                 ("Everyone gets the pot. CircleSave.", 36, PUR, B)])
    return img

def terminal(title, lines, upto):
    img, dr = base(title)
    dr.rounded_rectangle([55, 95, W-55, 545], radius=16, fill=(8, 6, 14))
    for i, c in enumerate((RED, ACC, GRN)):
        dr.ellipse([83+i*28, 117, 101+i*28, 135], fill=c)
    y = 152
    for text, color, f in lines[:upto]:
        dr.text((90, y), text, font=font(f, 18), fill=color); y += 36
    return img

pay_term = [
    ("$ node --test  # real run, just now", FG, MONOB),
    ("full rotation: everyone receives pot once", GRN, MONO),
    ("duplicate paymentId idempotent, double-pay rejected", GRN, MONO),
    ("cannot settle before everyone paid", GRN, MONO),
    ("payment resolves only after backend approve+complete", GRN, MONO),
    ("cancel rejects, backend complete never called", GRN, MONO),
    ("backend approve verifies amount (5 Pi) first", GRN, MONO),
    ("tests 11 · pass 11 · fail 0", ACC, MONOB),
]

def sentences(text):
    out, cur = [], ""
    for w in text.split():
        cur = (cur + " " + w).strip()
        if w.endswith("."):
            out.append(cur); cur = ""
    if cur: out.append(cur)
    return out

def dur(path):
    return float(subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration",
         "-of", "csv=p=0", path]).strip())

os.makedirs(os.path.join(OUT, "vo"), exist_ok=True)
audios = []
for i, text in enumerate(VO, 1):
    p = os.path.join(OUT, "vo", f"vo-slide{i}.mp3")
    if not (os.path.exists(p) and os.path.getsize(p) > 1000):
        r = subprocess.run(["/opt/hatch/bin/tts", "speak", "--voice",
                            "avocado_v2:melody", "--language", "en",
                            "--output", p, "--text-stdin"],
                           input=text, capture_output=True, text=True)
        assert r.returncode == 0, r.stderr[-500:]
    audios.append(p)

clips, ass_events, t = [], [], 0.0
for n in range(1, 7):
    total = dur(audios[n-1]) + 0.7
    sents = sentences(VO[n-1])
    words = [len(s.split()) for s in sents]
    if n == 3:
        import glob
        rec = sorted(glob.glob(os.path.join(OUT, "live-rec", "*.webm")))[-1]
        rec_dur = dur(rec)
        clip = os.path.join(OUT, "live-clip-3-0.mp4")
        subprocess.run(["ffmpeg", "-y", "-ss", "0.4", "-i", rec,
                        "-vf", (f"setpts=PTS*{(total)/(rec_dur-0.4):.4f},"
                                "scale=1280:720,fps=30,format=yuv420p"),
                        "-t", f"{total:.3f}", "-an", "-c:v", "libx264",
                        "-preset", "medium", "-crf", "20", clip],
                       check=True, capture_output=True, text=True)
        clips.append(clip)
        for i, s in enumerate(sents):
            sec = total * words[i] / sum(words)
            ws = s.split(); tot = sum(len(w) + 1 for w in ws)
            kara = "".join(
                f"{{\\k{max(5, round(sec*100*(len(w)+1)/tot))}}}{w} " for w in ws)
            def ts(x):
                return f"{int(x//3600)}:{int(x%3600//60):02d}:{x%60:05.2f}"
            ass_events.append(
                f"Dialogue: 0,{ts(t)},{ts(t+sec)},Cap,,0,0,0,,{kara.strip()}")
            t += sec
        continue
    for i, s in enumerate(sents):
        sec = total * words[i] / sum(words)
        frac = (i + 1) / len(sents)
        if n == 4:
            img = terminal("The payoff · guardrails, real tests", pay_term,
                           max(2, round(len(pay_term) * frac)))
        else:
            img = slide(n)
        png = os.path.join(OUT, f"live-frame-{n}-{i}.png"); img.save(png)
        clip = os.path.join(OUT, f"live-clip-{n}-{i}.mp4")
        frames = max(2, round(sec * 30))
        zoom = f"1+0.09*(1-pow(1-min(1,on/{frames}),3))"
        subprocess.run(["ffmpeg", "-y", "-loop", "1", "-i", png,
                        "-vf", (f"scale=2560:1440,zoompan=z='{zoom}':"
                                f"x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'"
                                f":d={frames}:s=1280x720:fps=30,format=yuv420p"),
                        "-t", f"{sec:.3f}", "-c:v", "libx264", "-preset",
                        "medium", "-crf", "20", clip],
                       check=True, capture_output=True, text=True)
        clips.append(clip)
        ws = s.split(); tot = sum(len(w) + 1 for w in ws)
        kara = "".join(
            f"{{\\k{max(5, round(sec*100*(len(w)+1)/tot))}}}{w} " for w in ws)
        def ts(x):
            return f"{int(x//3600)}:{int(x%3600//60):02d}:{x%60:05.2f}"
        ass_events.append(
            f"Dialogue: 0,{ts(t)},{ts(t+sec)},Cap,,0,0,0,,{kara.strip()}")
        t += sec

with open(os.path.join(OUT, "live-concat.txt"), "w") as f:
    for c in clips: f.write(f"file '{c}'\n")
ass = ("[Script Info]\nScriptType: v4.00+\nPlayResX: 1280\nPlayResY: 720\n\n"
       "[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, "
       "SecondaryColour, OutlineColour, BackColour, Bold, Alignment, "
       "MarginL, MarginR, MarginV, Outline, Shadow\n"
       "Style: Cap,DejaVu Sans,40,&H0000D7FF,&H00FFFFFF,&H00000000,"
       "&H96000000,-1,2,90,90,64,3,1\n\n[Events]\n"
       "Format: Layer, Start, End, Style, Name, MarginL, MarginR, "
       "MarginV, Effect, Text\n" + "\n".join(ass_events) + "\n")
ass_path = os.path.join(OUT, "live-captions.ass")
open(ass_path, "w").write(ass)

inputs, filt = [], []
for n in range(1, 7):
    inputs += ["-i", audios[n-1]]
    filt.append(f"[{n}:a]apad=pad_dur=0.7[a{n}]")
filt.append("".join(f"[a{n}]" for n in range(1, 7)) + "concat=n=6:v=0:a=1[aout]")
subprocess.run(["ffmpeg", "-y", "-f", "concat", "-safe", "0",
                "-i", os.path.join(OUT, "live-concat.txt"), *inputs,
                "-filter_complex", ";".join(filt),
                "-map", "0:v", "-map", "[aout]",
                "-vf", f"ass={ass_path},fade=t=in:st=0:d=0.3",
                "-c:v", "libx264", "-preset", "medium", "-crf", "20",
                "-c:a", "aac", "-b:a", "160k", "-shortest",
                os.path.join(OUT, "circlesave-pitch-live.mp4")],
               check=True, capture_output=True, text=True)
print("clips", len(clips), "expected_s", round(t, 1))
