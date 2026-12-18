# YourSOS — Emergency Help in One Voice

YourSOS is a mobile-first web application that helps a person call for help quickly and share what is happening. It combines a large SOS button, voice activation, real-time location, video and audio recording, and emergency messages to trusted contacts.

The project was built to explore how modern browser APIs can support real safety scenarios without installing a native mobile app.

---

## Why I Built It

In a dangerous situation, opening a phone, finding the right app, and typing a message can take too long. YourSOS reduces this to one action:

- press the SOS button,
- hold a volume button for three seconds,
- or say a chosen code word.

The app then starts recording, collects location data, prepares a message with coordinates, and guides the user through contacting loved ones and emergency services.

The interface is dark, high-contrast, and designed for one-hand use under stress.

---

## Main Features

### Emergency activation
- Large SOS button with a five-second countdown.
- Cancellation by button or by voice.
- Voice activation using a personal code word.
- Volume-button activation (three-second hold) in the desktop phone frame.
- Clear status indicator showing whether the microphone is listening.

### Location
- Real coordinates from the browser Geolocation API.
- Accuracy, last-update time, and refresh control.
- Copy coordinates to the clipboard.
- Open the location in OpenStreetMap.
- Graceful states for permission denied, timeout, and unsupported browsers.

### Evidence recording
- Video and audio recording with the camera and microphone.
- Automatic fallback to video without sound, then audio only, if a device does not support both.
- Recording timer and live preview.
- Maximum recording length of three minutes.
- Recordings are saved locally in IndexedDB and can be played, downloaded, or deleted.

### Emergency communication
- Ready-to-send SOS message with coordinates and a map link.
- Native SMS links (`sms:`) and WhatsApp links (`https://wa.me/`).
- Copy message and system share sheet.
- Call screen with `tel:` links for 112, 102, and 103.
- Text-to-speech auto-message for situations where the user cannot speak.
- Mute, Auto-Msg, and Speaker controls.
- Honest status labels: the app never claims that an SMS was delivered.

### Trusted contacts and medical card
- Add, edit, and remove trusted contacts.
- Store an optional medical card (blood type, allergies, conditions, medications, other notes).
- Emergency service selection: 112, 102, or 103.
- Kid mode: sends messages to parents without calling emergency services.

### Settings and privacy
- Voice activation on/off.
- Custom SOS code word and cancel word.
- SOS button and volume-button controls.
- Recording archive.
- Full data reset.
- No account, no backend, and no analytics. Settings and recordings stay in the browser on the user's device.

---

## Technologies Used

| Area | Technology |
| --- | --- |
| UI framework | React 19 |
| Language | TypeScript |
| Build tool | Vite 6 |
| Styling | Tailwind CSS v4 |
| Animation | Motion for React |
| Icons | Lucide React |
| Local database | IndexedDB |
| Settings storage | localStorage |
| Geolocation | Geolocation API |
| Camera and microphone | MediaDevices API (`getUserMedia`) |
| Recording | MediaRecorder API |
| Speech recognition | Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) |
| Speech output | Speech Synthesis API |
| Sharing | Web Share API, Clipboard API |
| Haptics | Vibration API |

No server, database, or user account is required. The production build is a set of static files.

---

## How the SOS Flow Works

The emergency flow is a small state machine:

```
idle → countdown (5 seconds) → active
```

1. **Idle** — the home screen waits for a button press, a volume-button hold, or the code word.
2. **Countdown** — a five-second window lets the user cancel by button or voice.
3. **Active** — the app starts recording, refreshes location, prepares the SOS message, and opens the emergency communication screens.

After activation:
- the SMS screen shows the message and links for each trusted contact;
- after five seconds the call screen opens (unless kid mode is enabled);
- if the user does not interact for ten seconds, the auto-message is read aloud;
- ending the emergency stops the recording and saves it to the local archive.

---

## Project Structure

```
src/
  App.tsx                  Application state and SOS state machine
  types.ts                 Data models and default settings
  components/
    PhoneFrame.tsx         iPhone-style frame, status bar, side buttons
    WelcomeScreen.tsx      Onboarding: introduction
    VoiceSetupScreen.tsx   Onboarding: voice sample and code word
    ContactsScreen.tsx     Onboarding: emergency services and contacts
    ContactForm.tsx        Contact form with validation
    MedicalScreen.tsx      Medical card form
    HomeScreen.tsx         Main screen with SOS button and tabs
    ContactsTab.tsx        Trusted contacts panel
    SettingsTab.tsx        Settings, medical card, recording archive
    LocationCard.tsx       Live location card
    EmergencyOverlays.tsx  Countdown and active emergency screens
    EvidencePreview.tsx    Full and picture-in-picture recording preview
    RecordingsPanel.tsx    Recording archive with players
    ui.tsx                 Shared Button, Input, Toggle, and Modal components
  hooks/
    useGeolocation.ts      Location watching and refresh
    useVoiceCommands.ts    Continuous speech recognition with restarts
    useEvidenceRecorder.ts Video/audio recording and IndexedDB saving
  lib/
    format.ts              Formatting, speech normalization, SMS and TTS text
    recordingsDb.ts        IndexedDB read/write helpers
    utils.ts               Class-name helper
public/
  manifest.webmanifest     Web app manifest
  icon.svg                 Application icon
```

---

## Running the Project Locally

Requirements: Node.js 18 or newer.

```bash
npm install
npm run dev      # development server at http://localhost:3000
npm run build    # production build in dist/
npm run preview  # preview the production build
npm run lint     # TypeScript type check
```

The project builds successfully with `npm run build` and passes `npm run lint`.

---

## Deployment

The application is a static site and can be deployed to any static hosting provider.

For Render:

1. Create a new **Static Site**.
2. Connect the GitHub repository.
3. Set **Build Command** to `npm install && npm run build`.
4. Set **Publish Directory** to `dist`.
5. Deploy. HTTPS is provided automatically.

HTTPS is required because browsers only allow camera, microphone, and geolocation access in a secure context. Local development on `localhost` is also treated as secure.

---

## Browser Support

| Feature | Chrome / Edge | Safari | Firefox |
| --- | --- | --- | --- |
| Geolocation | Yes | Yes | Yes |
| Camera and microphone | Yes | Yes | Yes |
| MediaRecorder | Yes | Yes (iOS 14.3+) | Yes |
| Speech recognition | Yes | Yes | No |
| Speech synthesis | Yes | Yes | Yes |

If speech recognition is unavailable, voice commands are disabled and the rest of the app continues to work.

---

## Important Limitations

- SMS, WhatsApp, and phone calls use native links. The app cannot confirm delivery or start a call without the user's action.
- The automatic call screen appears after the message screen, but the user must press the call button.
- Physical volume buttons on a real phone are not available to web pages. The volume buttons in the desktop iPhone frame simulate this interaction.
- Speech recognition in Chromium browsers may use the browser vendor's online service and requires an internet connection.
- Recordings are stored only in the browser's IndexedDB. Clearing site data or using private browsing removes them.
- Each recording is limited to three minutes.
- The app is not a replacement for official emergency services or professional medical advice.

---

## What This Project Demonstrates

- Designing a complete multi-screen application with React and TypeScript.
- Managing asynchronous device permissions and failure states.
- Building a clear state machine for a time-critical workflow.
- Working with camera, microphone, geolocation, speech, clipboard, and sharing APIs.
- Storing binary data locally with IndexedDB.
- Creating a responsive interface that works as a framed desktop demo and as a full-screen mobile app.
- Writing accessible controls with labels, keyboard support, and reduced-motion support.
- Keeping user data on the device by default.

---

## License

This project is intended for educational and portfolio use. Emergency features should be tested carefully and responsibly.
