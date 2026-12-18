# TuneURL streaming radio proof of concept

Owner: Jaap Dekkinga

This repository is the proof of concept for TuneURL on web radio. A listener plays a station's stream in the browser. When a trigger sound plays on air, the player recognizes the turl that follows it and asks the listener if they want to open its link.

The repository holds three things. Only the first is the SDK.

| Part | What it is | Where |
| --- | --- | --- |
| **TuneURL web SDK** | The reusable detection code: plays the stream, finds the trigger sound, fingerprints the audio after it, asks the match server which turl it is, and reports listener interactions | [`src/main/webapp/js/tuneurl-sdk.js`](src/main/webapp/js/tuneurl-sdk.js) |
| **Demo integration** | An example web player built on the SDK: station picker, play button and the Yes / No pop-up. A station replaces this with its own player and branding | [`src/main/webapp/WEB-INF/views/audio_streams_test.jsp`](src/main/webapp/WEB-INF/views/audio_streams_test.jsp) and [`src/main/webapp/js/demo-player.js`](src/main/webapp/js/demo-player.js) |
| **Backend** | The Java API server that serves the demo page and extracts fingerprints, plus the C++ fingerprint module it calls | [`src/main/java/`](src/main/java/com/tuneurl/webrtc/util) and [`jni/`](jni) |

> This is a working proof of concept, not a finished product. The SDK and the demo are still classic browser scripts that share global variables, and some settings are hard-coded for TuneURL's test stations (see [What is still hard-coded](#what-is-still-hard-coded)).

## How the parts work together

```text
Station stream (HTTPS, CORS allowed)
        |
        v
+-----------------------------  browser  ------------------------------+
|  demo-player.js (demo)             tuneurl-sdk.js (SDK)              |
|  - station picker, play button ->  - AudioStreamPlayer plays stream  |
|  - startCanvas() starts the SDK    - findTriggerSound() finds trigger|
|  - Yes / No pop-up, 7 s timeout <- - activeAudioTags.liveTags        |
+----------------------------------------------------------------------+
        |                                    |
        | POST /dev/v3/extractfingerprint    | search-fingerprint, interests
        v                                    v
  Java API server (this repo)          TuneURL match and reporting APIs (AWS)
  + jni/ fingerprint module
```

1. The demo page calls `startCanvas()`. It loads the trigger sound with the SDK's `initTriggerAudio()` and starts `AudioStreamPlayer` on the chosen stream.
2. The SDK's `ContinuousCaller` runs two loops: `generateDataEntries()` cuts the played audio into 1.5-second pieces, and `findTriggerSound()` compares each piece with the trigger sound.
3. After a trigger, the SDK sends the audio that follows to `POST /dev/v3/extractfingerprint` on the Java server, then asks the TuneURL match server (`search-fingerprint`) which turl it is. A match goes into `activeAudioTags.liveTags`.
4. Every 100 ms the demo's `showPopupByAudioStream()` checks `liveTags` and shows the pop-up. Yes opens the link in a new tab. The SDK's `reportUserInteraction()` reports heard, interested or uninterested.

## The SDK: `tuneurl-sdk.js`

What a station integration uses:

| Name | What it does |
| --- | --- |
| `initTriggerAudio(url)` | Loads and prepares the trigger sound |
| `new AudioStreamPlayer(url, audioStream_load)` | Plays a stream and passes the decoded audio to the SDK |
| `new ContinuousCaller()` | Runs `generateDataEntries()` and `findTriggerSound()` in a loop |
| `activeAudioTags.liveTags` | The turls found so far, each with its play position |
| `reportUserInteraction(id, type)` | Reports `heard`, `interested` or `uninterested` |

The page must define `updatePocTitle(totalPlayTimeMs)`, which the player calls while it plays. Load `tuneurl-sdk.js` before any page script that uses it.

The trigger detection settings (`NCC_THRESHOLD`, `SPECTRAL_THRESHOLD`, `SCORE_TO_MATCH`, `MATCH_VOTES_REQUIRED`) are at the top of the "enhanced trigger detection" section.

## The demo integration: `audio_streams_test.jsp` and `demo-player.js`

- **`audio_streams_test.jsp`**: the page served at `/`. It holds the station dropdown, the logo, the play button, the pop-up markup and the animated background. It loads `tuneurl-sdk.js`, then `demo-player.js`.
- **`demo-player.js`**: `startCanvas()` and `getStreamURL()` (station picker), the play and pause button, the spinner, the login token, and the pop-up logic (`showPopupByAudioStream()`, `activateChannelModal()`, `executeChannelModal()`).

To try another stream, open the page with `?streamUrl=<https stream URL>`. Add `?V=2` to send version 2 fingerprints.

## What is still hard-coded

All in `tuneurl-sdk.js`:

- `base_host`: the Java API server, `https://streaming.tuneurl-demo.com`
- The trigger sound URLs: `ttns_triggersound_url` and `LIBRETIME_TRIGGERSOUND_AUDIO_URL`
- The match server: `https://pnz3vadc52.execute-api.us-east-2.amazonaws.com/dev/search-fingerprint`
- The interests (reporting) endpoint: `https://65neejq3c9.execute-api.us-east-2.amazonaws.com/interests`
- The default stream: `LOAD_FROM_THIS_URL`

Next step for the pilot: move these into one settings object that the page passes to the SDK.

## Repository map

| Path | What it holds |
| --- | --- |
| `src/main/webapp/js/tuneurl-sdk.js` | **SDK** |
| `src/main/webapp/js/demo-player.js` | **Demo**: player logic |
| `src/main/webapp/WEB-INF/views/audio_streams_test.jsp` | **Demo**: the page |
| `src/main/webapp/assets/`, `css/` | **Demo**: logos, background, styles |
| `src/main/webapp/audio/` | Trigger sounds and a sample stream recording |
| `src/main/webapp/v3/`, `js/swagger-*` | Swagger UI and the API definition (`v3/v3tuneurlpoc.json`) |
| `src/main/java/com/tuneurl/webrtc/util/` | **Backend**: Java Spring Boot API server (controllers, services, database models) |
| `jni/` | **Backend**: C++ fingerprint module (`fingerprintexec`) and its `Makefile` |
| `script/`, `audio/` | Shell scripts the server runs from `/home/ubuntu/audio/`; `script/` is the copy the setup uses |
| `db/` | MySQL schema, seed data and setup screenshots |
| `setup-builder/`, `setup.sh`, `build.sh`, `run.sh`, `kill.sh`, `refresh.sh` | Server install, build, start and stop scripts |
| `lib/` | The `authsdk` JAR the server depends on |
| `tuneurl/.m2/` | Maven cache mounted by `docker-compose.yml` |
| `docs/` | Architecture PDF, [server setup](docs/server-setup.md), [notes on the matching code](docs/OneSecondAudioStreamController.md) |

## Run it

The full Ubuntu install (Java 8, Maven, MySQL, ffmpeg, the fingerprint module) is in [docs/server-setup.md](docs/server-setup.md). After setup:

```bash
./run.sh     # builds target/webrtc.util-1.1.1.jar if needed and starts the server on port 8281
./kill.sh    # stops it
```

Open `http://localhost:8281/` for the demo player and `/v3/swagger` for the Swagger UI.

## Deploy

On a push to `main` that changes a `.jsp` or `.js` file, [`.github/workflows/deploy-hetzner.yml`](.github/workflows/deploy-hetzner.yml) copies the tracked JSP and JS files to the Hetzner server and restarts the app. Java changes are not deployed by this workflow.

## More

- [TuneURL POC architecture (PDF)](docs/TuneUrl-POC-architecture-latest.pdf)
- [How the matching code works (2024 notes)](docs/OneSecondAudioStreamController.md)
