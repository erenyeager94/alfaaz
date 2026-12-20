
"use strict";

/* =====================================
   ALFAAZ SETTINGS
===================================== */

const $ = id => document.getElementById(id);

const PAGE_SIZE = 12;
const AUTO_CHANGE_TIME = 7000;
const QUOTE_CHANGE_TIME = 4500;

/*
  IMAGES:
  images/img (1).jpg
  images/img (2).jpg
  ...
  images/img (49).jpg
*/

const IMAGE_COUNT = 49;

const IMAGES = Array.from(
  { length: IMAGE_COUNT },
  (_, i) => `images/img%20(${i + 1}).jpg`
);

/*
  SONGS:
  songs/song1.mp3
  songs/song2.mp3
  songs/song3.mp3

  Jitne songs hon, utne naam yahan add karna.
*/

const SONGS = [
  "songs/song1.mp3",
  "songs/song2.mp3",
  "songs/song3.mp3"
];

const FILES = [
  { key: "attitude", name: "Attitude", path: "data/attitude.txt" },
  { key: "love", name: "Love", path: "data/love.txt" },
  { key: "heart", name: "Heart Touching", path: "data/heart.txt" },
  { key: "sad", name: "Sad · Bewafa", path: "data/sad.txt" },
  { key: "classic", name: "Mashhoor Shayar", path: "data/shayaris.json" }
];

const CATEGORY_ICONS = {
  all: ["#b69ae0", "✧"],
  attitude: ["#e5b47c", "✧"],
  love: ["#e99fbd", "♡"],
  heart: ["#91b9e8", "☾"],
  sad: ["#b39ce3", "♢"],
  classic: ["#c5a46f", "❞"]
};

const QUOTES = [
  "Kuch alfaaz dil mein reh jaate hain...",
  "Har kahani ka ek adhura panna hota hai...",
  "Kabhi khamoshi bhi bahut kuch keh jaati hai...",
  "Kuch yaadein kabhi purani nahi hoti...",
  "Alfaaz wahi, ehsaas naye...",
  "Dil ki baatein lafzon mein..."
];


/* =====================================
   STATE
===================================== */

let allShayaris = [];
let currentList = [];

let activeCategory = "all";
let searchQuery = "";
let visibleCount = PAGE_SIZE;

let readerIndex = -1;
let readerImagePath = "";

let usedImages = [];
let previousImage = "";

let autoTimer = null;
let quoteTimer = null;
let toastTimer = null;

let isHolding = false;
let holdTimer = null;

let lastTap = 0;
let touchStartX = 0;
let touchStartY = 0;

let songIndex = 0;
let musicStarted = false;


/* =====================================
   RANDOM IMAGE
===================================== */

function randomImage() {
  let available = IMAGES.filter(
    image => !usedImages.includes(image)
  );

  if (!available.length) {
    usedImages = [];
    available = [...IMAGES];
  }

  let selected =
    available[Math.floor(Math.random() * available.length)];

  if (selected === previousImage && available.length > 1) {
    selected = available[1];
  }

  usedImages.push(selected);
  previousImage = selected;

  return selected;
}


/* =====================================
   IMAGE PRELOAD
===================================== */

function preloadImages() {
  IMAGES.forEach(src => {
    const image = new Image();
    image.src = src;
  });
}


/* =====================================
   HERO IMAGE
===================================== */

function changeHeroImage() {
  const image = randomImage();
  const hero = $("heroImage");

  hero.style.opacity = "0";

  setTimeout(() => {
    hero.style.backgroundImage = `url("${image}")`;
    hero.style.opacity = "1";
  }, 300);
}


/* =====================================
   TOAST
===================================== */

function toast(message) {
  const element = $("toast");

  element.textContent = message;
  element.classList.add("show");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    element.classList.remove("show");
  }, 1800);
}


/* =====================================
   SHAYARI PARSER
   Ending remains exactly as written.
===================================== */

function parseShayari(text) {
  const result = [];
  let buffer = [];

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
    ) {
      continue;
    }

    buffer.push(line);

    if (ending.test(line)) {
      result.push(buffer.join("\n"));
      buffer = [];
    }
  }

  if (buffer.length) {
    result.push(buffer.join("\n"));
  }

  return result.filter(Boolean);
}


/* =====================================
   SHUFFLE
===================================== */

function shuffle(array) {
  const copy = [...array];

  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));

    [copy[i], copy[j]] = [copy[j], copy[i]];
  }

  return copy;
}


/* =====================================
   LOAD SHAYARI
===================================== */

async function loadData() {
  $("feed").textContent = "Loading...";

  const results = await Promise.all(
    FILES.map(async file => {
      try {
        const response = await fetch(file.path);

        if (!response.ok) {
          throw new Error("File not found: " + file.path);
        }

        if (file.path.endsWith(".json")) {
          const data = await response.json();

          return data
            .filter(item => item.poem)
            .map(item => ({
              poem: item.poem,
              author: item.author || "",
              category: file.key
            }));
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
    })
  );

  const seen = new Set();

  allShayaris = results.flat().filter(item => {
    const key = item.poem.replace(/\s+/g, "");

    if (seen.has(key)) return false;

    seen.add(key);

    return true;
  });

  // Random order every fresh page load.
  allShayaris = shuffle(allShayaris);

  render();
}


/* =====================================
   CATEGORIES
===================================== */

function renderCategories() {
  const container = $("chips");

  container.replaceChildren();

  const categories = [
    { key: "all", name: "All" },
    ...FILES.map(file => ({
      key: file.key,
      name: file.name
    }))
  ];

  categories.forEach(category => {
    const button = document.createElement("button");

    button.className =
      "category-card" +
      (activeCategory === category.key ? " active" : "");

    button.style.setProperty(
      "--cat-color",
      CATEGORY_ICONS[category.key][0]
    );

    const icon = document.createElement("span");

    icon.className = "category-icon";
    icon.textContent = CATEGORY_ICONS[category.key][1];

    const name = document.createElement("span");

    name.className = "category-name";
    name.textContent = category.name;

    button.append(icon, name);

    button.addEventListener("click", () => {
      activeCategory = category.key;
      visibleCount = PAGE_SIZE;

      render();

      $("collectionTitle").scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    });

    container.append(button);
  });
}


/* =====================================
   FILTER
===================================== */

function getFiltered() {
  return allShayaris.filter(item => {
    const categoryMatch =
      activeCategory === "all" ||
      item.category === activeCategory;

    const query = searchQuery.toLowerCase();

    const searchMatch =
      !query ||
      item.poem.toLowerCase().includes(query) ||
      item.author.toLowerCase().includes(query);

    return categoryMatch && searchMatch;
  });
}


/* =====================================
   CREATE CARD
===================================== */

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
    openReader(currentList.indexOf(item));
  });

  const download = document.createElement("button");

  download.className = "download-button";
  download.textContent = "Download";

  download.addEventListener("click", () => {
    downloadCard(item, image, download);
  });

  actions.append(view, download);

  card.append(actions);

  return card;
}


/* =====================================
   RENDER
===================================== */

function render() {
  renderCategories();

  currentList = getFiltered();

  const feed = $("feed");

  feed.replaceChildren();

  const selected = [
    { key: "all", name: "Shayari Collection" },
    ...FILES.map(file => ({
      key: file.key,
      name: file.name
    }))
  ].find(item => item.key === activeCategory);

  $("collectionTitle").textContent = selected.name;

  if (!currentList.length) {
    const empty = document.createElement("div");

    empty.className = "empty";
    empty.textContent = "No Shayari found.";

    feed.append(empty);

    $("more").hidden = true;

    return;
  }

  currentList
    .slice(0, visibleCount)
    .forEach((item, index) => {
      feed.append(createCard(item, index));
    });

  $("more").hidden =
    currentList.length <= visibleCount;
}


/* =====================================
   SEARCH
===================================== */

$("searchInput").addEventListener("input", event => {
  searchQuery = event.target.value.trim();

  $("clearSearch").hidden = !searchQuery;

  visibleCount = PAGE_SIZE;

  render();
});

$("clearSearch").addEventListener("click", () => {
  $("searchInput").value = "";
  searchQuery = "";

  $("clearSearch").hidden = true;

  visibleCount = PAGE_SIZE;

  render();
});


/* =====================================
   LOAD MORE
===================================== */

$("more").addEventListener("click", () => {
  visibleCount += PAGE_SIZE;
  render();
});


/* =====================================
   READER
===================================== */

function openReader(index) {
  if (index < 0 || index >= currentList.length) return;

  readerIndex = index;
  readerImagePath = randomImage();

  $("readerImage").style.backgroundImage =
    `url("${readerImagePath}")`;

  $("reader").classList.add("open");
  $("reader").setAttribute("aria-hidden", "false");

  document.body.style.overflow = "hidden";

  updateReader("next");
  startAutoChange();
}


function updateReader(direction = "next") {
  const item = currentList[readerIndex];

  if (!item) return;

  const content = $("readerContent");

  content.classList.remove("change-next", "change-prev");

  void content.offsetWidth;

  content.classList.add(
    direction === "next" ? "change-next" : "change-prev"
  );

  $("readerPoem").textContent = item.poem;

  $("readerAuthor").textContent =
    item.author ? "— " + item.author : "";
}


/* =====================================
   NEXT / PREVIOUS
   Both image and Shayari change.
===================================== */

function nextShayari() {
  if (readerIndex >= currentList.length - 1) {
    readerIndex = 0;
  } else {
    readerIndex++;
  }

  readerImagePath = randomImage();

  $("readerImage").style.backgroundImage =
    `url("${readerImagePath}")`;

  updateReader("next");
}


function previousShayari() {
  if (readerIndex <= 0) {
    readerIndex = currentList.length - 1;
  } else {
    readerIndex--;
  }

  readerImagePath = randomImage();

  $("readerImage").style.backgroundImage =
    `url("${readerImagePath}")`;

  updateReader("prev");
}


/* =====================================
   AUTOMATIC SHAYARI CHANGE
===================================== */

function startAutoChange() {
  stopAutoChange();

  autoTimer = setInterval(() => {
    if (
      $("reader").classList.contains("open") &&
      !isHolding
    ) {
      nextShayari();
    }
  }, AUTO_CHANGE_TIME);
}


function stopAutoChange() {
  clearInterval(autoTimer);
  autoTimer = null;
}


/* =====================================
   HOLD TO PAUSE
===================================== */

function startHold() {
  clearTimeout(holdTimer);

  holdTimer = setTimeout(() => {
    isHolding = true;
    stopAutoChange();
  }, 400);
}


function endHold() {
  clearTimeout(holdTimer);

  if (isHolding) {
    isHolding = false;

    if ($("reader").classList.contains("open")) {
      startAutoChange();
    }
  }
}


$("readerContent").addEventListener("touchstart", startHold, {
  passive: true
});

$("readerContent").addEventListener("touchend", endHold, {
  passive: true
});

$("readerContent").addEventListener("touchcancel", endHold, {
  passive: true
});

$("readerContent").addEventListener("mousedown", startHold);
$("readerContent").addEventListener("mouseup", endHold);
$("readerContent").addEventListener("mouseleave", endHold);


/* =====================================
   SWIPE
===================================== */

$("reader").addEventListener("touchstart", event => {
  touchStartX = event.changedTouches[0].screenX;
  touchStartY = event.changedTouches[0].screenY;
}, { passive: true });


$("reader").addEventListener("touchend", event => {
  const dx = event.changedTouches[0].screenX - touchStartX;

  const dy = event.changedTouches[0].screenY - touchStartY;

  if (
    Math.abs(dx) > 60 &&
    Math.abs(dx) > Math.abs(dy) * 1.3
  ) {
    if (dx < 0) {
      nextShayari();
    } else {
      previousShayari();
    }
  }
}, { passive: true });


/* =====================================
   CLOSE READER
   No visible close button.
===================================== */

function closeReader() {
  $("reader").classList.remove("open");

  $("reader").setAttribute("aria-hidden", "true");

  document.body.style.overflow = "";

  isHolding = false;

  clearTimeout(holdTimer);

  stopAutoChange();
}


document.addEventListener("keydown", event => {
  if (!$("reader").classList.contains("open")) return;

  if (event.key === "Escape") closeReader();

  if (event.key === "ArrowRight") nextShayari();

  if (event.key === "ArrowLeft") previousShayari();
});


// Double click on desktop closes the reader.
$("reader").addEventListener("dblclick", event => {
  if (event.target.closest("button")) return;
  closeReader();
});


/* =====================================
   DOWNLOAD IMAGE
===================================== */

async function createPoster(item, imagePath) {
  await document.fonts.ready;

  const canvas = document.createElement("canvas");

  canvas.width = 1080;
  canvas.height = 1350;

  const ctx = canvas.getContext("2d");

  const image = new Image();

  image.src = imagePath;

  try {
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
    });

    const scale = Math.max(
      canvas.width / image.width,
      canvas.height / image.height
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

  } catch {
    const gradient = ctx.createLinearGradient(0, 0, 1080, 1350);

    gradient.addColorStop(0, "#181b32");
    gradient.addColorStop(1, "#101522");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 1080, 1350);
  }

  ctx.fillStyle = "rgba(8,12,25,.57)";
  ctx.fillRect(0, 0, 1080, 1350);

  ctx.strokeStyle = "rgba(255,255,255,.35)";
  ctx.lineWidth = 2;

  ctx.beginPath();
  ctx.roundRect(35, 35, 1010, 1280, 30);
  ctx.stroke();

  let fontSize = 53;
  let lines = [];
  let lineHeight = 100;

  function wrap(text, maxWidth) {
    const output = [];

    text.split("\n").forEach(paragraph => {
      let line = "";

      for (const word of paragraph.split(/\s+/)) {
        const test = line ? line + " " + word : word;

        if (ctx.measureText(test).width > maxWidth && line) {
          output.push(line);
          line = word;
        } else {
          line = test;
        }
      }

      output.push(line);
    });

    return output;
  }

  while (fontSize >= 24) {
    ctx.font =
      `600 ${fontSize}px "Noto Serif Devanagari"`;

    lines = wrap(item.poem, 900);

    lineHeight = fontSize * 2;

    if (lines.length * lineHeight <= 1020) break;

    fontSize -= 2;
  }

  const totalHeight = lines.length * lineHeight;

  const startY = (1350 - totalHeight) / 2;

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffffff";
  ctx.shadowColor = "rgba(0,0,0,.75)";
  ctx.shadowBlur = 14;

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
    ctx.fillStyle = "#edc9e8";

    ctx.fillText(
      "— " + item.author,
      540,
      Math.min(startY + totalHeight + 55, 1250)
    );
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob) resolve(blob);
      else reject(new Error("Image export failed"));
    }, "image/jpeg", .95);
  });
}


async function downloadCard(item, imagePath, button) {
  button.disabled = true;
  button.textContent = "Wait...";

  try {
    const blob = await createPoster(item, imagePath);

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = "Alfaaz-Shayari.jpg";

    document.body.append(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 2000);

    toast("Shayari downloaded");

  } catch (error) {
    console.error(error);
    toast("Download failed");
  }

  button.disabled = false;
  button.textContent = "Download";
}


/* =====================================
   MUSIC PLAYER
===================================== */

const audio = $("backgroundMusic");

audio.volume = 0.35;

function updateMusicIcon() {
  $("musicIcon").innerHTML = audio.muted
    ? `<path d="m9 18 0-13 12-2v13"/><path d="m3 3 18 18"/>`
    : `<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>`;
}


async function playSong(index) {
  if (!SONGS.length) return;

  songIndex = (index + SONGS.length) % SONGS.length;

  audio.src = SONGS[songIndex];
  audio.load();

  musicStarted = true;

  try {
    await audio.play();
  } catch (error) {
    console.warn("Music needs user interaction:", error);
  }

  updateMusicIcon();
}


function startMusicAfterInteraction() {
  if (musicStarted || !SONGS.length) return;

  playSong(songIndex);
}

document.addEventListener(
  "pointerdown",
  startMusicAfterInteraction,
  { once: true }
);


$("musicBtn").addEventListener("click", async () => {
  startMusicAfterInteraction();

  if (audio.paused && musicStarted) {
    try {
      await audio.play();
    } catch {}
  }

  audio.muted = !audio.muted;

  updateMusicIcon();

  toast(audio.muted ? "Music muted" : "Music on");
});


$("nextSongBtn").addEventListener("click", () => {
  musicStarted = false;
  playSong(songIndex + 1);

  toast("Next song");
});


audio.addEventListener("ended", () => {
  playSong(songIndex + 1);
});

audio.addEventListener("error", () => {
  console.warn("Song could not be loaded:", audio.src);
});


/* =====================================
   AUTOMATIC QUOTE CHANGE
===================================== */

let quoteIndex = 0;

quoteTimer = setInterval(() => {
  const element = $("quoteLine");

  element.style.opacity = "0";

  setTimeout(() => {
    quoteIndex = (quoteIndex + 1) % QUOTES.length;

    element.textContent = QUOTES[quoteIndex];

    element.style.opacity = "1";
  }, 350);

}, QUOTE_CHANGE_TIME);


/* =====================================
   THEME
===================================== */

function setTheme(theme) {
  const dark = theme === "dark";

  document.body.classList.toggle("dark", dark);

  $("themeLabel").textContent = dark ? "Light" : "Dark";

  $("themeIcon").innerHTML = dark
    ? `<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2"/>`
    : `<path d="M20.5 15.5A8.5 8.5 0 0 1 8.5 3.5 8.5 8.5 0 1 0 20.5 15.5Z"/>`;

  document.querySelector(
    'meta[name="theme-color"]'
  ).content = dark ? "#101522" : "#fbf8fc";

  try {
    localStorage.setItem("alfaaz-theme", theme);
  } catch {}
}


$("themeBtn").addEventListener("click", () => {
  setTheme(
    document.body.classList.contains("dark")
      ? "light"
      : "dark"
  );
});


/* =====================================
   START WEBSITE
===================================== */

try {
  setTheme(
    localStorage.getItem("alfaaz-theme") === "dark"
      ? "dark"
      : "light"
  );
} catch {
  setTheme("light");
}

changeHeroImage();
preloadImages();
loadData();
