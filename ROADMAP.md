# Roadmap

Where GolfSim stands and what comes next. Ordered by how much each item reduces risk.

## Done

- [x] Physics: per-club launch, spin and ball flight; putting model
- [x] Three 9-hole 3D courses with a hand-written canvas renderer
- [x] Phone pairing over WebRTC with forearm motion
- [x] Strike detector: 29/29 on real swing clips with a simulated mat, 0 false strikes, about 0.05 ms per frame
- [x] Club-sole reader on-device (PaddleOCR via ONNX), shown as a non-binding suggestion

## Next: prove it on real hardware

The biggest unknown is the camera pipeline outside simulation.

- [ ] **Live mat test.** Run `strikedet.js` on a real phone camera over a real color-changing mat. Record false and missed strikes in different lighting.
- [ ] **Mat calibration.** Capture a clean reference, tune the color thresholds per mat and light, and store the result.
- [ ] **Body in view.** Down-the-line clips are 0/14 when the golfer stays on the ball spot. Compare the mark to the frame just before it appears, and wait until the body settles before judging.
- [ ] **Latency.** About 230 ms from impact to strike today. Measure it live and find what can be trimmed.

## Then: make club reading dependable

- [ ] Read the club once when it is held steady, using several frames and a vote
- [ ] Wire `readClubFast` into the game with a saved crop of what it read
- [ ] Split merged text boxes and raise detector recall on real photos (8/24 on generated soles today)
- [ ] Collect a real test set of club photos, with licenses

## Game and product

- [ ] Shot dispersion and miss patterns from real swing data instead of averages
- [x] Wind, temperature and altitude effects
- [ ] More courses, lie effects, practice range and a scoring history
- [ ] Per-player calibration of speed and tempo
- [ ] Install as a home-screen web app (PWA) with offline models
- [ ] Optional ML ball and club tracker, if the mat approach hits a ceiling

## Engineering

- [ ] Automated test run in CI (`check.js` plus a headless detector test)
- [ ] Ship a small public sample clip set so the strike test runs without GolfDB
- [ ] Bundle runtime libraries locally instead of loading from CDNs
- [ ] Short demo video of the live loop
