
"use strict";

/* =====================================
   ALFAAZ CONFIGURATION
===================================== */

const $ = id => document.getElementById(id);

const PAGE_SIZE = 12;

// Images ki total quantity
const IMAGE_COUNT = 13;

// Image names: img (1).jpg, img (2).jpg ...
const IMAGES = Array.from(
  { length: IMAGE_COUNT },
  (_, i) => `images/img%20(${i + 1}).jpg`
);

const CATEGORIES = [
  { key: "all", name: "All", color: "#b69bd0", icon: "A" },
  { key: "attitude", name: "Attitude", file: "data/attitude.txt", color: "#d9a77c", icon: "A" },
  { key: "love", name: "Love", file: "data/love.txt", color: "#e6a5c4", icon: "L" },
  { key: "heart", name: "Heart Touching", file: "data/heart.txt", color: "#8ebddc", icon: "H" },
  { key: "sad", name: "Sad · Bewafa", file: "data/sad.txt", color: "#ad9cda", icon: "S" },
  { key: "classic", name: "Mashhoor Shayar", file: "data/shayaris.json", color: "#d4b47d", icon: "M" }
];

let shayaris = [];
let activeCategory = "all";
let searchQuery = "";
let visibleCount = PAGE_SIZE;

let currentShayari = null;
let currentImage = "";
let lastImage = "";

let toastTimer;


/* =====================================
   RANDOM IMAGE
===================================== */

function randomImage() {
  if (!IMAGES.length) return "";

  let image = IMAGES[
    Math.floor(Math.random() * IMAGES.length)
  ];

  if (IMAGES.length > 1) {
    while (image === lastImage) {
      image = IMAGES[
        Math.floor(Math.random() * IMAGES.length)
      ];
    }
  }

  lastImage = image;
  return image;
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
===================================== */

// Ending punctuation ko bilkul preserve karta hai.
// Example: ......!!! exactly waise hi show hoga.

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

  if (buffer.length) {
    result.push(buffer.join("\n"));
  }

  return result.filter(Boolean);
}


/* =====================================
   LOAD SHAYARI FILES
===================================== */

async function loadData() {
  $("count").textContent = "Loading...";

  const files = CATEGORIES.filter(c => c.file);

  const results = await Promise.all(
    files.map(async category => {

      try {
        const response = await fetch(
          category.file + "?v=" + Date.now()
        );

        if (!response.ok) {
          throw new Error(category.file);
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
        console.error("Loading error:", error);
        return [];
      }
    })
  );

  shayaris = results.flat();

  // Remove duplicates
  const seen = new Set();

  shayaris = shayaris.filter(item => {
    const key = item.poem.replace(/\s+/g, "");

    if (seen.has(key)) return false;

    seen.add(key);
    return true;
  });

  render();
}


/* =====================================
   CATEGORIES
===================================== */

function renderCategories() {
  const container = $("chips");

  container.replaceChildren();

  CATEGORIES.forEach(category => {

    const total = category.key === "all"
      ? shayaris.length
      : shayaris.filter(
          item => item.category === category.key
        ).length;

    if (category.key !== "all" && total === 0) return;

    const button = document.createElement("button");

    button.className =
      "category-card" +
      (activeCategory === category.key ? " active" : "");

    button.style.setProperty(
      "--cat-color",
      category.color
    );

    const icon = document.createElement("span");
    icon.className = "category-icon";
    icon.textContent = category.icon;

    const name = document.createElement("span");
    name.className = "category-name";
    name.textContent = category.name;

    const count = document.createElement("span");
    count.className = "category-count";
    count.textContent = total + " Shayari";

    button.append(icon, name, count);

    button.addEventListener("click", () => {
      activeCategory = category.key;
      visibleCount = PAGE_SIZE;
      render();
    });

    container.append(button);
  });
}


/* =====================================
   FILTER
===================================== */

function filteredShayaris() {
  return shayaris.filter(item => {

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
   CREATE SHAYARI CARD
===================================== */

function createCard(item, index) {
  const card = document.createElement("article");

  card.className = "poem-card";

  const top = document.createElement("div");
  top.className = "poem-top";

  const number = document.createElement("span");
  number.className = "poem-index";
  number.textContent =
    "NO. " + String(index + 1).padStart(3, "0");

  const category = document.createElement("span");
  category.className = "poem-category";

  category.textContent =
    CATEGORIES.find(c => c.key === item.category)?.name || "";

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
  view.textContent = "View";

  view.onclick = () => openReader(item);

  const copy = document.createElement("button");
  copy.textContent = "Copy";

  copy.onclick = () => copyShayari(item);

  const download = document.createElement("button");
  download.textContent = "Download";

  download.onclick = () => downloadPoster(item);

  actions.append(view, copy, download);

  card.append(actions);

  return card;
}


/* =====================================
   RENDER
===================================== */

function render() {
  renderCategories();

  const list = filteredShayaris();

  const feed = $("feed");

  feed.replaceChildren();

  $("count").textContent =
    list.length + " Shayari";

  const selected = CATEGORIES.find(
    c => c.key === activeCategory
  );

  $("collectionTitle").textContent =
    activeCategory === "all"
      ? "All Shayari"
      : selected.name;

  if (!list.length) {
    const empty = document.createElement("div");

    empty.className = "empty";
    empty.textContent = "No Shayari found.";

    feed.append(empty);

    $("more").hidden = true;
    return;
  }

  list.slice(0, visibleCount).forEach((item, index) => {
    feed.append(createCard(item, index));
  });

  $("more").hidden = list.length <= visibleCount;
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

$("clearSearch").onclick = () => {
  $("searchInput").value = "";
  searchQuery = "";

  $("clearSearch").hidden = true;

  visibleCount = PAGE_SIZE;

  render();
};


/* =====================================
   LOAD MORE
===================================== */

$("more").onclick = () => {
  visibleCount += PAGE_SIZE;
  render();
};


/* =====================================
   FULL SCREEN VIEW
===================================== */

function openReader(item) {
  currentShayari = item;

  currentImage = randomImage();

  $("readerPoem").textContent = item.poem;

  $("readerAuthor").textContent =
    item.author ? "— " + item.author : "";

  $("readerBg").style.backgroundImage =
    `url("${currentImage}")`;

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
  if (event.key === "Escape") closeReader();
});


/* =====================================
   COPY
===================================== */

async function copyShayari(item) {
  const text = item.poem +
    (item.author ? "\n\n— " + item.author : "");

  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement("textarea");

    area.value = text;

    document.body.append(area);
    area.select();

    document.execCommand("copy");

    area.remove();
  }

  toast("Copied successfully");
}


/* =====================================
   POSTER DOWNLOAD
===================================== */

async function downloadPoster(item) {
  try {
    toast("Creating image...");

    await document.fonts.ready;

    const imagePath =
      currentShayari === item &&
      $("viewModal").classList.contains("show")
        ? currentImage
        : randomImage();

    const canvas = document.createElement("canvas");

    canvas.width = 1080;
    canvas.height = 1350;

    const ctx = canvas.getContext("2d");

    const W = canvas.width;
    const H = canvas.height;

    // Background image

    const img = new Image();
    img.src = imagePath;

    try {
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
      });

      const scale = Math.max(
        W / img.width,
        H / img.height
      );

      const width = img.width * scale;
      const height = img.height * scale;

      ctx.drawImage(
        img,
        (W - width) / 2,
        (H - height) / 2,
        width,
        height
      );

    } catch {
      const gradient = ctx.createLinearGradient(0, 0, W, H);

      gradient.addColorStop(0, "#283550");
      gradient.addColorStop(1, "#111827");

      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, W, H);
    }

    // Background overlay

    ctx.fillStyle = "rgba(12,17,32,.48)";
    ctx.fillRect(0, 0, W, H);

    // Border

    ctx.strokeStyle = "rgba(255,255,255,.45)";
    ctx.lineWidth = 2;

    ctx.strokeRect(35, 35, W - 70, H - 70);

    // Text

    let fontSize = 47;
    let lines = [];
    let lineHeight;

    function wrapText(text, maxWidth) {
      const output = [];

      text.split("\n").forEach(paragraph => {
        let line = "";

        for (const word of paragraph.split(/\s+/)) {
          const test = line ? line + " " + word : word;

          if (
            ctx.measureText(test).width > maxWidth &&
            line
          ) {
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

    while (fontSize >= 22) {
      ctx.font =
        `600 ${fontSize}px "Noto Serif Devanagari", serif`;

      lines = wrapText(item.poem, 900);

      lineHeight = fontSize * 2;

      if (lines.length * lineHeight < 950) break;

      fontSize -= 2;
    }

    const totalHeight = lines.length * lineHeight;

    const startY = (H - totalHeight) / 2;

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    ctx.font =
      `600 ${fontSize}px "Noto Serif Devanagari", serif`;

    ctx.fillStyle = "#ffffff";

    ctx.shadowColor = "rgba(0,0,0,.6)";
    ctx.shadowBlur = 12;

    lines.forEach((line, i) => {
      ctx.fillText(
        line,
        W / 2,
        startY + i * lineHeight,
        940
      );
    });

    ctx.shadowBlur = 0;

    if (item.author) {
      ctx.fillStyle = "#e6c7ef";
      ctx.font = "italic 28px Georgia";

      ctx.fillText(
        "— " + item.author,
        W / 2,
        startY + totalHeight + 65
      );
    }

    // Download

    canvas.toBlob(blob => {
      if (!blob) {
        toast("Download failed");
        return;
      }

      const url = URL.createObjectURL(blob);

      const link = document.createElement("a");

      link.href = url;
      link.download = "Alfaaz-Shayari.jpg";

      document.body.append(link);
      link.click();
      link.remove();

      setTimeout(() => URL.revokeObjectURL(url), 1000);

      toast("Image downloaded");

    }, "image/jpeg", 0.96);

  } catch (error) {
    console.error(error);
    toast("Unable to create image");
  }
}


/* =====================================
   READER DOWNLOAD
===================================== */

$("readerDownload").onclick = () => {
  if (currentShayari) {
    downloadPoster(currentShayari);
  }
};


/* =====================================
   LIGHT / DARK MODE
===================================== */

function setTheme(mode) {
  const dark = mode === "dark";

  document.body.classList.toggle("dark", dark);

  $("moonIcon").hidden = dark;
  $("sunIcon").hidden = !dark;

  $("themeLabel").textContent =
    dark ? "Light" : "Dark";

  document.querySelector('meta[name="theme-color"]')
    .setAttribute(
      "content",
      dark ? "#101827" : "#fbf8fc"
    );

  try {
    localStorage.setItem("alfaaz-theme", mode);
  } catch {}
}

$("themeBtn").onclick = () => {
  const dark = document.body.classList.contains("dark");

  setTheme(dark ? "light" : "dark");
};

// Light mode is the default

try {
  const saved = localStorage.getItem("alfaaz-theme");

  setTheme(saved === "dark" ? "dark" : "light");

} catch {
  setTheme("light");
}


/* =====================================
   START
===================================== */

loadData();
