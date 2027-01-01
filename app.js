
"use strict";

/* =========================
   ALFAAZ - MAIN SETTINGS
========================= */

const CONFIG = {
  totalImages: 400,
  totalSongs: 10,
  autoChangeSeconds: 27,
  poemsPerPage: 20,
  imageFolder: "images/",
  songFolder: "songs/",
  dataFolder: "data/"
};

const state = {
  poems: [],
  filteredPoems: [],
  visibleCount: CONFIG.poemsPerPage,
  category: "all",
  readerIndex: 0,
  readerOpen: false,
  paused: false,
  timerStartedAt: 0,
  elapsedBeforePause: 0,
  timerDuration: 0,
  timerId: null,
  progressId: null,
  currentSong: 0,
  musicStarted: false,
  toastTimer: null,
  touchStartX: 0,
  touchStartY: 0,
  lastTap: 0,
  typingTimer: null,
  typingIndex: 0,
  typingText: "",
  hintTimer: null,
  downloadInProgress: false
};

/* =========================
   ELEMENTS
========================= */

const $ = (selector) => document.querySelector(selector);

const feed = $("#feed");
const searchInput = $("#searchInput");
const chips = $("#chips");
const moreBtn = $("#moreBtn");
const emptyState = $("#emptyState");

const reader = $("#reader");
const readerImage = $("#readerImage");
const readerPoem = $("#readerPoem");
const readerAuthor = $("#readerAuthor");
const readerProgress = $("#readerProgress");
const weatherCanvas = $("#weatherCanvas");

const audio = $("#backgroundMusic");
const musicBtn = $("#musicBtn");
const nextSongBtn = $("#nextSongBtn");
const prevSongBtn = $("#prevSongBtn");
const randomSongBtn = $("#randomSongBtn");
const themeBtn = $("#themeBtn");
const themeIcon = $("#themeIcon");
const toast = $("#toast");

let videoDownloadOverlay = null;

function showVideoDownloadOverlay() {
  if (!videoDownloadOverlay) {
    videoDownloadOverlay = document.createElement("div");
    videoDownloadOverlay.className = "video-download-overlay";
    videoDownloadOverlay.setAttribute("role", "status");
    videoDownloadOverlay.setAttribute("aria-live", "polite");
    videoDownloadOverlay.innerHTML = `
      <div class="video-download-panel">
        <div class="video-download-spinner" aria-hidden="true"></div>
        <p class="video-download-title">Preparing your video</p>
        <p class="video-download-subtitle">Please wait... is dauran page ko open rakhein</p>
        <div class="video-download-track"><span></span></div>
      </div>`;
  }
  if (!videoDownloadOverlay.isConnected) reader.appendChild(videoDownloadOverlay);
  videoDownloadOverlay.classList.add("show");
}

function hideVideoDownloadOverlay() {
  if (videoDownloadOverlay) videoDownloadOverlay.classList.remove("show");
}

/* =========================
   FILE PATHS
========================= */

// First 49 backgrounds are stored in the repository. Remaining images
// use stable seeded image URLs so the shuffled deck contains 400 visuals.
const extraImageUrls = [
  "https://images.unsplash.com/photo-1703196436663-2d997a67051c?auto=format&fit=crop&w=1800&q=85",
  "https://images.unsplash.com/photo-1569581342161-c359b28e683c?auto=format&fit=crop&w=1800&q=85",
  "https://images.unsplash.com/photo-1789539382502-b49e96773a43?auto=format&fit=crop&w=1800&q=85",
  "https://images.unsplash.com/photo-1786185459869-99019200b537?auto=format&fit=crop&w=1800&q=85"
];

function imagePath(number) {
  if (number >= 50 && number <= 53) {
    return extraImageUrls[number - 50];
  }
  if (number >= 54 && number <= CONFIG.totalImages) {
    return `https://picsum.photos/seed/alfaaz-${number}/1800/1200`;
  }
  return CONFIG.imageFolder +
    encodeURIComponent(`img (${number}).jpg`);
}

function songPath(number) {
  // Build a same-origin absolute URL so GitHub Pages subpaths and spaces
  // in filenames are handled consistently.
  return new URL(
    CONFIG.songFolder + encodeURIComponent(`song (${number}).mp3`),
    document.baseURI
  ).href;
}

/* =========================
   IMAGE PRELOADING
========================= */

const imageCache = new Map();
let lastHeroImage = 1;

function preloadImage(number) {
  if (number < 1 || number > CONFIG.totalImages) {
    return Promise.resolve(null);
  }

  if (imageCache.has(number)) {
    return imageCache.get(number);
  }

  const promise = new Promise((resolve) => {
    const img = new Image();
    img.decoding = "async";
    img.crossOrigin = "anonymous";
    img.fetchPriority = "high";

    img.onload = async () => {
      try { if (img.decode) await img.decode(); } catch (_) {}
      resolve(img);
    };
    img.onerror = () => resolve(null);
    img.src = imagePath(number);
  });

  imageCache.set(number, promise);
  return promise;
}

function preloadImages() {
  const firstBatch = shuffleArray(
    Array.from({ length: CONFIG.totalImages }, (_, i) => i + 1)
  ).slice(0, Math.min(10, CONFIG.totalImages));
  firstBatch.forEach(number => preloadImage(number));
}

/* =========================
   SHAYARI DATA LOADING
========================= */

function cleanPoem(value) {
  const text = String(value ?? "").trim();
  if (!text) return "";

  // Keep existing endings exactly; JSON poems without the signature get it added.
  if (/!!!$/.test(text)) return text;
  return text + "......!!!";
}

function splitPoems(text) {
  const content = String(text || "").replace(/\r/g, "").trim();

  if (!content) return [];

  // Preserve endings such as ......!!! and !!!
  // Split on the collection's !!! delimiter without relying on a variable-length
  // lookbehind (which can fail on older Chromium builds). Re-attach the marker
  // through cleanPoem so every item keeps the same internal format.
  const chunks = content.split(/!!![ \t]*(?:\r?\n+|$)/g);

  return chunks
    .map(cleanPoem)
    .filter(Boolean);
}

function normalizePoem(item, category = "general") {
  if (typeof item === "string") {
    return {
      text: cleanPoem(item),
      category,
      author: ""
    };
  }

  if (item && typeof item === "object") {
    const text = cleanPoem(
      item.text ?? item.shayari ?? item.poem ?? item.content ?? ""
    );

    if (!text) return null;

    return {
      text,
      category: String(item.category || category).toLowerCase(),
      author: String(item.author || "")
    };
  }

  return null;
}

async function loadTextFile(filename, category) {
  try {
    const response = await fetch(CONFIG.dataFolder + filename, { cache: "no-store" });

    if (!response.ok) {
      throw new Error(`Could not load ${filename}`);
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

async function loadJsonFile() {
  try {
    const response = await fetch(CONFIG.dataFolder + "shayaris.json", { cache: "no-store" });

    if (!response.ok) {
      throw new Error("JSON file not available");
    }

    const data = await response.json();

    let list = [];

    if (Array.isArray(data)) {
      list = data;
    } else if (data && typeof data === "object") {
      for (const [category, entries] of Object.entries(data)) {
        if (Array.isArray(entries)) {
          list.push(
            ...entries.map((entry) => {
              if (typeof entry === "string") {
                return { text: entry, category };
              }
              return { ...entry, category: entry.category || category };
            })
          );
        }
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

async function loadAllPoems() {
  const categories = [
    ["love.txt", "love"],
    ["attitude.txt", "attitude"],
    ["heart.txt", "heart"],
    ["sad.txt", "sad"]
  ];

  // Load every source. JSON poems and TXT collections are both kept.
  const [jsonPoems, ...textCollections] = await Promise.all([
    loadJsonFile(),
    ...categories.map(([file, category]) => loadTextFile(file, category))
  ]);

  const combined = [...jsonPoems, ...textCollections.flat()];
  const seen = new Set();

  const uniquePoems = combined.filter((poem) => {
    const key = poem.text
      .toLocaleLowerCase()
      .replace(/\s+/g, " ")
      .trim();

    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  // Shuffle the full collection so refresh shows a fresh mix of shayaris.
  state.poems = shuffleArray(uniquePoems);

  if (!state.poems.length) {
    emptyState.hidden = false;
    emptyState.textContent =
      "Shayari could not be loaded. Please check the data files or GitHub Pages deployment.";
    moreBtn.hidden = true;
    moreBtn.style.display = "none";
    console.error("ALFAAZ: No poems loaded from JSON or TXT files.");
    return;
  }

  state.filteredPoems = [...state.poems];
  state.visibleCount = CONFIG.poemsPerPage;
  window.scrollTo({ top: 0, behavior: "auto" });
  renderCards();

  // Open a directly shared shayari link after the collection has loaded.
  if (location.hash.startsWith("#poem=")) {
    try {
      const sharedText = decodeURIComponent(location.hash.slice(6));
      const sharedIndex = state.filteredPoems.findIndex((item) => item.text === sharedText);
      if (sharedIndex >= 0) openReader(sharedIndex, false);
    } catch (_) {}
  }
}

/* =========================
   CARD RENDERING
========================= */

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function shuffleArray(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// A fresh shuffled deck of all 400 images is created on every page load.
// Each shayari gets its own random image, reused by its card and full-screen reader.
const poemImageAssignments = new WeakMap();
let shuffledImageNumbers = shuffleArray(
  Array.from({ length: CONFIG.totalImages }, (_, i) => i + 1)
);
let nextImageAssignment = 0;

function getImageNumber(index) {
  const poem = state.filteredPoems[index];
  if (!poem) return Math.floor(Math.random() * CONFIG.totalImages) + 1;

  if (!poemImageAssignments.has(poem)) {
    if (nextImageAssignment >= shuffledImageNumbers.length) {
      shuffledImageNumbers = shuffleArray(
        Array.from({ length: CONFIG.totalImages }, (_, i) => i + 1)
      );
      nextImageAssignment = 0;
    }

    poemImageAssignments.set(poem, shuffledImageNumbers[nextImageAssignment++]);
  }

  return poemImageAssignments.get(poem);
}

function renderCards() {
  feed.innerHTML = "";
  const visible = state.filteredPoems.slice(0, state.visibleCount);
  emptyState.hidden = visible.length > 0;

  visible.forEach((poem, index) => {
    const globalIndex = state.filteredPoems.indexOf(poem);
    const imageNumber = getImageNumber(globalIndex);
    const card = document.createElement("article");
    card.className = "poem-card";
    card.setAttribute("role", "button");
    card.setAttribute("tabindex", "0");
    card.setAttribute("aria-label", "Open shayari");

    const img = document.createElement("img");
    img.className = "card-image";
    img.src = imagePath(imageNumber);
    img.alt = "";
    img.loading = index < 6 ? "eager" : "lazy";
    img.decoding = "async";

    const overlay = document.createElement("div");
    overlay.className = "card-overlay";

    const text = document.createElement("div");
    text.className = "card-poem";
    // Homepage cards stay plain white; highlighting is reserved for reader view and posters.
    text.textContent = poem.text;

    const menuWrap = document.createElement("div");
    menuWrap.className = "poem-menu-wrap";

    const menuToggle = document.createElement("button");
    menuToggle.type = "button";
    menuToggle.className = "poem-menu-toggle";
    menuToggle.textContent = "⋮";
    menuToggle.setAttribute("aria-label", "Shayari options");
    menuToggle.setAttribute("aria-expanded", "false");

    const menu = document.createElement("div");
    menu.className = "poem-menu";
    menu.hidden = true;

    const addMenuAction = (label, action) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.addEventListener("click", (event) => {
        event.stopPropagation();
        const isDownload = label === "Download";
        menu.hidden = !isDownload;
        menuToggle.setAttribute("aria-expanded", String(isDownload));
        action(button);
      });
      menu.appendChild(button);
    };

    addMenuAction("Copy Shayari", () => copyPoemText(poem));
    addMenuAction("Copy link", () => copyPoemLink(poem));
    addMenuAction("Share", () => sharePoem(poem));
    addMenuAction("Download", (button) => downloadPoem(poem, imageNumber, button));

    menuToggle.addEventListener("click", (event) => {
      event.stopPropagation();
      const opening = menu.hidden;
      feed.querySelectorAll(".poem-menu").forEach((item) => item.hidden = true);
      feed.querySelectorAll(".poem-menu-toggle").forEach((item) => item.setAttribute("aria-expanded", "false"));
      menu.hidden = !opening;
      menuToggle.setAttribute("aria-expanded", String(opening));
    });

    menu.addEventListener("click", (event) => event.stopPropagation());
    menuWrap.append(menuToggle, menu);
    card.addEventListener("click", () => openReader(globalIndex));
    card.addEventListener("keydown", (event) => {
      if ((event.key === "Enter" || event.key === " ") && event.target === card) {
        event.preventDefault();
        openReader(globalIndex);
      }
    });

    card.append(img, overlay, text, menuWrap);
    feed.append(card);
    preloadImage(imageNumber);
  });

  moreBtn.hidden = true;
  moreBtn.style.display = "none";
  maybeAutoLoadMore();
}

function makePoemLink(poem) {
  const url = new URL(window.location.href);
  url.hash = "poem=" + encodeURIComponent(poem.text);
  return url.toString();
}

async function copyPoemText(poem) {
  if (!poem) return;
  const plainText = String(poem.text ?? "");
  try {
    if (!navigator.clipboard || !window.isSecureContext) {
      throw new Error("Clipboard API unavailable");
    }
    await navigator.clipboard.writeText(plainText);
    showToast("Shayari Copied!");
  } catch (clipboardError) {
    let field = null;
    try {
      field = document.createElement("textarea");
      field.value = plainText;
      field.setAttribute("readonly", "");
      field.style.position = "fixed";
      field.style.left = "-9999px";
      field.style.top = "0";
      document.body.appendChild(field);
      field.focus();
      field.select();
      field.setSelectionRange(0, field.value.length);
      if (!document.execCommand("copy")) throw new Error("Copy command failed");
      showToast("Shayari Copied!");
    } catch (error) {
      console.warn("Shayari copy failed:", error || clipboardError);
      showToast("Could not copy the shayari.");
    } finally {
      if (field) field.remove();
    }
  }
}

async function copyPoemLink(poem) {
  const link = makePoemLink(poem);
  try {
    await navigator.clipboard.writeText(link);
    showToast("Shayari link copied!");
  } catch (_) {
    const field = document.createElement("textarea");
    field.value = link;
    field.style.position = "fixed";
    field.style.opacity = "0";
    document.body.appendChild(field);
    field.select();
    const copied = document.execCommand("copy");
    field.remove();
    showToast(copied ? "Shayari link copied!" : "Could not copy the link.");
  }
}

async function sharePoem(poem) {
  const url = makePoemLink(poem);
  if (navigator.share) {
    try {
      await navigator.share({ title: "Alfaaz Shayari", text: poem.text, url });
    } catch (error) {
      if (error.name !== "AbortError") showToast("Sharing failed.");
    }
  } else {
    await copyPoemLink(poem);
    showToast("Sharing is not supported in this browser. The link has been copied instead.");
  }
}

/* =========================
   SEARCH AND CATEGORY
========================= */

function applyFilters() {
  const query = searchInput.value.trim().toLowerCase();

  state.filteredPoems = state.poems.filter((poem) => {
    const categoryMatch =
      state.category === "all" ||
      poem.category.toLowerCase() === state.category;

    const searchMatch =
      poem.text.toLowerCase().includes(query) ||
      poem.category.toLowerCase().includes(query);

    return categoryMatch && searchMatch;
  });

  state.visibleCount = CONFIG.poemsPerPage;
  renderCards();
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

const mobileCategory = $("#mobileCategory");
if (mobileCategory) {
  mobileCategory.addEventListener("change", () => {
    state.category = mobileCategory.value;
    chips.querySelectorAll(".chip").forEach((chip) => {
      chip.classList.toggle("active", chip.dataset.category === state.category);
    });
    applyFilters();
  });
}

searchInput.addEventListener("input", applyFilters);

function loadNextBatch() {
  if (state.visibleCount >= state.filteredPoems.length) return;
  state.visibleCount = Math.min(
    state.visibleCount + CONFIG.poemsPerPage,
    state.filteredPoems.length
  );
  renderCards();
}

let autoLoadScheduled = false;

function maybeAutoLoadMore() {
  if (autoLoadScheduled) return;

  autoLoadScheduled = true;
  requestAnimationFrame(() => {
    autoLoadScheduled = false;

    const nearBottom =
      window.innerHeight + window.scrollY >=
      document.documentElement.scrollHeight - 700;

    if (nearBottom && state.visibleCount < state.filteredPoems.length) {
      loadNextBatch();
    }
  });
}

window.addEventListener("scroll", maybeAutoLoadMore, { passive: true });

// Keep the button functional as a fallback if scripts are used without scrolling.
moreBtn.addEventListener("click", loadNextBatch);

/* =========================
   READER
========================= */

function setReaderImage(number) {
  const safeNumber =
    ((number - 1 + CONFIG.totalImages) % CONFIG.totalImages) + 1;

  preloadImage(safeNumber).then((img) => {
    if (img && state.readerOpen &&
        getImageNumber(state.readerIndex) === safeNumber) {
      readerImage.style.backgroundImage =
        `url("${imagePath(safeNumber)}")`;
    }
  });

  // Set immediately so the reader does not wait for image decoding.
  readerImage.style.backgroundImage =
    `url("${imagePath(safeNumber)}")`;
}

function stopTyping() {
  clearInterval(state.typingTimer);
  state.typingTimer = null;
}

function startTyping() {
  stopTyping();
  if (!state.readerOpen || state.paused) return;
  if (state.typingIndex >= state.typingText.length) { startReaderTimer(); return; }
  state.typingTimer=setInterval(()=>{
    if(state.paused||!state.readerOpen){stopTyping();return;}
    state.typingIndex=Math.min(state.typingIndex+1,state.typingText.length);
    readerPoem.innerHTML=formatPoemMarkup(state.typingText.slice(0,state.typingIndex),state.filteredPoems[state.readerIndex]);
    if(state.typingIndex>=state.typingText.length){stopTyping();if(readerPartFinished&&!state.paused)changeReader(1);else startReaderTimer();}
  },38);
}

function updateReaderPlaybackButton() {
  const button = $("#readerPlayPause");
  if (!button) return;
  button.textContent = state.paused ? "▶" : "Ⅱ";
  button.setAttribute("aria-label", state.paused ? "Resume shayari autoplay" : "Pause shayari autoplay");
  button.title = state.paused ? "Play" : "Pause";
}

function toggleReaderPlayback() {
  if (state.downloadInProgress || !state.readerOpen) return;
  if (state.paused) resumeReaderTimer();
  else pauseReaderTimer();
  updateReaderPlaybackButton();
}

function showReaderPoem() {
  const poem=state.filteredPoems[state.readerIndex];
  if(!poem)return;
  stopReaderTimer();stopTyping();state.elapsedBeforePause=0;
  state.typingText=poem.text;state.typingIndex=0;state.timerDuration=0;readerPoem.textContent="";
  readerAuthor.textContent=poem.author?`— ${poem.author}`:"";
  const imageNumber=getImageNumber(state.readerIndex);
  setReaderImage(imageNumber);readerProgress.style.width="0%";
  startTyping();
}

function openReader(index, updateUrl = true) {
  if (!state.filteredPoems.length) return;

  state.readerIndex = index;
  state.readerOpen = true;
  state.paused = false;
  state.elapsedBeforePause = 0;

  reader.classList.add("open");
  reader.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";

  showReaderPoem();
  updateReaderPlaybackButton();
  const hint = $("#readerHint");
  if (hint) {
    hint.classList.remove("hide");
    clearTimeout(state.hintTimer);
    state.hintTimer = setTimeout(() => hint.classList.add("hide"), 3200);
  }
  if (updateUrl) {
    const poem = state.filteredPoems[state.readerIndex];
    if (poem) history.replaceState(null, "", makePoemLink(poem));
  }
  // A random track is preloaded during page startup; use it immediately
  // when the reader opens instead of downloading a different track on demand.
  playMusic();
  startWeather();
}

function closeReader() {
  if (state.downloadInProgress) return;
  state.readerOpen = false;
  state.paused = false;

  // Stop reader music when returning to the main page.
  audio.pause();
  updateMusicButton();

  stopReaderTimer();
  stopTyping();
  clearTimeout(state.hintTimer);
  stopWeather();

  reader.classList.remove("open");
  reader.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
  if (location.hash.startsWith("#poem=")) history.replaceState(null, "", location.pathname + location.search);
}

function changeReader(direction) {
  if (state.downloadInProgress || !state.readerOpen || !state.filteredPoems.length) return;

  state.readerIndex =
    (state.readerIndex + direction + state.filteredPoems.length) %
    state.filteredPoems.length;

  state.elapsedBeforePause = 0;
  readerPartFinished = false;
  showReaderPoem();

  // Every shayari change selects a different random song and a random
  // segment from that song; the rotation avoids repeating a song too soon.
  if (!audio.paused && songs.length > 1) {
    playRandomSong();
  }

  // The typing-completion callback starts the next countdown.
}

$("#backBtn").addEventListener("click", closeReader);

const readerMenu = $("#readerMenu");
const readerMenuToggle = $("#readerMenuToggle");
const readerMenuWrap = $("#readerMenuWrap");

function closeReaderMenu() {
  readerMenu.hidden = true;
  readerMenuToggle.setAttribute("aria-expanded", "false");
}

readerMenuToggle.addEventListener("click", (event) => {
  event.stopPropagation();
  const opening = readerMenu.hidden;
  readerMenu.hidden = !opening;
  readerMenuToggle.setAttribute("aria-expanded", String(opening));
});

readerMenuWrap.addEventListener("click", (event) => event.stopPropagation());

$("#readerCopyShayari").addEventListener("click", () => {
  const poem = state.filteredPoems[state.readerIndex];
  if (poem) copyPoemText(poem);
  closeReaderMenu();
});

$("#readerCopyLink").addEventListener("click", () => {
  const poem = state.filteredPoems[state.readerIndex];
  if (poem) copyPoemLink(poem);
  closeReaderMenu();
});

$("#readerShare").addEventListener("click", () => {
  const poem = state.filteredPoems[state.readerIndex];
  if (poem) sharePoem(poem);
  closeReaderMenu();
});

$("#readerDownload").addEventListener("click", (event) => {
  const poem = state.filteredPoems[state.readerIndex];
  if (poem) downloadPoem(poem, getImageNumber(state.readerIndex), event.currentTarget);
});

$("#readerDownloadVideo").addEventListener("click", (event) => {
  closeReaderMenu();
  downloadReaderVideo(event.currentTarget);
});

reader.addEventListener("click", (event) => {
  if (!readerMenuWrap.contains(event.target)) closeReaderMenu();
});

/* =========================
   25–30 SECOND AUTO CHANGE
========================= */

function stopReaderTimer() {
  clearTimeout(state.timerId);
  clearInterval(state.progressId);
  state.timerId = null;
  state.progressId = null;
}

function startReaderTimer() {
  stopReaderTimer();
  if(state.downloadInProgress||!state.readerOpen||state.paused||state.typingIndex<state.typingText.length)return;

  if (readerPartFinished) {
    changeReader(1);
    return;
  }

  // Each shayari stays on screen for a fresh random 25–30 seconds,
  // independent of the selected song segment.
  if (!state.timerDuration) {
    state.timerDuration = (25 + Math.floor(Math.random() * 6)) * 1000;
  }
  const duration = state.timerDuration;
  const remaining = Math.max(100, duration - state.elapsedBeforePause);
  state.timerStartedAt = Date.now() - state.elapsedBeforePause;
  state.progressId=setInterval(()=>{
    const elapsed=Date.now()-state.timerStartedAt;
    readerProgress.style.width=`${Math.min(elapsed/duration*100,100)}%`;
  },80);
  state.timerId=setTimeout(()=>{
    state.timerId=null;
    state.elapsedBeforePause=0;
    changeReader(1);
  },remaining);
}

function pauseReaderTimer() {
  if (state.paused || !state.readerOpen) return;

  state.paused = true;
  state.elapsedBeforePause = state.timerId === null
    ? 0
    : Math.min(Date.now() - state.timerStartedAt, state.timerDuration || CONFIG.autoChangeSeconds * 1000);

  stopReaderTimer();
  stopTyping();
  pauseWeather();
  updateReaderPlaybackButton();
}

function resumeReaderTimer() {
  if (!state.paused || !state.readerOpen) return;

  state.paused = false;
  resumeWeather();
  startTyping();
  updateReaderPlaybackButton();
}

/* =========================
   TOUCH / SWIPE / DOUBLE TAP
========================= */

reader.addEventListener("touchstart", (event) => {
  if (!state.readerOpen || event.target.closest("button, .reader-menu")) return;
  state.touchStartX = event.changedTouches[0].clientX;
  state.touchStartY = event.changedTouches[0].clientY;
}, { passive: true });

reader.addEventListener("touchend", (event) => {
  if (!state.readerOpen || event.target.closest("button, .reader-menu")) return;

  const deltaX = event.changedTouches[0].clientX - state.touchStartX;
  const deltaY = event.changedTouches[0].clientY - state.touchStartY;

  if (Math.abs(deltaX) > 55 && Math.abs(deltaX) > Math.abs(deltaY)) {
    changeReader(deltaX < 0 ? 1 : -1);
  } else if (Math.abs(deltaX) < 18 && Math.abs(deltaY) < 18) {
    toggleReaderPlayback();
  }
}, { passive: true });

$("#readerPlayPause").addEventListener("click", (event) => {
  event.stopPropagation();
  toggleReaderPlayback();
});

reader.addEventListener("dblclick", (event) => {
  if (event.target.closest("button")) return;
  closeReader();
});

document.addEventListener("keydown", (event) => {
  if (!state.readerOpen) return;

  if (event.key === "Escape") closeReader();
  if (event.key === "ArrowRight") changeReader(1);
  if (event.key === "ArrowLeft") changeReader(-1);
});

/* =========================
   BACKGROUND WEATHER EFFECT
   Snow-like particles
========================= */

const ctx = weatherCanvas.getContext("2d");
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

  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

  particles.forEach((particle) => {
    particle.y += particle.speed;
    particle.x += particle.drift;

    if (particle.y > window.innerHeight + 5) {
      particle.y = -5;
      particle.x = Math.random() * window.innerWidth;
    }

    if (particle.x > window.innerWidth + 5) particle.x = -5;
    if (particle.x < -5) particle.x = window.innerWidth + 5;

    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,255,255,${particle.opacity})`;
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
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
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
  if (state.readerOpen) resizeWeatherCanvas();
});

/* =========================
   DOWNLOAD SHAYARI POSTER
========================= */

/* Pick 3–7 complete words once per poem; reuse the same selection everywhere. */
const poemHighlightAssignments = new WeakMap();
function getPoemHighlight(poem) {
  if (!poem || typeof poem !== "object") return [];
  if (poemHighlightAssignments.has(poem)) return poemHighlightAssignments.get(poem);
  const original = String(poem.text ?? poem.poem ?? "");
  const words = [...original.matchAll(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:['’\-\u2010-\u2015][\p{L}\p{M}\p{N}]+)*/gu)];
  if (!words.length) { poemHighlightAssignments.set(poem, []); return []; }
  const targetCount = Math.min(7, 4 + Math.floor(Math.random() * 4));
  const maxSpacedCount = Math.ceil(words.length / 2);
  const count = Math.min(targetCount, maxSpacedCount);
  const indexes = [];
  // Pick complete words with at least one unhighlighted word between them.
  for (const index of shuffleArray(words.map((_,i)=>i))) {
    if (indexes.length >= count) break;
    if (indexes.every(selectedIndex => Math.abs(selectedIndex - index) > 1)) {
      indexes.push(index);
    }
  }
  indexes.sort((a,b)=>a-b);
  const selected = indexes.map(index=>({
    index, start:words[index].index, end:words[index].index+words[index][0].length,
    word:words[index][0]
  }));
  poemHighlightAssignments.set(poem,selected);
  return selected;
}
function formatPoemMarkup(text,poem) {
  const visible=String(text??""), highlights=getPoemHighlight(poem);
  let output="",cursor=0;
  highlights.forEach(item=>{
    if(item.end>visible.length||item.start<cursor)return;
    output+=escapeHTML(visible.slice(cursor,item.start));
    output+='<span class="poem-highlight">'+escapeHTML(visible.slice(item.start,item.end))+'</span>';
    cursor=item.end;
  });
  return output+escapeHTML(visible.slice(cursor));
}
function drawPoemCanvasLine(ctx,line,centerX,y,highlights,state) {
  const matches=[...line.matchAll(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:['’\-\u2010-\u2015][\p{L}\p{M}\p{N}]+)*/gu)];
  const selected=new Set(highlights.map(item=>item.index));
  const parts=[];let cursor=0;
  matches.forEach(match=>{
    const highlighted=selected.has(state.wordIndex);
    const color=highlighted?"#8B0000":"#FFFFFF";
    state.wordIndex++;
    if(match.index>cursor)parts.push({text:line.slice(cursor,match.index),color:"#FFFFFF",highlighted:false});
    parts.push({text:match[0],color,highlighted});
    cursor=match.index+match[0].length;
  });
  if(cursor<line.length)parts.push({text:line.slice(cursor),color:"#FFFFFF",highlighted:false});
  const total=parts.reduce((sum,part)=>sum+ctx.measureText(part.text).width,0);
  let x=centerX-total/2;ctx.textAlign="left";
  parts.forEach(part=>{
    ctx.fillStyle=part.color;
    ctx.shadowColor=part.highlighted?"rgba(139,0,0,.78)":"rgba(0,0,0,.62)";
    ctx.shadowBlur=part.highlighted?9:0;
    ctx.fillText(part.text,x,y);
    x+=ctx.measureText(part.text).width;
  });
  ctx.shadowBlur=0;
}

async function downloadPoem(poem, imageNumber, button = null) {
  if (state.downloadInProgress) {
    showToast("Your poster is already downloading. Please wait.");
    return;
  }
  if (!poem) return;

  state.downloadInProgress = true;
  const readerWasOpen = state.readerOpen;
  const readerWasPaused = state.paused;
  const originalButtonText = button ? button.textContent : "";
  const menu = button ? button.closest(".poem-menu, .reader-menu") : null;

  // Freeze the current reader poem and stop its countdown before any async work.
  if (readerWasOpen) {
    stopReaderTimer();
    stopTyping();
  }
  if (button) {
    button.disabled = true;
    button.textContent = "Downloading...";
    button.setAttribute("aria-busy", "true");
  }
  showToast("Preparing your poster...");

  try {
    const choice = window.prompt(
      "Choose a download size:\n\nMOBILE = 1080 × 1920\nLAPTOP = 1920 × 1080",
      "mobile"
    );
    if (choice === null) return;

    const format = choice.trim().toLowerCase();
    if (format !== "mobile" && format !== "laptop") {
      showToast("Please enter MOBILE or LAPTOP.");
      return;
    }

    const mobile = format === "mobile";
    const img = await preloadImage(imageNumber);
    if (!img || !img.complete || !img.naturalWidth || !img.naturalHeight) {
      throw new Error("The background image could not be loaded.");
    }
    if (img.decode) {
      try { await img.decode(); } catch (_) {
        if (!img.naturalWidth) throw new Error("The background image could not be processed.");
      }
    }

    const width = mobile ? 1080 : 1920;
    const height = mobile ? 1920 : 1080;
    const fontSpec = `600 ${mobile ? 112 : 78}px "Cormorant Garamond"`;
    if (document.fonts) {
      try {
        await document.fonts.load(fontSpec);
        await document.fonts.ready;
      } catch (fontError) {
        console.warn("Poster font load fallback:", fontError);
      }
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not create the poster canvas.");

    const artworkStyles = getComputedStyle(document.documentElement);
    const blur = artworkStyles.getPropertyValue("--alfaaz-art-blur").trim() || "3px";
    const brightness = artworkStyles.getPropertyValue("--alfaaz-art-brightness").trim() || ".72";
    const saturation = artworkStyles.getPropertyValue("--alfaaz-art-saturation").trim() || ".92";
    const opacityValue = Number(artworkStyles.getPropertyValue("--alfaaz-art-opacity").trim() || "1");
    const imageOpacity = Number.isFinite(opacityValue) ? opacityValue : 1;
    const overlayTop = artworkStyles.getPropertyValue("--alfaaz-overlay-top").trim() || "rgba(0,0,0,.28)";
    const overlayMiddle = artworkStyles.getPropertyValue("--alfaaz-overlay-mid").trim() || "rgba(0,0,0,.38)";
    const overlayBottom = artworkStyles.getPropertyValue("--alfaaz-overlay-bottom").trim() || "rgba(0,0,0,.52)";

    ctx.fillStyle = "#111014";
    ctx.fillRect(0, 0, width, height);
    const scale = Math.max(width / img.naturalWidth, height / img.naturalHeight);
    const drawWidth = img.naturalWidth * scale;
    const drawHeight = img.naturalHeight * scale;
    ctx.save();
    ctx.filter = "blur(" + blur + ") brightness(" + brightness + ") saturate(" + saturation + ")";
    ctx.globalAlpha = imageOpacity;
    ctx.drawImage(img, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
    ctx.restore();

    const overlay = ctx.createLinearGradient(0, 0, 0, height);
    overlay.addColorStop(0, overlayTop);
    overlay.addColorStop(.48, overlayMiddle);
    overlay.addColorStop(1, overlayBottom);
    ctx.fillStyle = overlay;
    ctx.fillRect(0, 0, width, height);

    // Add a still snowfall layer to exported posters, matching the live reader effect.
    // The downloaded PNG captures one frame of snow for both mobile and desktop sizes.
    const snowCount = mobile ? 92 : 118;
    ctx.save();
    for (let i = 0; i < snowCount; i++) {
      const depth = Math.random();
      const radius = .8 + depth * 2.1;
      const x = Math.random() * width;
      const y = Math.random() * height;
      const alpha = .20 + depth * .42;
      const drift = (Math.random() - .5) * (1.5 + depth * 2.5);
      const fallLength = 1.5 + depth * 5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + drift, y + fallLength);
      ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
      ctx.lineWidth = Math.max(.8, radius * .7);
      ctx.lineCap = "round";
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,255,${alpha})`;
      ctx.shadowColor = "rgba(255,255,255,.55)";
      ctx.shadowBlur = depth > .72 ? 5 : 1.5;
      ctx.fill();
    }
    ctx.restore();

    const maxWidth = width * (mobile ? .82 : .78);
    const maxHeight = height * (mobile ? .68 : .70);
    const paragraphs = String(poem.text).split("\n");
    const buildLines = (fontSize) => {
      ctx.font = `600 ${fontSize}px "Cormorant Garamond", Georgia, serif`;
      const lines = [];
      paragraphs.forEach(paragraph => {
        if (!paragraph.trim()) { lines.push(""); return; }
        const words = paragraph.trim().split(/\s+/);
        let line = "";
        words.forEach(word => {
          const candidate = line ? line + " " + word : word;
          if (line && ctx.measureText(candidate).width > maxWidth) {
            lines.push(line);
            line = word;
          } else line = candidate;
        });
        if (line) lines.push(line);
      });
      return lines;
    };

    let fontSize = mobile ? 104 : 72;
    let lines = buildLines(fontSize);
    let lineHeight = fontSize * 1.42;
    while (lines.length * lineHeight > maxHeight && fontSize > (mobile ? 44 : 36)) {
      fontSize -= 2;
      lines = buildLines(fontSize);
      lineHeight = fontSize * 1.45;
    }

    ctx.font = `600 ${fontSize}px "Cormorant Garamond", Georgia, serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const highlight = getPoemHighlight(poem);
    const occurrenceState = { wordIndex: 0 };
    ctx.shadowColor = "rgba(0,0,0,.62)";
    ctx.shadowBlur = 10;
    const totalTextHeight = lines.length * lineHeight;
    let y = (height - totalTextHeight) / 2 + lineHeight / 2;
    lines.forEach(line => {
      drawPoemCanvasLine(ctx, line, width / 2, y, highlight, occurrenceState);
      y += lineHeight;
    });
    ctx.shadowBlur = 0;

    const blob = await new Promise((resolve,reject) => {
      canvas.toBlob(result => result ? resolve(result) : reject(new Error("Could not generate the PNG image.")), "image/png");
    });
    if (!blob || blob.size < 1000) throw new Error("Poster file empty ya incomplete hai.");

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = mobile ? "alfaaz-shayari-mobile.png" : "alfaaz-shayari-desktop.png";
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
    showToast("Shayari downloaded!");
  } catch (error) {
    console.error("ALFAAZ poster download failed:", error);
    showToast(error.message || "Poster download failed. Please try again.");
  } finally {
    state.downloadInProgress = false;
    if (button) {
      button.disabled = false;
      button.textContent = originalButtonText || "Download";
      button.removeAttribute("aria-busy");
    }
    if (menu) menu.hidden = true;

    // Resume from a fresh 25–30 seconds only if the reader was playing before download.
    if (readerWasOpen && state.readerOpen && !readerWasPaused) {
      state.paused = false;
      state.elapsedBeforePause = 0;
      if (state.typingIndex < state.typingText.length) startTyping();
      else startReaderTimer();
    }
  }
}


/* =========================
   DOWNLOAD READER AS VIDEO
========================= */

async function downloadReaderVideo(button) {
  if (state.downloadInProgress || !state.readerOpen) return;
  const poem = state.filteredPoems[state.readerIndex];
  if (!poem) return;

  const canvasCaptureSupported = HTMLCanvasElement.prototype.captureStream;
  const audioCapture = audio.captureStream || audio.mozCaptureStream;
  if (!window.MediaRecorder || !canvasCaptureSupported || !audioCapture) {
    showToast("Video recording is not supported in this browser. Please use an updated Chrome or Edge browser.");
    return;
  }

  state.downloadInProgress = true;
  showVideoDownloadOverlay();
  const wasPaused = state.paused;
  const oldButtonText = button.textContent;
  stopReaderTimer();
  stopTyping();
  state.typingText = poem.text;
  state.typingIndex = poem.text.length;
  readerPoem.innerHTML = formatPoemMarkup(poem.text, poem);
  button.disabled = true;
  button.textContent = "Preparing...";
  button.setAttribute("aria-busy", "true");

  let animationFrame = null;
  let recorder = null;
  let combinedStream = null;
  let audioStream = null;
  let videoStream = null;
  let recordingPromise = null;
  let recordingStarted = false;

  try {
    if (audio.paused) {
      await playMusic();
      if (audio.paused) throw new Error("Music could not start. Press Play and try the video download again.");
    }

    const imageNumber = getImageNumber(state.readerIndex);
    const image = await preloadImage(imageNumber);
    if (!image || !image.complete || !image.naturalWidth) {
      throw new Error("Background image could not be loaded. Please try again.");
    }
    if (document.fonts) {
      try {
        await document.fonts.load('600 44px "Cormorant Garamond"');
        await document.fonts.ready;
      } catch (_) {}
    }

    const canvas = document.createElement("canvas");
    canvas.width = 720;
    canvas.height = 1280;
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("Video canvas could not be created.");

    const backgroundCanvas = document.createElement("canvas");
    backgroundCanvas.width = canvas.width;
    backgroundCanvas.height = canvas.height;
    const backgroundContext = backgroundCanvas.getContext("2d", { alpha: false });
    if (!backgroundContext) throw new Error("Video background could not be prepared.");

    const scale = Math.max(canvas.width / image.naturalWidth, canvas.height / image.naturalHeight);
    const drawWidth = image.naturalWidth * scale;
    const drawHeight = image.naturalHeight * scale;
    backgroundContext.fillStyle = "#17151b";
    backgroundContext.fillRect(0, 0, canvas.width, canvas.height);
    backgroundContext.save();
    backgroundContext.filter = "brightness(0.42) saturate(0.86)";
    backgroundContext.drawImage(image, (canvas.width - drawWidth) / 2, (canvas.height - drawHeight) / 2, drawWidth, drawHeight);
    backgroundContext.restore();

    const backgroundShade = backgroundContext.createLinearGradient(0, 0, 0, canvas.height);
    backgroundShade.addColorStop(0, "rgba(0,0,0,.48)");
    backgroundShade.addColorStop(0.44, "rgba(0,0,0,.40)");
    backgroundShade.addColorStop(1, "rgba(0,0,0,.72)");
    backgroundContext.fillStyle = backgroundShade;
    backgroundContext.fillRect(0, 0, canvas.width, canvas.height);

    const maxTextWidth = canvas.width * 0.84;
    let fontSize = 44;
    let lineHeight = fontSize * 1.48;
    const buildVideoLines = () => {
      context.font = '600 ' + fontSize + 'px "Cormorant Garamond", Georgia, serif';
      const result = [];
      String(poem.text).split("\n").forEach(paragraph => {
        if (!paragraph.trim()) { result.push(""); return; }
        let line = "";
        paragraph.trim().split(/\s+/).forEach(word => {
          const candidate = line ? line + " " + word : word;
          if (line && context.measureText(candidate).width > maxTextWidth) {
            result.push(line);
            line = word;
          } else line = candidate;
        });
        if (line) result.push(line);
      });
      return result;
    };

    let poemLines = buildVideoLines();
    while (poemLines.length * lineHeight > canvas.height * 0.76 && fontSize > 25) {
      fontSize -= 1;
      lineHeight = fontSize * 1.48;
      poemLines = buildVideoLines();
    }

    const snow = Array.from({ length: 38 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      size: Math.random() * 2.5 + 1,
      speed: Math.random() * 1.1 + 0.35,
      drift: Math.random() * 0.7 - 0.35,
      opacity: Math.random() * 0.5 + 0.25
    }));

    const highlights = getPoemHighlight(poem);
    const wordState = { wordIndex: 0 };
    const durationMs = (25 + Math.floor(Math.random() * 6)) * 1000;
    const startTime = performance.now();
    const poemLayer = document.createElement("canvas");
    poemLayer.width = canvas.width;
    poemLayer.height = canvas.height;
    const poemContext = poemLayer.getContext("2d");
    if (!poemContext) throw new Error("Shayari text layer could not be prepared.");
    poemContext.font = '600 ' + fontSize + 'px "Cormorant Garamond", Georgia, serif';
    poemContext.textBaseline = "middle";
    let y = (canvas.height - poemLines.length * lineHeight) / 2 + lineHeight / 2;
    poemLines.forEach(line => {
      drawPoemCanvasLine(poemContext, line, canvas.width / 2, y, highlights, wordState);
      y += lineHeight;
    });

    const drawFrame = (now) => {
      const elapsed = Math.min(now - startTime, durationMs);
      context.drawImage(backgroundCanvas, 0, 0);
      snow.forEach(particle => {
        particle.y += particle.speed;
        particle.x += particle.drift;
        if (particle.y > canvas.height + 5) {
          particle.y = -5;
          particle.x = Math.random() * canvas.width;
        }
        if (particle.x > canvas.width + 5) particle.x = -5;
        if (particle.x < -5) particle.x = canvas.width + 5;
        context.beginPath();
        context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
        context.fillStyle = "rgba(255,255,255," + particle.opacity + ")";
        context.fill();
      });
      context.drawImage(poemLayer, 0, 0);
      context.fillStyle = "rgba(255,255,255,.35)";
      context.fillRect(0, canvas.height - 3, canvas.width, 3);
      context.fillStyle = "rgba(255,255,255,.82)";
      context.fillRect(0, canvas.height - 3, canvas.width * (elapsed / durationMs), 3);
      if (elapsed < durationMs) animationFrame = requestAnimationFrame(drawFrame);
    };

    // Capture both streams from the same page session so the downloaded video
    // contains the existing animated snow, poem and currently playing music.
    videoStream = canvas.captureStream(24);
    audioStream = audioCapture.call(audio);
    const audioTracks = audioStream.getAudioTracks();
    if (!audioTracks.length) throw new Error("The browser did not provide an audio track. Try again after starting the music.");

    combinedStream = new MediaStream([
      ...videoStream.getVideoTracks(),
      ...audioTracks
    ]);

    // Prefer MP4 when supported, otherwise use WebM with a matching file extension.
    // Chromium builds commonly support WebM recording even when MP4 recording is unavailable.
    const recorderTypes = [
      { mime: "video/mp4;codecs=avc1.42E01E,mp4a.40.2", extension: "mp4" },
      { mime: "video/mp4", extension: "mp4" },
      { mime: "video/webm;codecs=vp9,opus", extension: "webm" },
      { mime: "video/webm;codecs=vp8,opus", extension: "webm" },
      { mime: "video/webm", extension: "webm" }
    ];
    const supportedType = recorderTypes.find(item =>
      typeof MediaRecorder.isTypeSupported === "function" &&
      MediaRecorder.isTypeSupported(item.mime)
    );
    if (!supportedType) throw new Error("This browser cannot record a downloadable video. Please update your browser.");

    recorder = new MediaRecorder(combinedStream, {
      mimeType: supportedType.mime,
      videoBitsPerSecond: 2500000,
      audioBitsPerSecond: 128000
    });

    const chunks = [];
    recordingPromise = new Promise((resolve, reject) => {
      recorder.ondataavailable = event => {
        if (event.data && event.data.size > 0) chunks.push(event.data);
      };
      recorder.onerror = event => reject(event.error || new Error("Video recording failed."));
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: recorder.mimeType || supportedType.mime });
        resolve(blob);
      };
    });

    // Draw a real first frame before recording starts; this avoids a blank opening frame.
    drawFrame(startTime);
    recorder.start(1000);
    recordingStarted = true;
    button.textContent = "Recording...";
    showToast("Video recording started. Please keep this tab open.");

    // Periodically flush encoded chunks. This keeps long recordings from
    // holding all encoded data until the final stop event.
    const flushTimer = window.setInterval(() => {
      if (recorder && recorder.state === "recording") {
        try { recorder.requestData(); } catch (_) {}
      }
    }, 1000);

    await new Promise(resolve => window.setTimeout(resolve, durationMs));
    window.clearInterval(flushTimer);
    if (recorder.state !== "inactive") recorder.stop();
    const videoBlob = await recordingPromise;
    if (!videoBlob || videoBlob.size < 10000) {
      throw new Error("The video file was empty or incomplete. Please try downloading again.");
    }

    const safeName = String(poem.text)
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 55) || "shayari";
    const url = URL.createObjectURL(videoBlob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "alfaaz-" + safeName + "." + supportedType.extension;
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    showToast("Shayari video downloaded!");
  } catch (error) {
    console.error("ALFAAZ video download failed:", error);
    showToast(error.message || "Video download failed. Please try again.");
  } finally {
    if (animationFrame !== null) cancelAnimationFrame(animationFrame);
    if (recorder && recorder.state !== "inactive") {
      try { recorder.stop(); } catch (_) {}
    }
    if (combinedStream) combinedStream.getTracks().forEach(track => track.stop());
    if (videoStream) videoStream.getTracks().forEach(track => track.stop());
    if (audioStream) audioStream.getTracks().forEach(track => track.stop());
    state.downloadInProgress = false;
    hideVideoDownloadOverlay();
    state.timerDuration = 0;
    state.elapsedBeforePause = 0;
    readerPartFinished = false;
    button.disabled = false;
    button.textContent = oldButtonText;
    button.removeAttribute("aria-busy");
    if (state.readerOpen && !wasPaused) {
      state.paused = false;
      startReaderTimer();
    }
    updateReaderPlaybackButton();
  }
}

/* =========================
   MUSIC PLAYER - MP3
========================= */

// Only these selected MP3 tracks are allowed in the random playlist.
const allowedSongNumbers = [3, 5, 6, 9, 12, 13, 14, 15, 26, 28];
const songs = allowedSongNumbers.map(songPath);
const SONG_ROTATION_KEY="alfaaz-song-rotation-v1";
function readSongRotation(){
  try{
    const saved=JSON.parse(localStorage.getItem(SONG_ROTATION_KEY)||"{}");
    const played=Array.isArray(saved.played)?[...new Set(saved.played.filter(i=>Number.isInteger(i)&&i>=0&&i<songs.length))]:[];
    const last=Number.isInteger(saved.last)&&saved.last>=0&&saved.last<songs.length?saved.last:null;
    return {played,last};
  }catch(_){return {played:[],last:null};}
}
function chooseRandomSongIndex(){
  if(!songs.length)return 0;
  const rotation=readSongRotation();
  let remaining=songs.map((_,i)=>i).filter(i=>!rotation.played.includes(i));
  const newCycle=remaining.length===0;
  if(newCycle){
    remaining=songs.map((_,i)=>i);
    if(remaining.length>1&&rotation.last!==null)remaining=remaining.filter(i=>i!==rotation.last);
  }
  const selected=remaining[Math.floor(Math.random()*remaining.length)];
  const played=newCycle?[selected]:[...rotation.played,selected];
  try{localStorage.setItem(SONG_ROTATION_KEY,JSON.stringify({played,last:selected}));}catch(_){}
  return selected;
}

// Soft background playback. Browsers require a real user gesture before audio.
audio.preload = "auto";
audio.volume = 0.32;
audio.muted = false;
audio.playbackRate = 0.94;
audio.preservesPitch = false;
if ("webkitPreservesPitch" in audio) audio.webkitPreservesPitch = false;

function updateMusicButton() {
  musicBtn.textContent = audio.paused ? "♫" : "Ⅱ";
  musicBtn.title = audio.paused ? "Play music" : "Pause music";
  musicBtn.setAttribute("aria-label", audio.paused ? "Play music" : "Pause music");
}

const SONG_PART_COUNT = 20;
const playedPartsBySong = new Map();
let pendingRandomSongStart = false;
let currentSongPartEnd = 0;
let changingSongPart = false;
let readerPartFinished = false;

function loadSong(index) {
  if (!songs.length) return;

  state.currentSong = (index + songs.length) % songs.length;
  audio.pause();
  pendingRandomSongStart = true;
  currentSongPartEnd = 0;
  audio.src = songs[state.currentSong];
  audio.load();
}

async function prepareRandomSongStart() {
  if (!pendingRandomSongStart) return;

  if (audio.readyState < 1) {
    await new Promise((resolve, reject) => {
      const onReady = () => { cleanup(); resolve(); };
      const onError = () => { cleanup(); reject(new Error("Song metadata could not load")); };
      const cleanup = () => {
        audio.removeEventListener("loadedmetadata", onReady);
        audio.removeEventListener("error", onError);
      };
      audio.addEventListener("loadedmetadata", onReady, { once: true });
      audio.addEventListener("error", onError, { once: true });
    });
  }

  if (!pendingRandomSongStart) return;
  if (Number.isFinite(audio.duration) && audio.duration > 0) {
    const songKey = state.currentSong;
    let playedParts = playedPartsBySong.get(songKey) || [];
    if (playedParts.length >= SONG_PART_COUNT) playedParts = [];

    const availableParts = Array.from({ length: SONG_PART_COUNT }, (_, i) => i)
      .filter(i => !playedParts.includes(i));
    const selectedPart = availableParts[Math.floor(Math.random() * availableParts.length)];
    playedParts.push(selectedPart);
    playedPartsBySong.set(songKey, playedParts);

    let start;
    if (state.readerOpen) {
      // Keep one random track segment running for the full shayari display.
      const segmentLength = Math.min(40, audio.duration);
      start = Math.random() * Math.max(0, audio.duration - segmentLength);
      currentSongPartEnd = Math.min(audio.duration, start + segmentLength);
    } else {
      const partLength = audio.duration / SONG_PART_COUNT;
      start = selectedPart * partLength;
      currentSongPartEnd = selectedPart === SONG_PART_COUNT - 1
        ? audio.duration
        : (selectedPart + 1) * partLength;
    }
    readerPartFinished = false;
    audio.currentTime = Math.min(start + 0.05, Math.max(0, audio.duration - 0.1));
  }
  pendingRandomSongStart = false;
}

async function playNextRandomPart() {
  if (changingSongPart || audio.paused) return;
  changingSongPart = true;

  // In the reader, one complete random song segment belongs to one shayari.
  // Do not start another segment until the next shayari is shown.
  if (state.readerOpen) {
    readerPartFinished = true;
    if (state.typingIndex >= state.typingText.length && !state.paused) {
      changeReader(1);
    }
    changingSongPart = false;
    return;
  }

  const playedParts = playedPartsBySong.get(state.currentSong) || [];
  if (playedParts.length >= SONG_PART_COUNT) {
    changingSongPart = false;
    await playRandomSong();
    return;
  }

  pendingRandomSongStart = true;
  await prepareRandomSongStart();
  changingSongPart = false;
}

let songTransitionId = 0;

async function fadeAudioVolume(target, duration, token) {
  const start = audio.volume;
  const steps = 12;
  for (let step = 1; step <= steps; step++) {
    if (token !== songTransitionId) return;
    audio.volume = start + (target - start) * (step / steps);
    await new Promise(resolve => window.setTimeout(resolve, duration / steps));
  }
}

async function playMusic(token = songTransitionId) {
  try {
    if (!songs.length) { showToast('No MP3 files were found in the playlist.'); return; }
    if (!audio.getAttribute('src')) loadSong(state.currentSong);
    audio.muted = false;
    audio.volume = 0;
    const playRequest = audio.play();
    if (playRequest && typeof playRequest.then === 'function') await playRequest;
    await prepareRandomSongStart();
    if (token === songTransitionId) await fadeAudioVolume(0.32, 220, token);
    state.musicStarted = true;
    updateMusicButton();
  } catch (error) {
    console.error('Music playback error:', error);
    showToast(error && error.name === 'NotAllowedError' ? 'Click the music button above to start playback.' : 'The MP3 could not be loaded. Please check your internet connection and the songs folder.');
    updateMusicButton();
  }
}

function pauseMusic() { audio.pause(); updateMusicButton(); }

async function transitionToSong(index) {
  const token = ++songTransitionId;
  if (!audio.paused) await fadeAudioVolume(0, 180, token);
  if (token !== songTransitionId) return;
  loadSong(index);
  await playMusic(token);
}

async function nextSong() { await transitionToSong(state.currentSong + 1); }
async function previousSong() { await transitionToSong(state.currentSong - 1); }
async function playRandomSong() {
  if (!songs.length) return;
  await transitionToSong(chooseRandomSongIndex());
}
musicBtn.addEventListener("click", () => {
  if (audio.paused) {
    if (!audio.getAttribute("src")) loadSong(state.currentSong);
    playMusic();
  } else {
    pauseMusic();
  }
});

prevSongBtn.addEventListener("click", previousSong);
nextSongBtn.addEventListener("click", nextSong);
randomSongBtn.addEventListener("click", playRandomSong);

audio.addEventListener("play", updateMusicButton);
audio.addEventListener("pause", updateMusicButton);

audio.addEventListener("timeupdate", () => {
  if (currentSongPartEnd > 0 && audio.currentTime >= currentSongPartEnd - 0.12) {
    playNextRandomPart();
  }
});

audio.addEventListener("ended", () => {
  if (!changingSongPart) playRandomSong();
});

audio.addEventListener("error", () => {
  console.error("Audio file could not be loaded:", audio.src);
  showToast("The selected MP3 could not be loaded. Please check the songs folder.");
  updateMusicButton();
});

/* =========================
   THEME SWITCH
========================= */

function setTheme(isDark) {
  document.body.classList.toggle("dark", isDark);
  themeIcon.textContent = isDark ? "☀" : "☾";

  try {
    localStorage.setItem("alfaaz-theme", isDark ? "dark" : "light");
  } catch (_) {}
}

try {
  setTheme(localStorage.getItem("alfaaz-theme") === "dark");
} catch (_) {
  setTheme(false);
}

themeBtn.addEventListener("click", () => {
  setTheme(!document.body.classList.contains("dark"));
});

/* =========================
   TOAST MESSAGE
========================= */

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(state.toastTimer);

  state.toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2200);
}

/* =========================
   START WEBSITE
========================= */

async function init() {
  preloadImages();

  const heroImage = $("#heroImage");
  if (heroImage) {
    const initialHeroNumber = Math.floor(Math.random() * CONFIG.totalImages) + 1;
    heroImage.fetchPriority = "high";
    heroImage.decoding = "async";
    heroImage.dataset.imageNumber = String(initialHeroNumber);
    lastHeroImage = initialHeroNumber;
    preloadImage(initialHeroNumber).then(img => {
      if (img) heroImage.src = img.src;
    });
  }

  loadSong(chooseRandomSongIndex());
  await loadAllPoems();
}

init();
/* =========================
   RANDOM HERO IMAGE
========================= */

function changeHeroImage() {
  const heroImage = document.getElementById("heroImage");
  if (!heroImage || heroImage.dataset.isChanging === "true") return;

  let randomNumber;
  do {
    randomNumber = Math.floor(Math.random() * CONFIG.totalImages) + 1;
  } while (randomNumber === lastHeroImage && CONFIG.totalImages > 1);

  // Reuse the decoded image cache so the next artwork appears immediately.
  heroImage.dataset.isChanging = "true";

  const showNextImage = () => {
    heroImage.classList.add("image-changing");

    window.setTimeout(() => {
      heroImage.src = nextImage.src;
      heroImage.dataset.imageNumber = String(randomNumber);
      lastHeroImage = randomNumber;

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          heroImage.classList.remove("image-changing");
          heroImage.dataset.isChanging = "false";
        });
      });
    }, 650);
  };

  preloadImage(randomNumber).then(nextImage => {
    if (nextImage && nextImage.naturalWidth > 0) {
      showNextImage();
    } else {
      heroImage.dataset.isChanging = "false";
    }
  });
}

const heroArt = document.querySelector(".hero-art");
if (heroArt) {
  let heroDownloadTimer = null;
  let heroDownloadButton = heroArt.querySelector(".hero-download-btn");

  if (!heroDownloadButton) {
    heroDownloadButton = document.createElement("button");
    heroDownloadButton.type = "button";
    heroDownloadButton.className = "hero-download-btn";
    heroDownloadButton.textContent = "↓ Download image";
    heroDownloadButton.setAttribute("aria-label", "Download this hero image");
    heroArt.appendChild(heroDownloadButton);
  }

  heroArt.addEventListener("click", (event) => {
    if (event.target === heroDownloadButton) return;

    heroDownloadButton.classList.add("show");
    clearTimeout(heroDownloadTimer);
    heroDownloadTimer = setTimeout(() => {
      heroDownloadButton.classList.remove("show");
    }, 3000);
  });

  heroDownloadButton.addEventListener("click", (event) => {
    event.stopPropagation();

    const currentNumber = Number(heroImage?.dataset.imageNumber) ||
      lastHeroImage || 1;
    const link = document.createElement("a");
    link.href = imagePath(currentNumber);
    link.download = `alfaaz-image-${currentNumber}.jpg`;
    document.body.appendChild(link);
    link.click();
    link.remove();

    heroDownloadButton.classList.remove("show");
    clearTimeout(heroDownloadTimer);
    showToast("Image download start ho gaya!");
  });
}

// Keep the opening artwork steady, then transition to a new image every 7 seconds.
window.setInterval(changeHeroImage, 7000);
