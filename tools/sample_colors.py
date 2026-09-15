"""Sample dominant colors from key reference frames to ground the palette."""
import os
import cv2
import numpy as np

FRAMES = os.path.join(os.path.dirname(__file__), "..", "reference", "frames")

def hexc(bgr):
    b, g, r = [int(round(float(x))) for x in bgr]
    return f"#{r:02X}{g:02X}{b:02X}"

def dominant(img, k=8, mask=None):
    data = img.reshape(-1, 3).astype(np.float32)
    if mask is not None:
        data = data[mask.reshape(-1) > 0]
    if len(data) == 0:
        return []
    data = data[np.random.default_rng(7).choice(len(data), size=min(20000, len(data)), replace=False)]
    crit = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 20, 1.0)
    _, labels, centers = cv2.kmeans(data, k, None, crit, 3, cv2.KMEANS_PP_CENTERS)
    counts = np.bincount(labels.ravel(), minlength=k)
    order = np.argsort(-counts)
    return [(hexc(centers[i]), counts[i] / len(data)) for i in order]

def load(name):
    return cv2.imread(os.path.join(FRAMES, name))

def crop_frac(img, x0, y0, x1, y1):
    h, w = img.shape[:2]
    return img[int(y0 * h):int(y1 * h), int(x0 * w):int(x1 * w)]

samples = {
    "w2_layering_t3.35s.png": [
        ("hero-tower-zone", 0.42, 0.12, 0.58, 0.45),
        ("green-eco-right", 0.62, 0.35, 0.95, 0.62),
        ("dark-industrial-left", 0.02, 0.30, 0.28, 0.50),
        ("river-cyan", 0.66, 0.42, 0.78, 0.58),
        ("studio-bg", 0.0, 0.0, 1.0, 0.08),
    ],
    "w4_landmark_t5.35s.png": [
        ("hero-glow", 0.44, 0.15, 0.60, 0.45),
        ("dark-industrial", 0.0, 0.15, 0.30, 0.55),
        ("eco-pond-right", 0.80, 0.15, 1.0, 0.45),
        ("white-plinth", 0.42, 0.45, 0.62, 0.75),
        ("vegetation", 0.28, 0.55, 0.48, 0.85),
    ],
}

for fname, rois in samples.items():
    img = load(fname)
    print(f"\n== {fname}")
    for label, x0, y0, x1, y1 in rois:
        crop = crop_frac(img, x0, y0, x1, y1)
        tops = dominant(crop, k=6)
        tops_str = ", ".join(f"{c}({p:.0%})" for c, p in tops[:4])
        print(f"  {label:24s} {tops_str}")

# whole-frame palette of bright studio frame
img = load("w1_environment_t2.50s.png")
print(f"\n== w1_environment_t2.50s.png (whole frame)")
print("  ", ", ".join(f"{c}({p:.0%})" for c, p in dominant(img, k=10)[:6]))
