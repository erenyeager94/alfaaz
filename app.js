
"use strict";

/* =====================================
   ALFAAZ CONFIGURATION
===================================== */

const $ = id => document.getElementById(id);

const PAGE_SIZE = 12;
const IMAGE_COUNT = 13;

const IMAGES = Array.from(
  { length: IMAGE_COUNT },
  (_, i) => `images/img%20(${i + 1}).jpg`
);

const CATEGORIES = [
  {
    key: "all",
    name: "All",
    color: "#bba0d8",
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="m12 2 2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6L12 2Z"/></svg>`
  },
  {
    key: "attitude",
    name: "Attitude",
    color: "#e5b17e",
    icon: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="m12 1 3.2 6.8L22 11l-6.8 3.2L12 21l-3.2-6.8L2 11l6.8-3.2L12 1Z"/></svg>`
  },
  {
    key: "love",
    name: "Love",
    color: "#e99cba",
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20.8 8.8c0 5.2-8.8 11-8.8 11S3.2 14 3.2 8.8A4.5 4.5 0 0 1 12 6.3a4.5 4.5 0 0 1 8.8 2.5Z"/></svg>`
  },
  {
    key: "heart",
    name: "Heart Touching",
    color: "#91bfe5",
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20 15.5A8.5 8.5 0 0 1 8.5 4 8.5 8.5 0 1 0 20 15.5Z"/></svg>`
  },
  {
    key: "sad",
    name: "Sad · Bewafa",
    color: "#b7a0e7",
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 2.5c1.5 3 5.5 3 5.5 7.5 0 3.5-2.5 6-5.5 6s-5.5-2.5-5.5-6c0-4.5 4-4.5 5.5-7.5Z"/><path d="M8 17c-1 1-1.5 2-1.5 3M16 17c1 1 1.5 2 1.5 3"/></svg>`
  },
  {
    key: "classic",
    name: "Mashhoor Shayar",
    color: "#d6b77e",
    icon: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4h5v7H5V9c0-3 1-4 2-5Zm9 0h5v7h-7V9c0-3 1-4 2-5ZM5 13h7v2c0 3-2 5-5 6l-1-2c2-1 3-2 3-3H5v-3Zm9 0h7v2c0 3-2 5-5 6l-1-2c2-1 3-2 3-3h-4v-3Z"/></svg>`
  }
];

let allShayaris = [];
let currentList = [];
let activeCategory = "all";
let searchQuery = "";
let visibleCount = PAGE_SIZE;

let readerIndex = -1;
let readerImage = "";
let lastImage = "";
let touchStartX = 0;
let touchStartY = 0;
let toastTimer;


/* =====================================
   IMAGE SYSTEM
===================================== */

function randomImage() {
  if (IMAGES.length === 0) return "";

  let next = IMAGES[
    Math.floor(Math.random() * IMAGES.length)
  ];

  if (IMAGES.length > 1) {
    while (next === lastImage) {
      next = IMAGES[
        Math.floor(Math.random() * IMAGES.length)
      ];
    }
  }

  lastImage = next;
  return next;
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
   LOAD DATA
===================================== */

async function loadData() {
  $("count").textContent = "Loading...";

  const files = [
    { key: "attitude", file: "data/attitude.txt" },
    { key: "love", file: "data/love.txt" },
    { key: "heart", file: "data/heart.txt" },
    { key: "sad", file: "data/sad.txt" },
    { key: "classic", file: "data/shayaris.json" }
  ];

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

        return parseShayari(await response.text())
          .map(poem => ({
            poem,
            author: "",
            category: category.key
          }));

      } catch (error) {
        console.error("File loading error:", error);
        return [];
      }
    })
  );

  allShayaris = results.flat();

  const seen = new Set();

  allShayaris = allShayaris.filter(item => {
    const key = item.poem.replace(/\s+/g, "");

    if (seen.has(key)) return false;

    seen.add(key);
    return true;
  });

  render();
}


/* =====================================
   CATEGORY SYSTEM
===================================== */

function renderCategories() {
  const container = $("chips");
  container.replaceChildren();

  CATEGORIES.forEach(category => {
    const total = category.key === "all"
      ? allShayaris.length
      : allShayaris.filter(
          item => item.category === category.key
        ).length;

    if (category.key !== "all" && total === 0) return;

    const card = document.createElement("button");

    card.type = "button";
    card.className =
      "category-card" +
      (activeCategory === category.key ? " active" : "");

    card.style.setProperty(
      "--cat-color",
      category.color
    );

    const symbol = document.createElement("span");
    symbol.className = "category-symbol";
    symbol.innerHTML = category.icon;

    const name = document.createElement("span");
    name.className = "category-name";
    name.textContent = category.name;

    const count = document.createElement("span");
    count.className = "category-count";
    count.textContent = total + " Shayari";

    card.append(symbol, name, count);

    card.onclick = () => {
      activeCategory = category.key;
      visibleCount = PAGE_SIZE;

      render();

      $("collection").scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    };

    container.append(card);
  });
}


/* =====================================
   FILTER SYSTEM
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
   SHAYARI CARD
===================================== */

function createCard(item, index) {
  const card = document.createElement("article");

  card.className = "poem-card";
  card.tabIndex = 0;
  card.setAttribute("role", "button");
  card.setAttribute("aria-label", "Open Shayari");

  const meta = document.createElement("div");
  meta.className = "card-meta";

  const number = document.createElement("span");
  number.className = "card-number";
  number.textContent =
    "NO. " + String(index + 1).padStart(3, "0");

  const category = document.createElement("span");
  category.className = "card-category";

  category.textContent =
    CATEGORIES.find(c => c.key === item.category)?.name || "";

  meta.append(number, category);

  const poem = document.createElement("div");
  poem.className = "card-poem";
  poem.textContent = item.poem;

  card.append(meta, poem);

  if (item.author) {
    const author = document.createElement("div");

    author.className = "card-author";
    author.textContent = "— " + item.author;

    card.append(author);
  }

  card.onclick = () => openReader(index);

  card.onkeydown = event => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openReader(index);
    }
  };

  return card;
}


/* =====================================
   MAIN RENDER
===================================== */

function render() {
  renderCategories();

  currentList = getFiltered();

  const feed = $("feed");
  feed.replaceChildren();

  $("totalCount").textContent =
    allShayaris.length + " poems";

  $("count").textContent =
    currentList.length + " Shayari";

  const selected = CATEGORIES.find(
    category => category.key === activeCategory
  );

  $("collectionTitle").textContent =
    selected ? (
      activeCategory === "all"
        ? "All Shayari"
        : selected.name
    ) : "Shayari Collection";

  if (!currentList.length) {
    const empty = document.createElement("div");

    empty.className = "empty";
    empty.textContent = "No Shayari found.";

    feed.append(empty);

    $("more").hidden = true;
    return;
  }

  currentList.slice(0, visibleCount).forEach((item, index) => {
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
   READER
===================================== */

function openReader(index, direction = "next") {
  if (!currentList.length) return;

  readerIndex = Math.max(
    0,
    Math.min(index, currentList.length - 1)
  );

  readerImage = randomImage();

  const reader = $("reader");

  reader.classList.add("open");
  reader.setAttribute("aria-hidden", "false");

  document.body.style.overflow = "hidden";

  updateReader(direction);
}


function updateReader(direction = "next") {
  const item = currentList[readerIndex];

  if (!item) return;

  const inner = $("readerInner");

  inner.classList.remove("slide-next", "slide-prev");

  // Restart animation
  void inner.offsetWidth;

  inner.classList.add(
    direction === "next" ? "slide-next" : "slide-prev"
  );

  $("readerBg").style.backgroundImage =
    `url("${readerImage}")`;

  $("readerPoem").textContent = item.poem;

  $("readerAuthor").textContent =
    item.author ? "— " + item.author : "";

  $("readerCategory").textContent =
    CATEGORIES.find(c => c.key === item.category)?.name || "";

  $("readerPosition").textContent =
    `${readerIndex + 1} / ${currentList.length}`;

  $("readerProgress").style.width =
    `${((readerIndex + 1) / currentList.length) * 100}%`;
}


function nextShayari() {
  if (readerIndex >= currentList.length - 1) return;

  readerIndex++;
  readerImage = randomImage();

  updateReader("next");
}


function previousShayari() {
  if (readerIndex <= 0) return;

  readerIndex--;
  readerImage = randomImage();

  updateReader("prev");
}


function closeReader() {
  $("reader").classList.remove("open");

  $("reader").setAttribute("aria-hidden", "true");

  document.body.style.overflow = "";
}


/* =====================================
   SWIPE SUPPORT
===================================== */

const reader = $("reader");

reader.addEventListener("touchstart", event => {
  touchStartX = event.changedTouches[0].screenX;
  touchStartY = event.changedTouches[0].screenY;
}, { passive: true });


reader.addEventListener("touchend", event => {
  const endX = event.changedTouches[0].screenX;
  const endY = event.changedTouches[0].screenY;

  const diffX = endX - touchStartX;
  const diffY = endY - touchStartY;

  // Horizontal swipe only
  if (
    Math.abs(diffX) > 55 &&
    Math.abs(diffX) > Math.abs(diffY) * 1.25
  ) {
    if (diffX < 0) {
      nextShayari();
    } else {
      previousShayari();
    }
  }
}, { passive: true });


/* =====================================
   KEYBOARD NAVIGATION
===================================== */

document.addEventListener("keydown", event => {
  if (!reader.classList.contains("open")) return;

  if (
    event.target instanceof HTMLInputElement ||
    event.target instanceof HTMLTextAreaElement
  ) return;

  if (event.key === "ArrowRight") {
    nextShayari();
  }

  if (event.key === "ArrowLeft") {
    previousShayari();
  }

  if (event.key === "Escape") {
    closeReader();
  }

  if (event.key.toLowerCase() === "c") {
    copyCurrent();
  }

  if (event.key.toLowerCase() === "d") {
    downloadCurrent();
  }
});


/* =====================================
   COPY SHAYARI
   Reader shortcut: C
===================================== */

async function copyCurrent() {
  const item = currentList[readerIndex];

  if (!item) return;

  const text = item.poem +
    (item.author ? "\n\n— " + item.author : "");

  try {
    await navigator.clipboard.writeText(text);
    toast("Copied");
  } catch {
    toast("Copy unavailable");
  }
}


/* =====================================
   DOWNLOAD IMAGE
   Reader shortcut: D
===================================== */

async function downloadCurrent() {
  const item = currentList[readerIndex];

  if (!item) return;

  try {
    await document.fonts.ready;

    const canvas = document.createElement("canvas");

    canvas.width = 1080;
    canvas.height = 1350;

    const ctx = canvas.getContext("2d");

    const image = new Image();
    image.src = readerImage;

    try {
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

    } catch {
      const gradient = ctx.createLinearGradient(0, 0, 1080, 1350);

      gradient.addColorStop(0, "#17233b");
      gradient.addColorStop(1, "#101522");

      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 1080, 1350);
    }

    ctx.fillStyle = "rgba(10,15,30,.53)";
    ctx.fillRect(0, 0, 1080, 1350);

    ctx.strokeStyle = "rgba(255,255,255,.5)";
    ctx.lineWidth = 2;
    ctx.strokeRect(35, 35, 1010, 1280);

    let fontSize = 48;
    let lines = [];
    let lineHeight = 95;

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

      if (lines.length * lineHeight < 1050) break;

      fontSize -= 2;
    }

    const totalHeight = lines.length * lineHeight;
    const startY = (1350 - totalHeight) / 2;

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fff";

    ctx.shadowColor = "rgba(0,0,0,.5)";
    ctx.shadowBlur = 10;

    lines.forEach((line, index) => {
      ctx.fillText(
        line,
        540,
        startY + index * lineHeight,
        940
      );
    });

    ctx.shadowBlur = 0;

    if (item.author) {
      ctx.font = "italic 28px Georgia";
      ctx.fillStyle = "#e5c1e7";

      ctx.fillText(
        "— " + item.author,
        540,
        startY + totalHeight + 65
      );
    }

    canvas.toBlob(blob => {
      if (!blob) {
        toast("Download failed");
        return;
      }

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = "Alfaaz-Shayari.jpg";

      link.click();

      setTimeout(() => URL.revokeObjectURL(url), 1500);

      toast("Image downloaded");

    }, "image/jpeg", .95);

  } catch (error) {
    console.error(error);
    toast("Unable to download image");
  }
}


/* =====================================
   THEME
===================================== */

function setTheme(theme) {
  const dark = theme === "dark";

  document.body.classList.toggle("dark", dark);

  $("moonIcon").hidden = dark;
  $("sunIcon").hidden = !dark;

  document.querySelector('meta[name="theme-color"]')
    .setAttribute(
      "content",
      dark ? "#101522" : "#fbf8fc"
    );

  try {
    localStorage.setItem("alfaaz-theme", theme);
  } catch {}
}

$("themeBtn").onclick = () => {
  const dark = document.body.classList.contains("dark");

  setTheme(dark ? "light" : "dark");
};

try {
  setTheme(
    localStorage.getItem("alfaaz-theme") === "dark"
      ? "dark"
      : "light"
  );
} catch {
  setTheme("light");
}


/* =====================================
   INITIALIZE
===================================== */

loadData();
