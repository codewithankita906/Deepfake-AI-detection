"""DeepfakeShield AI — self-contained deepfake detection app (Gradio).

Single-file application: builds a functional CNN (TensorFlow/Keras), runs a
fast built-in calibration training on startup (no dataset downloads needed),
and serves a complete web UI with image + video upload, confidence scores and
a forensic artifact heatmap.

Run:  python app.py   ->  opens automatically at http://127.0.0.1:7860
"""

from __future__ import annotations

import os
import time

import cv2
import gradio as gr
import numpy as np
import tensorflow as tf
from tensorflow import keras
from tensorflow.keras import layers

IMG_SIZE = 128
MAX_VIDEO_FRAMES = 12
TRAIN_EPOCHS = 6

MODEL_PATH = "deepfakeshield_cnn.keras"


# --------------------------------------------------------------------------
# 1. CNN model
# --------------------------------------------------------------------------
def build_model() -> keras.Model:
    model = keras.Sequential(
        [
            keras.Input(shape=(IMG_SIZE, IMG_SIZE, 3)),
            layers.Conv2D(16, 3, activation="relu"),
            layers.MaxPooling2D(2),
            layers.Conv2D(32, 3, activation="relu"),
            layers.MaxPooling2D(2),
            layers.Conv2D(64, 3, activation="relu"),
            layers.MaxPooling2D(2),
            layers.Flatten(),
            layers.Dense(128, activation="relu"),
            layers.Dropout(0.5),
            layers.Dense(2, activation="softmax"),
        ]
    )
    model.compile(
        optimizer=keras.optimizers.Adam(1e-3),
        loss="categorical_crossentropy",
        metrics=["accuracy"],
    )
    return model


def synthetic_batch(count: int, fake: bool, seed: int | None = None) -> np.ndarray:
    """Generate synthetic artifact samples for calibration training.

    REAL-style: smooth low-frequency textures, mild noise.
    FAKE-style: GAN-like checkerboard upsampling artifacts + blocky seams.
    """
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:IMG_SIZE, 0:IMG_SIZE]
    data = np.zeros((count, IMG_SIZE, IMG_SIZE, 3), dtype="float32")
    for n in range(count):
        cx, cy = rng.uniform(40, 88, 2)
        r0 = rng.uniform(15, 40)
        phase = rng.uniform(0, 2 * np.pi)
        d = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2)
        inside = np.clip(1 - np.maximum(0, d - r0) / 12, 0, 1)
        v = 0.25 + 0.3 * np.sin((xx + yy) / 40 + phase) + 0.35 * inside
        if fake:
            v += (rng.random((IMG_SIZE, IMG_SIZE)) - 0.5) * 0.35
            v += np.where((xx + yy) % 2 == 0, 0.06, -0.06) * (0.4 + inside)
            v += np.where((xx % 8 == 0) | (yy % 8 == 0), 0.08, 0.0)
        else:
            v += (rng.random((IMG_SIZE, IMG_SIZE)) - 0.5) * 0.06
            v += 0.08 * np.sin(xx / 9 + phase) * np.cos(yy / 11)
        v = np.clip(v, 0, 1)
        data[n, ..., 0] = np.clip(v + 0.08 * inside, 0, 1)
        data[n, ..., 1] = v
        data[n, ..., 2] = np.clip(v + (0.06 if fake else 0.0) * inside, 0, 1)
    return data


def load_or_train_model() -> keras.Model:
    """Load a previously trained model, or train quickly on synthetic data."""
    if os.path.exists(MODEL_PATH):
        print(f"Loading trained model from {MODEL_PATH}")
        return keras.models.load_model(MODEL_PATH)

    print("No trained model found - running fast calibration training...")
    model = build_model()
    n_train, n_val = 48, 12
    x_train = np.concatenate(
        [synthetic_batch(n_train, False), synthetic_batch(n_train, True)]
    )
    y_train = keras.utils.to_categorical(
        [0] * n_train + [1] * n_train, 2
    )  # 0 = real, 1 = fake
    x_val = np.concatenate(
        [synthetic_batch(n_val, False, seed=7), synthetic_batch(n_val, True, seed=7)]
    )
    y_val = keras.utils.to_categorical([0] * n_val + [1] * n_val, 2)

    model.fit(
        x_train,
        y_train,
        validation_data=(x_val, y_val),
        epochs=TRAIN_EPOCHS,
        batch_size=16,
        verbose=2,
    )
    model.save(MODEL_PATH)
    print(f"Model trained and saved to {MODEL_PATH}")
    return model


MODEL = load_or_train_model()


# --------------------------------------------------------------------------
# 2. Forensic analysis
# --------------------------------------------------------------------------
def forensic_signals(img_rgb: np.ndarray) -> tuple[float, float, float, np.ndarray]:
    """Compute noise residual, channel correlation, seam inconsistency.

    Returns (noise, corr, seam, heatmap_bgr).
    """
    img = cv2.resize(img_rgb, (256, 256))
    gray = cv2.cvtColor(img, cv2.COLOR_RGB2GRAY).astype("float32")

    lap = cv2.Laplacian(gray, cv2.CV_32F)
    noise = float(np.clip(np.abs(lap).mean() / 24.0, 0, 1))

    heat = cv2.GaussianBlur(np.abs(lap), (9, 9), 0)
    heat = np.clip(heat / (heat.max() + 1e-6) * 255, 0, 255).astype("uint8")
    heatmap = cv2.applyColorMap(heat, cv2.COLORMAP_JET)

    r, b = img[..., 0].astype("float32").ravel(), img[..., 2].astype("float32").ravel()
    corr = float(np.corrcoef(r, b)[0, 1]) if r.std() > 1e-6 and b.std() > 1e-6 else 0.0

    grad = np.abs(np.diff(gray, axis=0)) + np.abs(np.diff(gray, axis=1))
    seam_mask = np.zeros_like(grad, dtype=bool)
    seam_mask[::8, :] = True
    seam_mask[:, ::8] = True
    seam = float(grad[seam_mask].mean()) if seam_mask.any() else 0.0
    inner = float(grad[~seam_mask].mean()) if (~seam_mask).any() else 1e-6
    inconsistency = float(np.clip((seam / max(inner, 1e-6) - 1), 0, 1)) if inner > 1e-6 else 0.0

    return noise, corr, inconsistency, cv2.cvtColor(heatmap, cv2.COLOR_BGR2RGB)


def fuse_scores(cnn_fake_prob: float, forensic: tuple[float, float, float]) -> float:
    noise, corr, seam = forensic
    corr_penalty = max(0.0, 0.75 - corr) / 0.75
    forensic_score = (
        0.55 * min(1.0, noise * 2.2) + 0.25 * corr_penalty + 0.2 * min(1.0, seam * 3)
    )
    return 0.6 * cnn_fake_prob + 0.4 * forensic_score


def preprocess(path: str) -> np.ndarray:
    data = np.fromfile(path, dtype="uint8")  # handles non-ASCII paths on Windows
    img = cv2.imdecode(data, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("Could not read the image.")
    img = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
    return cv2.resize(img, (IMG_SIZE, IMG_SIZE)).astype("float32") / 255.0


# --------------------------------------------------------------------------
# 3. Prediction handlers
# --------------------------------------------------------------------------
def predict_image(image) -> tuple[dict, np.ndarray | None, str]:
    if image is None:
        return {}, None, "Please upload an image first."
    started = time.time()
    path = image if isinstance(image, str) else image.name
    img = preprocess(path)
    probs = MODEL.predict(np.expand_dims(img, 0), verbose=0)[0]
    forensic = forensic_signals(img)
    fused = fuse_scores(float(probs[1]), forensic)
    verdict = "DEEPFAKE / AI-GENERATED" if fused >= 0.5 else "AUTHENTIC / REAL"
    confidence = max(fused, 1 - fused) * 100
    label = (
        f"**{verdict}**\n\n"
        f"- Confidence: **{confidence:.1f}%**\n"
        f"- CNN softmax (real / fake): {probs[0] * 100:.1f}% / {probs[1] * 100:.1f}%\n"
        f"- Noise residual: {forensic[0] * 100:.1f}%\n"
        f"- R/B channel correlation: {forensic[1]:.3f}\n"
        f"- Blending seam inconsistency: {forensic[2] * 100:.1f}%\n"
        f"- Inference time: {int((time.time() - started) * 1000)} ms"
    )
    return (
        {"AUTHENTIC / REAL": float(1 - fused), "DEEPFAKE / AI-GENERATED": float(fused)},
        forensic[3],
        label,
    )


def predict_video(video) -> tuple[dict, str, str]:
    if video is None:
        return {}, "", "Please upload an MP4 video first."
    started = time.time()
    path = video if isinstance(video, str) else video.name
    cap = cv2.VideoCapture(path)
    if not cap.isOpened():
        return {}, "", "Could not open the video."
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    if total <= 0:
        cap.release()
        return {}, "", "The video has no readable frames."

    count = min(MAX_VIDEO_FRAMES, total)
    indices = np.linspace(0, total - 1, num=count, dtype=int)
    rows, fake_frames = [], 0
    for i, idx in enumerate(indices):
        cap.set(cv2.CAP_PROP_POS_FRAMES, int(idx))
        ok, frame = cap.read()
        if not ok:
            continue
        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        small = cv2.resize(rgb, (IMG_SIZE, IMG_SIZE)).astype("float32") / 255.0
        probs = MODEL.predict(np.expand_dims(small, 0), verbose=0)[0]
        verdict = "FAKE" if probs[1] >= 0.5 else "REAL"
        fake_frames += int(probs[1] >= 0.5)
        rows.append((i + 1, verdict, float(max(probs[0], probs[1]) * 100)))
    cap.release()

    if not rows:
        return {}, "", "No frames could be extracted from the video."

    n = len(rows)
    fake_ratio = fake_frames / n
    verdict = "DEEPFAKE / AI-GENERATED" if fake_ratio >= 0.5 else "AUTHENTIC / REAL"
    confidence = max(fake_ratio, 1 - fake_ratio) * 100
    label = (
        f"**{verdict}**\n\n"
        f"- Confidence: **{confidence:.1f}%**\n"
        f"- Frames analyzed: {n} (real {n - fake_frames} / fake {fake_frames})\n"
        f"- Inference time: {int((time.time() - started) * 1000)} ms"
    )
    return (
        {"AUTHENTIC / REAL": float(1 - fake_ratio), "DEEPFAKE / AI-GENERATED": float(fake_ratio)},
        "",
        label,
    )


# --------------------------------------------------------------------------
# 4. Gradio UI
# --------------------------------------------------------------------------
def architecture_table() -> str:
    rows = ["| # | Layer | Output Shape | Params |", "|---|-------|--------------|--------|"]
    for i, layer in enumerate(MODEL.layers, 1):
        try:
            shape = str(layer.output_shape)
        except Exception:
            shape = "-"
        rows.append(f"| {i} | {layer.__class__.__name__} | {shape} | {layer.countParams():,} |")
    return "\n".join(rows)


def run() -> None:
    with gr.Blocks(
        title="DeepfakeShield AI",
        theme=gr.themes.Soft(primary_hue="violet", neutral_hue="slate"),
    ) as demo:
        gr.HTML(
            "<div style='text-align:center;padding:8px 0'>"
            "<h1 style='margin:0'>Deepfake<span style='color:#8b5cf6'>Shield</span> AI</h1>"
            "<p style='color:#64748b;margin:4px 0 0'>CNN (TensorFlow) + pixel-level forensics"
            f" · model loaded with {MODEL.countParams():,} parameters</p></div>"
        )

        with gr.Tab("Image Detection"):
            with gr.Row():
                with gr.Column():
                    img_in = gr.Image(label="Upload image (JPG / PNG / WEBP)", type="filepath")
                    btn_img = gr.Button("Analyze Image", variant="primary")
                with gr.Column():
                    label_img = gr.Markdown("Upload an image and press **Analyze Image**.")
                    conf_img = gr.Label(num_top_classes=2, label="Confidence")
                    heat_img = gr.Image(label="Forensic artifact heatmap", interactive=False)

        with gr.Tab("Video Detection"):
            with gr.Row():
                with gr.Column():
                    vid_in = gr.Video(label="Upload video (MP4)")
                    btn_vid = gr.Button("Analyze Video", variant="primary")
                with gr.Column():
                    label_vid = gr.Markdown("Upload an MP4 and press **Analyze Video**.")
                    conf_vid = gr.Label(num_top_classes=2, label="Confidence")

        with gr.Accordion("CNN Model Architecture", open=False):
            gr.Markdown(architecture_table())

        btn_img.click(predict_image, img_in, [conf_img, heat_img, label_img])
        btn_vid.click(predict_video, vid_in, [conf_vid, label_vid])

    demo.launch()


if __name__ == "__main__":
    run()
