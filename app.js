
"use strict";

const $ = id => document.getElementById(id);

/* SETTINGS */

const PAGE_SIZE = 12;
const AUTO_TIME = 7000;
const IMAGE_COUNT = 49;

const IMAGES = Array.from(
  { length: IMAGE_COUNT },
  (_, i) => `images/img%20(${i + 1}).jpg`
);

const SONGS = [
  "songs/song1.mp3",
  "songs/song2.mp3",
  "songs/song3.mp3"
];

const FILES = [
  { key: "attitude", path: "data/attitude.txt" },
  { key: "love", path: "data/love.txt" },
  { key: "heart", path: "data/heart.txt" },
  { key: "sad", path: "data/sad.txt" },
  { key: "classic", path: "data/shayaris.json" }
];

const QUOTES = [
  "Har alfaaz mein ek kahani...",
  "Kuch yaadein kabhi purani nahi hoti...",
  "Dil ki baatein lafzon mein...",
  "Kuch ehsaas sirf mehsoos hote hain...",
  "Every word holds a feeling..."
];

/* STATE */

let all = [];
let filtered = [];
let shown = PAGE_SIZE;

let currentIndex = 0;
let currentImage = "";

let imageHistory = [];
let previousImage = "";

let autoTimer = null;
let progressTimer = null;
let quoteTimer = null;

let holding = false;
let holdStart = 0;

let touchX = 0;
let touchY = 0;
let lastTap = 0;

let songIndex = 0;
let musicStarted = false;

let toastTimer = null;

/* HELPERS */

function shuffle(array) {
  const result = [...array];

  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
}

function randomImage() {
  let available = IMAGES.filter(
    image => image !== previousImage
  );

  if (!available.length) available = [...IMAGES];

  const image = available[
    Math.floor(Math.random() * available.length)
  ];

  previousImage = image;
  return image;
}

function toast(message) {
  const element = $("toast");

  element.textContent = message;
  element.classList.add("show");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    element.classList.remove("show");
  }, 1800);
}

/* SHAYARI PARSER */

function parseShayari(text) {
  const output = [];
  let buffer = [];

  // !!! and ......!!! both remain untouched.
  const ending = /(?:!{3,}|[.…]{2,}!{2,})\s*$/;

  const lines = text
    .replace(/[\u200b-\u200d\ufeff]/g, "")
    .split(/\r?\n/);

  for (const raw of lines) {
    const line = raw.trim();

    if (!line) continue;

    if (
      !/[\u0900-\u097F]/.test(line) &&
      /shayari|messages collection/i.test(line)
    ) continue;

    buffer.push(line);

    if (ending.test(line)) {
      output.push(buffer.join("\n"));
      buffer = [];
    }
  }

  if (buffer.length) {
    output.push(buffer.join("\n"));
  }

  return output.filter(Boolean);
}

/* AJAX DATA LOADING */

async function loadData() {
  $("feed").innerHTML =
    '<div class="loading">Loading your collection...</div>';

  const requests = FILES.map(async file => {
    try {
      const response = await fetch(
        file.path + "?v=" + Date.now()
      );

      if (!response.ok) {
        throw new Error(file.path + " not found");
      }

      if (file.path.endsWith(".json")) {
        const data = await response.json();

        return data.map(item => ({
          poem: item.poem,
          author: item.author || "",
          category: file.key
        })).filter(item => item.poem);

      }

      const text = await response.text();

      return parseShayari(text).map(poem => ({
        poem,
        author: "",
        category: file.key
      }));

    } catch (error) {
      console.error(error);
      return [];
    }
  });

  const results = await Promise.all(requests);

  const seen = new Set();

  all = shuffle(results.flat().filter(item => {
    const key = item.poem.replace(/\s+/g, "");

    if (seen.has(key)) return false;

    seen.add(key);
    return true;
  }));

  filterData();
}

/* FILTERING */

function filterData() {
  const category = $("categorySelect").value;
  const query = $("searchInput").value.trim().toLowerCase();

  filtered = all.filter(item => {
    const categoryMatch =
      category === "all" || item.category === category;

    const searchMatch =
      !query ||
      item.poem.toLowerCase().includes(query) ||
      item.author.toLowerCase().includes(query);

    return categoryMatch && searchMatch;
  });

  shown = PAGE_SIZE;
  render();
}

$("categorySelect").addEventListener("change", filterData);
$("searchInput").addEventListener("input", filterData);

/* HOME IMAGE */

function changeHeroImage() {
  const image = randomImage();
  const hero = $("heroImage");

  hero.style.opacity = "0";

  setTimeout(() => {
    hero.style.backgroundImage = `url("${image}")`;
    hero.style.opacity = ".85";
  }, 400);
}

/* HOME QUOTES */

let quoteIndex = 0;

quoteTimer = setInterval(() => {
  const element = $("quoteLine");

  element.style.opacity = "0";

  setTimeout(() => {
    quoteIndex = (quoteIndex + 1) % QUOTES.length;
    element.textContent = QUOTES[quoteIndex];
    element.style.opacity = "1";
  }, 350);

}, 4500);

/* SHAYARI CARDS */

function createCard(item, index) {
  const card = document.createElement("article");
  card.className = "poem-card";

  const image = randomImage();

  const background = document.createElement("div");
  background.className = "card-background";
  background.style.backgroundImage = `url("${image}")`;

  const overlay = document.createElement("div");
  overlay.className = "card-overlay";

  const poem = document.createElement("div");
  poem.className = "card-poem";
  poem.textContent = item.poem;

  card.append(background, overlay, poem);

  if (item.author) {
    const author = document.createElement("div");
    author.className = "card-author";
    author.textContent = "— " + item.author;
    card.append(author);
  }

  const actions = document.createElement("div");
  actions.className = "card-actions";

  const view = document.createElement("button");
  view.className = "view-button";
  view.textContent = "View";

  view.addEventListener("click", () => {
    openReader(index);
  });

  const download = document.createElement("button");
  download.className = "download-button";
  download.textContent = "Download";

  download.addEventListener("click", async () => {
    await downloadPoster(item, image);
  });

  actions.append(view, download);
  card.append(actions);

  return card;
}

/* RENDER */

function render() {
  const feed = $("feed");
  feed.replaceChildren();

  if (!filtered.length) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = "No Shayari found.";
    feed.append(empty);

    $("more").hidden = true;
    return;
  }

  filtered.slice(0, shown).forEach((item, index) => {
    feed.append(createCard(item, index));
  });

  $("more").hidden = filtered.length <= shown;
}

$("more").addEventListener("click", () => {
  shown += PAGE_SIZE;
  render();
});

/* READER OPEN */

function openReader(index) {
  if (!filtered[index]) return;

  currentIndex = index;
  currentImage = randomImage();

  const reader = $("reader");

  reader.classList.add("open");
  reader.setAttribute("aria-hidden", "false");

  document.body.style.overflow = "hidden";

  updateReader("next");
  startAuto();
}

/* SMOOTH IMAGE CHANGE */

function changeReaderImage() {
  const image = $("readerImage");

  image.style.opacity = "0";

  setTimeout(() => {
    currentImage = randomImage();

    image.style.backgroundImage =
      `url("${currentImage}")`;

    image.style.opacity = "1";

  }, 250);
}

/* READER CONTENT */

function updateReader(direction = "next") {
  const item = filtered[currentIndex];

  if (!item) return;

  const content = $("readerContent");

  content.style.animation = "none";
  void content.offsetWidth;
  content.style.animation = "";

  $("readerPoem").textContent = item.poem;
  $("readerAuthor").textContent =
    item.author ? "— " + item.author : "";

  content.classList.remove("change-next", "change-prev");

  content.classList.add(
    direction === "next" ? "change-next" : "change-prev"
  );
}

/* NEXT AND PREVIOUS */

function nextShayari() {
  if (!filtered.length) return;

  currentIndex = (currentIndex + 1) % filtered.length;

  changeReaderImage();
  updateReader("next");
  restartProgress();
}

function previousShayari() {
  if (!filtered.length) return;

  currentIndex =
    (currentIndex - 1 + filtered.length) % filtered.length;

  changeReaderImage();
  updateReader("prev");
  restartProgress();
}

/* AUTO CHANGE */

function stopAuto() {
  clearInterval(autoTimer);
  autoTimer = null;

  $("progressBar").classList.remove("running");
}

function startAuto() {
  stopAuto();

  if (holding) return;

  $("progressBar").style.setProperty(
    "--timer-duration",
    AUTO_TIME + "ms"
  );

  void $("progressBar").offsetWidth;

  $("progressBar").classList.add("running");

  autoTimer = setInterval(() => {
    if (!holding) nextShayari();
  }, AUTO_TIME);
}

function restartProgress() {
  if (!holding) startAuto();
}

/* HOLD TO PAUSE */

function startHold() {
  holdStart = Date.now();
}

function endHold() {
  const duration = Date.now() - holdStart;

  if (duration >= 400) {
    holding = !holding;

    if (holding) {
      stopAuto();
      toast("Auto change paused");
    } else {
      startAuto();
      toast("Auto change resumed");
    }
  }
}

const readerContent = $("readerContent");

readerContent.addEventListener("pointerdown", startHold);

readerContent.addEventListener("pointerup", endHold);

readerContent.addEventListener("pointercancel", () => {
  holdStart = 0;
});

readerContent.addEventListener("contextmenu", event => {
  event.preventDefault();
});

/* SWIPE */

$("reader").addEventListener("touchstart", event => {
  touchX = event.changedTouches[0].clientX;
  touchY = event.changedTouches[0].clientY;
}, { passive: true });

$("reader").addEventListener("touchend", event => {
  const dx = event.changedTouches[0].clientX - touchX;
  const dy = event.changedTouches[0].clientY - touchY;

  if (
    Math.abs(dx) > 55 &&
    Math.abs(dx) > Math.abs(dy) * 1.3
  ) {
    if (dx < 0) nextShayari();
    else previousShayari();
  }
}, { passive: true });

/* BACK AND DOUBLE TAP */

function closeReader() {
  const reader = $("reader");

  reader.classList.remove("open");
  reader.setAttribute("aria-hidden", "true");

  document.body.style.overflow = "";

  holding = false;
  holdStart = 0;

  stopAuto();
}

$("backBtn").addEventListener("click", closeReader);

$("reader").addEventListener("click", event => {
  if (event.target.closest("#backBtn")) return;

  const now = Date.now();

  if (now - lastTap < 350) {
    closeReader();
    lastTap = 0;
  } else {
    lastTap = now;
  }
});

document.addEventListener("keydown", event => {
  if (!$("reader").classList.contains("open")) return;

  if (event.key === "Escape" || event.key === "Backspace") {
    closeReader();
  }

  if (event.key === "ArrowRight") nextShayari();
  if (event.key === "ArrowLeft") previousShayari();
});

/* DOWNLOAD POSTER */

async function downloadPoster(item, imagePath) {
  try {
    await document.fonts.ready;

    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1350;

    const ctx = canvas.getContext("2d");

    const image = new Image();
    image.src = imagePath;

    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
    });

    const scale = Math.max(
      1080 / image.width,
      1350 / image.height
    );

    const width = image.width * scale;
    const height = image.height * scale;

    ctx.drawImage(
      image,
      (1080 - width) / 2,
      (1350 - height) / 2,
      width,
      height
    );

    const shade = ctx.createLinearGradient(0, 0, 0, 1350);

    shade.addColorStop(0, "rgba(10,10,25,.55)");
    shade.addColorStop(1, "rgba(10,10,25,.82)");

    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 1080, 1350);

    ctx.strokeStyle = "rgba(255,255,255,.35)";
    ctx.lineWidth = 2;
    ctx.strokeRect(35, 35, 1010, 1280);

    let fontSize = 54;
    let lines = [];

    function wrapText(text, maxWidth) {
      const result = [];

      text.split("\n").forEach(paragraph => {
        let line = "";

        paragraph.split(/\s+/).forEach(word => {
          const test = line ? line + " " + word : word;

          if (ctx.measureText(test).width > maxWidth && line) {
            result.push(line);
            line = word;
          } else {
            line = test;
          }
        });

        result.push(line);
      });

      return result;
    }

    while (fontSize >= 26) {
      ctx.font =
        `600 ${fontSize}px "Noto Serif Devanagari"`;

      lines = wrapText(item.poem, 900);

      if (lines.length * fontSize * 2 <= 1000) break;

      fontSize -= 2;
    }

    const lineHeight = fontSize * 2;
    const startY = (1350 - lines.length * lineHeight) / 2;

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fff";
    ctx.shadowColor = "rgba(0,0,0,.6)";
    ctx.shadowBlur = 12;

    lines.forEach((line, index) => {
      ctx.fillText(
        line,
        540,
        startY + index * lineHeight,
        930
      );
    });

    ctx.shadowBlur = 0;

    if (item.author) {
      ctx.font = "italic 30px Georgia";
      ctx.fillStyle = "#edc6e7";
      ctx.fillText("— " + item.author, 540, 1240);
    }

    ctx.font = "bold 24px Georgia";
    ctx.fillStyle = "rgba(255,255,255,.7)";
    ctx.fillText("A L F A A Z", 540, 1275);

    const blob = await new Promise(resolve => {
      canvas.toBlob(resolve, "image/jpeg", .95);
    });

    if (!blob) throw new Error("Poster creation failed");

    const url = URL.createObjectURL(blob);

    $("downloadPreview").replaceChildren();

    const preview = document.createElement("img");
    preview.src = url;

    $("downloadPreview").append(preview);

    const link = $("downloadLink");
    link.href = url;

    $("downloadModal").classList.add("open");

  } catch (error) {
    console.error(error);
    toast("Download failed. Check image file.");
  }
}

$("closeDownload").addEventListener("click", () => {
  $("downloadModal").classList.remove("open");
});

$("downloadModal").addEventListener("click", event => {
  if (event.target === $("downloadModal")) {
    $("downloadModal").classList.remove("open");
  }
});

$("downloadLink").addEventListener("click", () => {
  toast("Downloading...");
});

/* MUSIC */

const audio = $("backgroundMusic");

audio.volume = .35;

async function playSong(index) {
  if (!SONGS.length) return;

  songIndex = (index + SONGS.length) % SONGS.length;

  audio.src = SONGS[songIndex];
  audio.load();

  try {
    await audio.play();
    musicStarted = true;
    $("musicBtn").style.color = "#b58bd4";
  } catch (error) {
    console.warn("Music requires user interaction", error);
  }
}

function startMusic() {
  if (!musicStarted) playSong(songIndex);
}

document.addEventListener("pointerdown", startMusic, {
  once: true
});

$("musicBtn").addEventListener("click", async () => {
  if (!musicStarted) {
    await playSong(songIndex);
  }

  if (audio.paused) {
    try {
      await audio.play();
    } catch {}
  } else {
    audio.pause();
  }

  $("musicBtn").style.opacity =
    audio.paused ? ".55" : "1";
});

$("nextSongBtn").addEventListener("click", () => {
  playSong(songIndex + 1);
  toast("Next song");
});

audio.addEventListener("ended", () => {
  playSong(songIndex + 1);
});

/* THEME */

function setTheme(dark) {
  document.body.classList.toggle("dark", dark);

  $("themeIcon").innerHTML = dark
    ? '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2"/>'
    : '<path d="M20.5 15.5A8.5 8.5 0 0 1 8.5 3.5 8.5 8.5 0 1 0 20.5 15.5Z"/>';

  try {
    localStorage.setItem("alfaaz-theme", dark ? "dark" : "light");
  } catch {}
}

let savedTheme = "light";

try {
  savedTheme = localStorage.getItem("alfaaz-theme") || "light";
} catch {}

setTheme(savedTheme === "dark");

$("themeBtn").addEventListener("click", () => {
  setTheme(!document.body.classList.contains("dark"));
});

/* INITIALIZE */

changeHeroImage();

loadData();
