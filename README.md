# Studenty

A persistent, native Wayland desktop workspace for students built by VoidWorks Interactive.

## Features

- **Local Persistent Notebook**: Organize subjects and notes with attached images saved locally on disk (`userData/studenty-data/`).
- **Study Cards / Flashcards**: Create subject study decks and review cards in an interactive study mode, saved locally across restarts.
- **Upper-Right Settings & Student Portals**: Switch anytime between **Microsoft Teams**, **Google Classroom**, **Canvas**, **Moodle**, or add your own **Custom Portal / Website** (name + URL) permanently.
- **Right-Side Slide-Over Student Portal Panel**: Resizable split/slide-over web panel with persistent login sessions, camera/microphone permissions for video/audio calls, screen sharing (PipeWire on Wayland), and file chooser support for assignment uploads.
- **Native Wayland & Flatpak Support**: Uses Electron Ozone Wayland (`--ozone-platform-hint=auto`) and `WebRTCPipeWireCapturer` without forcing legacy X11/XWayland modes.

## Running Locally

```bash
npm install
npm start
```

Windows and macOS builds coming soon!
