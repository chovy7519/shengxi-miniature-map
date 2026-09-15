"""Extract reference frames from the source video and build a contact sheet.

Video is treated as read-only. All outputs go to reference/frames/.
"""
import os
import cv2
import numpy as np

VIDEO = "/Users/chovy/Documents/88-云盘/灵感.library/images/MTB32MRKVP4A7.info/录屏2026-08-27 01.41.12.mov"
OUT = os.path.join(os.path.dirname(__file__), "..", "reference", "frames")
os.makedirs(OUT, exist_ok=True)

cap = cv2.VideoCapture(VIDEO)
if not cap.isOpened():
    raise SystemExit(f"cannot open video: {VIDEO}")

fps = cap.get(cv2.CAP_PROP_FPS)
n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
dur = n / fps
print(f"fps={fps:.3f} frames={n} size={w}x{h} duration={dur:.3f}s")


def grab(ts, name, scale=1.0):
    cap.set(cv2.CAP_PROP_POS_MSEC, ts * 1000.0)
    ok, frame = cap.read()
    if not ok:
        print(f"  MISS {name} @ {ts:.2f}s")
        return None
    if scale != 1.0:
        frame = cv2.resize(frame, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_AREA)
    path = os.path.join(OUT, f"{name}.png")
    cv2.imwrite(path, frame)
    print(f"  ok   {name} @ {ts:.2f}s -> {path}")
    return frame


# 1) uniform sweep: >=12 frames
print("uniform sweep:")
uniform_times = [dur * (i + 0.5) / 12 for i in range(12)]
for i, t in enumerate(uniform_times):
    grab(t, f"uniform_{i:02d}_t{t:.2f}s", scale=0.5)

# 2) the four mandated time windows
print("mandated windows:")
windows = [
    ("w1_environment", [0.3, 0.9, 1.5, 2.1, 2.5]),
    ("w2_layering", [3.15, 3.35, 3.55]),
    ("w3_river_trees", [4.05, 4.25, 4.45]),
    ("w4_landmark", [4.95, 5.35, 5.75, 6.1, 6.35]),
]
window_frames = {}
for label, times in windows:
    for t in times:
        f = grab(t, f"{label}_t{t:.2f}s")
        if f is not None:
            window_frames[f"{label}_t{t:.2f}s"] = f

cap.release()

# 3) contact sheet from window frames (full-res-ish halves)
names = list(window_frames.keys())
if names:
    cols = 4
    rows = (len(names) + cols - 1) // cols
    tw = 720
    th = int(tw * h / w)
    sheet = np.zeros((rows * th + (rows + 1) * 8, cols * tw + (cols + 1) * 8, 3), np.uint8)
    for i, name in enumerate(names):
        r, c = divmod(i, cols)
        img = cv2.resize(window_frames[name], (tw, th), interpolation=cv2.INTER_AREA)
        y = 8 + r * (th + 8)
        x = 8 + c * (tw + 8)
        sheet[y:y + th, x:x + tw] = img
        cv2.putText(img, name, (8, 24), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 0, 0), 3)
        cv2.putText(img, name, (8, 24), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 1)
        sheet[y:y + th, x:x + tw] = img
    sp = os.path.join(os.path.dirname(OUT), "contact_sheet.png")
    cv2.imwrite(sp, sheet)
    print(f"contact sheet -> {sp}")
