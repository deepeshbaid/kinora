# Kinora · Movement Studio

[Watch Form replay](https://deepeshbaid.github.io/kinora/?form=squat&replay) · [Open Kinora](https://deepeshbaid.github.io/kinora/) · [Plan my day](https://deepeshbaid.github.io/kinora/?plan) · [Download offline](https://github.com/deepeshbaid/kinora/releases/latest) · [Build journal](EVIDENCE.md)

**Which squat fell short?** Watch two illustrated reps. The first turns at 68° of knee bend, 48° below the model’s target. Tap **Overlay rep 2** to see the difference at the same joint. Drag the chart to compare both movements, then **Save set** for a side-by-side PNG. This demo runs locally without a camera, login or model download.

![Kinora’s Form replay showing a short squat with the other rep overlaid in purple](docs/replay.png)

**“I’m tired. I have 20 minutes for legs and glutes.”** Say it in Hindi or English, type it or tap a sample in [Plan my day](https://deepeshbaid.github.io/kinora/?plan). Review the timed circuit, shuffle it and take it into the 3D studio. You can pause a set for a form check and return to the same interval.

When a client asks how a hip hinge differs from a squat, a trainer can put the two movements side by side, rotate them, freeze the same moment and point to the knees. Then they can use those same demonstrations to run a workout. No camera, account or paid service is required.

![Squat and hip hinge shown at the same point in the animation](docs/compare.png)

## Why Kinora

Try [one squat from two views](https://deepeshbaid.github.io/kinora/#guide). A single 3D model produces two very different projected knee readings. The camera experiment lets a trainer isolate three quantities — the model angle, the angle after projection, and the angle AI estimates from pixels. Kinora can show a client how the numbers diverge before anyone decides to record a video.

[Hevy](https://www.hevyapp.com/features/track-workouts/) documents workout logging, [Kinovea](https://www.kinovea.org/) offers video comparison and measurement, and [Visible Body](https://www.visiblebody.com/practitioners) illustrates 3D muscle actions. Kinora’s distinction is the teaching workflow. Use the same rig and frame for anatomy, comparison and measurement, test the camera effect with known geometry, then bring a demonstration into a workout. This is a design comparison, with no claim of superior measurement accuracy.

## A one-minute demo

1. On the home screen, tap **Watch demo**. In [Form replay](https://deepeshbaid.github.io/kinora/?form=squat&replay), tap **Overlay rep 2 → Play joints**. The purple trace shows the full rep. Tap **Turn** for the annotated still. Switch **Joints only** on to export without the body image.
2. Open [Plan my day](https://deepeshbaid.github.io/kinora/?plan) and tap **Tired · 20 min**. Start the workout, select **Finish early** to move past the warm-up, then **Live form check → Try demo → Back to set**. No microphone or camera needed.
3. Open [Squat vs hip hinge](https://deepeshbaid.github.io/kinora/#squat-vs-hinge). Drag the models to the side. Select **Hip angle** and compare the traces. The numbers describe the illustrated poses and are not targets for a client.
4. Open [Squat](https://deepeshbaid.github.io/kinora/#squat) and select **Show steps → Bottom**. Read the cue and ask the question on the card.
5. Open [Session](https://deepeshbaid.github.io/kinora/#session). In an empty plan, choose **Load example → Run session**. Log a set, pause the rest timer and skip ahead.
6. In **Camera lab**, rotate one frozen squat. The projected angle changes while the model's angle stays fixed. Test the AI on all seven views.

![Trainer view during a squat demonstration](docs/trainer.png)

## Plan my day

Open [the daily planner](https://deepeshbaid.github.io/kinora/?plan). A balanced hour is ready with a five-minute walk, three rounds of eight movements, rest after each interval and a five-minute cool-down. Plans range from 5 to 90 minutes. Preview the workout before starting. The download button saves a text schedule. Your manual Session plan stays separate.

- **Speak or type.** Choose English or हिन्दी and tap **Speak**. Allow microphone access and wait for **Listening**. You can pause between sentences. **Pause** releases the mic and **Resume** continues the draft. **Stop** automatically builds your plan from the full request, including when paused. **Discard** restores your previous text. Use **Plan it** for typed requests or corrections. Leaving the page turns off the microphone. Try “आज मैं थका हूँ, बीस मिनट पैरों की कसरत” or “I feel energetic. I want to play cricket for 45 minutes.”
- **Adjust.** Combine target areas, choose a pace and change the time. Use Shuffle, swap or the order arrows. The planner offers illustrated sports drills. It cannot arrange a match or verify technique.
- **Train.** The clock moves between activity and rest. **Rest 30s** saves the remaining interval. Add 30 seconds or return early. Inspect a step, rotate the demo and switch anatomy layers. On supported movements, **Live form check** pauses the timer for setup. Resume it in the checker or use **Back to set**. Hidden pages pause the workout. Closing or reloading the page ends the session.
- **Privacy.** Kinora uses an installed [on-device speech engine](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API/Using_the_Web_Speech_API) if available. In Edge or another browser without a usable local pack, it loads [Vosk](assets/VOICE.md) on the first tap of **Speak**. Allow about 41 MiB for English or 47 MiB for Hindi, including the shared engine. The site caches the files when storage allows. Both are embedded in the offline ZIP. No audio is sent to a cloud service. Typing, examples and the timer work offline. The planner skips Clarity and keeps requests in memory. Camera analysis requires the pose files on the device.

![Daily planner with a cricket practice circuit](docs/day.png)

A small classifier infers pace from example phrases. Rules select movements from a fixed library and divide the available time into intervals. It can miss symptoms, negations and other constraints. This is a workout planning aid. It cannot assess pain or clear anyone to exercise. A request for legs mentioning hand or wrist pain can show a lower-body example without gripping or hand support. Other detected pain may pause planning. Stop activities that cause pain and seek professional advice when needed. See [NHS hand pain guidance](https://www.nhs.uk/symptoms/hand-pain/pain-in-the-palm-of-the-hand/) and [urgent chest pain guidance](https://www.nhs.uk/symptoms/chest-pain/).

## Live form check

Open [a live squat check](https://deepeshbaid.github.io/kinora/?form=squat). Select **Try demo**, then **Try short rep**. The same movement that teaches the squat supplies the reference for the checker. The demo feeds projected joints into the scoring logic, so it works without a camera or model download.

To try your own movement, choose one of 14 exercises and match the starting pose and camera view. Tap **Start camera** and allow video. Keep the whole movement in view and the camera level. For a single-leg exercise, select the moving side. Change **Adjust your target** to use your own end angle. Changing the goal starts a fresh set.

![Live form check showing the projected knee, hip and torso angles for the illustrated squat](docs/formcheck.png)

The large numbers show estimated angles now. A straight joint has 0° bend. The main target applies at a pause or turn, while two other ranges follow the movement. Green means on track, yellow means up to 12° outside a range and red means a larger gap. Grey means set up or improve the view. The counter includes short reps once you return to the start. The previous rep’s main angle stays visible until the next rep begins.

The colour thresholds are demonstration settings. These are 2D comparisons with the illustration on one side of the body. The checker assumes you selected the right exercise, and cannot confirm safe technique. Never force an angle to match a colour.

### Form replay

- **During a set** the highlighted joint and dashed cyan guide show the estimated direction and reference angle. A small pinned still keeps the turn visible while the live angle changes. The model checks the main target at a pause or turn. Secondary ranges follow the movement.
- **Review set** stops the camera and pauses a running workout interval. Choose a rep to inspect the turn and, when present, the largest secondary gap sustained for at least 150 ms. A flagged rep can still count. Each thumbnail shows its largest retained difference from a target. The threshold for a flag uses the edge of the allowed range.
- **Play joints** or drag the chart to inspect the tracked positions between stills. **Overlay** selects the other same-side rep closest to the main target. The purple diagram is scaled to the selected segment, anchored at its joint and synchronized at the turn. Different timing, camera placement and projection affect the comparison.
- **Save PNG** exports the selected moment. **Save set** exports one highlight per retained rep when two or more are available. Enable **Joints only** to exclude photos from both exports. To keep camera pixels out of the replay entirely, uncheck **Include camera stills** before starting.
- **Clear set**, starting another set, changing the target, side or movement, and closing the checker discard the in-memory history. Downloaded PNGs remain on your device.

## Install on a phone or computer

Open the live HTTPS site and tap **Install app**. Use the installation prompt if available. On iPhone and iPad, use Safari → Share → Add to Home Screen → Open as Web App. On Android, use Chrome → Add to Home screen → Install. On desktop, use Chrome or Edge's install option or Safari’s Add to Dock.

The site saves the studio after the first successful service worker install. Select **Save AI files** to prepare the additional model assets while online. Check the status before going offline. Browsers can reclaim storage. A desktop ZIP remains available through the same dialog. See [Apple’s instructions](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios) and [Chrome’s web app guide](https://support.google.com/chrome/answer/9658361).

## Analytics and local data

The hosted app offers opt-in Microsoft Clarity cookies and session replay. The script is loaded only after acceptance. Advertising storage is denied. The video and plan dialogs, active trainer panel, search field and plan count are marked for masking. Your plan and analytics choice are saved in browser storage when available. Choose **Info → Analytics settings** to turn analytics off. The ZIP contains no analytics tag. MediaPipe analyzes video locally. The hosted live checker opens a separate page that skips Clarity regardless of the saved choice. It requests video only. The last eight completed reps use in-memory joint traces and up to two optional stills per rep. Kinora does not record video, upload images or write them to browser storage. Stopping, leaving or hiding the checker closes the stream. The first camera start needs the model files unless already saved.

## Run the release

Unzip the release and open **Kinora.html** (or **dist/Kinora.html** after building from source) in current desktop Chrome or Edge with WebGL 2 enabled. No installation, camera, password, upload or connection is needed. The release embeds the meshes, movement clips, fonts, pose model and WebAssembly runtime. A computer with hardware acceleration is recommended.

To build from the source repository or the source ZIP, install Node.js 22 or newer and use the following commands in the project folder.

```sh
npm ci
npm run build
npm start
```

Browse to [the local studio](http://127.0.0.1:4185/) or open the built HTML. The repository's root index.html is a build template. Only npm ci needs internet for a normal local build.

## Quick tour

- **Info** explains why Kinora exists and opens each section. The first screen includes an example comparison.
- **Session** stores a workout in this browser when local storage is available. Use **Add to session** or the exercise picker. Change order, sets, reps, optional kg, rest seconds and cues. Save a text sheet to take away. The trainer logs completed sets manually. Only the plan persists after leaving trainer view. Keep personal details out of cues. Load and repetition values are labels, independent of the animation.
- **Explore** has 30 movements across sport, yoga and fitness. Drag to rotate, Shift-drag to pan, scroll to zoom, or use the viewer buttons. Play at a chosen speed. Click a joint dot or an angle, change sides, and scrub the chart. Switch layers to inspect muscles, bones and joints. Click a visible surface to highlight its structure. Use left and right arrows for stepping and Shift with arrows for rotation.
- **Compare** lets you pick two movements with one shared playhead. Both use normalized progress from 0 to 100 percent, so phases are not guaranteed to line up. The curves use the same vertical scale. The time displayed for authored poses is animation time.
- **Camera lab** freezes a squat at adjustable depth. Compare side and front views. Select **Test AI across 7 views** to run local inference and download the table. 90° is a side view and 0° is a front view. The test uses a level camera independent of the interactive camera tilt.
- **Challenge** gives five unlabeled motion clips. A nearest-neighbour classifier uses eight joint angle sequences sampled at 32 positions, dynamic time warping and one separate reference recording per class. A lower distance means a closer template. It does not predict your personal sport.
- **Analyse video** works with the built-in synthetic squat or a short browser-decodable video of one person, up to 30 seconds and 100 MB. Select a frame and the nearer side. The browser estimates three angles using 2D pixel coordinates. Values are hidden when any contributing landmark is absent, offscreen or below 0.6 visibility. The model is loaded locally. Clips stay in browser memory and object URLs are released when the dialog closes.

## Accuracy boundaries

This is an educational prototype. Seven library movements are retargeted from recorded motion. The sprint, cricket bowling, tennis serve and yoga and fitness exercises are authored illustrations. Select the source label for the active movement. The rig has 15 main segments and 634 drawable structures, some internal or occluded. It approximates soft tissue, wrist and finger posture, shoulder girdle motion and floor contact. It removes travel and assumes a common body size. Equipment is omitted. No forces, muscle activation, injury risk or clinical outcomes are measured.

The ankle reading is the angle at the ankle between the upward shin and the forward axis of the foot. Bend uses the angle between consecutive segment directions with a straight line at 0°. Hip and shoulder values use the same-side trunk as a reference. The drawn arc is a flat projection. Explore and Compare display the 3D value. Camera lab distinguishes rig geometry, the projected angle and the estimate made by MediaPipe from pixels. All three can differ. Tests on synthetic data do not establish accuracy on real people.

## Verification and asset preparation

Run `npm run check` to build, run Node tests and verify the packaged offline app using Playwright with Chrome. Set BROWSER_CHANNEL to chromium after installing Playwright Chromium if Chrome is unavailable. The workflow in .github/workflows/check.yml checks changes, packages the offline app and deploys dist/site to GitHub Pages on successful main builds. The hosted page fetches three same-origin model/runtime files only when using AI. See [EVIDENCE.md](EVIDENCE.md) for scope and limitations.

Prepared data is committed. For optional regeneration, `npm run capture` downloads ASF/AMC files from Carnegie Mellon with curl, `npm run mesh` simplifies and rigs the anatomy mesh, and `node tools/preview.js 30` renders the thumbnails with a local Chrome installation. Run the build again after changing assets.

## Credits

The [push-up demo](https://deepeshbaid.github.io/kinora/#pushup) uses fixed hand and toe positions and a two-segment arm calculation. See the [ACE push-up reference](https://www.acefitness.org/resources/everyone/exercise-library/41/push-up/) for the movement pattern. The demo angles are specific to the rig.

Exercise names and broad categories were checked against the [ACE exercise library](https://www.acefitness.org/resources/everyone/exercise-library/experience/beginner/). Kinora’s authored movements and coaching scripts are independent illustrations.

- [Écorché by Charleeh](https://github.com/Charleeh/ecorche) from BodyParts3D © The Database Center for Life Science and Z-Anatomy by Gauthier Kervyn. The original mesh, simplified and rigged geometry, anatomical renders including thumbnails, and tests/squat.webm are under [CC BY-SA 4.0](assets/CC-BY-SA-4.0.txt). See [attribution](assets/ATTRIBUTION.md). Kinora added geometry simplification, bindings, motion, highlighting and new shading.
- The data used in this project was obtained from [mocap.cs.cmu.edu](https://mocap.cs.cmu.edu/). The database was created with funding from NSF EIA-0196217. Trials 07, 09, 10 and 124 are sampled at 30 Hz and converted to orientations by tools/capture.js.
- [Google MediaPipe Pose Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker) uses the [Lite float16 v1 model](https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task). The build includes third-party notices, Three.js, Lucide and Plus Jakarta Sans. See Info → View sources and licences in the viewer.
