# Kinora · Codex evidence pack

[Live studio](https://deepeshbaid.github.io/kinora/) · [Runnable release](https://github.com/deepeshbaid/kinora/releases/latest) · [History](https://github.com/deepeshbaid/kinora/commits/main/) · [Automated checks](https://github.com/deepeshbaid/kinora/actions/workflows/check.yml)

## What Codex did

The trainer release used Codex (GPT-6 based). The earlier development record does not identify the exact model for each earlier step. Codex inspected the project, researched open resources, edited files, ran Node and Playwright in PowerShell, reviewed browser screenshots, committed changes, configured GitHub Pages and prepared the release. The app runs MediaPipe Pose Landmarker Lite for frame analysis and uses a separate template matcher for the movement game. No hosted LLM is needed at runtime.

## Understand
People can watch a movement but may have difficulty interpreting which joints bend, how a second movement differs, and how a camera viewpoint can change an apparent angle. After testing gaze-driven interaction on a different concept, the project owner emphasized immediately understandable controls. Existing 3D viewers and anatomy libraries made an overlay alone a weak differentiator.

## Plan
One interactive movement should be visible on first load. Use open motion capture where available and clearly distinguish authored poses. Compare the same joint through time. Show camera projection error against known geometry. Include a blind identification challenge and an optional local clip analysis. No login, paid service or webcam requirement. Test using geometry fixtures, motion samples, generated clips and browser checks.

## Build
Codex implemented a local browser app using JavaScript, WebGL, Three.js, HTML Canvas, MediaPipe and esbuild. The model and data are embedded in a standalone HTML release. No paid APIs or accounts are required. Web research informed the choice of anatomy assets and motion sources. The trainer revision replaced wrist and ankle traces following user feedback. It added the purpose of each section, a guided comparison, a teaching script and three pause points for every movement. The trainer can plan and run a session on a shared display.

- Converted CMU Acclaim recordings to segment orientations and retargeted seven actions to a common anatomy model. Designed 23 illustrative actions separately, including 13 additions in [8928a09](https://github.com/deepeshbaid/kinora/commit/8928a09). The simplified model retains 634 source structure identifiers and supports GPU-based surface selection.
- Built angle traces, shared normalized playback, projected geometry and a dynamic time warping classifier. It compares eight-angle sequences from different trials by the same group of subjects. Development samples were visible during implementation.
- Used the local pose model for a preloaded demo, optional single-person videos, and a seven-view benchmark. The classifier is a separate nearest-neighbour model. No fine-tuning was performed.

## Test
On 13 December 2026, npm run check passed locally with Node 26 and desktop Chrome. All eleven unit groups passed in the 1.1 update. They cover joint angle conventions, attachment and segment lengths over 101 samples per action, the camera experiment, eight classifier queries, mesh index coverage, coaching coverage, push-up wrist height and plan bounds. The classifier matched all eight chosen development clips, a small same-library check. It is not an accuracy estimate for new people.

Playwright opened the built HTML offline. It verified all thumbnails, anatomical selection, layer switching, playback, search, chart selection, paired motion, changing projection at fixed 3D geometry, real model inference, CSV download and row count, five quiz rounds, sample pose inference, generated WebM upload and seeking, invalid input and horizontal fit at 320, 375, 768, 960 and 1280 px. The WebM fixture was rendered locally from the squat using WebCodecs and WebM muxing. No patient data, personal footage or human trials.

[Session tests](tests/browser.js) also cover the guide shortcut, cue checkpoints, persistent edits including optional kg and custom text, reordering, text export, logging sets, rest controls, undo, completion and the starter workout. The first checkpoint test read a stale frame and now waits for the browser to repaint before checking.

## Review

[Trainer view](docs/trainer.png) and [paired movement](docs/compare.png) show two release screens. A narrow phone preview revealed a measurement label under the zoom control. The renderer now reserves space for the controls.

Manual screenshot review included the motion grid, sprint cycle, mobile and desktop layouts, muscle highlighting and the benchmark. Corrected limb rotations, sprint foot trajectories, CSV line endings and unclear-side messaging. Verified app startup and the intro animation at the local server. Additional measurements are synthetic only. At maximum squat depth the rig angle was 115.7 degrees. The projected angle varied from 115.7 to 8.4 degrees. The mean gap between the AI estimate and the projected angle was 18.9 degrees over this particular set of seven renders. This is a teaching example, not clinical validation.

### Push-up revision

The earlier height test missed about 19 cm of horizontal wrist travel. A review of side and front renders also showed upturned fingers. Version 1.0.1 fixes the hand positions, adds a pivot through the forefoot and solves the arm positions from the plank geometry. The regression test samples 101 points per rep, checking hand and toe positions, shoulder travel, alignment, symmetry and the return path. The demo uses an authored range of motion. These checks only verify animation geometry.

### Version 1.1 · Movement review and installable studio

Reviewed all 30 demonstrations in multi-frame contact sheets, including a frontal view. Checked the [ACE movement library](https://www.acefitness.org/resources/everyone/exercise-library/) and [Warrior II reference](https://www.yogajournal.com/poses/warrior-ii-pose/). The check found 236 mm of foot travel in the original squat, a raised front foot in Warrior II, and a calf raise highlighting a nearly static knee. The revision anchors support feet, solves wide stances from ankle targets, rolls the calf raise over the forefoot and adds an ankle readout. Sports demonstration checkpoints now show the airborne phase of the broad jump and the overhead phases of the serve and bowling action. Recorded clips remain in-place illustrations with horizontal travel removed.

Tests check 101 samples per movement, five joint readings on each side, segment lengths, attachment and targeted support constraints. Playwright opens all 30 entries and checks their coaching controls. After changing the squat position, the seven-view synthetic benchmark measured all seven views locally, with a mean AI-to-projected gap of 21.5° on this run. The earlier value above describes the previous render. The visible difference illustrates how image placement can affect a pixel-based estimate.

[Hosted tests](tests/site.js) check Chromium installability, offline navigation, cached AI inference and consent controls. Clarity is replaced with a mock tag during automated testing. The project’s analytics dashboard and physical phone installation are outside those tests.

### Version 1.2 · Live form check

The [checker](https://deepeshbaid.github.io/kinora/?form=squat) uses the selected movement as a reference. [Form logic](src/form.js) projects a sequence of 41 reference poses into the requested side or front view. The measured main angle locates a matching pose for the two other comparisons. The tracker smooths estimates, checks for an initial position and scores range when the movement pauses or reverses. Returning to the start finishes a rep. An adjustable main target changes the expected range. Tolerances are design choices, with no claim of clinical validity.

[Camera controls](src/camera.js) request video on demand and use [MediaPipe Pose Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker/web_js) in video mode. The live page skips Clarity and adds a local resource policy. A module-scoped fetch guard in the build restricts MediaPipe requests to embedded resources, including when the detector closes. The app obtains model files from its own origin or the offline package.

[Unit tests](tests/form.test.js) exercise all 14 reference cycles, short and held reps, custom goals, missing observations, framing and side selection. [Playwright](tests/browser.js) runs the real pose model on a synthetic canvas stream, checks denied and late camera access, verifies track shutdown and rejects network requests in the offline build. [Hosted checks](tests/site.js) include direct offline navigation and analytics isolation after opt-in. These tests do not measure accuracy on human participants or physical phone performance.

### Version 1.3 · A plan for today

[Plan my day](https://deepeshbaid.github.io/kinora/?plan) answers a different question from the manual session editor. What can I do today given my mood, time and goals? The planner opens with a one-hour example. Its Hindi and English samples work without hardware permission.

[Speech input](src/voice.js) requests local recognition and offers an explicit language pack installation. [Planning](src/plan.js) uses inverse-frequency weighted character trigrams and three nearest examples to infer pace. A separate rules layer handles time, body areas, sports and some exclusions. The scheduler interleaves selected areas, distributes rounding across rests and checks the time budget. It uses no remote language model. The classifier has a small authored vocabulary. No medical or speech accuracy claims are made.

[The runner](src/runner.js) uses one interval clock across the 3D studio and form checker. A mid-set break preserves remaining time. Review caught a shuffle bug that could drop a movement and an interval limit that rejected longer easy sessions. [Planner tests](tests/plan.test.js) cover duration totals, moods, languages, constraints, sport selection and shuffle. [Browser tests](tests/day.js) simulate the local speech interface, denial and cancellation, then verify scheduling, extra rest, 3D steps, form check return and completion. [Hosted tests](tests/site.js) check privacy isolation and offline access. The browser offered downloadable Hindi and English packs here. The speech tests use synthetic transcripts, with no participant audio.

### Version 1.3.1 · Edge and microphone controls

On the installed Edge build, the browser exposed the speech interface but reported all three requested local languages unavailable. [Voice controls](src/voice.js) now use a preinstalled local engine or load the [Vosk worker and language pack](assets/VOICE.md) on demand. Recognition stays local. Users control Pause, Resume, Stop and Discard. The old 25-second listening limit and first-phrase submission were removed. Creating the workout now requires an explicit action.

In Edge, a synthetic English audio stream produced an editable request for a 45-minute cricket session. Hindi mode stayed open beyond 25 seconds with a synthetic microphone. [Speech tests](tests/speech.js) exercise both models, track shutdown, offline access and hiding the page. [Planner tests](tests/day.js) cover a simulated browser recognizer ending between phrases, restoring previous text, and reviewing results. No participant audio was used. Recognition accuracy for individual speakers remains unverified.

### Version 1.3.2 · Plan on Stop

Tapping **Stop** now builds the workout after the final speech result arrives. This also works from a paused session. The transcript stays editable. Starting the workout remains a separate choice. [Planner tests](tests/day.js) cover Hindi and English requests, pauses, discarded speech, silence and failed recognition.

### Version 1.4.0 · Form replay

The rep counter could flag a short turn after the person started standing up. The live view now pins the turn while the current joint continues moving. [Rep history](src/reps.js) holds a bounded joint trace and up to two stills per completed rep. [The overlay](src/overlay.js) projects a reference direction around the measured joint. The [camera-free walkthrough](https://deepeshbaid.github.io/kinora/?form=squat&replay) runs the short squat and full squat through the same tracker as the camera. Choose **Overlay rep 2** for a comparison synchronized at the turn.

[Geometry and history tests](tests/replay.test.js) cover short and full reps for all 14 exercises, reflected views, custom goals, interruptions, secondary gaps, long holds and eviction. [Browser checks](tests/replay.js) use a generated squat video through the real pose model, check the still opt-out and stream release, exercise scrubbing and overlays, and download PNGs at phone and desktop layouts. The camera input was synthetic. These tests do not establish tracking accuracy on people or suitability of an angle for a particular athlete.

## Document

[README](README.md) includes a one-minute walkthrough, local setup, asset sources and model limitations. [AGENTS.md](AGENTS.md) records the privacy, attribution and test constraints. The in-app guide includes interactive navigation and bundled third-party notices.

## Ship

The public [studio](https://deepeshbaid.github.io/kinora/) and offline HTML use the same code. The hosted version loads model assets on demand. The initial public deployment was checked in Chrome with the built-in sample. The three model/runtime requests succeeded and the browser produced 2D angle estimates next to the rig values. No real participant footage was used.

## Automate

[GitHub Actions](.github/workflows/check.yml) installs pinned dependencies and Chromium, runs the suite, saves the offline file and deploys the site after successful main checks. The [first deployment](https://github.com/deepeshbaid/kinora/actions/runs/49121112660) passed. The competition form remains with the project owner.
