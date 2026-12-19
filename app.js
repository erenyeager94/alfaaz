
"use strict";

// =============================================
// ALFAAZ — MAIN CONFIGURATION
// =============================================

// Images ki total quantity yahan set karo.
const IMAGE_COUNT = 13;

// Image naming: img (1).jpg, img (2).jpg ...
const IMAGES = Array.from(
  { length: IMAGE_COUNT },
  (_, i) => `images/img%20(${i + 1}).jpg`
);

const PAGE_SIZE = 12;

// Shayari categories
const CATEGORIES = [
  {
    key: "all",
    name: "All",
    file: null,
    icon: "✧",
    color: "#d8a9c8"
  },
  {
    key: "attitude",
    name: "Attitude",
    file: "data/attitude.txt",
    icon: "✦",
    color: "#e9bd91"
  },
  {
    key: "love",
    name: "Love",
    file: "data/love.txt",
    icon: "♡",
    color: "#f0a8c7"
  },
  {
    key: "heart",
    name: "Heart Touching",
    file: "data/heart.txt",
    icon: "☾",
    color: "#9fcde8"
  },
  {
    key: "sad",
    name: "Sad · Bewafa",
    file: "data/sad.txt",
    icon: "❀",
    color: "#bba3e8"
  },
  {
    key: "classic",
    name: "Mashhoor Shayar",
    file: "data/shayaris.json",
    icon: "❝",
    color: "#d5b47e"
  }
];

const CATEGORY_MAP = Object.fromEntries(
  CATEGORIES.map(c => [c.key, c])
);

// Random reader themes
const THEMES = [
  { accent: "#ffc8e4", overlay: "rgba(47,17,40,.43)" },
  { accent: "#d5c5ff", overlay: "rgba(30,21,59,.44)" },
  { accent: "#ffdab5", overlay: "rgba(64,34,19,.43)" },
  { accent: "#bce6ff", overlay: "rgba(15,37,59,.45)" },
  { accent: "#c6f0d8", overlay: "rgba(17,43,34,.44)" },
  { accent: "#ffc2cb", overlay: "rgba(62,15,32,.46)" },
  { accent: "#ffe4a9", overlay: "rgba(63,44,17,.43)" },
  { accent: "#e0d9ff", overlay: "rgba(25,24,55,.46)" },
  { accent: "#efc5ff", overlay: "rgba(52,24,65,.44)" },
  { accent: "#d6e9c0", overlay: "rgba(29,44,27,.45)" }
];

// =============================================
// APP STATE
// =============================================

const $ = id => document.getElementById(id);

let allShayaris = [];
let visibleCount = PAGE_SIZE;

let activeCategory = "all";
let searchQuery = "";
let sortMode = "random";

let currentShayari = null;
let currentImage = "";
let currentTheme = null;

let lastImage = "";
let lastThemeIndex = -1;

let toastTimer;

// =============================================
// UTILITIES
// =============================================

function randomItem(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function getRandomImage() {
  if (!IMAGES.length) return "";

  let image = randomItem(IMAGES);

  if (IMAGES.length > 1) {
    while (image === lastImage) {
      image = randomItem(IMAGES);
    }
  }

  lastImage = image;
  return image;
}

function getRandomTheme() {
  let index = Math.floor(Math.random() * THEMES.length);

  if (THEMES.length > 1) {
    while (index === lastThemeIndex) {
      index = Math.floor(Math.random() * THEMES.length);
    }
  }

  lastThemeIndex = index;

  return THEMES[index];
}

function showToast(message) {
  const toast = $("toast");

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2000);
}

// =============================================
// SHAYARI TEXT PARSER
// =============================================

// IMPORTANT:
// Original ending punctuation bilkul preserve hota hai.
// Example: ......!!! remains ......!!!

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

    // Heading skip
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

  // Last poem, even if it has no ending marker
  if (buffer.length) {
    result.push(buffer.join("\n"));
  }

  return result.filter(Boolean);
}

// =============================================
// LOAD DATA FILES
// =============================================

async function loadShayaris() {
  $("count").textContent = "Loading poems...";

  const requests = CATEGORIES
    .filter(c => c.file)
    .map(async category => {

      try {
        const response = await fetch(category.file);

        if (!response.ok) {
          throw new Error(`Cannot load ${category.file}`);
        }

        if (category.file.endsWith(".json")) {
          const data = await response.json();

          return data
            .filter(item => item.poem)
            .map(item => ({
              poem: item.poem,
              author: item.author || "",
              category: category.key
            }));
        }

        const text = await response.text();

        return parseShayari(text).map(poem => ({
          poem,
          author: "",
          category: category.key
        }));

      } catch (error) {
        console.error(error);
        return [];
      }
    });

  const results = await Promise.all(requests);

  allShayaris = results.flat();

  // Duplicate removal

  const seen = new Set();

  allShayaris = allShayaris.filter(item => {
    const key = item.poem.replace(/\s+/g, "");

    if (seen.has(key)) return false;

    seen.add(key);
    return true;
  });

  renderEverything();
}

// =============================================
// CATEGORY DESIGN
// =============================================

function renderCategories() {
  const container = $("chips");

  container.replaceChildren();

  CATEGORIES.forEach(category => {
    const count = category.key === "all"
      ? allShayaris.length
      : allShayaris.filter(
          s => s.category === category.key
        ).length;

    if (category.key !== "all" && count === 0) return;

    const button = document.createElement("button");

    button.className =
      "category-card" +
      (activeCategory === category.key ? " active" : "");

    button.style.setProperty("--cat-color", category.color);

    const icon = document.createElement("span");
    icon.className = "category-icon";
    icon.textContent = category.icon;

    const name = document.createElement("span");
    name.className = "category-name";
    name.textContent = category.name;

    const total = document.createElement("span");
    total.className = "category-count";
    total.textContent = `${count} Shayari`;

    button.append(icon, name, total);

    button.onclick = () => {
      activeCategory = category.key;
      visibleCount = PAGE_SIZE;

      renderEverything();

      $("collection").scrollIntoView?.({
        behavior: "smooth",
        block: "start"
      });
    };

    container.append(button);
  });

  $("totalCount").textContent =
    `${allShayaris.length} poems`;
}

// =============================================
// SEARCH
// =============================================

function getFilteredShayaris() {
  let list = allShayaris.filter(item => {

    const categoryMatch =
      activeCategory === "all" ||
      item.category === activeCategory;

    const searchMatch =
      !searchQuery ||
      item.poem.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.author.toLowerCase().includes(searchQuery.toLowerCase());

    return categoryMatch && searchMatch;
  });

  if (sortMode === "random") {
    list = [...list];

    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
  }

  return list;
}

// =============================================
// POEM CARD
// =============================================

function createPoemCard(item, index) {
  const card = document.createElement("article");
  card.className = "poem-card";

  const top = document.createElement("div");
  top.className = "poem-top";

  const number = document.createElement("span");
  number.className = "poem-index";
  number.textContent = `NO. ${String(index + 1).padStart(3, "0")}`;

  const category = document.createElement("span");
  category.className = "poem-category";
  category.textContent =
    CATEGORY_MAP[item.category]?.name || "Shayari";

  top.append(number, category);

  const poem = document.createElement("div");
  poem.className = "poem-text";
  poem.textContent = item.poem;

  card.append(top, poem);

  if (item.author) {
    const author = document.createElement("div");
    author.className = "poem-author";
    author.textContent = "— " + item.author;
    card.append(author);
  }

  const actions = document.createElement("div");
  actions.className = "poem-actions";

  const view = document.createElement("button");
  view.className = "view-btn";
  view.textContent = "◉ View";
  view.onclick = () => openReader(item);

  const copy = document.createElement("button");
  copy.textContent = "▣ Copy";
  copy.onclick = () => copyShayari(item);

  const download = document.createElement("button");
  download.textContent = "↓ Download";
  download.onclick = () => downloadPoster(item);

  actions.append(view, copy, download);

  card.append(actions);

  return card;
}

// =============================================
// RENDER COLLECTION
// =============================================

function renderCollection() {
  const list = getFilteredShayaris();

  const feed = $("feed");
  feed.replaceChildren();

  $("count").textContent =
    `${list.length} Shayari`;

  const active = CATEGORY_MAP[activeCategory];

  $("collectionTitle").textContent =
    activeCategory === "all"
      ? "All the words."
      : active.name + ".";

  if (!list.length) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent =
      "No Shayari found. Try another search or category.";

    feed.append(empty);

    $("more").hidden = true;
    return;
  }

  list.slice(0, visibleCount).forEach((item, index) => {
    feed.append(createPoemCard(item, index));
  });

  $("more").hidden = list.length <= visibleCount;
}

// =============================================
// FULL SCREEN READER
// =============================================

function openReader(item) {
  currentShayari = item;
  currentImage = getRandomImage();
  currentTheme = getRandomTheme();

  $("readerPoem").textContent = item.poem;

  $("readerAuthor").textContent =
    item.author ? "— " + item.author : "";

  $("readerBg").style.backgroundImage =
    `url("${currentImage}")`;

  $("readerOverlay").style.background =
    currentTheme.overlay;

  $("reader").style.setProperty(
    "--reader-accent",
    currentTheme.accent
  );

  $("viewModal").classList.add("show");
  $("viewModal").setAttribute("aria-hidden", "false");

  document.body.style.overflow = "hidden";
}

function closeReader() {
  $("viewModal").classList.remove("show");

  $("viewModal").setAttribute("aria-hidden", "true");

  document.body.style.overflow = "";
}

$("closeModal").onclick = closeReader;

$("viewModal").addEventListener("click", event => {
  if (event.target === $("viewModal")) {
    closeReader();
  }
});

document.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    closeReader();
  }
});

// =============================================
// COPY SHAYARI
// =============================================

async function copyShayari(item) {
  const text = item.poem +
    (item.author ? "\n\n— " + item.author : "");

  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    document.body.append(textarea);
    textarea.select();
    document.execCommand("copy");
    textarea.remove();
  }

  showToast("♡ Copied successfully!");
}

// =============================================
// CANVAS TEXT WRAPPING
// =============================================

function wrapCanvasText(ctx, text, maxWidth) {
  const lines = [];

  text.split("\n").forEach(paragraph => {
    let line = "";

    for (const word of paragraph.split(/\s+/)) {
      const test = line ? line + " " + word : word;

      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    }

    lines.push(line);
  });

  return lines;
}

// =============================================
// DOWNLOAD POSTER
// =============================================

async function downloadPoster(item) {
  const isOpen =
    currentShayari === item &&
    $("viewModal").classList.contains("show");

  const imagePath = isOpen
    ? currentImage
    : getRandomImage();

  const theme = isOpen
    ? currentTheme
    : getRandomTheme();

  try {
    showToast("Creating your poetry poster...");

    await document.fonts.ready;

    const canvas = document.createElement("canvas");

    canvas.width = 1080;
    canvas.height = 1350;

    const ctx = canvas.getContext("2d");

    const W = canvas.width;
    const H = canvas.height;

    // Background image
    const image = new Image();
    image.src = imagePath;

    try {
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = reject;
      });

      const scale = Math.max(
        W / image.width,
        H / image.height
      );

      const iw = image.width * scale;
      const ih = image.height * scale;

      ctx.drawImage(
        image,
        (W - iw) / 2,
        (H - ih) / 2,
        iw,
        ih
      );
    } catch {
      // Image unavailable: use a fallback background
      const gradient = ctx.createLinearGradient(0, 0, W, H);
      gradient.addColorStop(0, "#30203b");
      gradient.addColorStop(1, "#121923");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, W, H);
    }

    // Theme overlay
    ctx.fillStyle = theme.overlay;
    ctx.fillRect(0, 0, W, H);

    // Elegant border
    ctx.strokeStyle = theme.accent + "99";
    ctx.lineWidth = 2;
    ctx.strokeRect(38, 38, W - 76, H - 76);

    // Poem text
    let fontSize = 46;
    let lineHeight;
    let lines = [];

    while (fontSize >= 24) {
      ctx.font =
        `${fontSize}px "Noto Serif Devanagari", serif`;

      lines = wrapCanvasText(ctx, item.poem, 880);

      lineHeight = fontSize * 2.05;

      if (lines.length * lineHeight <= 850) break;

      fontSize -= 2;
    }

    const poemHeight = lines.length * lineHeight;
    const authorHeight = item.author ? 90 : 0;

    const startY =
      (H - poemHeight - authorHeight) / 2 + 35;

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font =
      `${fontSize}px "Noto Serif Devanagari", serif`;

    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = "#000000";
    ctx.shadowBlur = 14;

    lines.forEach((line, i) => {
      ctx.fillText(
        line,
        W / 2,
        startY + i * lineHeight,
        920
      );
    });

    ctx.shadowBlur = 0;

    // Author
    if (item.author) {
      ctx.fillStyle = theme.accent;
      ctx.font = "italic 29px Georgia";

      ctx.fillText(
        "— " + item.author,
        W / 2,
        startY + poemHeight + 50
      );
    }

    // Download JPG
    const link = document.createElement("a");

    link.download = "Alfaaz-Shayari.jpg";
    link.href = canvas.toDataURL("image/jpeg", 0.96);

    document.body.append(link);
    link.click();
    link.remove();

    showToast("♡ Poster downloaded!");

  } catch (error) {
    console.error("Poster error:", error);
    showToast("Download nahi ho paya. Please try again.");
  }
}

// =============================================
// SURPRISE ME
// =============================================

$("randomBtn").onclick = () => {
  if (!allShayaris.length) {
    showToast("No Shayari available yet.");
    return;
  }

  const item = randomItem(allShayaris);

  openReader(item);
};

// =============================================
// SEARCH EVENTS
// =============================================

$("searchInput").addEventListener("input", event => {
  searchQuery = event.target.value.trim();
  visibleCount = PAGE_SIZE;
  renderCollection();
});

$("clearSearch").onclick = () => {
  $("searchInput").value = "";
  searchQuery = "";
  visibleCount = PAGE_SIZE;
  renderCollection();
  $("searchInput").focus();
};

// =============================================
// SORT EVENTS
// =============================================

$("sortSelect").onchange = event => {
  sortMode = event.target.value;
  visibleCount = PAGE_SIZE;
  renderCollection();
};

// =============================================
// LOAD MORE
// =============================================

$("more").onclick = () => {
  visibleCount += PAGE_SIZE;
  renderCollection();
};

// =============================================
// DARK / LIGHT MODE
// =============================================

function setTheme(mode) {
  document.body.classList.toggle("light", mode === "light");

  $("themeBtn").textContent =
    mode === "light" ? "☾" : "☼";

  $("themeBtn").setAttribute(
    "aria-label",
    mode === "light" ? "Switch to dark mode" : "Switch to light mode"
  );

  try {
    localStorage.setItem("alfaaz-theme", mode);
  } catch {}
}

$("themeBtn").onclick = () => {
  const isLight = document.body.classList.contains("light");

  setTheme(isLight ? "dark" : "light");
};

// =============================================
// RENDER EVERYTHING
// =============================================

function renderEverything() {
  renderCategories();
  renderCollection();
}

// =============================================
// START WEBSITE
// =============================================

try {
  const savedTheme = localStorage.getItem("alfaaz-theme");
  setTheme(savedTheme === "light" ? "light" : "dark");
} catch {
  setTheme("dark");
}

loadShayaris();
