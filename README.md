# Airstrings

Airstrings is a browser-based virtual string instrument. Pinch thumb and index finger on either hand, then trace anywhere in the camera view to draw a string. Both hands can draw at once. Use one index fingertip at a time to swipe across saved strings and play them. A live note, frequency, and line length appear below each stroke as you draw. The finished string stays on screen and is saved in your browser until you remove it. Longer drawn lines produce lower notes; shorter lines produce higher notes. Choose a root key and Major or Minor scale to tune the notes.

Swipe one index finger across a saved line to pluck it; pinch only when drawing. Without a camera, click and drag in the instrument area to draw, then click a saved line to play it. Select a line to remove it, use its × button, or choose **Clear all**. The instrument can also record and play back melodies performed in the app.

## Run locally

Serve this folder from `localhost` (camera access is not available to ordinary `file://` pages):

```powershell
python -m http.server 8000
```

Then open <http://localhost:8000>. Allow camera access when prompted. Hand tracking runs in the browser; the MediaPipe library and hand-tracking model are downloaded from their public CDNs when the camera is enabled. Camera capture requests up to 60 fps, but actual tracking speed depends on the camera and device. Mouse/touch drawing and playback work without a camera.

## GitHub Pages

GitHub Pages serves the site at <https://ashh2115.github.io/airstrings/> from the root of the `main` branch.
