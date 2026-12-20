
"use strict";

/* ==============================
   ALFAAZ CONFIGURATION
================================ */

const TOTAL_IMAGES = 49;
const TOTAL_SONGS = 29;
const BATCH_SIZE = 20;
const HERO_INTERVAL = 5000;
const READER_INTERVAL = 15000;

const DATA_FILES = [
  { path: "data/shayaris.json", type: "json" },
  { path: "data/attitude.txt", type: "text", category: "Attitude" },
  { path: "data/love.txt", type: "text", category: "Love" },
  { path: "data/heart.txt", type: "text", category: "Heart" },
  { path: "data/sad.txt", type: "text", category: "Sad" }
];

/* ==============================
   ELEMENTS
================================ */

const $ = id => document.getElementById(id);

const heroImage = $("heroImage");
const cardsContainer = $("shayariContainer");
const loadingStatus = $("loadingStatus");
const searchInput = $("searchInput");
const categoryFilter = $("categoryFilter");
const scrollSentinel = $("scrollSentinel");

const reader = $("reader");
const readerBackground = $("readerBackground");
const readerText = $("readerText");
const readerCategory = $("readerCategory");
const readerBack = $("readerBack");

const musicButton = $("musicButton");
const musicIcon = $("musicIcon");
const backgroundMusic = $("backgroundMusic");

const themeButton = $("themeButton");
const themeIcon = $("themeIcon");

const toast = $("toast");
const weatherCanvas = $("weatherCanvas");

/* ==============================
   APP STATE
================================ */

let allShayaris = [];
let filteredShayaris = [];

let visibleCount = 0;
let currentReaderIndex = 0;

let heroTimer = null;
let readerTimer = null;
let toastTimer = null;
let musicIndex = 0;

let isReaderPaused = false;
let observer = null;

let pointerStartX = 0;
let pointerStartY = 0;
let pointerDown = false;

let weatherAnimation = null;
let particles = [];

const imageCache = new Set();

/* ==============================
   HELPERS
================================ */

function showStatus(message) {
  if (loadingStatus) {
    loadingStatus.textContent = message;
  }
}

function showToast(message) {
  if (!toast) return;

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2200);
}

function imagePath(number) {
  return `images/img%20(${number}).jpg`;
}

function songPath(number) {
  return `songs/song%20(${number}).mp3`;
}

function preloadImage(number) {
  if (number < 1 || number > TOTAL_IMAGES) return;

  const path = imagePath(number);

  if (imageCache.has(path)) return;

  imageCache.add(path);

  const image = new Image();
  image.src = path;
}

function preloadNearbyImages(number) {
  preloadImage(number);

  preloadImage(number + 1);
  preloadImage(number + 2);
  preloadImage(number - 1);
}

/* ==============================
   HERO IMAGE SLIDER
================================ */

let heroIndex = 1;

function startHeroSlider() {
  if (!heroImage) return;

  heroIndex = 1;
  heroImage.src = imagePath(heroIndex);

  preloadNearbyImages(heroIndex);

  clearInterval(heroTimer);

  heroTimer = setInterval(() => {
    heroIndex++;

    if (heroIndex > TOTAL_IMAGES) {
      heroIndex = 1;
    }

    const nextImage = new Image();

    nextImage.onload = () => {
      heroImage.style.opacity = "0";

      setTimeout(() => {
        heroImage.src = nextImage.src;
        heroImage.style.opacity = "1";
      }, 250);
    };

    nextImage.onerror = () => {
      heroImage.style.opacity = "1";
    };

    nextImage.src = imagePath(heroIndex);

    preloadNearbyImages(heroIndex);
  }, HERO_INTERVAL);
}

/* ==============================
   SHAYARI NORMALIZATION
================================ */

function normalizePoem(item, fallbackCategory = "General") {
  if (typeof item === "string") {
    const text = item.trim();

    return text
      ? { text, category: fallbackCategory }
      : null;
  }

  if (!item || typeof item !== "object") {
    return null;
  }

  const text = String(
    item.text ??
    item.shayari ??
    item.content ??
    item.poem ??
    ""
  ).trim();

  if (!text) return null;

  return {
    text,
    category: String(
      item.category ?? fallbackCategory
    ).trim() || fallbackCategory
  };
}

/* ==============================
   TXT PARSER

   Supports:
   - ......!!!
   - Multiple paragraphs
   - Blank-line-separated poems
================================ */

function parseTextFile(content, category) {
  const text = content
    .replace(/\r\n/g, "\n")
    .trim();

  if (!text) return [];

  const delimiter = "......!!!";

  if (text.includes(delimiter)) {
    const parts = text.split(delimiter);

    const poems = [];

    for (let i = 0; i < parts.length; i++) {
      let part = parts[i].trim();

      if (!part) continue;

      // Restore the exact ending delimiter.
      part += delimiter;

      poems.push({
        text: part,
        category
      });
    }

    return poems;
  }

  // If there is no special ending delimiter,
  // separate poems using blank lines.
  return text
    .split(/\n\s*\n+/)
    .map(part => normalizePoem(part, category))
    .filter(Boolean);
}

/* ==============================
   LOAD JSON
================================ */

async function loadJsonFile(path) {
  const response = await fetch(path, {
    cache: "no-store"
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const data = await response.json();

  let items = [];

  if (Array.isArray(data)) {
    items = data;
  } else if (Array.isArray(data.shayaris)) {
    items = data.shayaris;
  } else if (Array.isArray(data.poems)) {
    items = data.poems;
  } else if (Array.isArray(data.data)) {
    items = data.data;
  }

  return items
    .map(item => normalizePoem(item))
    .filter(Boolean);
}

/* ==============================
   LOAD TXT
================================ */

async function loadTextFile(path, category) {
  const response = await fetch(path, {
    cache: "no-store"
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const content = await response.text();

  return parseTextFile(content, category);
}

/* ==============================
   LOAD ALL SHAYARI FILES
================================ */

async function loadAllPoems() {
  showStatus("Loading your shayari...");

  const results = await Promise.allSettled(
    DATA_FILES.map(file => {
      if (file.type === "json") {
        return loadJsonFile(file.path);
      }

      return loadTextFile(
        file.path,
        file.category
      );
    })
  );

  const loadedPoems = [];
  const errors = [];

  results.forEach((result, index) => {
    const file = DATA_FILES[index];

    if (result.status === "fulfilled") {
      loadedPoems.push(...result.value);

      console.log(
        `Loaded ${file.path}:`,
        result.value.length
      );
    } else {
      errors.push(
        `${file.path}: ${result.reason.message}`
      );

      console.error(
        `Could not load ${file.path}:`,
        result.reason
      );
    }
  });

  // Remove duplicate poems even if their categories differ.
  const uniquePoems = new Map();

  loadedPoems.forEach(poem => {
    const key = poem.text
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();

    if (!uniquePoems.has(key)) {
      uniquePoems.set(key, poem);
    }
  });

  allShayaris = [...uniquePoems.values()];

  console.log("Total unique shayari:", allShayaris.length);

  if (allShayaris.length === 0) {
    showStatus(
      "No shayari loaded. Check the data folder and open the site using Live Server."
    );

    if (errors.length) {
      console.error("File loading errors:", errors);
    }

    return;
  }

  if (errors.length) {
    console.warn("Some files could not be loaded:", errors);
    showStatus(
      `${allShayaris.length} shayari loaded. Some data files could not be opened.`
    );
  } else {
    showStatus(`${allShayaris.length} shayari loaded`);
  }

  applyFilters();
}

/* ==============================
   SEARCH AND FILTER
================================ */

function applyFilters() {
  const query = (searchInput?.value || "")
    .trim()
    .toLowerCase();

  const selectedCategory =
    categoryFilter?.value || "all";

  filteredShayaris = allShayaris.filter(poem => {
    const matchesSearch = poem.text
      .toLowerCase()
      .includes(query);

    const matchesCategory =
      selectedCategory === "all" ||
      poem.category.toLowerCase() ===
      selectedCategory.toLowerCase();

    return matchesSearch && matchesCategory;
  });

  visibleCount = 0;

  if (cardsContainer) {
    cardsContainer.innerHTML = "";
  }

  if (filteredShayaris.length === 0) {
    showStatus("No shayari found for this search.");

    if (scrollSentinel) {
      scrollSentinel.hidden = true;
    }

    return;
  }

  showStatus(`${filteredShayaris.length} shayari found`);

  renderNextBatch();
}

/* ==============================
   CREATE SHAYARI CARD
================================ */

function createShayariCard(poem, index) {
  const card = document.createElement("article");

  card.className = "shayari-card";

  const imageNumber =
    (index % TOTAL_IMAGES) + 1;

  card.style.setProperty(
    "--card-image",
    `url("${imagePath(imageNumber)}")`
  );

  const text = document.createElement("p");

  text.className = "shayari-text";
  text.textContent = poem.text;

  const actions = document.createElement("div");

  actions.className = "card-actions";

  const viewButton = document.createElement("button");

  viewButton.textContent = "View";

  viewButton.addEventListener("click", () => {
    openReader(index);
  });

  const downloadButton = document.createElement("button");

  downloadButton.textContent = "Download";

  downloadButton.addEventListener("click", () => {
    downloadShayari(poem, index);
  });

  actions.append(viewButton, downloadButton);

  card.append(text, actions);

  preloadNearbyImages(imageNumber);

  return card;
}

/* ==============================
   INFINITE SCROLL
================================ */

function renderNextBatch() {
  if (!cardsContainer) return;

  const nextBatch = filteredShayaris.slice(
    visibleCount,
    visibleCount + BATCH_SIZE
  );

  nextBatch.forEach((poem, index) => {
    const card = createShayariCard(
      poem,
      visibleCount + index
    );

    cardsContainer.appendChild(card);
  });

  visibleCount += nextBatch.length;

  if (scrollSentinel) {
    scrollSentinel.hidden =
      visibleCount >= filteredShayaris.length;
  }
}

function setupInfiniteScroll() {
  if (!scrollSentinel) return;

  if (!("IntersectionObserver" in window)) {
    window.addEventListener("scroll", () => {
      if (
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 500
      ) {
        if (visibleCount < filteredShayaris.length) {
          renderNextBatch();
        }
      }
    });

    return;
  }

  observer = new IntersectionObserver(entries => {
    if (
      entries[0].isIntersecting &&
      visibleCount < filteredShayaris.length
    ) {
      renderNextBatch();
    }
  }, {
    rootMargin: "450px"
  });

  observer.observe(scrollSentinel);
}

/* ==============================
   DOWNLOAD SHAYARI
================================ */

function downloadShayari(poem, index) {
  const blob = new Blob(
    [poem.text],
    { type: "text/plain;charset=utf-8" }
  );

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  link.href = url;
  link.download = `alfaaz-shayari-${index + 1}.txt`;

  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);

  showToast("Shayari downloaded");
}

/* ==============================
   READER
================================ */

function updateReader() {
  if (!filteredShayaris.length) return;

  if (currentReaderIndex < 0) {
    currentReaderIndex = filteredShayaris.length - 1;
  }

  if (currentReaderIndex >= filteredShayaris.length) {
    currentReaderIndex = 0;
  }

  const poem = filteredShayaris[currentReaderIndex];

  readerText.textContent = poem.text;
  readerCategory.textContent = poem.category;

  const imageNumber =
    (currentReaderIndex % TOTAL_IMAGES) + 1;

  readerBackground.style.opacity = "0";

  const nextImage = new Image();

  nextImage.onload = () => {
    readerBackground.src = nextImage.src;
    readerBackground.style.opacity = ".75";
  };

  nextImage.onerror = () => {
    readerBackground.style.opacity = ".75";
  };

  nextImage.src = imagePath(imageNumber);

  preloadNearbyImages(imageNumber);
}

function openReader(index) {
  if (!filteredShayaris.length) return;

  currentReaderIndex = index;

  reader.classList.add("active");
  reader.setAttribute("aria-hidden", "false");

  document.body.style.overflow = "hidden";

  isReaderPaused = false;

  updateReader();
  startReaderTimer();
}

function closeReader() {
  reader.classList.remove("active");
  reader.setAttribute("aria-hidden", "true");

  document.body.style.overflow = "";

  stopReaderTimer();
  stopWeather();

  isReaderPaused = false;
}

function changeReader(direction) {
  if (!reader.classList.contains("active")) return;

  currentReaderIndex += direction;

  updateReader();
  startReaderTimer();
}

/* ==============================
   READER TIMER
================================ */

function startReaderTimer() {
  clearInterval(readerTimer);

  if (isReaderPaused) return;

  readerTimer = setInterval(() => {
    changeReader(1);
  }, READER_INTERVAL);
}

function stopReaderTimer() {
  clearInterval(readerTimer);
  readerTimer = null;
}

function pauseReader() {
  isReaderPaused = true;

  stopReaderTimer();
  stopWeather();
}

function resumeReader() {
  if (!reader.classList.contains("active")) return;

  isReaderPaused = false;

  startReaderTimer();
  startWeather();
}

/* ==============================
   READER CONTROLS
================================ */

readerBack.addEventListener("click", closeReader);

let lastTap = 0;

reader.addEventListener("touchend", event => {
  const now = Date.now();

  if (now - lastTap < 320) {
    closeReader();
  }

  lastTap = now;
});

reader.addEventListener("dblclick", closeReader);

reader.addEventListener("pointerdown", event => {
  if (event.target.closest(".reader-back")) return;

  pointerDown = true;

  pointerStartX = event.clientX;
  pointerStartY = event.clientY;

  pauseReader();
});

reader.addEventListener("pointerup", event => {
  if (!pointerDown) return;

  pointerDown = false;

  const deltaX = event.clientX - pointerStartX;
  const deltaY = event.clientY - pointerStartY;

  if (Math.abs(deltaX) > 65 &&
      Math.abs(deltaX) > Math.abs(deltaY)) {
    changeReader(deltaX < 0 ? 1 : -1);
  }

  resumeReader();
});

reader.addEventListener("pointercancel", () => {
  pointerDown = false;
  resumeReader();
});

reader.addEventListener("contextmenu", event => {
  event.preventDefault();
});

/* ==============================
   WEATHER EFFECT
   Gentle falling snow
================================ */

function resizeWeatherCanvas() {
  if (!weatherCanvas) return;

  const ratio = window.devicePixelRatio || 1;

  weatherCanvas.width =
    window.innerWidth * ratio;

  weatherCanvas.height =
    window.innerHeight * ratio;

  const context = weatherCanvas.getContext("2d");

  context.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function createSnowParticles() {
  particles = [];

  const count = Math.min(
    75,
    Math.floor(window.innerWidth / 12)
  );

  for (let i = 0; i < count; i++) {
    particles.push({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      size: Math.random() * 2.5 + 1,
      speed: Math.random() * .7 + .3,
      drift: Math.random() * .5 - .25,
      opacity: Math.random() * .5 + .25
    });
  }
}

function drawSnow() {
  if (!weatherCanvas || isReaderPaused) return;

  const context = weatherCanvas.getContext("2d");

  context.clearRect(
    0,
    0,
    window.innerWidth,
    window.innerHeight
  );

  particles.forEach(particle => {
    particle.y += particle.speed;
    particle.x += particle.drift;

    if (particle.y > window.innerHeight) {
      particle.y = -5;
      particle.x = Math.random() * window.innerWidth;
    }

    if (particle.x > window.innerWidth) {
      particle.x = 0;
    }

    if (particle.x < 0) {
      particle.x = window.innerWidth;
    }

    context.beginPath();

    context.arc(
      particle.x,
      particle.y,
      particle.size,
      0,
      Math.PI * 2
    );

    context.fillStyle =
      `rgba(255,255,255,${particle.opacity})`;

    context.fill();
  });

  weatherAnimation = requestAnimationFrame(drawSnow);
}

function startWeather() {
  if (weatherAnimation) return;

  resizeWeatherCanvas();
  createSnowParticles();

  weatherAnimation = requestAnimationFrame(drawSnow);
}

function stopWeather() {
  if (weatherAnimation) {
    cancelAnimationFrame(weatherAnimation);
    weatherAnimation = null;
  }

  if (weatherCanvas) {
    const context = weatherCanvas.getContext("2d");

    context.clearRect(
      0,
      0,
      window.innerWidth,
      window.innerHeight
    );
  }
}

window.addEventListener("resize", () => {
  resizeWeatherCanvas();

  if (reader.classList.contains("active") && !isReaderPaused) {
    createSnowParticles();
  }
});

const originalOpenReader = openReader;

function openReaderWithWeather(index) {
  originalOpenReader(index);
  startWeather();
}

/* Replace card reader action with weather-enabled reader. */
function openReader(index) {
  if (!filteredShayaris.length) return;

  currentReaderIndex = index;

  reader.classList.add("active");
  reader.setAttribute("aria-hidden", "false");

  document.body.style.overflow = "hidden";

  isReaderPaused = false;

  updateReader();
  startReaderTimer();
  startWeather();
}

/* ==============================
   THEME
================================ */

function applyTheme(dark) {
  document.body.classList.toggle("dark", dark);

  themeIcon.textContent = dark ? "☀" : "☾";

  localStorage.setItem(
    "alfaaz-theme",
    dark ? "dark" : "light"
  );
}

const savedTheme = localStorage.getItem("alfaaz-theme");

applyTheme(savedTheme === "dark");

themeButton.addEventListener("click", () => {
  const dark = !document.body.classList.contains("dark");

  applyTheme(dark);
});

/* ==============================
   BACKGROUND MUSIC
================================ */

function loadSong(index) {
  musicIndex = index;

  backgroundMusic.src = songPath(musicIndex + 1);
  backgroundMusic.load();
}

async function playMusic() {
  if (!backgroundMusic.src) {
    loadSong(musicIndex);
  }

  try {
    await backgroundMusic.play();

    musicIcon.textContent = "♫";
    musicButton.title = "Pause music";
  } catch (error) {
    console.error("Music playback failed:", error);

    showToast("Music could not be played");
  }
}

function pauseMusic() {
  backgroundMusic.pause();

  musicIcon.textContent = "▶";
  musicButton.title = "Play music";
}

async function nextSong() {
  musicIndex++;

  if (musicIndex >= TOTAL_SONGS) {
    musicIndex = 0;
  }

  loadSong(musicIndex);

  await playMusic();
}

musicButton.addEventListener("click", () => {
  if (backgroundMusic.paused) {
    playMusic();
  } else {
    pauseMusic();
  }
});

backgroundMusic.addEventListener("ended", nextSong);

backgroundMusic.addEventListener("error", () => {
  showToast("Song file not found");
});

/* ==============================
   SEARCH EVENTS
================================ */

searchInput.addEventListener("input", applyFilters);

categoryFilter.addEventListener("change", applyFilters);

/* ==============================
   START APP
================================ */

function startApp() {
  startHeroSlider();
  setupInfiniteScroll();
  loadAllPoems();
}

startApp();
