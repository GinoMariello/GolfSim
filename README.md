# GolfSim

**A free golf simulator that runs in a browser. No ball, no launch monitor, no app install.**

Swing a club over a color-changing mat. A camera reads the mark the strike leaves, a phone on your forearm streams swing motion, and the game turns both into a shot on a 3D course. It targets Safari on iPhone, iPad and Mac.

> Status: working prototype. The game, physics and courses run. The camera pipeline is tested on real swing footage with a simulated mat, and has **not yet been tested live on a real mat** (see [ROADMAP.md](ROADMAP.md)).

## Screenshots

![Pine Hollow hole 1 in 3D](docs/course3d.png)

| Range with shot readout | Course map |
|---|---|
| ![Range view with carry, speed, launch, spin, path and face](docs/range.png) | ![Pine Hollow hole 1 map with scorecard](docs/course.png) |

## How it works

```
 mat camera ──► strike detector ──► mark shape ──► path + direction ─┐
                                                                      ├─► ball launch ─► flight physics ─► 3D course
 phone on forearm ─► DeviceMotion ─► (WebRTC via PeerJS) ─► swing ───┘
 club-sole photo ─► text detector + recognizer (ONNX, in browser) ─► club suggestion
```

- **Strike detection** (`strikedet.js`): finds the lasting color change next to the ball spot while rejecting shadows, exposure flicker, passing clubs and practice swings. Pure JS, about 0.05 ms per frame on 160x120 video, so it runs live on a phone.
- **Club reading** (`clubreader.js`, `textdetect.js`): PaddleOCR PP-OCRv4 detector and recognizer run on-device through onnxruntime-web. It reads iron numbers and wedge lofts from the sole of a club and offers them as a tap-to-accept suggestion.
- **Physics** (`sim.js`): per-club speed, smash factor, launch and spin, then ball flight with drag, spin lift and spin decay, with a speed knob for per-player calibration.
- **Wind and air** (`sim.js`, `index.html`): wind speed and direction, temperature and altitude sliders. Drag and lift act on the ball's speed through the air, so a headwind costs carry, a crosswind pushes the ball sideways and thin air flies farther. On a course the wind is fixed to the hole; on the range it is relative to the shot. A wind arrow shows on the range and on the 2D and 3D course views. In offline tests a 15 mph wind moves a 244-yard driver carry to 217 yards into the wind and 260 yards downwind (`node wind_test.js`).
- **Courses** (`courses.js`, `view3d.js`, `holes3d/`): three 9-hole courses (Pine Hollow, Saltmarsh Links, The Templates) rendered in 3D, plus putting.
- **Phone link**: a phone pairs with the game page over WebRTC (PeerJS) and sends forearm motion and camera events.

## Results so far

All numbers come from offline tests, not live hardware.

| Test | Result |
|---|---|
| Strike detection, club passing through the ball zone (29 GolfDB swing clips, 3 mark looks, clean/flicker/shadow) | 29/29 detected, 0 false strikes on practice swings, about 230 ms after impact |
| Strike detection, body staying in the ball zone | 15/29 (all face-on clips found, 0/14 down-the-line), 0 false strikes |
| Detector cost | 0.05 ms per frame median, 0.19 ms worst |
| Club-sole reading on generated engraved soles | 8/24 correct, 0 wrong, about 2 s per image |
| Putting model sanity check (`node check.js`) | make rates 93% / 37% / 8% at short / mid / long range |

Reading club soles from real photos is still weak, which is why it is only a suggestion.

## Run it

Needs only a static server.

```bash
python3 -m http.server 8766
# open http://localhost:8766/index.html
node check.js   # physics and club-reading checks
node wind_test.js   # wind and air-density checks
```

Test pages (open the same way): `strike_test.html` (strike detector), `club_test2.html` (club reader), `real_test.html`, `det_test.html`.

## Not in this repo

- **`golfdb/` (clips and labels)** is left out: GolfDB is research data, used here for private testing only. `strike_test.html` needs it. To rerun that test, get GolfDB (https://github.com/wmcnally/golfdb), convert the clips to H.264 into `golfdb/h264/`, and add `golfdb/labels.json` (id, file, view, club, impact, frames per clip). Everything else works without it.

## Credits and licenses

GolfSim's own code is MIT licensed (see `LICENSE`). The third-party material below keeps its own licenses.

- `models/`: PaddleOCR PP-OCRv4 detector, recognizer and key list (Apache-2.0).
- `realclubs/`: test photos and a clip under CC BY-SA 3.0, CC BY 2.0 and CC BY 4.0. Authors and licenses are in `realclubs/CREDITS.txt`.
- `golfdb/CREDITS.txt`: GolfDB credit.
- Runtime libraries from CDN: onnxruntime-web 1.17.1, PeerJS 1.5.4.

## Tech

Vanilla JavaScript, a hand-written 3D renderer on 2D Canvas, DeviceMotion, WebRTC, ONNX Runtime Web. No build step and no backend.
