#!/usr/bin/env python3
"""Take Lumen Harvest's screenshots via headless Chrome over CDP (Node 22 built-in
WebSocket): navigate, wait for window.__shotReady, capture, and save as JPEGs
(<=256 KiB each, long side <=1280, short side >=480) into screenshots/.

Note: plain `chrome --screenshot --virtual-time-budget` does NOT run the game's
requestAnimationFrame paints, so every shot came out blank; CDP is the working route.
"""
import json
import subprocess
import sys
from pathlib import Path

from PIL import Image

ROOT = Path("/home/hatch/workspace/makefun/arcade-game-bot")
APP_URL = "http://127.0.0.1:8123"
CDP = "/tmp/lumen-cdp.mjs"
NODE = "/home/hatch/workspace/tools/node22/bin/node"

SHOTS = json.loads((ROOT / "shots.json").read_text())

tmp = ROOT / ".shots-tmp"
tmp.mkdir(exist_ok=True)

for shot in SHOTS:
    name = shot["name"]
    png = tmp / (name + ".png")
    r = subprocess.run(
        [NODE, CDP, APP_URL + "/" + shot["query"], str(png)],
        capture_output=True, text=True, timeout=120,
    )
    if r.returncode != 0 or not png.exists() or "shotReady: true" not in r.stdout:
        print(f"FAILED {name}: {r.stdout[-500:]} {r.stderr[-500:]}")
        sys.exit(1)
    im = Image.open(png).convert("RGB")
    out = ROOT / "screenshots" / name
    quality = 88
    while quality >= 40:
        im.save(out, "JPEG", quality=quality, optimize=True)
        if out.stat().st_size <= 250 * 1024:
            break
        quality -= 8
    print(f"{name}: {im.size[0]}x{im.size[1]} {out.stat().st_size} bytes quality={quality}")
    png.unlink()

print("done")
