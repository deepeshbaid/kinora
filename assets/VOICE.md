# Kinora local dictation

[Alpha Cephei Vosk models](https://alphacephei.com/vosk/models) and [vosk-browser](https://github.com/ccoreilly/vosk-browser) are used under Apache License 2.0. The full Apache 2.0 licence is in the bundled notices.

- [Small Indian English 0.4](https://alphacephei.com/vosk/models/vosk-model-small-en-in-0.4.zip) · original archive SHA-256 20663dcac4d5cb783a579c54d98339344a688e4ec6e1b4a4b059fd1235454cc7.
- [Small Hindi 0.22](https://alphacephei.com/vosk/models/vosk-model-small-hi-0.22.zip) · original archive SHA-256 7c50a10866889f0ac21d912c20537a055a597ed09fc1d3e5bcd798f9f0017e48.

Kinora repackaged each ZIP as a gzip-compressed tar with a single model/ root and explicit directory entries. The model weights are unchanged. The browser downloads only the selected pack when needed. The portable build embeds both.

The build adapts the vosk-browser 0.0.8 worker, including the Vosk WebAssembly runtime. Kinora replaces dynamically generated JavaScript with static bindings for its content security policy, passes the archive to the worker in memory, avoids persistent storage of unpacked runtime state, disables audio chunk debug logging and distinguishes the final flush from a normal phrase. See tools/speech-worker.js. AudioWorklet input and controls are in src/local-dictation.js and src/voice.js.
