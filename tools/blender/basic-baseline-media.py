"""Build review sheets and the 60 fps normal/quarter-speed reels from measured frames."""
import io
import json
import subprocess
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

scratch = Path(sys.argv[1])
out = Path(__file__).resolve().parents[2] / "docs/assassin-art/styles/blender/fx03-baseline"
names = dict(zip(
    ("light-hit", "light-whiff", "flurry-hit", "smoke", "ref-shadow-kill", "ref-ult"),
    ("普攻四段・命中", "普攻四段・空揮", "蓄滿六連亂舞", "煙幕・四敵", "影襲擊殺", "千里不留行"),
))
typeface = "/System/Library/Fonts/Supplemental/Arial Unicode.ttf"
font = ImageFont.truetype(typeface, 17)
mono = ImageFont.truetype("/System/Library/Fonts/Menlo.ttc", 15)


def frame(folder, n):
    with Image.open(folder / f"f{n + 18:04}.jpg") as source:
        return source.convert("RGB")


def sheet(name, folder, indices, suffix):
    w, h = 420, 262
    page = Image.new("RGB", (6*w, 4*(h+22)), "#19201f")
    draw = ImageDraw.Draw(page)
    for i, n in enumerate(indices):
        x, y = i%6*w, i//6*(h+22)
        page.paste(frame(folder, n).resize((w,h), Image.Resampling.LANCZOS), (x,y))
        draw.text((x+8, y+h+1), f"{n:03d}", font=mono, fill="white")
    page.save(out / f"{name}-{suffix}.jpg", quality=88, optimize=True)


def video(name, folder, end):
    args = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "image2pipe",
            "-framerate", "60", "-c:v", "mjpeg", "-i", "-", "-an", "-c:v", "libx264",
            "-crf", "23", "-preset", "fast", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
            str(out / f"{name}.mp4")]
    with subprocess.Popen(args, stdin=subprocess.PIPE) as proc:
        for reps, label in ((1, "原速"), (4, "四分之一速")):
            for n in range(-18, end+1):
                img = frame(folder, n)
                draw = ImageDraw.Draw(img)
                draw.rectangle((0,575,959,599), fill="#18201f")
                draw.text((12,576), f"{names[name]}   {label}", font=font, fill="white")
                draw.text((872,580), f"{n:03d}", font=mono, fill="white")
                buf = io.BytesIO()
                img.save(buf, "JPEG", quality=93)
                for _ in range(reps):
                    proc.stdin.write(buf.getvalue())
        proc.stdin.close()
        if proc.wait():
            raise RuntimeError("ffmpeg failed: " + name)


out.mkdir(parents=True, exist_ok=True)
for name in sys.argv[2:] or names:
    folder = scratch / name
    rows = json.loads((folder / "metrics.json").read_text())["rows"]
    active = [r["f"] for r in rows if r["f"] >= 0 and (r["area"] or r["move"] or r["dim"] or r["smoke"])]
    end = active[-1]+10
    assert end <= rows[-1]["f"], (name,end)
    sheet(name,folder,range(24),"frames")
    sheet(name,folder,[round(i*end/23) for i in range(24)],"overview")
    if name == "smoke":
        # Native pixels, nearest-neighbour 2x. Show the same arena rectangle throughout.
        edge = Image.new("RGB",(3*368,2*260),"#18201f")
        draw = ImageDraw.Draw(edge)
        for i,n in enumerate([0,12,60,180,248,269]):
            region=frame(folder,n).crop((218,244,402,360)).resize((368,232),Image.Resampling.NEAREST)
            x,y=i%3*368,i//3*260
            edge.paste(region,(x,y))
            draw.text((x+10,y+235), f"{n:03d}   2x",font=mono,fill="white")
        edge.save(out/"smoke-edge-2x.jpg",quality=94,optimize=True)
    video(name,folder,end)
    size=(out/f"{name}.mp4").stat().st_size
    assert size<8_000_000 and all(p.stat().st_size<2_000_000 for p in out.glob("*.jpg"))
    print(name,end,size,flush=True)
