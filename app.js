
"use strict";

/* =========================================
   ALFAAZ SETTINGS
========================================= */

const SETTINGS = {
  changeInterval: 15000,
  imageCount: 49,
  poemsPerPage: 24,

  textFiles: {
    attitude: "data/attitude.txt",
    love: "data/love.txt",
    heart: "data/heart.txt",
    sad: "data/sad.txt"
  },

  jsonFile: "data/shayaris.json",

songs: Array.from(
  { length: 29 },
  (_, index) => `songs/${encodeURIComponent(`song (${index + 1}).webm`)}`
)
};

/* =========================================
   ELEMENTS
========================================= */

const $ = (id) => document.getElementById(id);

const feed = $("feed");
const chips = $("chips");
const searchInput = $("searchInput");
const moreBtn = $("more");

const reader = $("reader");
const readerImage = $("readerImage");
const readerPoem = $("readerPoem");
const readerAuthor = $("readerAuthor");
const readerContent = $("readerContent");
const backBtn = $("backBtn");
const weatherCanvas = $("weatherCanvas");

const music = $("backgroundMusic");
const musicBtn = $("musicBtn");
const nextSongBtn = $("nextSongBtn");

const toastElement = $("toast");

/* =========================================
   STATE
========================================= */

let allPoems = [];
let filteredPoems = [];

let selectedCategory = "all";
let visibleCount = SETTINGS.poemsPerPage;

let currentReaderIndex = 0;
let currentImageNumber = 1;

let autoTimer = null;
let toastTimer = null;

let songIndex = 0;

let isHolding = false;
let pointerStartX = 0;
let pointerStartY = 0;
let pointerStartTime = 0;
let lastTapTime = 0;

let weatherType = "snow";
let particles = [];

let animationFrame = null;
let canvasWidth = 0;
let canvasHeight = 0;

const imageCache = new Map();

/* =========================================
   HELPERS
========================================= */

function showToast(message) {
  toastElement.textContent = message;
  toastElement.classList.add("show");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    toastElement.classList.remove("show");
  }, 2200);
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (char) => {
    const map = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    };

    return map[char];
  });
}

function shuffle(array) {
  const result = [...array];

  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
}

function getImagePath(number) {
  const safeNumber = Math.max(
    1,
    Math.min(SETTINGS.imageCount, number)
  );

  return `images/${encodeURIComponent(`img (${safeNumber}).jpg`)}`;
}

function preloadImage(number) {
  const path = getImagePath(number);

  if (imageCache.has(path)) {
    return imageCache.get(path);
  }

  const image = new Image();
  image.decoding = "async";
  image.src = path;

  const promise = image.decode()
    .then(() => image)
    .catch(() => null);

  imageCache.set(path, promise);

  return promise;
}

function preloadNextImages(number) {
  const next = number >= SETTINGS.imageCount ? 1 : number + 1;
  const afterNext = next >= SETTINGS.imageCount ? 1 : next + 1;

  preloadImage(next);
  preloadImage(afterNext);
}

function getRandomImage(exclude = 0) {
  if (SETTINGS.imageCount <= 1) return 1;

  let number;

  do {
    number = Math.floor(Math.random() * SETTINGS.imageCount) + 1;
  } while (number === exclude);

  return number;
}

function normalizeCategory(category) {
  const value = String(category || "classic").toLowerCase().trim();

  const allowed = [
    "love",
    "sad",
    "heart",
    "attitude",
    "classic"
  ];

  return allowed.includes(value) ? value : "classic";
}

/* =========================================
   SHAYARI FILE PARSER

   The ending markers are kept in the poem:
   ......!!! stays visible.
   !!! also stays visible.
========================================= */

function parseTextFile(text, category) {
  const parts = String(text).split(/(\.{6}!!!|!!!)/g);

  const poems = [];
  let current = "";

  for (const part of parts) {
    if (part === "......!!!" || part === "!!!") {
      current += part;

      const finished = current.trim();

      if (finished) {
        poems.push({
          text: finished,
          category: normalizeCategory(category),
          author: "Alfaaz"
        });
      }

      current = "";
    } else {
      current += part;
    }
  }

  const remaining = current.trim();

  if (remaining) {
    poems.push({
      text: remaining,
      category: normalizeCategory(category),
      author: "Alfaaz"
    });
  }

  return poems;
}

async function loadTextFile(path, category) {
  try {
    const response = await fetch(path, {
      cache: "no-cache"
    });

    if (!response.ok) {
      throw new Error(`Could not load ${path}`);
    }

    const text = await response.text();

    return parseTextFile(text, category);
  } catch (error) {
    console.warn(error.message);
    return [];
  }
}

async function loadJSONFile() {
  try {
    const response = await fetch(SETTINGS.jsonFile, {
      cache: "no-cache"
    });

    if (!response.ok) {
      throw new Error("Could not load shayaris.json");
    }

    const data = await response.json();

    if (!Array.isArray(data)) return [];

    return data
      .map((item) => {
        if (typeof item === "string") {
          return {
            text: item.trim(),
            category: "classic",
            author: "Alfaaz"
          };
        }

        return {
          text: String(item.text || item.shayari || "").trim(),
          category: normalizeCategory(item.category),
          author: String(item.author || "Alfaaz")
        };
      })
      .filter((item) => item.text);
  } catch (error) {
    console.warn(error.message);
    return [];
  }
}

async function loadAllPoems() {
  feed.innerHTML = '<div class="loading">Loading your words...</div>';

  const jobs = Object.entries(SETTINGS.textFiles).map(
    ([category, path]) => loadTextFile(path, category)
  );

  const results = await Promise.all([
    ...jobs,
    loadJSONFile()
  ]);

  const combined = results.flat();
  const seen = new Set();

  allPoems = combined.filter((poem) => {
    const key = poem.text.toLowerCase();

    if (seen.has(key)) return false;

    seen.add(key);
    return true;
  });

  allPoems = shuffle(allPoems);

  if (allPoems.length === 0) {
    feed.innerHTML = `
      <div class="empty-state">
        No shayari found.
      </div>
    `;

    moreBtn.hidden = true;
    return;
  }

  applyFilters();
}

/* =========================================
   CATEGORY AND SEARCH
========================================= */

function applyFilters() {
  const query = searchInput.value.trim().toLowerCase();

  filteredPoems = allPoems.filter((poem) => {
    const categoryMatch =
      selectedCategory === "all" ||
      poem.category === selectedCategory;

    const searchMatch =
      !query || poem.text.toLowerCase().includes(query);

    return categoryMatch && searchMatch;
  });

  visibleCount = SETTINGS.poemsPerPage;
  renderCards();
}

function renderCards() {
  const visiblePoems = filteredPoems.slice(0, visibleCount);

  if (visiblePoems.length === 0) {
    feed.innerHTML = `
      <div class="empty-state">
        No matching shayari found.
      </div>
    `;

    moreBtn.hidden = true;
    return;
  }

  feed.innerHTML = visiblePoems.map((poem, index) => {
    const category = escapeHTML(poem.category);
    const text = escapeHTML(poem.text);
    const actualIndex = allPoems.indexOf(poem);

    const imageNumber = (index % SETTINGS.imageCount) + 1;
    const imagePath = getImagePath(imageNumber);

    return `
      <article class="poem-card">
        <img
          class="card-background"
          src="${imagePath}"
          alt=""
          loading="${index < 6 ? "eager" : "lazy"}"
          decoding="async"
        >

        <div class="card-overlay"></div>

        <span class="card-category">${category}</span>

        <p class="card-poem">${text}</p>

        <div class="card-actions">
          <button
            class="card-btn view"
            data-action="view"
            data-index="${actualIndex}">
            View
          </button>

          <button
            class="card-btn"
            data-action="download"
            data-index="${actualIndex}">
            Download
          </button>
        </div>
      </article>
    `;
  }).join("");

  moreBtn.hidden = visibleCount >= filteredPoems.length;
}

chips.addEventListener("click", (event) => {
  const button = event.target.closest("[data-category]");
  if (!button) return;

  selectedCategory = button.dataset.category;

  chips.querySelectorAll(".filter-chip").forEach((chip) => {
    chip.classList.toggle("active", chip === button);
  });

  applyFilters();
});

searchInput.addEventListener("input", applyFilters);

moreBtn.addEventListener("click", () => {
  visibleCount += SETTINGS.poemsPerPage;
  renderCards();
});

/* =========================================
   DOWNLOAD POSTER
========================================= */

async function downloadPoster(poem) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");

  canvas.width = 1080;
  canvas.height = 1350;

  const imageNumber = getRandomImage();
  const image = await preloadImage(imageNumber);

  if (image) {
    const scale = Math.max(
      canvas.width / image.width,
      canvas.height / image.height
    );

    const width = image.width * scale;
    const height = image.height * scale;

    ctx.drawImage(
      image,
      (canvas.width - width) / 2,
      (canvas.height - height) / 2,
      width,
      height
    );
  } else {
    const gradient = ctx.createLinearGradient(0, 0, 1080, 1350);
    gradient.addColorStop(0, "#28394b");
    gradient.addColorStop(1, "#101923");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  ctx.fillStyle = "rgba(8,15,23,.62)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffffff";
  ctx.shadowColor = "rgba(0,0,0,.35)";
  ctx.shadowBlur = 10;

  const lines = wrapText(ctx, poem.text, 850, 57);
  const lineHeight = 90;
  const totalHeight = lines.length * lineHeight;

  let y = (canvas.height - totalHeight) / 2;

  lines.forEach((line) => {
    ctx.font = '57px Georgia, "Times New Roman", serif';
    ctx.fillText(line, canvas.width / 2, y, 900);
    y += lineHeight;
  });

  ctx.shadowBlur = 0;
  ctx.font = "bold 34px Arial";
  ctx.fillStyle = "rgba(255,255,255,.85)";
  ctx.fillText("ALFAAZ.", canvas.width / 2, 1220);

  const link = document.createElement("a");
  link.download = "alfaaz-shayari.png";
  link.href = canvas.toDataURL("image/png");
  link.click();

  showToast("Poster downloaded");
}

function wrapText(ctx, text, maxWidth, fontSize) {
  ctx.font = `${fontSize}px Georgia`;

  const words = String(text).split(/\s+/);
  const lines = [];
  let line = "";

  words.forEach((word) => {
    const testLine = line ? `${line} ${word}` : word;

    if (ctx.measureText(testLine).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = testLine;
    }
  });

  if (line) lines.push(line);

  return lines;
}

feed.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;

  const index = Number(button.dataset.index);
  const poem = allPoems[index];

  if (!poem) return;

  if (button.dataset.action === "view") {
    openReader(index);
  }

  if (button.dataset.action === "download") {
    button.disabled = true;

    try {
      await downloadPoster(poem);
    } catch (error) {
      console.error(error);
      showToast("Could not download poster");
    } finally {
      button.disabled = false;
    }
  }
});

/* =========================================
   READER
========================================= */

async function setReaderImage(number) {
  currentImageNumber = number;

  const path = getImagePath(number);
  const image = await preloadImage(number);

  if (!image || !reader.classList.contains("open")) return;

  if (currentImageNumber !== number) return;

  readerImage.style.backgroundImage = `url("${path}")`;

  preloadNextImages(number);
}

function openReader(index) {
  if (!allPoems[index]) return;

  currentReaderIndex = index;
  currentImageNumber = getRandomImage();

  reader.classList.add("open");
  reader.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";

  showReaderPoem();
  startWeather();
  resetAutoTimer();
}

function closeReader() {
  reader.classList.remove("open");
  reader.setAttribute("aria-hidden", "true");

  document.body.style.overflow = "";

  clearTimeout(autoTimer);
  autoTimer = null;

  isHolding = false;
  stopWeather();
}

function showReaderPoem() {
  const poem = allPoems[currentReaderIndex];
  if (!poem) return;

  readerPoem.textContent = poem.text;
  readerAuthor.textContent = `— ${poem.author || "Alfaaz"}`;

  setReaderImage(currentImageNumber);

  weatherType = ["snow", "rain", "wind", "glow"][
    Math.floor(Math.random() * 4)
  ];

  createParticles();
  resetAutoTimer();
}

function nextReaderPoem(direction = 1) {
  if (!allPoems.length) return;

  const total = allPoems.length;

  currentReaderIndex =
    (currentReaderIndex + direction + total) % total;

  currentImageNumber = getRandomImage(currentImageNumber);

  showReaderPoem();
}

function resetAutoTimer() {
  clearTimeout(autoTimer);
  autoTimer = null;

  if (!reader.classList.contains("open") || isHolding) return;

  autoTimer = setTimeout(() => {
    nextReaderPoem(1);
  }, SETTINGS.changeInterval);
}

backBtn.addEventListener("click", closeReader);

/* =========================================
   SWIPE, HOLD AND DOUBLE TAP
========================================= */

readerContent.addEventListener("pointerdown", (event) => {
  pointerStartX = event.clientX;
  pointerStartY = event.clientY;
  pointerStartTime = Date.now();

  isHolding = true;

  clearTimeout(autoTimer);
  autoTimer = null;
});

readerContent.addEventListener("pointerup", (event) => {
  const dx = event.clientX - pointerStartX;
  const dy = event.clientY - pointerStartY;
  const elapsed = Date.now() - pointerStartTime;

  const isSwipe =
    Math.abs(dx) > 55 &&
    Math.abs(dx) > Math.abs(dy);

  isHolding = false;

  if (isSwipe) {
    lastTapTime = 0;
    nextReaderPoem(dx < 0 ? 1 : -1);
    return;
  }

  const now = Date.now();

  if (elapsed < 350 && now - lastTapTime < 320) {
    closeReader();
    lastTapTime = 0;
    return;
  }

  lastTapTime = now;
  resetAutoTimer();
});

readerContent.addEventListener("pointercancel", () => {
  isHolding = false;
  resetAutoTimer();
});

readerContent.addEventListener("contextmenu", (event) => {
  event.preventDefault();
});

document.addEventListener("keydown", (event) => {
  if (!reader.classList.contains("open")) return;

  if (event.key === "Escape" || event.key === "Backspace") {
    closeReader();
  }

  if (event.key === "ArrowRight") {
    nextReaderPoem(1);
  }

  if (event.key === "ArrowLeft") {
    nextReaderPoem(-1);
  }
});

/* =========================================
   NATURAL WEATHER ANIMATIONS
========================================= */

function resizeCanvas() {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);

  canvasWidth = window.innerWidth;
  canvasHeight = window.innerHeight;

  weatherCanvas.width = canvasWidth * ratio;
  weatherCanvas.height = canvasHeight * ratio;

  const ctx = weatherCanvas.getContext("2d");
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function createParticles() {
  resizeCanvas();

  const count = Math.min(
    100,
    Math.floor((canvasWidth * canvasHeight) / 12500)
  );

  particles = Array.from({ length: count }, () => ({
    x: Math.random() * canvasWidth,
    y: Math.random() * canvasHeight,
    size: Math.random() * 3 + 1,
    speed: Math.random() * 1.1 + 0.35,
    drift: Math.random() * 1.1 - 0.55,
    alpha: Math.random() * 0.5 + 0.2,
    phase: Math.random() * Math.PI * 2
  }));
}

function drawWeather() {
  if (!reader.classList.contains("open")) {
    animationFrame = null;
    return;
  }

  const ctx = weatherCanvas.getContext("2d");

  ctx.clearRect(0, 0, canvasWidth, canvasHeight);

  if (!isHolding) {
    particles.forEach((particle) => {
      particle.phase += 0.012;

      if (weatherType === "snow") {
        particle.y += particle.speed;
        particle.x += Math.sin(particle.phase) * 0.5 + particle.drift;

        ctx.fillStyle = `rgba(255,255,255,${particle.alpha})`;
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
        ctx.fill();
      }

      if (weatherType === "rain") {
        particle.y += particle.speed * 5;
        particle.x += 1;

        ctx.strokeStyle = `rgba(210,230,255,${particle.alpha * 0.5})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(particle.x, particle.y);
        ctx.lineTo(particle.x - 4, particle.y + 13);
        ctx.stroke();
      }

      if (weatherType === "wind") {
        particle.x += particle.speed * 2 + particle.drift;
        particle.y += Math.sin(particle.phase) * 0.6;

        ctx.strokeStyle = `rgba(255,255,255,${particle.alpha * 0.4})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(particle.x, particle.y);
        ctx.lineTo(particle.x - 30, particle.y - 3);
        ctx.stroke();
      }

      if (weatherType === "glow") {
        particle.y -= particle.speed * 0.45;
        particle.x += Math.sin(particle.phase) * 0.6;

        ctx.fillStyle = `rgba(255,230,175,${particle.alpha})`;
        ctx.shadowColor = "rgba(255,220,150,.6)";
        ctx.shadowBlur = 12;

        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 0;
      }

      if (particle.y > canvasHeight + 20) {
        particle.y = -10;
        particle.x = Math.random() * canvasWidth;
      }

      if (particle.y < -20) {
        particle.y = canvasHeight + 10;
        particle.x = Math.random() * canvasWidth;
      }

      if (particle.x > canvasWidth + 30) particle.x = -20;
      if (particle.x < -30) particle.x = canvasWidth + 20;
    });
  }

  animationFrame = requestAnimationFrame(drawWeather);
}

function startWeather() {
  stopWeather();
  createParticles();
  animationFrame = requestAnimationFrame(drawWeather);
}

function stopWeather() {
  if (animationFrame !== null) {
    cancelAnimationFrame(animationFrame);
    animationFrame = null;
  }

  const ctx = weatherCanvas.getContext("2d");
  ctx.clearRect(0, 0, canvasWidth, canvasHeight);
}

window.addEventListener("resize", () => {
  if (reader.classList.contains("open")) {
    createParticles();
  }
});

/* =========================================
   LIGHT AND DARK THEME
========================================= */

function updateThemeIcon() {
  const dark = document.body.classList.contains("dark");

  const themeIcon = $("themeIcon");

  themeIcon.innerHTML = dark
    ? `
      <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z"></path>
    `
    : `
      <circle cx="12" cy="12" r="4"></circle>
      <path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"></path>
    `;
}

function loadTheme() {
  const savedTheme = localStorage.getItem("alfaaz-theme");

  if (savedTheme === "dark") {
    document.body.classList.add("dark");
  }

  updateThemeIcon();
}

$("themeBtn").addEventListener("click", () => {
  document.body.classList.toggle("dark");

  const theme = document.body.classList.contains("dark")
    ? "dark"
    : "light";

  localStorage.setItem("alfaaz-theme", theme);
  updateThemeIcon();
});

/* =========================================
   29 WEBM SONGS
========================================= */

function setSong(index) {
  songIndex = (index + SETTINGS.songs.length) % SETTINGS.songs.length;

  music.src = SETTINGS.songs[songIndex];
  music.load();
}

async function playMusic() {
  if (!music.src) {
    setSong(songIndex);
  }

  try {
    await music.play();
    musicBtn.title = "Pause music";
    showToast(`Playing song ${songIndex + 1}`);
  } catch (error) {
    console.warn(error);
    showToast("This WEBM file could not be played.");
  }
}

function pauseMusic() {
  music.pause();
  musicBtn.title = "Play music";
}

musicBtn.addEventListener("click", () => {
  if (music.paused) {
    playMusic();
  } else {
    pauseMusic();
  }
});

nextSongBtn.addEventListener("click", async () => {
  const wasPlaying = !music.paused;

  setSong(songIndex + 1);

  if (wasPlaying) {
    await playMusic();
  } else {
    showToast(`Song ${songIndex + 1} selected`);
  }
});

music.addEventListener("ended", () => {
  setSong(songIndex + 1);
  playMusic();
});

music.addEventListener("error", () => {
  showToast("Song file not found or unsupported format.");
});

/* =========================================
   START
========================================= */

loadTheme();
setSong(0);

/* Load the first image immediately. */
preloadImage(1);

loadAllPoems();
