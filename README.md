# GolfSim

Free web golf simulator for Safari (iPhone, iPad, Mac). No ball: a camera reads a color-changing mat and a forearm sensor adds swing data. 3D courses, physics, putting and club selection.

Open `index.html` through any static server (e.g. `python3 -m http.server`).

- `index.html` game and mat camera, `sim.js` physics, `courses.js`/`hole3d.js`/`view3d.js` courses and 3D
- `strikedet.js` strike detection from the mat camera (ignores practice swings, shadows, flicker)
- `clubreader.js`, `textdetect.js` club-sole reading with PaddleOCR via onnxruntime-web
- `check.js`, `check3d.js` node checks; `strike_test.html`, `club_test*.html`, `real_test.html`, `det_test.html` browser test pages

## Not in this repo

- **`golfdb/` (clips and labels)** is left out: GolfDB is research data, used here for private testing only. `strike_test.html` needs it. To rerun that test, get GolfDB (https://github.com/wmcnally/golfdb), convert the clips to H.264 into `golfdb/h264/`, and add `golfdb/labels.json` (id, file, view, club, impact, frames per clip). Everything else works without it.

## Included third-party material

- `models/` PaddleOCR PP-OCRv4 detector and recognizer plus key list (Apache-2.0).
- `realclubs/` test photos and a clip under CC licenses (CC BY-SA 3.0, CC BY 2.0, CC BY 4.0). Authors and licenses are in `realclubs/CREDITS.txt`.
- `golfdb/CREDITS.txt` credits GolfDB.
