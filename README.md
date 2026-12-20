# ALFAAZ — Feelings in Words

ALFAAZ is a responsive, browser-based shayari collection built with HTML, CSS and vanilla JavaScript. It brings together poetry, changing artwork and optional background music in a simple reading experience.

**Live website:** https://erenyeager94.github.io/alfaaz/  
**Repository:** https://github.com/erenyeager94/alfaaz

## Project overview

- Browse a mixed collection of shayari loaded from local JSON and UTF-8 text files.
- Filter by category and search poem text.
- Open a focused, full-screen reader with automatic progression.
- Keep all shayari text white and highlight exactly one randomly selected complete word in dark red (#8B0000). The selected word remains consistent in the card, reader and downloaded poster.
- Display artwork with one shared blur, brightness, saturation, opacity and dark-overlay treatment.
- Download a shayari poster in mobile or laptop dimensions.
- Use the music controls and switch between light and dark themes.

## Features

### Shayari collection

The site combines `data/shayaris.json` with four text collections. Duplicate text is filtered when the data is loaded. The collection is shuffled on page load and displayed in batches, with automatic loading as the visitor scrolls.

### Categories

The interface provides these category filters:

- All
- Love
- Ishq
- Sad
- Dard
- Heart
- Attitude
- Zindagi
- Dosti
- Bewafai
- Motivation
- Intezaar

The JSON data can also contain additional category values. Text-file collections are currently grouped as Love, Attitude, Heart and Sad.

### White text with one dark-red word

Each poem receives one randomly selected complete word (Unicode letters or numbers) when it is first displayed. Every other word remains white (#FFFFFF), and only that selected word is dark red (#8B0000). The selection is reused in the poem card, full-screen reader and downloaded poster during the current page visit. A fresh page visit can select a different word. The source poem, punctuation and line breaks are not rewritten.

### Artwork and background rendering

The home artwork, shayari cards and full-screen reader use the same shared visual settings:

- Blur: 3px
- Brightness: 0.72
- Saturation: 0.92
- Opacity: 1
- Shared black gradient overlay: 22% at the top, 32% in the middle and 46% at the bottom

The downloaded poster reads the same CSS filter and gradient values. Artwork remains different for different shayaris; the home artwork changes independently. Hero and card images use contain sizing, and the reader uses a contain background so the complete artwork is shown without distortion or unnecessary cropping. Unused space is filled with a dark backing color.

### Main hero

The home hero keeps the exact heading:

> Some feelings are  
> better in words.

It retains the ALFAAZ identity, featured artwork and collection link, with responsive spacing for desktop, tablet and mobile.

### Reader

- Full-screen shayari view.
- Typing-style text reveal.
- Automatic progression (15-second interval).
- Previous/next navigation by swipe or keyboard where supported by the existing interface.
- Reader pause/play control.
- Copy-link and share actions when supported by the browser.

### Download posters

Use the three-dot menu on a shayari card or in the reader and choose **Download**. Enter:

- `mobile` for a 1080 × 1920 PNG.
- `laptop` for a 1920 × 1080 PNG.

The poster uses the same one-word dark-red highlight and shared artwork treatment as the website. The canvas fits the complete background image without cropping, preserves the image ratio, and retains explicit poem line breaks.

### Music

The header includes previous, play/pause, random and next controls. Music uses the selected MP3 files in `songs/`. A browser may require the visitor to press Play once before audio can start. The player can choose another track when the current track ends. Opening a shayari also requests a random track; changing shayari switches tracks while music is already playing.

### Other interface features

- Responsive desktop, tablet and mobile layouts.
- Light/dark theme toggle (theme preference is stored in browser local storage).
- Search field and category filters.
- Copy and share links for individual shayari.
- Rotating home artwork.
- Reader visual-effects canvas.

## Technologies

- HTML5
- CSS3 (responsive layout, custom properties and media queries)
- Vanilla JavaScript (ES6+)
- JSON and UTF-8 text files for shayari data
- HTML Canvas for PNG poster export
- HTML Audio for background music
- GitHub Pages for static hosting
- A root-level issue-publishing workflow file is included as a template (not active until placed under `.github/workflows/`)

No frontend framework or package installation is required.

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

The repository currently includes 49 JPG artwork files and 10 selected MP3 tracks. Keep the filenames and folder names unchanged unless the paths in `app.js` are updated as well.

## Run locally

Because the site loads JSON and text files with `fetch()`, open it through a local web server rather than opening `index.html` directly with `file://`.

### Option 1: Python

1. Install Python if it is not already installed.
2. Open PowerShell or Command Prompt in the project folder.
3. Run:

   ```powershell
   py -m http.server 5500
   ```

4. Open http://localhost:5500 in your browser.

### Option 2: VS Code Live Server

1. Open the project folder in VS Code.
2. Start the folder with the Live Server extension.
3. Open the local URL shown by the extension.

## Add or edit shayari

- Add entries to `data/shayaris.json`, or add text to one of the four `.txt` collections.
- Keep text files encoded as UTF-8.
- Text-file entries should use the existing `!!!` ending convention so the parser can identify poem boundaries.
- Preserve the JSON structure and use a category value that matches the category filters when appropriate.
- Commit and push the changed data file to publish the update.

## Deployment with GitHub Pages

1. Push the project to the `main` branch of the GitHub repository.
2. Open **Settings → Pages** in the repository.
3. Select **Deploy from a branch**.
4. Choose branch `main` and folder `/ (root)`.
5. Save and wait for the Pages deployment to complete.
6. Visit https://erenyeager94.github.io/alfaaz/.

The repository contains `publish.yml` at the project root as an issue-publishing workflow template. GitHub Actions only discovers workflow files inside `.github/workflows/`, so this root-level file does **not** run automatically in its current location. To enable that optional flow, move it into `.github/workflows/`, then review the workflow logic and repository Actions permissions before using it.

## Credits and usage notes

- ALFAAZ's interface and code are maintained in this repository.
- Poetry, photographs and music may belong to their respective authors or rights holders. This repository does not include a complete attribution manifest; verify permissions and add appropriate credits before redistributing media or reusing third-party work.
- If you contribute, keep existing data and media files intact and test both the collection and reader before publishing.

---

Made for words that are easier to feel than to say.
