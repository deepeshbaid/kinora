# Kinora · Build journal

## Understand
People can watch a movement but may have difficulty interpreting which joints bend, how a second movement differs, and how a camera viewpoint can change an apparent angle. After testing gaze-driven interaction on a different concept, the project owner emphasized immediately understandable controls. Existing 3D viewers and anatomy libraries made an overlay alone a weak differentiator.

## Plan
One interactive movement should be visible on first load. Use open motion capture where available and clearly distinguish authored poses. Compare the same joint through time. Show camera projection error against known geometry. Include a blind identification challenge and an optional local clip analysis. No login, paid service or webcam requirement. Test using geometry fixtures, motion samples, generated clips and browser checks.

## Build
Codex implemented a local browser app using JavaScript, WebGL, Three.js, HTML Canvas, MediaPipe and esbuild. The model and data are embedded in a standalone HTML release. No paid APIs or accounts are required. Web research informed the choice of anatomy assets and motion sources. This record does not infer the Codex model or effort level from outputs.

- Converted CMU Acclaim recordings to segment orientations and retargeted seven actions to a common anatomy model. Designed ten illustrative actions separately. The simplified model retains 634 source structure identifiers and supports GPU-based surface selection.
- Built angle traces, shared normalized playback, projected geometry and a dynamic time warping classifier. It compares eight-angle sequences from different trials by the same group of subjects. Development samples were visible during implementation.
- Used the local pose model for a preloaded demo, optional single-person videos, and a seven-view benchmark. The classifier is a separate nearest-neighbour model. No fine-tuning was performed.

## Test and review
On 13 December 2026, npm run check passed locally with Node 26 and desktop Chrome. All five unit groups passed. They cover joint angle conventions, attachment and segment lengths over 61 samples per action, the camera experiment, eight classifier queries and mesh index coverage. The classifier matched all eight chosen development clips, a small same-library check. It is not an accuracy estimate for new people.

Playwright opened the built HTML offline. It verified all thumbnails, anatomical selection, layer switching, playback, search, chart selection, paired motion, changing projection at fixed 3D geometry, real model inference, CSV download and row count, five quiz rounds, sample pose inference, generated WebM upload and seeking, invalid input and horizontal fit at 320, 375, 768, 960 and 1280 px. The WebM fixture was rendered locally from the squat using WebCodecs and WebM muxing. No patient data, personal footage or human trials.

Manual screenshot review included the motion grid, sprint cycle, mobile and desktop layouts, muscle highlighting and the benchmark. Corrected limb rotations, sprint foot trajectories, CSV line endings and unclear-side messaging. Verified app startup and the intro animation at the local server. Additional measurements are synthetic only. At maximum squat depth the rig angle was 115.7 degrees. The projected angle varied from 115.7 to 8.4 degrees. The mean gap between the AI estimate and the projected angle was 18.9 degrees over this particular set of seven renders. This is a teaching example, not clinical validation.

## Document, ship and automate
README.md documents the tour, setup, rebuild, source terms and limitations. Local release dist/Kinora.html and source archive generated separately. A GitHub Actions workflow is ready for pushes and pull requests. No remote workflow run, publication or competition submission has been made. This is a development log, not a complete competition evidence pack.
