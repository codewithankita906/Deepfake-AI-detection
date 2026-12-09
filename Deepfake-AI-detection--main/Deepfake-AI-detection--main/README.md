# DeepfakeShield AI

Two complete, self-contained editions of the same deepfake detection app — pick whichever fits your workflow:

1. **Web edition (runs 100% in the browser)** — React + TypeScript + Tailwind + TensorFlow.js. A real CNN is built and trained in the browser on first load, fused with pixel-level forensic analysis. Works in the live preview with zero servers, datasets, or API keys.
2. **Python edition (single-file Gradio app)** — one `gradio_app.py` that builds and trains a functional CNN (TensorFlow/Keras) on startup and serves a full web UI with image/video upload. No dataset downloads needed.

Detection pipeline (both editions): CNN softmax over REAL/FAKE + forensic signals (high-frequency noise residuals, color-channel correlation, block-seam blending inconsistencies) fused 60/40 into the final confidence, with an artifact heatmap.

---

## Edition 1 — Web (in-browser TensorFlow.js)

```bash
npm install
npm run dev
```

Open the preview. On first load the CNN pre-trains on synthetic artifact samples (live epoch/loss/accuracy progress), then you can:

- Upload JPG/PNG/WEBP or click one of the 3 built-in Canvas-generated samples (Authentic / Face-Swap / GAN).
- Watch the scanning overlay, then get the verdict badge, confidence %, probability bars, forensic heatmap, and the CNN architecture table.
- Use **Retrain CNN Model** to rerun live training epochs.

Analysis history is stored in Supabase (Dashboard/Results pages).

## Edition 2 — Python (Gradio, single file)

### Windows: exact install + run commands

Open **Command Prompt** (or PowerShell) and run:

```bat
:: 1. (Recommended) create an isolated environment
python -m venv venv
venv\Scripts\activate

:: 2. Install the dependencies (this is the exact pip install command)
pip install -r requirements.txt

:: 3. Run the app
python gradio_app.py
```

One-liner alternative (no venv):

```bat
pip install tensorflow==2.15.0 gradio==4.44.1 opencv-python==4.9.0.80 numpy==1.26.4 pillow==10.4.0
python gradio_app.py
```

On first run it prints a short calibration-training log (~10 seconds), saves `deepfakeshield_cnn.keras`, then opens **http://127.0.0.1:7860** in your browser automatically.

### Confirm it works

1. The terminal shows `Running on local URL: http://127.0.0.1:7860`.
2. Your browser opens the DeepfakeShield UI.
3. Under **Image Detection**, upload any JPG/PNG (or drag one in) and click **Analyze Image** — you get the verdict, confidence, and heatmap.
4. Under **Video Detection**, upload an MP4 and click **Analyze Video** — you get the overall verdict plus per-frame results.

### Linux / macOS

```bash
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
python gradio_app.py
```

### Training on the real RVF10K dataset (optional, academic submission)

The Gradio app works immediately with built-in synthetic-artifact calibration training. To train on the real Kaggle RVF10K dataset instead, run `notebooks/deepfakeshield_training.ipynb` in Google Colab (GPU runtime), then copy the saved `deepfakeshield_cnn.keras` next to `gradio_app.py` — the app loads it automatically on startup.

## Tech Stack

- **Web edition:** React 18, Vite, Tailwind CSS, React Router, TensorFlow.js (`@tensorflow/tfjs`), Lucide icons, Supabase (history)
- **Python edition:** TensorFlow 2 / Keras CNN (128×128 RGB input), Gradio, OpenCV
