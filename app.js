
"use strict";

/* =====================================
   CONFIGURATION
===================================== */

const CONFIG = {
  totalImages: 49,
  totalSongs: 29,

  heroChangeTime: 5000,
  readerChangeTime: 15000,

  batchSize: 20,

  imageFolder: "images/",
  songFolder: "songs/",
  dataFolder: "data/"
};

const state = {
  poems: [],
  filteredPoems: [],
  visibleCount: 0,

  category: "all",
  searchQuery: "",

  isLoading: false,
  allLoaded: false,
  observer: null,

  readerIndex: 0,
  readerOpen: false,
  paused: false,

  timerId: null,
  progressId: null,
  timerStartedAt: 0,
  elapsedBeforePause: 0,

  heroImageNumber: 1,
  currentSong: 0,

  toastTimer: null,
  touchStartX: 0,
  touchStartY: 0
};

/* =====================================
   ELEMENTS
===================================== */

const $ = (selector) => document.querySelector(selector);

const feed = $("#feed");
const searchInput = $("#searchInput");
const chips = $("#chips");

const loadingArea = $("#loadingArea");
const scrollSentinel = $("#scrollSentinel");
const endMessage = $("#endMessage");
const emptyState = $("#emptyState");

const heroImage = $("#heroImage");

const reader = $("#reader");
const readerImage = $("#readerImage");
const readerPoem = $("#readerPoem");
const readerAuthor = $("#readerAuthor");
const readerProgress = $("#readerProgress");

const weatherCanvas = $("#weatherCanvas");
const ctx = weatherCanvas.getContext("2d");

const audio = $("#backgroundMusic");
const musicBtn = $("#musicBtn");
const nextSongBtn = $("#nextSongBtn");

const themeBtn = $("#themeBtn");
const themeIcon = $("#themeIcon");
const toast = $("#toast");

/* =====================================
   FILE PATHS
===================================== */

function imagePath(number) {
  return CONFIG.imageFolder +
    encodeURIComponent(`img (${number}).jpg`);
}

function songPath(number) {
  return CONFIG.songFolder +
    encodeURIComponent(`song (${number}).mp3`);
}

/* =====================================
   IMAGE CACHE
===================================== */

const imageCache = new Map();

function preloadImage(number) {
  if (number < 1 || number > CONFIG.totalImages) {
    return Promise.resolve(null);
  }

  if (imageCache.has(number)) {
    return imageCache.get(number);
  }

  const promise = new Promise((resolve) => {
    const img = new Image();

    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);

    img.src = imagePath(number);
  });

  imageCache.set(number, promise);
  return promise;
}

function preloadAllImages() {
  for (let i = 1; i <= CONFIG.totalImages; i++) {
    preloadImage(i);
  }
}

/* =====================================
   HERO IMAGE SEQUENCE
   1 -> 2 -> ... -> 49 -> 1
===================================== */

function changeHeroImage() {
  if (state.heroImageNumber >= CONFIG.totalImages) {
    state.heroImageNumber = 1;
  } else {
    state.heroImageNumber++;
  }

  const nextNumber = state.heroImageNumber;
  const nextPath = imagePath(nextNumber);

  const image = new Image();

  image.onload = () => {
    heroImage.style.opacity = "0";

    setTimeout(() => {
      heroImage.src = nextPath;
      heroImage.style.opacity = "1";
    }, 250);
  };

  image.onerror = () => {
    console.warn("Hero image missing:", nextPath);
  };

  image.src = nextPath;
}

function startHeroSequence() {
  // Every page refresh starts from image 1.
  state.heroImageNumber = 1;

  heroImage.src = imagePath(1);
  heroImage.style.opacity = "1";

  setInterval(changeHeroImage, CONFIG.heroChangeTime);
}

/* =====================================
   SHAYARI PARSER
===================================== */

function splitPoems(text) {
  const content = String(text || "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .trim();

  if (!content) return [];

  /*
    First split on exact poem endings.
    Keep the ending with its shayari.
  */

  const endingParts = content.split(/(\.{6}!!!|!!!)/g);

  const result = [];
  let current = "";

  for (const part of endingParts) {
    if (!part) continue;

    current += part;

    if (
      part === "......!!!" ||
      part === "!!!"
    ) {
      const value = current.trim();

      if (value) result.push(value);

      current = "";
    }
  }

  if (current.trim()) {
    const remaining = current.trim();

    /*
      If the file has no ending markers,
      support blank-line separated shayari.
    */

    if (result.length === 0) {
      const blocks = remaining.split(/\n\s*\n+/g);

      blocks.forEach((block) => {
        const value = block.trim();

        if (value) result.push(value);
      });
    } else {
      result.push(remaining);
    }
  }

  return result;
}

/* =====================================
   NORMALIZE POEM
===================================== */

function normalizePoem(item, category = "general") {
  if (typeof item === "string") {
    const text = item.trim();

    if (!text) return null;

    return {
      text,
      category,
      author: ""
    };
  }

  if (item && typeof item === "object") {
    const text = String(
      item.text ??
      item.shayari ??
      item.poem ??
      item.content ??
      ""
    ).trim();

    if (!text) return null;

    return {
      text,
      category: String(item.category || category).toLowerCase(),
      author: String(item.author || "")
    };
  }

  return null;
}

/* =====================================
   LOAD TEXT FILE
===================================== */

async function loadTextFile(filename, category) {
  try {
    const response = await fetch(
      CONFIG.dataFolder + filename
    );

    if (!response.ok) {
      throw new Error(`Unable to load ${filename}`);
    }

    const text = await response.text();

    return splitPoems(text)
      .map((poem) => normalizePoem(poem, category))
      .filter(Boolean);

  } catch (error) {
    console.warn(error.message);
    return [];
  }
}

/* =====================================
   LOAD JSON FILE
===================================== */

async function loadJsonFile() {
  try {
    const response = await fetch(
      CONFIG.dataFolder + "shayaris.json"
    );

    if (!response.ok) {
      throw new Error("shayaris.json not found");
    }

    const data = await response.json();

    let list = [];

    if (Array.isArray(data)) {
      list = data;
    } else if (data && typeof data === "object") {
      for (const [category, entries] of Object.entries(data)) {
        if (!Array.isArray(entries)) continue;

        entries.forEach((entry) => {
          if (typeof entry === "string") {
            list.push({
              text: entry,
              category
            });
          } else {
            list.push({
              ...entry,
              category: entry.category || category
            });
          }
        });
      }
    }

    return list
      .map((item) => normalizePoem(item))
      .filter(Boolean);

  } catch (error) {
    console.warn(error.message);
    return [];
  }
}

/* =====================================
   LOAD ALL SHAYARI FILES
===================================== */

async function loadAllPoems() {
  const jsonPoems = await loadJsonFile();

  if (jsonPoems.length > 0) {
    state.poems = jsonPoems;
  } else {
    const files = [
      ["love.txt", "love"],
      ["sad.txt", "sad"],
      ["heart.txt", "heart"],
      ["attitude.txt", "attitude"]
    ];

    const results = await Promise.all(
      files.map(([filename, category]) =>
        loadTextFile(filename, category)
      )
    );

    state.poems = results.flat();
  }

  /*
    Keep original order and remove exact duplicates.
    This prevents repeated entries from appearing
    if the same poem is accidentally included twice.
  */

  const seen = new Set();

  state.poems = state.poems.filter((poem) => {
    const key = `${poem.category}|${poem.text}`;

    if (seen.has(key)) return false;

    seen.add(key);
    return true;
  });

  state.filteredPoems = [...state.poems];

  if (!state.poems.length) {
    emptyState.hidden = false;
    emptyState.textContent =
      "Shayari load nahi hui. Data folder aur files check karo.";

    return;
  }

  state.visibleCount = 0;

  renderNextBatch();
  setupInfiniteScroll();
}

/* =====================================
   ESCAPE HTML
===================================== */

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

/* =====================================
   GET IMAGE NUMBER
===================================== */

function getImageNumber(index) {
  return (index % CONFIG.totalImages) + 1;
}

/* =====================================
   CREATE SHAYARI CARD
===================================== */

function createCard(poem, globalIndex) {
  const imageNumber = getImageNumber(globalIndex);

  const card = document.createElement("article");
  card.className = "poem-card";

  const img = document.createElement("img");
  img.className = "card-image";
  img.src = imagePath(imageNumber);
  img.alt = "";
  img.loading = "lazy";
  img.decoding = "async";

  const overlay = document.createElement("div");
  overlay.className = "card-overlay";

  const text = document.createElement("div");
  text.className = "card-poem";
  text.textContent = poem.text;

  const actions = document.createElement("div");
  actions.className = "card-actions";

  const viewBtn = document.createElement("button");
  viewBtn.type = "button";
  viewBtn.textContent = "View";

  viewBtn.addEventListener("click", () => {
    openReader(globalIndex);
  });

  const downloadBtn = document.createElement("button");
  downloadBtn.type = "button";
  downloadBtn.textContent = "Download";

  downloadBtn.addEventListener("click", () => {
    downloadPoem(poem, imageNumber);
  });

  actions.append(viewBtn, downloadBtn);
  card.append(img, overlay, text, actions);

  preloadImage(imageNumber);

  return card;
}

/* =====================================
   RENDER NEXT 20 SHAYARI
===================================== */

function renderNextBatch() {
  if (state.isLoading || state.allLoaded) return;

  state.isLoading = true;
  loadingArea.hidden = false;
  endMessage.hidden = true;

  const start = state.visibleCount;
  const end = Math.min(
    start + CONFIG.batchSize,
    state.filteredPoems.length
  );

  const fragment = document.createDocumentFragment();

  for (let i = start; i < end; i++) {
    const poem = state.filteredPoems[i];

    fragment.append(
      createCard(poem, i)
    );
  }

  feed.append(fragment);

  state.visibleCount = end;

  state.allLoaded =
    state.visibleCount >= state.filteredPoems.length;

  state.isLoading = false;

  loadingArea.hidden = true;
  emptyState.hidden = state.filteredPoems.length > 0;

  if (state.allLoaded) {
    endMessage.hidden = state.filteredPoems.length === 0;
    scrollSentinel.hidden = true;
  } else {
    endMessage.hidden = true;
    scrollSentinel.hidden = false;
  }
}

/* =====================================
   INFINITE SCROLL
===================================== */

function setupInfiniteScroll() {
  if (state.observer) {
    state.observer.disconnect();
  }

  if (!("IntersectionObserver" in window)) {
    window.addEventListener("scroll", fallbackScroll);
    return;
  }

  state.observer = new IntersectionObserver(
    (entries) => {
      const entry = entries[0];

      if (
        entry.isIntersecting &&
        !state.isLoading &&
        !state.allLoaded
      ) {
        renderNextBatch();
      }
    },
    {
      root: null,
      rootMargin: "450px 0px",
      threshold: 0
    }
  );

  state.observer.observe(scrollSentinel);
}

function fallbackScroll() {
  if (state.isLoading || state.allLoaded) return;

  const distance =
    document.documentElement.scrollHeight -
    (window.scrollY + window.innerHeight);

  if (distance < 450) {
    renderNextBatch();
  }
}

/* =====================================
   SEARCH AND CATEGORY FILTER
===================================== */

function applyFilters() {
  const query = state.searchQuery;

  state.filteredPoems = state.poems.filter((poem) => {
    const categoryMatch =
      state.category === "all" ||
      poem.category.toLowerCase() === state.category;

    const searchMatch =
      poem.text.toLowerCase().includes(query) ||
      poem.category.toLowerCase().includes(query);

    return categoryMatch && searchMatch;
  });

  state.visibleCount = 0;
  state.allLoaded = false;
  state.isLoading = false;

  feed.innerHTML = "";

  endMessage.hidden = true;
  emptyState.hidden = true;
  scrollSentinel.hidden = false;

  if (state.observer) {
    state.observer.disconnect();
  }

  renderNextBatch();
  setupInfiniteScroll();
}

chips.addEventListener("click", (event) => {
  const button = event.target.closest("[data-category]");

  if (!button) return;

  chips.querySelectorAll(".chip").forEach((chip) => {
    chip.classList.remove("active");
  });

  button.classList.add("active");

  state.category = button.dataset.category;

  applyFilters();
});

searchInput.addEventListener("input", () => {
  state.searchQuery = searchInput.value.trim().toLowerCase();
  applyFilters();
});

/* =====================================
   READER IMAGE
===================================== */

function setReaderImage(number) {
  const safeNumber =
    ((number - 1 + CONFIG.totalImages) % CONFIG.totalImages) + 1;

  readerImage.style.backgroundImage =
    `url("${imagePath(safeNumber)}")`;

  preloadImage(safeNumber);
}

/* =====================================
   READER CONTENT
===================================== */

function showReaderPoem() {
  const poem = state.filteredPoems[state.readerIndex];

  if (!poem) return;

  readerPoem.textContent = poem.text;

  readerAuthor.textContent =
    poem.author ? `— ${poem.author}` : "";

  setReaderImage(getImageNumber(state.readerIndex));

  readerProgress.style.width = "0%";
}

function openReader(index) {
  if (!state.filteredPoems.length) return;

  state.readerIndex = index;
  state.readerOpen = true;
  state.paused = false;
  state.elapsedBeforePause = 0;

  reader.classList.add("open");
  reader.setAttribute("aria-hidden", "false");

  document.body.style.overflow = "hidden";

  showReaderPoem();
  startReaderTimer();
  startWeather();
}

function closeReader() {
  state.readerOpen = false;
  state.paused = false;

  stopReaderTimer();
  stopWeather();

  reader.classList.remove("open");
  reader.setAttribute("aria-hidden", "true");

  document.body.style.overflow = "";
}

$("#backBtn").addEventListener("click", closeReader);

/* =====================================
   CHANGE READER SHAYARI
===================================== */

function changeReader(direction) {
  if (!state.readerOpen || !state.filteredPoems.length) return;

  state.readerIndex =
    (state.readerIndex + direction + state.filteredPoems.length) %
    state.filteredPoems.length;

  state.elapsedBeforePause = 0;

  showReaderPoem();

  if (!state.paused) {
    startReaderTimer();
  }
}

/* =====================================
   15 SECOND READER TIMER
===================================== */

function stopReaderTimer() {
  clearTimeout(state.timerId);
  clearInterval(state.progressId);

  state.timerId = null;
  state.progressId = null;
}

function startReaderTimer() {
  stopReaderTimer();

  if (!state.readerOpen || state.paused) return;

  const duration = CONFIG.readerChangeTime;

  state.timerStartedAt =
    Date.now() - state.elapsedBeforePause;

  state.progressId = setInterval(() => {
    const elapsed = Date.now() - state.timerStartedAt;

    const percent = Math.min(
      (elapsed / duration) * 100,
      100
    );

    readerProgress.style.width = `${percent}%`;
  }, 80);

  const remaining = Math.max(
    100,
    duration - state.elapsedBeforePause
  );

  state.timerId = setTimeout(() => {
    state.elapsedBeforePause = 0;
    changeReader(1);
  }, remaining);
}

function pauseReaderTimer() {
  if (state.paused || !state.readerOpen) return;

  state.paused = true;

  state.elapsedBeforePause = Math.min(
    Date.now() - state.timerStartedAt,
    CONFIG.readerChangeTime
  );

  stopReaderTimer();
  pauseWeather();
}

function resumeReaderTimer() {
  if (!state.paused || !state.readerOpen) return;

  state.paused = false;

  resumeWeather();
  startReaderTimer();
}

/* =====================================
   KEYBOARD
===================================== */

document.addEventListener("keydown", (event) => {
  if (!state.readerOpen) return;

  if (event.key === "Escape") closeReader();
  if (event.key === "ArrowRight") changeReader(1);
  if (event.key === "ArrowLeft") changeReader(-1);
});

/* =====================================
   TOUCH AND SWIPE
===================================== */

reader.addEventListener("touchstart", (event) => {
  if (!state.readerOpen) return;

  state.touchStartX = event.changedTouches[0].clientX;
  state.touchStartY = event.changedTouches[0].clientY;

  pauseReaderTimer();
}, { passive: true });

reader.addEventListener("touchend", (event) => {
  if (!state.readerOpen) return;

  const deltaX =
    event.changedTouches[0].clientX - state.touchStartX;

  const deltaY =
    event.changedTouches[0].clientY - state.touchStartY;

  if (
    Math.abs(deltaX) > 55 &&
    Math.abs(deltaX) > Math.abs(deltaY)
  ) {
    changeReader(deltaX < 0 ? 1 : -1);
  }

  resumeReaderTimer();
}, { passive: true });

reader.addEventListener("pointerdown", (event) => {
  if (
    event.pointerType === "mouse" &&
    event.target.closest("button")
  ) return;

  pauseReaderTimer();
});

reader.addEventListener("pointerup", (event) => {
  if (event.pointerType === "mouse") {
    resumeReaderTimer();
  }
});

reader.addEventListener("pointercancel", resumeReaderTimer);

reader.addEventListener("dblclick", (event) => {
  if (event.target.closest("button")) return;
  closeReader();
});

/* =====================================
   SNOW PARTICLE EFFECT
===================================== */

let particles = [];
let weatherFrame = null;
let weatherPaused = false;

function resizeWeatherCanvas() {
  const ratio = window.devicePixelRatio || 1;

  weatherCanvas.width = window.innerWidth * ratio;
  weatherCanvas.height = window.innerHeight * ratio;

  weatherCanvas.style.width = `${window.innerWidth}px`;
  weatherCanvas.style.height = `${window.innerHeight}px`;

  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

  particles = Array.from({ length: 65 }, () => ({
    x: Math.random() * window.innerWidth,
    y: Math.random() * window.innerHeight,
    size: Math.random() * 2.5 + 1,
    speed: Math.random() * 1.1 + .35,
    drift: Math.random() * .7 - .35,
    opacity: Math.random() * .5 + .25
  }));
}

function drawWeather() {
  if (!state.readerOpen || weatherPaused) return;

  ctx.clearRect(
    0,
    0,
    window.innerWidth,
    window.innerHeight
  );

  particles.forEach((particle) => {
    particle.y += particle.speed;
    particle.x += particle.drift;

    if (particle.y > window.innerHeight + 5) {
      particle.y = -5;
      particle.x = Math.random() * window.innerWidth;
    }

    if (particle.x > window.innerWidth + 5) {
      particle.x = -5;
    }

    if (particle.x < -5) {
      particle.x = window.innerWidth + 5;
    }

    ctx.beginPath();

    ctx.arc(
      particle.x,
      particle.y,
      particle.size,
      0,
      Math.PI * 2
    );

    ctx.fillStyle =
      `rgba(255,255,255,${particle.opacity})`;

    ctx.fill();
  });

  weatherFrame = requestAnimationFrame(drawWeather);
}

function startWeather() {
  resizeWeatherCanvas();

  weatherPaused = false;

  cancelAnimationFrame(weatherFrame);
  drawWeather();
}

function stopWeather() {
  cancelAnimationFrame(weatherFrame);

  ctx.clearRect(
    0,
    0,
    window.innerWidth,
    window.innerHeight
  );
}

function pauseWeather() {
  weatherPaused = true;
  cancelAnimationFrame(weatherFrame);
}

function resumeWeather() {
  weatherPaused = false;
  drawWeather();
}

window.addEventListener("resize", () => {
  if (state.readerOpen) {
    resizeWeatherCanvas();
  }
});

/* =====================================
   DOWNLOAD SHAYARI POSTER
===================================== */

function downloadPoem(poem, imageNumber) {
  const img = new Image();

  img.onload = () => {
    const canvas = document.createElement("canvas");

    const width = 1080;
    const height = 1350;

    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext("2d");

    const scale = Math.max(
      width / img.width,
      height / img.height
    );

    const drawWidth = img.width * scale;
    const drawHeight = img.height * scale;

    context.drawImage(
      img,
      (width - drawWidth) / 2,
      (height - drawHeight) / 2,
      drawWidth,
      drawHeight
    );

    context.fillStyle = "rgba(10,8,22,.53)";
    context.fillRect(0, 0, width, height);

    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillStyle = "#ffffff";
    context.shadowColor = "rgba(0,0,0,.65)";
    context.shadowBlur = 12;

    const words = poem.text.split(/\s+/);
    let fontSize = 48;
    let lines = [];

    function makeLines() {
      lines = [];
      let line = "";

      context.font = `${fontSize}px Georgia`;

      words.forEach((word) => {
        const testLine = line ? `${line} ${word}` : word;

        if (
          context.measureText(testLine).width > 900 &&
          line
        ) {
          lines.push(line);
          line = word;
        } else {
          line = testLine;
        }
      });

      if (line) lines.push(line);
    }

    makeLines();

    while (
      lines.length * fontSize * 1.55 > height * .65 &&
      fontSize > 25
    ) {
      fontSize -= 2;
      makeLines();
    }

    const lineHeight = fontSize * 1.55;

    const startY =
      height / 2 -
      ((lines.length - 1) * lineHeight) / 2;

    lines.forEach((lineText, index) => {
      context.fillText(
        lineText,
        width / 2,
        startY + index * lineHeight,
        900
      );
    });

    context.shadowBlur = 0;
    context.font = "24px Arial";
    context.fillStyle = "rgba(255,255,255,.8)";
    context.fillText("ALFAAZ", width / 2, height - 75);

    canvas.toBlob((blob) => {
      if (!blob) {
        showToast("Poster download nahi ho paya.");
        return;
      }

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = "alfaaz-shayari.png";
      link.click();

      setTimeout(() => URL.revokeObjectURL(url), 1000);

      showToast("Shayari downloaded!");
    }, "image/png");
  };

  img.onerror = () => {
    showToast("Image load nahi hui.");
  };

  img.src = imagePath(imageNumber);
}

/* =====================================
   MP3 MUSIC PLAYER
===================================== */

const songs = Array.from(
  { length: CONFIG.totalSongs },
  (_, index) => songPath(index + 1)
);

function updateMusicButton() {
  musicBtn.textContent = audio.paused ? "♫" : "Ⅱ";
}

function loadSong(index) {
  state.currentSong =
    (index + songs.length) % songs.length;

  audio.src = songs[state.currentSong];
  audio.load();
}

async function playMusic() {
  try {
    if (!audio.src) {
      loadSong(state.currentSong);
    }

    await audio.play();

    updateMusicButton();

  } catch (error) {
    console.error("Music playback error:", error);

    showToast(
      "Music play nahi hua. MP3 filename check karo."
    );

    updateMusicButton();
  }
}

function pauseMusic() {
  audio.pause();
  updateMusicButton();
}

async function nextSong() {
  loadSong(state.currentSong + 1);
  await playMusic();
}

musicBtn.addEventListener("click", () => {
  if (audio.paused) {
    playMusic();
  } else {
    pauseMusic();
  }
});

nextSongBtn.addEventListener("click", nextSong);

audio.addEventListener("play", updateMusicButton);
audio.addEventListener("pause", updateMusicButton);

audio.addEventListener("ended", nextSong);

audio.addEventListener("error", () => {
  console.error("MP3 file could not load:", audio.src);

  showToast(
    "MP3 file nahi mili. songs folder check karo."
  );

  updateMusicButton();
});

/* =====================================
   THEME
===================================== */

function setTheme(isDark) {
  document.body.classList.toggle("dark", isDark);

  themeIcon.textContent = isDark ? "☀" : "☾";

  try {
    localStorage.setItem(
      "alfaaz-theme",
      isDark ? "dark" : "light"
    );
  } catch (error) {
    console.warn("Theme preference not saved.");
  }
}

try {
  setTheme(localStorage.getItem("alfaaz-theme") === "dark");
} catch (error) {
  setTheme(false);
}

themeBtn.addEventListener("click", () => {
  setTheme(!document.body.classList.contains("dark"));
});

/* =====================================
   TOAST
===================================== */

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(state.toastTimer);

  state.toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2200);
}

/* =====================================
   INITIALIZE
===================================== */

async function init() {
  startHeroSequence();

  // Preload the image collection.
  preloadAllImages();

  // Prepare first MP3.
  loadSong(0);

  // Load every available shayari before pagination.
  await loadAllPoems();
}

init();
