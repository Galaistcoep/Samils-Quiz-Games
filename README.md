# Samil's Quiz Games

Eine 100 % lokale Desktop-Quizshow-App mit **Moderator-Steuerpult** und **Publikums-Fenster** (Zwei-Fenster-Modus für TV, Beamer oder Discord-Screenshare), lokaler **SQLite**-Datenbank sowie Multimedia-Unterstützung (Bilder, Audio & Video) und teilbaren **`.sqz`-Quizpaketen**.

## Enthaltene Spielmodi

1. **Jeopardy** — Kategorien × Punkte-Board mit Bild-, Audio- und Video-Hinweisen, Stehlen bei falschen Antworten und Bonus-Feldern.
2. **Höher oder Tiefer (Einordnen)** — Freistehende Optionen auf einer beschrifteten Skala relativ zwischen bereits platzierten Elementen einordnen, inklusive animierter Wert-Auflösung.
3. **Der Dümmste fliegt** — Schnelle Fragerunde der Reihe nach (*Richtig / Falsch*), Runden-Bilanz der falschen Antworten und Abstimmung am Rundenende mit Lebensverlust bis zum letzten Überlebenden.

## Tech-Stack

- **Desktop & Packaging:** Electron 35 + `electron-vite` + `electron-builder` (Windows `.exe` & macOS `.dmg`)
- **UI & Animationen:** React 19 + TypeScript + Tailwind CSS v4 + Motion + Zustand
- **Lokale Datenbank:** Eingebettetes `node:sqlite` (`DatabaseSync`) + Zod-Validierung
- **Multimedia & Sharing:** Eigenes `media://`-Protokoll mit HTTP-206-Byte-Range-Streaming + gestreamtes `.sqz`-ZIP-Archiv (`archiver` / `yauzl`)

## Entwicklung starten

```bash
npm install
npm run dev
```

## Tests & Build

```bash
npm run typecheck
npm test
npm run build
```

## Installer erstellen

- **Windows (`.exe` Installer & Portable):**
  ```bash
  npm run dist:win
  ```
- **macOS (`.dmg`):** Automatisch über GitHub Actions ([`.github/workflows/release.yml`](.github/workflows/release.yml)) bei Tag-Push (`v1.0.0`) oder manuell per *Run workflow*.
