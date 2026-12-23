# ALFAAZ — Feelings in Words

ALFAAZ is a responsive shayari collection built with HTML, CSS and vanilla JavaScript. It combines poetry, full-cover artwork, a focused reader, downloadable posters and optional background music.

**Live website:** https://erenyeager94.github.io/alfaaz/  
**Repository:** https://github.com/erenyeager94/alfaaz

## Features

- Browse shayari loaded from local JSON and UTF-8 text files.
- Search poem text and filter by category.
- Full-screen reader with typing animation, swipe/keyboard navigation and pause/play.
- Start a random 25–30-second auto-change countdown only after the complete poem has appeared.
- Highlight 3–7 complete words in dark red per shayari; all remaining poem words stay pure white.
- Reuse the same random highlights across cards, reader and downloaded posters for each poem during a page visit.
- Full-cover responsive artwork with shared filters and overlay.
- Download 1080 × 1920 mobile and 1920 × 1080 desktop PNG posters with a loading state, image/font readiness checks and failure recovery.
- Download the current reader shayari as a 25–30-second animated portrait video with the matching artwork, snow effect, word highlights and currently playing music.
- Random music rotation without repeats until every available track has played, with a fresh shuffled song for each reader shayari.
- Light/dark theme, copy/share, rotating artwork and reader visual effects.

## Shayari collection and categories

The collection combines `data/shayaris.json` with four text collections: `love.txt`, `attitude.txt`, `heart.txt` and `sad.txt`. Duplicate text is filtered when data loads. The collection is shuffled on page load and displayed in batches, with automatic loading as the visitor scrolls.

Category filters: All, Love, Ishq, Sad, Dard, Heart, Attitude, Zindagi, Dosti, Bewafai, Motivation and Intezaar. JSON data may also contain additional category values.

## Shayari text colors and highlighting

Only two colors are used for shayari words:

- Normal words: pure white (`#FFFFFF`).
- Highlighted words: dark red (`#8B0000`).

Each poem receives 3–7 randomly selected complete words, limited by the number of words in very short poems. The selection is assigned once to the poem object and reused in its card, reader and poster during the current page visit. Punctuation and source text are not changed. Highlights are distributed word-by-word, not across entire lines.

## Full-cover artwork

The hero artwork, shayari cards and reader use the same settings:

- Blur: 3px
- Brightness: 0.72
- Saturation: 0.92
- Opacity: 1
- Black overlay: 28% top, 38% middle and 52% bottom

Images use cover sizing and responsive positioning. Their aspect ratio is preserved; they fill the available area without stretching, with cropping only where required by the container's aspect ratio. A dark backing color prevents bright empty gaps.

The poster renderer uses the same filter and overlay values and cover-fits the source image to the poster canvas. It waits for the image load event before drawing. If the image cannot load, an error is shown rather than silently exporting a black poster.

## Main hero

The home hero keeps the exact heading:

> Some feelings are  
> better in words.

The featured artwork rotates independently and the layout adapts to desktop, tablet and mobile screens.

## Reader and automatic progression

- The first reader poem begins typing immediately when opened.
- The random 25–30-second countdown begins only after the complete poem is visible.
- Each next poem starts a fresh countdown only after its typing animation finishes.
- Previous/next buttons, swipe and supported keyboard navigation remain available.
- Manual navigation resets the countdown for the newly displayed poem.
- Pause/play pauses and resumes typing and countdown without leaving duplicate timers.
- Shared poem links can open the matching reader entry.

## Download posters

Choose **Download** from the three-dot menu on a card or in the reader:

- `mobile`: 1080 × 1920 PNG.
- `laptop`: 1920 × 1080 PNG.

Posters use the same assigned 3–7 dark-red word highlights, white remaining text, image filters and black overlay as the website. The background is cover-fitted without distortion and explicit poem line breaks are retained.

## Download animated video

Open a shayari in the full-screen reader and choose **Download Video** from its three-dot menu. ALFAAZ records a 25–30-second portrait video with the current poem, reader artwork, animated snow, existing word highlights and audio captured from the playing background track. The poem and reader timer are held during recording. The browser must support Canvas capture, audio-element capture and MediaRecorder; current desktop and Android Chromium browsers are the most reliable. Browsers that cannot capture both video and audio show an explanatory message instead of creating a silent file.

## Music

Only the existing selected MP3 tracks are used:

`song (3).mp3`, `song (5).mp3`, `song (6).mp3`, `song (9).mp3`, `song (12).mp3`, `song (13).mp3`, `song (14).mp3`, `song (15).mp3`, `song (26).mp3`, and `song (28).mp3`.

Random playback selects only tracks not yet played in the current cycle. The played-track list and last selected track are stored in browser local storage so a refresh does not unnecessarily restart the cycle. When all selected tracks have played, a new cycle begins and avoids choosing the previous cycle's last track first when alternatives exist. Browser autoplay restrictions may require pressing Play once.

The player retains previous, play/pause, random and next controls, volume settings and automatic progression when a song ends.

## Download safety and timer behavior

When a download starts, the reader countdown and typing animation are paused and the current poem is locked against navigation until poster generation finishes. The poster waits for its background image and required font to load, then creates a PNG and triggers the browser download. The Download control shows a temporary **Downloading...** state and blocks duplicate requests. On success or failure, the control is restored; if the reader was playing before the request, the countdown resumes with a fresh 15-second interval (after any unfinished typing completes). If the reader was already paused, it stays paused. Cancelling the size prompt also restores the original state.

## Other interface features

- Responsive desktop, tablet and mobile layouts.
- Light/dark theme preference stored in browser local storage.
- Search and category filters.
- Copy and share links for individual shayari.
- Rotating home artwork.
- Reader visual-effects canvas.

## Technologies

HTML5, CSS3, vanilla JavaScript, JSON, UTF-8 text files, HTML Canvas, HTML Audio and GitHub Pages. No frontend framework or package installation is required.

## Project structure

```text
alfaaz/
├── index.html
├── style.css
├── app.js
├── README.md
├── publish.yml
├── data/
│   ├── shayaris.json
│   ├── attitude.txt
│   ├── heart.txt
│   ├── love.txt
│   └── sad.txt
├── images/
│   └── img (1).jpg ... img (49).jpg
└── songs/
    └── selected MP3 tracks (10 files)
```

The repository contains 49 JPG artwork files and 10 selected MP3 tracks. Keep the existing filenames and folders unchanged unless their paths in `app.js` are updated too.

## Run locally

Use a local web server because the site loads JSON and text files with `fetch()`.

### Python

1. Open PowerShell or Command Prompt in the project folder.
2. Run:

   ```powershell
   py -m http.server 5500
   ```

3. Open http://localhost:5500.

### VS Code Live Server

Open the project folder in VS Code and start it with the Live Server extension.

## Add or edit shayari

- Add entries to `data/shayaris.json` or one of the four text collections.
- Keep text files encoded as UTF-8 and preserve the existing `!!!` ending convention.
- Preserve the JSON structure and use matching category values where appropriate.
- Commit and push the changed data file to publish it.

## Deployment with GitHub Pages

1. Push the project to the `main` branch.
2. Open **Settings → Pages**.
3. Select **Deploy from a branch**, then choose `main` and folder `/ (root)`.
4. Save and wait for deployment.
5. Visit https://erenyeager94.github.io/alfaaz/.

The root-level `publish.yml` is a template only. GitHub Actions discovers workflows inside `.github/workflows/`, so the root-level file does not run automatically.

## Credits and usage notes

Poetry, photographs and music may belong to their respective authors or rights holders. Verify permissions and add suitable credits before redistributing third-party media.

---

Made for words that are easier to feel than to say.
