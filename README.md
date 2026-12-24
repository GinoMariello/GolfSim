# GolfSim

**Play: https://ginomariello.github.io/GolfSim/** · [Printable setup card](docs/setup-card.pdf)

**A free golf simulator that runs in a browser. No ball, no launch monitor, no app install.**

Aim a phone at a velvet swing-path mat from a tripod or straight overhead. The camera tracks the clubhead and reads the lasting mark to simulate a shot. The forearm sensor is optional. It targets Safari on iPhone, iPad and Mac.

> Status: working prototype. The game, physics and courses run. The camera pipeline is tested on real swing footage with a simulated mat, and has **not yet been tested live on a real mat** (see [ROADMAP.md](ROADMAP.md)).

## Show the shot on a TV

Tap **Show on TV** on the course view. The TV gets only the 3D view and the shot numbers; the controls stay on the phone or computer.

- **Cast to a TV** (Chrome on a computer): sends the view to a Chromecast, Google TV or a TV with Google Cast built in, using the browser's Presentation API.
- **TV with a web browser**: open this page on the TV, choose **More options**, **This is the TV** and type the code. The TV draws the 3D itself, so older TVs may be too slow or not open the page.
- **Any other TV**: turn on screen mirroring, then choose **Open TV view** for a screen without controls.

The playing device sends small updates, not video, for the first two (`tv.js`).

## Phone remote, undo and pop-ups

- **Use a phone as the remote** shows a QR code for a second phone. It picks clubs, aims, putts, moves to the next hole and undoes a shot (`remote.js`).
- **Undo shot** takes back the last stroke, putt or range ball, including its saved distance and speed. It works until the next hole, and not once a finished round or a new game best has been saved.
- The bottom of the view says when the ball is set, then how far it carried. The TV shows the same.

`undo_test.js` checks undo and the pop-ups in a browser.

## Overhead camera setup

1. Secure the phone straight down, clear of the entire swing. Use the 16 × 12 inch velvet surface with the long axis pointing at the target. Light the pad evenly. Frame roughly 8 feet along the swing, including the approach and follow-through.
2. Choose **Play on this phone**. For a separate display, choose **Use a computer screen** on both devices, then scan the computer's QR code with the phone or type its letters. Allow camera access over HTTPS or localhost.
3. With the pad clean and club out of view, tap the midpoints of the two 12-inch ends, rear first and target second. Tap the intended ball spot. Confirm the outline matches the mat. Recalibrate if the phone moves. Select the club on the range screen.
4. Put a ball on its spot, step back and wait for **Ready. Ball set**, then swing. No tape is needed: the tracker follows dark heads and bare steel ones. Any floor should work. Steel over white or very pale floors is read least often. If speeds are missed there, add light, lay a darker towel along the swing path, or a 1-inch square of hot-pink tape on top of the head away from the striking face. Brush away the mark and set the next ball. Use Reset mat on a clean pad if lighting changes.
5. Use a foam or plastic ball indoors. Set the spot on the empty pad before placing one. The ball leaving counts as a hit even without a mark; a swing without a ball counts only if the club's speed can be read or it is timed by a sensor. Speeds more than 35% above a club's usual one are treated as misreadings. Ball speed, launch, spin, carry and roll are model estimates for a regular golf ball. The camera cannot distinguish a clean ball strike from a brush of the mat or measure actual foam-ball flight.

The experimental tracker prefers three forward-moving clubhead positions crossing the ball line with video timestamps. At sparse cadence it can accept two consecutive observations on opposite sides of the ball if the independent mat stripe agrees within six degrees. These estimates are labeled moderate confidence. It estimates planar speed around impact. Camera tilt, head height, blur and low frame rates can introduce error. The app requests up to 240 fps and displays delivered fps. A 30 fps stream often misses fast swings. When the club is only a faint smear, its speed is read from how far the smear moves each frame (`node clubblur_test.js`). A hit with no readable smear still counts: it uses the golfer's last measured speed for that club, or their usual speed if there is none, and says so on screen. Dim rooms cause this, because each frame is exposed for so long that the club smears away. A ball that sits still on the spot arms the app, and the ball vanishing in an instant counts as a hit even if the club leaves no mark. A hand or foot covers the mat for longer, so placing a ball or stepping on the mat is ignored (`node hitwatch_test.js`). If the mat slides, the app finds it again by its printed lines before reading the mark (`node slide_test.js`). Standard camera mode retains the earlier club-average fallback. Run `node overhead_test.js` for synthetic optical checks. Physical phone and mat accuracy is unverified.

## Angled tripod

Choose **Angled tripod · four corners** under Camera position on the camera device.
Use the rear 1× camera across the mat from the golfer, aiming down. Keep all legs,
the arm and the phone clear of the complete swing. Frame all four outer corners of
the 16 × 12 inch rectangle. Tap either corner at the end away from the target,
then the other rear corner. Follow that long side to the target end, tap the last
corner, then tap the ball spot on the clean mat. Check that the yellow outline
matches the edges and the arrow points toward the target. Restart calibration if
the phone shifts or the outline is wrong.

The perspective transform corrects positions on the plane of the mat. Clubhead
height, lens distortion, inaccurate corner taps and vibration can still bias speed.
Use a higher, less oblique angle where practical. Run `node angled_test.js` for
projection, tap order and invalid calibration checks.

## Continuous Wi-Fi mode

Open the same HTTPS deployment on the computer and phone. Pair using the four-letter code.
The phone needs camera permission, a foreground tab and internet access for PeerJS signaling.
The standalone HTTP server below is for desktop development. A LAN HTTP address does not
give Safari a secure camera context. No voice controls, Shortcuts or per-shot uploads are needed.

The phone processes camera frames locally, requesting 240 fps. Where supported, a track
processor reads timestamped frames independently of the display. Otherwise the video
preview drives analysis. Watch the **processed** rate on the range. It may be substantially
lower than 240. Enable **Share a small live preview** before pairing to also send a
320-pixel-wide JPEG approximately twice a second. Otherwise only telemetry and shot data
are sent. Disconnect stops capture. Keep the tab active and disable auto-lock during play
if screen wake lock is unavailable. Brush the mat clean between shots and wait for Ready.

For saved videos, select an original real-time 240 fps recording under **More options → Saved
240 fps video** before starting the camera. Calibrate on the clean first frame,
then press **Analyze recording**. GolfSim plays locally at ⅛ speed and uses media timestamps,
not playback time. Leave at least three seconds between swings and show the cleared mat.
Clips with insufficient observed 240 fps cadence near contact are refused. A converted
slow-motion timeline, dropped frames or unsupported HEVC playback can prevent a reading.
The cadence check cannot authenticate footage or detect synthetic duplicated frames.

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
 tripod scan ─► tape, saved view or stamp recognition ─► three matching reads ─► club suggestion
```

- **Strike detection** (`strikedet.js`): finds the lasting color change next to the ball spot while rejecting shadows, exposure flicker, passing clubs and practice swings. Pure JS, about 0.05 ms per frame on 160x120 video, so it runs live on a phone.
- **Club reading** uses the calibrated camera scanner in `club-scan.js`. It matches colored tags, compares saved images and checks isolated upright stamp shapes against system fonts. The separate standard camera path uses `clubreader.js` with Tesseract. The PaddleOCR files are for experiments.
- **Physics** (`sim.js`): per-club speed, smash factor, launch and spin, then ball flight with drag, spin lift and spin decay, with a speed knob for per-player calibration.
- **Wind and air** (`sim.js`, `index.html`): wind speed and direction, temperature and altitude sliders. Drag and lift act on the ball's speed through the air, so a headwind costs carry, a crosswind pushes the ball sideways and thin air flies farther. On a course the wind is fixed to the hole; on the range it is relative to the shot. A wind arrow shows on the range and on the 2D and 3D course views. In offline tests a 15 mph wind moves a 211-yard driver carry to 197 yards into the wind and 217 yards downwind (`node wind_test.js`).
- **Courses** (`courses.js`, `view3d.js`, `holes3d/`): ten 18-hole courses, playable as 18 holes, front 9 or back 9, rendered in 3D, plus putting: Pine Hollow, Saltmarsh Links, The Templates, The Short Loop (all par 3s, the easiest start), Copper Mesa (desert), Cloudline Ridge (mountains), Blackwater Bend (water), Coral Cay (tropical island), Ember Woods (fall color) and Frostpine (snow).
- **Settings** (`index.html`, `view3d.js`): golfer and wind, opening view, shot camera and speed, aim line, 3D graphics on High, Medium or Low for slower phones, and sound volume. Everything but the golfer is kept per device.
- **Driving range** (`index.html`, `courses.js`): target greens from 50 to 250 yards in 2D and 3D, with free practice and aim at a target.
- **Mini games** (`games.js`): 10-Shot Challenge, Long Drive, Climb the Ladder, Shrinking Circle and Jackpot, for one to four players taking turns.
- **Players and saves** (`saves.js`): signing in is just picking a name; there is no password or server. Rounds in progress, finished scores, measured range distances and golfer settings stay in the browser on that device. A backup file moves them to another device. Demo swings are never saved to a player's record.
- **How to play** (`tutorial.js`): a six-step guide that opens for each new player and lets them practice tapping the mat corners.
- **Phone link**: a phone pairs with the game page over WebRTC (PeerJS) and sends forearm motion and camera events.

## Results so far

All numbers come from offline tests, not live hardware.

| Test | Result |
|---|---|
| Strike detection, club passing through the ball zone (29 GolfDB swing clips, 3 mark looks, clean/flicker/shadow) | 261/261 simulated marks detected, 0/87 false strikes, median delays 300–433 ms |
| Strike detection, body staying in the ball zone | 1/261 simulated marks detected, 1/87 false strikes |
| Detector cost | 0.070 ms per frame median, 0.383 ms worst |
| Earlier club-sole experiment on generated engraved soles | 8/24 correct, 0 wrong, about 2 s per image |
| Putting (`node check.js`) | one tap finishes the hole: 1 putt inside 3 feet, 1 or 2 up to 20 feet, 2 or 3 beyond; more likely the higher number the further out |

Reading club soles from real photos is still weak, which is why it is only a suggestion.

## Run it

Needs only a static server.

```bash
python3 -m http.server 8766
# open http://localhost:8766/index.html
node saves_test.js   # players, saved rounds and shots, backups
node games_test.js   # rules, turns and endings of the mini games
node check3d.js   # terrain and scenery of every hole
node check.js   # (about 2 minutes; `node check.js 0/4` to `3/4` run it in parallel parts) physics, 120 scoring rounds, putting and club-reading checks
node wind_test.js   # wind and air-density checks
node floor_test.js    # untaped steel over ten floors at 60 fps, judged by the worst one
node silver_test.js   # untaped steel clubheads: reflections, shaft, blur, ball, shadow and floor color
node shot_test.js   # strike sensitivity (evaluate it in a fresh browser tab with the app loaded to check shot handling)
```

Evaluate `players_test.js` and `multiplayer_test.js` in a fresh browser tab with the app loaded to check sign-in, saves, range games and full rounds.

Test pages (open the same way): `strike_test.html` (strike detector), `club_test2.html` (club reader), `real_test.html`, `det_test.html`.

## Publish

The live site is the `gh-pages` branch: `index.html`, the scripts it loads, `holes3d/`, `textures/`, `icons/` and `manifest.webmanifest`. Copy those over and push.

## Not in this repo

- **MultiSense per-swing results** (`multisense_data.js`, `multisense_results.csv`) are derived from study recordings and stay local. The scripts regenerate them.

- **`golfdb/` (clips and labels)** is left out: GolfDB is research data, used here for private testing only. `strike_test.html` needs it. To rerun that test, get GolfDB (https://github.com/wmcnally/golfdb), convert the clips to H.264 into `golfdb/h264/`, and add `golfdb/labels.json` (id, file, view, club, impact, frames per clip). Everything else works without it.

## Credits and licenses

GolfSim's own code is MIT licensed (see `LICENSE`). The third-party material below keeps its own licenses.

- `models/`: PaddleOCR PP-OCRv4 detector, recognizer and key list (Apache-2.0).
- `realclubs/`: test photos and a clip under CC BY-SA 3.0, CC BY 2.0 and CC BY 4.0. Authors and licenses are in `realclubs/CREDITS.txt`.
- `golfdb/CREDITS.txt`: GolfDB credit.
- `vendor/`: three.js, ez-tree, PeerJS, the QR library and fonts, served from this site. Versions and licenses are in `vendor/CREDITS.txt`.
- Still from a CDN, only for reading a club's number: onnxruntime-web 1.17.1, Tesseract.js 5.1.1.

## Tech

Vanilla JavaScript, a hand-written 3D renderer on 2D Canvas, DeviceMotion, WebRTC, ONNX Runtime Web. No build step and no backend.

## Mat camera replay

Open [swing_replay.html](swing_replay.html) directly in a browser to watch a swing, or run
`node swing_replay.js` for all cases. The command exits nonzero for missed strikes,
unrecognized practice swings, duplicate strikes or errors outside the displayed limits.
These are diagnostic limits chosen for this test, not certified accuracy specifications.

The synthetic camera renders the impact area at 160 × 120 pixels over a one-metre width,
with one frame per millisecond around contact and 30 ms between frames elsewhere.
Each frame includes textured turf, moving shade, a club, a ball and, on contact, a lasting
mat stripe. This models a driver brushing a reactive mat. A teed drive that leaves no
mark may be invisible to the production detector.

Only RGBA pixels and capture timestamps reach the reader. It tracks a dark clubhead
against green turf, uses StrikeDet and Sim.analyzeMark for contact and direction,
then Sim.launch and Sim.fly for a driver in still air on level ground. The speed tracker
is experimental and specific to this calibrated high-speed view. The live app still uses
the phone sensor or a club average. The replay bypasses device pairing and club recognition.

Trackman publishes driver averages for [club speed](https://www.trackman.com/blog/what-is-club-speed),
[ball speed](https://www.trackman.com/blog/what-is-ball-speed) and
[carry](https://www.trackman.com/blog/what-is-carry). The LPGA and PGA presets use
these as external benchmarks. They are population averages, not measured results for
these synthetic swings. Total distance, offline distance and apex are predictions only.

Run `node replay_check.js` for additional swing speeds, practice swings and flight geometry checks.
The lift curve uses the rising portion of the measured quadratic in
[Lyu et al., Figure 4](https://doi.org/10.3390/proceedings2060238), capped at its peak.

With the private GolfDB files installed, serve the repo locally and open
`strike_test.html?raw` to check for spurious mat strikes on original videos.
The test found motion in 26 of 29 clips and no mat strikes. These broadcast views
have no reactive mat or measured carry. Use `strike_test.html?overlay` for the
separate experiment with simulated mat marks and real foreground movement.
Persistent body occlusion remains a failure case. The reader now rejects frozen videos.

## MultiSenseGolf validation

Open [the local report](multisense_report.html) after running these steps in the repository.
Python 3 with OpenCV, curl and Node are required. The download uses about 10 GB.

```sh
python3 multisense_download.py
python3 multisense_replay.py
python3 multisense_score.py
```

The downloader reads the ZIP directories from [Harvard Dataverse](https://doi.org/10.7910/DVN/LCCLLW)
and verifies each front-view RGB recording using the ZIP size and CRC. It skips depth,
wearable and first-person streams. The [study](https://doi.org/10.1038/s41597-026-08648-4)
used a standard 7-iron. The fixed 30 fps cameras face the player. They do not provide
the overhead reactive-mat setup GolfSim expects.

The decoder feeds every frame in order, resized to 160 × 120 RGBA, to a Node worker.
The worker receives pixels and frame rate only. It uses StrikeDet, Sim.analyzeMark,
Sim.launch and Sim.fly, with the app's default centered ball spot, 35 px radius,
zero target angle, 7-iron average speed fallback, and calm, sea-level 70°F environment.
The harness mirrors the single-camera range logic outside the UI. No phone sensor,
manual ball placement, OCR, annotated impact timing or synthesized mat mark is supplied.
Cached predictions include video and code hashes. No distance is assigned to a missed shot.

Only the scoring step opens the annotation CSV. It joins by participant and swing,
keeps clips with missing measurements, and computes signed error as prediction minus
reference. The separate flight-only check passes measured ball speed, vertical and
horizontal launch angles and the spin vector to Sim.fly. It assumes positive sidespin
curves right. Reference distances never enter the model. The CSV retains raw converted
measurements, including flagged totals above 1,000 yd. The report gives total-distance
error with and without those outliers. Launch angles outside ±90° cannot be used as
flight inputs. Missing lateral magnitudes are left blank.

### Tripod rehearsal and fullscreen play

Open Course (it opens in 3D; the 2D button shows the map), then select Fullscreen or press F. Escape returns to the regular layout. Club selection, aim, putting and hole advancement stay available in the expanded view.

Serve this folder locally with `python3 -m http.server 8771 --bind 127.0.0.1` and open http://127.0.0.1:8771/tripod_test.html in Chrome. Add `?modes=clean,silver` to run only some conditions. The harness feeds synthetic frames and timestamps through the camera workflow. The expected speed and direction are used only for rendering and scoring. Inspect the summary or use `window.results` for individual trials. A mark without a speed is an unscored reading.

The frame rates are simulated input rates. These tests do not establish actual iPhone capture throughput, real mat contrast, Wi-Fi reliability, or carry accuracy. Use bright, even lighting, check the paired frame rate and tap the four corners precisely.

### Tripod setup and impact review

1. Pair the phone with the range code. Keep the camera tab open. Select **Angled tripod**, place the clean mat in even light, and check the framing and processed frame rate.
2. Choose **Find green mat**. If the outline follows the mat, tap the middle of the short edge away from the target and then the ball spot. If it misses, restart calibration and tap the four corners manually. A green floor, similar colors, shadows, or a clipped edge can prevent detection.
3. Look for **Aligned to mat edges**. GolfSim fits each side from the camera pixels and intersects adjacent sides to refine the four corners. If it shows **Manual corners only**, check the outline and retap with the edges unobstructed. The ball spot stays where you tapped. Check the target arrow. Brush the pad clean after each shot. Low confidence readings with missing speed or conflicting directions are withheld. Moderate readings are counted. Confidence describes tracking quality and does not measure carry accuracy.
4. View the latest cropped impact replay on the camera device. Enable preview and replay sharing on the phone to see it on the range computer. The cyan line joins measured club positions. Zero is the estimated time the club crossed the ball line.
5. If disconnected, wait for the linked message before swinging. Retrying keeps the same room code and camera setup. Offline shots are not queued. If the computer opens a different room, reload the phone and join that new code.

The local tripod test covers 468 trials, including 36 that use automatic corner detection, 108 extra diagonal-shade, practice-under-shadow and shadow-only trials, and 36 rotated-mat trials with imprecise taps. The CSV records unscored cases too. Reference speed for a mark-only trial is a scenario parameter, since no club is rendered. A replay frame count indicates that frames were generated. It does not measure device playback performance.


### Scorekeeping checks

Each recorded shot adds one stroke plus any water or out-of-bounds penalty. Completed holes ignore further shots and putts. The scorecard shows each completed hole relative to par, with E for even.

Run `node check.js` for 20 seeded nine-hole rounds per course on flat ground and another 20 per course on modeled terrain. The test checks each shot against its pre-drop endpoint, checks when each hole ends, and verifies that a completed hole stays unchanged. The score ranges apply to the mean for each course and terrain combination. Individual rounds can fall outside those ranges.

### Shared-screen multiplayer

Choose Course → Players, select two to four golfers, enter names and choose Start new round. Everyone shares the camera and the course screen. Each player has a separate ball, lie and score. The next golfer takes over after the shot animation. Use Next during the animation to skip ahead. Wait for the new player's name before swinging. Rejected readings do not advance play.

The scorecard totals completed holes. After everyone finishes, advance to the next tee. The final hole shows the lowest total or all tied winners. Changing course, starting another round or reloading clears the match. This is local play on one computer.

For a browser regression check, evaluate the local multiplayer_test.js in a fresh test tab after the course scripts load. It plays two-, three- and four-player rounds using simulated camera messages, applies the real game physics, and compares scorecard totals with the shot and penalty history.

### Swing replay

After a tracked shot, select **Swing replay** on the camera device. To watch on the paired computer, select **Share full camera swing replays with the range** on the phone before connecting. Sharing the live preview alone sends the cropped impact replay, without the longer full-frame replay.

**Camera** shows up to 1.8 seconds before the estimated crossing and about 0.8 seconds after it. This view samples up to about 20 frames per second, scaled to 480 pixels on the longest side. **Impact** shows the higher-rate clubhead strip with the tracked path. Use the timeline, frame buttons, speed selector and **At impact** to inspect contact. The closest frame can be a few milliseconds either side of zero.

The last six tracked swings are held in tab memory. Refreshing clears them. The camera framing determines how much of the golfer is visible. Demo shots and putts without footage do not create a video.

### Scanning a club with a tripod

Calibrate the live camera first. Use **Scan club** on the range or camera device. Hold the number upright in the center box, clear the club when prompted and wait for the camera to rearm. Three matching reads are required. A stamp suggestion always needs confirmation. A bare 4 means 4 Iron and 4H means 4 Hybrid. The new 4 Iron launch profile is an estimate between nearby clubs.

On the camera device, expand **My clubs**. Choose a club, frame a distinctive marking and save up to three views. Present it again at a similar angle and scale. The browser stores normalized image features locally. **Forget club** deletes that entry. The bag belongs to that browser, so golfers sharing the phone share its references and color assignments.

For hands-free identification, enable **Watch saved views & tape** on the camera. Present a saved view in the guide until confirmed. No tape is required. Check suggestions before enabling **Auto-select verified tape or saved views** on the range. Optionally assign a unique tape color to each of up to six clubs. Keep pink reserved for clubhead speed. Test the colors under your lighting before playing. Course suggestions use modeled carry, lie, elevation and conditions, independently of camera identification.

### Club photo tests

Serve locally and open `club_photo_test.html`. The eight real images are credited in `realclubs/CREDITS.txt`. See `club_photo_results.csv` for individual results. The reader made no selections from the unaligned camera centers. All three manually framed stamps were read correctly, up from one. Two reference photos were used for enrollment. Four other views of those irons and two unrelated wedge photos were withheld, and none matched. Four translated and relit variations of the enrollment images matched. These repeat-view checks are not additional independent photos. The small set was used during development and cannot establish general accuracy. Static photo tests measure individual reads, not three distinct live frames.

Run `club_scan_test.js` in a fresh test tab with GolfSim loaded to exercise synthetic tape colors, conflicting observations, persistence and deletion. Real iPhone lighting and physical tape are unverified.

### Tape-free benchmark

The offline trainer in `train_club_glyphs.py` uses generated font shapes, noise and distortions. The browser receives only image pixels for stamp reading. Library matching compares the current view with a user-enrolled bag. It never uses expected results. Model weights are shipped in `club-glyphs.js`.

The 60 GolfRoots product photos and manual framing coordinates are listed in `club_benchmark.json`. The first 24 were development images. On the remaining 36, neither version read an unaligned center. On ten manually aligned stamps the previous reader got two correct and declined eight. The new reader got two correct, one wrong and declined seven. Keep stamp confirmation enabled. For saved-view tests we enrolled six images at a time and rotated each by ±7 and ±12 degrees. Correct matches rose from 20 to 130 of 144 with no wrong matches. These are transformations of enrollment images. They do not measure recognition from other camera angles or lighting.

To reproduce, serve this directory locally. In the ignored directory `.club-eval`, store the manifest photos as zero-based IDs with a .jpg suffix, resized to fit 950 × 950 and saved at JPEG quality 95. Use the previous Pages commit eae5796 version of club-scan.js as old.js with its top-level ClubScan renamed OldScan. Open `club_benchmark.html` for the test split and append `?dev` for development. The guide coordinates give center and top-to-bottom vector in a 300 × 450 rendering with the first 75 rows omitted. See `club_benchmark_results.csv` for all predictions including abstentions. Only the app and model are published.

### Unfamiliar clubs without enrollment

Use **Scan club** and present the sole upright, with only its number inside the guide. The reader tries multiple thresholds, local contrast and light paint on dark finishes. A lone vertical stroke is ambiguous, so use the selector for a driver marked only with 1. Confirm the suggestion before play.

For the fresh comparison, 156 additional GolfRoots images of 4–9 irons were kept out of training and development. The unadjusted center of each image produced no read in either version. On 48 manually positioned and rotated stamp crops the f1e629d reader returned 18 correct and 30 abstentions. The updated reader returned 27 correct and 21 abstentions. Neither produced a wrong suggestion. The previous set of 25 aligned crops improved from 10 correct and one wrong to 12 correct and zero wrong. No library entries or tape tags were used. These are single-photo results and do not test three live frames.

To repeat, serve this directory with the previous setup, using f1e629d club-scan.js renamed to .club-eval/prior.js with its top-level ClubScan renamed OldScan. Download the photo URLs from unfamiliar.json as .club-eval/new<ID>.jpg with the same resize settings as above. Open unfamiliar.html for fresh photos or unfamiliar.html?dev for the earlier set. Save the JSON from the page log on one line per file. Run python3 score_unfamiliar.py EARLIER_LOG FRESH_LOG to regenerate unfamiliar_results.csv. The scoring script checks coverage and reports correct, wrong and abstained counts.

### Off-center club stamps

Show one complete marking inside the scan guide, roughly upright. The fallback tries multiple orientations of an isolated silhouette. Keep the sole close and confirm suggestions.

The fresh set in `tilted.json` contains 108 additional GolfRoots photos. Neither reader identified any untouched center crop. We manually marked the location and orientation of 91 visible stamps before testing. Each was rendered twice per condition with equal and opposite rotations and translations. At 15 degrees and 43 horizontal / 15 vertical pixels of offset on a 360 × 234 frame, correct reads went from 41 to 47 of 182 and wrong reads from one to three. At 30 degrees and offsets of 87 and 29 pixels, correct reads went from one to 32 and wrong reads from zero to three. These are transformed views of the same photos. On the earlier 48 aligned stamps the new version retained 27 correct and added one wrong suggestion.

For reproduction, use the previous photo setup with baseline commit 109f77b renamed OldScan in .club-eval/previous17.js and the new images saved as .club-eval/tilt<ID>.jpg. Save the single-line JSON logs from tilted.html, tilted.html?mild and tilted.html?dev in order. Pass those three file paths to score_tilted.py to regenerate tilted_results.csv. The dev comparison uses the previous 156 photos. No image labels, framing coordinates or test files ship with the app.

### Shaded sole recognition

The second local classifier considers the brightness pattern around an isolated stamp in addition to the existing character outlines. It supports 4 through 9 irons, with a separate rejection class. The original reader handles other markings. A stamp suggestion still requires confirmation. Club identification never uses swing distance, the selected club or a test label.

Run `train_sole.py` with the earlier three photo sets prepared as described above to produce `sole-model.js`. Training draws 24,000 augmented examples from 164 annotated markings and 160 background photos. The training script uses only the club_benchmark, unfamiliar and tilted manifests. Earlier evaluation sets now serve as training data, so their scores cannot measure generalization for this classifier.

For independent testing, download the URLs in `independent.json` as .club-eval/fresh<ID>.jpg with the same resize settings. Use the 9cd5616 club-scan.js as .club-eval/previous18.js with its top-level ClubScan renamed OldScan. Save the page logs from independent.html and independent.html?mild, then pass them in that order to score_independent.py. Both readers receive identical frames. Framing annotations are used only to render the inputs. No test photo, guide or manifest is needed by the live site.

The 108 fresh listings had no matching product URLs or identical JPEGs in the training set. The first pass is recorded in independent_first_run.csv. It got 197 correct and 33 wrong on 424 shifted views. After reviewing the aggregate errors we required stronger agreement across scale, angle and inverted contrast. The same set was reused for this decision, so the final results are a development comparison. Neither reader made a suggestion on the 108 untouched center crops in the final run.

| Shift and tilt | Baseline correct / wrong / declined | Updated correct / wrong / declined |
| --- | --- | --- |
| 43 px horizontal, 15 px vertical, 15 degrees | 51 / 9 / 152 | 92 / 13 / 107 |
| 87 px horizontal, 29 px vertical, 30 degrees | 40 / 4 / 168 | 96 / 12 / 104 |

These are 106 marked photos with four transformations per image. Similar club models occur across listings. Neither the four variations nor consecutive live frames are independent observations. Keep the full marking in the box and check every stamp suggestion.
