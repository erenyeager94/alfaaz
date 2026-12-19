
"use strict";

/* =========================================
   ALFAAZ CONFIGURATION
========================================= */

const $ = id => document.getElementById(id);

const PAGE_SIZE = 12;

/*
  Apni images yahan rakho:
  images/img (1).jpg
  images/img (2).jpg
  ...
  images/img (13).jpg
*/

const IMAGE_COUNT = 13;

const IMAGES = Array.from(
  { length: IMAGE_COUNT },
  (_, index) => `images/img%20(${index + 1}).jpg`
);

const CATEGORIES = [
  {
    key: "all",
    name: "All",
    color: "#b69ae0",
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">
      <path d="m12 2 2.7 7.3L22 12l-7.3 2.7L12 22l-2.7-7.3L2 12l7.3-2.7L12 2Z"/>
    </svg>`
  },
  {
    key: "attitude",
    name: "Attitude",
    color: "#e5b47c",
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">
      <path d="m12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7Z"/>
    </svg>`
  },
  {
    key: "love",
    name: "Love",
    color: "#e99fbd",
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
      <path d="M20.8 8.8c0 5.2-8.8 11-8.8 11S3.2 14 3.2 8.8A4.5 4.5 0 0 1 12 6.3a4.5 4.5 0 0 1 8.8 2.5Z"/>
    </svg>`
  },
  {
    key: "heart",
    name: "Heart Touching",
    color: "#91b9e8",
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
      <path d="M20 15.5A8.5 8.5 0 0 1 11 3.1 8.5 8.5 0 1 0 20 15.5Z"/>
    </svg>`
  },
  {
    key: "sad",
    name: "Sad · Bewafa",
    color: "#b39ce3",
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">
      <path d="M12 2c2 4 6 4 6 9a6 6 0 1 1-12 0c0-5 4-5 6-9Z"/>
    </svg>`
  },
  {
    key: "classic",
    name: "Mashhoor Shayar",
    color: "#c5a46f",
    icon: `<svg viewBox="0 0 24 24" fill="currentColor">
      <path d="M6 3h6v8H3V9c0-3 1-5 3-6Zm10 0h6v8h-9V9c0-3 1-5 3-6ZM3 14h9v1c0 4-2 6-6 7l-1-2c2-1 3-2 3-4H3v-2Zm10 0h9v1c0 4-2 6-6 7l-1-2c2-1 3-2 3-4h-5v-2Z"/>
    </svg>`
  }
];

const FILES = [
  { key: "attitude", path: "data/attitude.txt" },
  { key: "love", path: "data/love.txt" },
  { key: "heart", path: "data/heart.txt" },
  { key: "sad", path: "data/sad.txt" },
  { key: "classic", path: "data/shayaris.json" }
];


/* =========================================
   STATE
========================================= */

let allShayaris = [];
let currentList = [];

let activeCategory = "all";
let searchQuery = "";
let visibleCount = PAGE_SIZE;

let readerIndex = -1;
let readerImage = "";
let previousImage = "";

let toastTimer;
let pressTimer;
let hideDownloadTimer;

let lastTap = 0;
let longPressed = false;

let touchStartX = 0;
let touchStartY = 0;


/* =========================================
   TOAST
========================================= */

function toast(message) {
  const element = $("toast");

  element.textContent = message;
  element.classList.add("show");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    element.classList.remove("show");
  }, 1800);
}


/* =========================================
   RANDOM BACKGROUND IMAGE
========================================= */

function randomImage() {
  if (!IMAGES.length) return "";

  let selected = IMAGES[
    Math.floor(Math.random() * IMAGES.length)
  ];

  if (IMAGES.length > 1) {
    while (selected === previousImage) {
      selected = IMAGES[
        Math.floor(Math.random() * IMAGES.length)
      ];
    }
  }

  previousImage = selected;

  return selected;
}


/* =========================================
   SHAYARI PARSER

   Preserves:
   ......!!!
   ...!!!
   !!!
========================================= */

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

    // Remove headings, not actual Shayari.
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

  // No punctuation stripping!
  return result.filter(Boolean);
}


/* =========================================
   LOAD SHAYARI FILES
========================================= */

async function loadData() {
  $("feed").textContent = "Loading Shayari...";

  const results = await Promise.all(
    FILES.map(async file => {
      try {
        const response = await fetch(file.path);

        if (!response.ok) {
          throw new Error("Cannot load " + file.path);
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

  allShayaris = results.flat();

  // Remove duplicate poems.

  const seen = new Set();

  allShayaris = allShayaris.filter(item => {
    const key = item.poem.replace(/\s+/g, "");

    if (seen.has(key)) return false;

    seen.add(key);

    return true;
  });

  render();
}


/* =========================================
   CATEGORY DISPLAY
========================================= */

function renderCategories() {
  const container = $("chips");

  container.replaceChildren();

  CATEGORIES.forEach(category => {
    const button = document.createElement("button");

    button.type = "button";

    button.className =
      "category-card" +
      (activeCategory === category.key ? " active" : "");

    button.style.setProperty(
      "--cat-color",
      category.color
    );

    const icon = document.createElement("span");

    icon.className = "category-symbol";
    icon.innerHTML = category.icon;

    const name = document.createElement("span");

    name.className = "category-name";
    name.textContent = category.name;

    button.append(icon, name);

    button.addEventListener("click", () => {
      activeCategory = category.key;

      visibleCount = PAGE_SIZE;

      render();

      $("collection").scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    });

    container.append(button);
  });
}


/* =========================================
   FILTER
========================================= */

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


/* =========================================
   SHAYARI CARD
========================================= */

function createCard(item) {
  const card = document.createElement("article");

  card.className = "poem-card";

  card.tabIndex = 0;

  card.setAttribute("role", "button");
  card.setAttribute("aria-label", "Open Shayari");

  const poem = document.createElement("div");

  poem.className = "card-poem";

  // textContent protects original text.
  poem.textContent = item.poem;

  card.append(poem);

  if (item.author) {
    const author = document.createElement("div");

    author.className = "card-author";

    author.textContent = "— " + item.author;

    card.append(author);
  }

  card.addEventListener("click", () => {
    openReader(currentList.indexOf(item));
  });

  card.addEventListener("keydown", event => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();

      openReader(currentList.indexOf(item));
    }
  });

  return card;
}


/* =========================================
   MAIN RENDER
========================================= */

function render() {
  renderCategories();

  currentList = getFiltered();

  const feed = $("feed");

  feed.replaceChildren();

  const category = CATEGORIES.find(
    item => item.key === activeCategory
  );

  $("collectionTitle").textContent =
    activeCategory === "all"
      ? "Shayari Collection"
      : category.name;

  if (!currentList.length) {
    const empty = document.createElement("div");

    empty.className = "empty";
    empty.textContent = "No Shayari found.";

    feed.append(empty);

    $("more").hidden = true;

    return;
  }

  currentList.slice(0, visibleCount).forEach(item => {
    feed.append(createCard(item));
  });

  $("more").hidden =
    currentList.length <= visibleCount;
}


/* =========================================
   SEARCH
========================================= */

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


/* =========================================
   LOAD MORE
========================================= */

$("more").addEventListener("click", () => {
  visibleCount += PAGE_SIZE;

  render();
});


/* =========================================
   OPEN READER
========================================= */

function openReader(index) {
  if (index < 0 || index >= currentList.length) return;

  readerIndex = index;

  // Select image only once per reader opening.
  readerImage = randomImage();

  $("readerBg").style.backgroundImage =
    `url("${readerImage}")`;

  const reader = $("reader");

  reader.classList.add("open");

  reader.setAttribute("aria-hidden", "false");

  document.body.style.overflow = "hidden";

  updateReader("next");
}


/* =========================================
   UPDATE SHAYARI
========================================= */

function updateReader(direction = "next") {
  const item = currentList[readerIndex];

  if (!item) return;

  const content = $("readerContent");

  content.classList.remove("slide-next", "slide-prev");

  void content.offsetWidth;

  content.classList.add(
    direction === "next" ? "slide-next" : "slide-prev"
  );

  $("readerPoem").textContent = item.poem;

  $("readerAuthor").textContent =
    item.author ? "— " + item.author : "";

  // IMPORTANT:
  // Background is NOT changed here.

  hideDownloadOption();
}


/* =========================================
   CLOSE READER
========================================= */

function closeReader() {
  const reader = $("reader");

  if (!reader.classList.contains("open")) return;

  reader.classList.remove("open");

  reader.setAttribute("aria-hidden", "true");

  document.body.style.overflow = "";

  hideDownloadOption();

  clearTimeout(pressTimer);
}


/* =========================================
   NEXT / PREVIOUS SHAYARI
========================================= */

function nextShayari() {
  if (readerIndex >= currentList.length - 1) return;

  readerIndex++;

  // Image remains unchanged.
  updateReader("next");
}

function previousShayari() {
  if (readerIndex <= 0) return;

  readerIndex--;

  // Image remains unchanged.
  updateReader("prev");
}


/* =========================================
   DESKTOP DOUBLE CLICK

   Double click = Next Shayari.
========================================= */

$("readerContent").addEventListener("dblclick", event => {
  if (event.target.closest("#downloadBtn")) return;

  event.preventDefault();

  nextShayari();
});


/* =========================================
   MOBILE DOUBLE TAP

   Double tap = Close reader.
========================================= */

$("readerTextArea").addEventListener("touchend", event => {
  if (longPressed) {
    longPressed = false;
    return;
  }

  const now = Date.now();

  if (now - lastTap < 350) {
    closeReader();

    lastTap = 0;
  } else {
    lastTap = now;
  }
}, { passive: true });


/* =========================================
   SWIPE NAVIGATION

   Left = Next
   Right = Previous
========================================= */

$("reader").addEventListener("touchstart", event => {
  touchStartX = event.changedTouches[0].screenX;

  touchStartY = event.changedTouches[0].screenY;
}, { passive: true });


$("reader").addEventListener("touchend", event => {
  const endX = event.changedTouches[0].screenX;

  const endY = event.changedTouches[0].screenY;

  const dx = endX - touchStartX;

  const dy = endY - touchStartY;

  if (
    Math.abs(dx) > 65 &&
    Math.abs(dx) > Math.abs(dy) * 1.3
  ) {
    if (dx < 0) {
      nextShayari();
    } else {
      previousShayari();
    }
  }
}, { passive: true });


/* =========================================
   LONG PRESS

   Hold = Show Download
========================================= */

const pressArea = $("readerTextArea");

function startLongPress() {
  longPressed = false;

  clearTimeout(pressTimer);

  pressTimer = setTimeout(() => {
    longPressed = true;

    showDownloadOption();
  }, 550);
}

function cancelLongPress() {
  clearTimeout(pressTimer);
}

pressArea.addEventListener("touchstart", startLongPress, {
  passive: true
});

pressArea.addEventListener("touchmove", cancelLongPress, {
  passive: true
});

pressArea.addEventListener("touchcancel", cancelLongPress, {
  passive: true
});

pressArea.addEventListener("touchend", cancelLongPress, {
  passive: true
});

pressArea.addEventListener("mousedown", startLongPress);

pressArea.addEventListener("mouseup", cancelLongPress);

pressArea.addEventListener("mouseleave", cancelLongPress);

pressArea.addEventListener("contextmenu", event => {
  event.preventDefault();

  showDownloadOption();
});


/* =========================================
   DOWNLOAD BUTTON VISIBILITY
========================================= */

function showDownloadOption() {
  const button = $("downloadBtn");

  button.classList.add("visible");

  clearTimeout(hideDownloadTimer);

  hideDownloadTimer = setTimeout(() => {
    button.classList.remove("visible");
  }, 6000);
}

function hideDownloadOption() {
  $("downloadBtn").classList.remove("visible");

  clearTimeout(hideDownloadTimer);
}


/* =========================================
   COPY SHAYARI
========================================= */

async function copyCurrent() {
  const item = currentList[readerIndex];

  if (!item) return;

  try {
    await navigator.clipboard.writeText(
      item.poem +
      (item.author ? "\n\n— " + item.author : "")
    );

    toast("Copied successfully");

  } catch (error) {
    console.error(error);

    toast("Copy unavailable");
  }
}


/* =========================================
   DOWNLOAD SHAYARI AS IMAGE
========================================= */

async function downloadCurrent() {
  const item = currentList[readerIndex];

  if (!item) return;

  const button = $("downloadBtn");

  button.disabled = true;

  button.textContent = "Preparing...";

  try {
    await document.fonts.ready;

    const canvas = document.createElement("canvas");

    canvas.width = 1080;
    canvas.height = 1350;

    const ctx = canvas.getContext("2d");

    // Background image

    const image = new Image();

    image.src = readerImage;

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
        (canvas.width - width) / 2,
        (canvas.height - height) / 2,
        width,
        height
      );

    } catch {
      const gradient = ctx.createLinearGradient(0, 0, 1080, 1350);

      gradient.addColorStop(0, "#171c32");
      gradient.addColorStop(1, "#101522");

      ctx.fillStyle = gradient;

      ctx.fillRect(0, 0, 1080, 1350);
    }

    // Dark overlay

    ctx.fillStyle = "rgba(8, 12, 25, .58)";

    ctx.fillRect(0, 0, 1080, 1350);

    // Border

    ctx.strokeStyle = "rgba(255,255,255,.35)";

    ctx.lineWidth = 2;

    ctx.beginPath();

    ctx.roundRect(35, 35, 1010, 1280, 30);

    ctx.stroke();

    // Shayari text

    let fontSize = 52;

    let lines = [];

    let lineHeight = 105;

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

    while (fontSize >= 24) {
      ctx.font =
        `600 ${fontSize}px "Noto Serif Devanagari"`;

      lines = wrapText(item.poem, 900);

      lineHeight = fontSize * 2;

      if (lines.length * lineHeight <= 1000) break;

      fontSize -= 2;
    }

    const totalHeight = lines.length * lineHeight;

    const startY = (1350 - totalHeight) / 2;

    ctx.textAlign = "center";

    ctx.textBaseline = "middle";

    ctx.fillStyle = "#ffffff";

    ctx.shadowColor = "rgba(0,0,0,.7)";

    ctx.shadowBlur = 15;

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

      ctx.fillStyle = "#e8c4eb";

      ctx.fillText(
        "— " + item.author,
        540,
        Math.min(startY + totalHeight + 60, 1240)
      );
    }

    // Export image

    canvas.toBlob(blob => {
      if (!blob) {
        toast("Download failed");

        resetDownloadButton();

        return;
      }

      const url = URL.createObjectURL(blob);

      const link = document.createElement("a");

      link.href = url;

      link.download = "Alfaaz-Shayari.jpg";

      document.body.appendChild(link);

      link.click();

      link.remove();

      setTimeout(() => URL.revokeObjectURL(url), 2000);

      toast("Image downloaded");

      hideDownloadOption();

      resetDownloadButton();

    }, "image/jpeg", .95);

  } catch (error) {
    console.error(error);

    toast("Download failed");

    resetDownloadButton();
  }
}


function resetDownloadButton() {
  const button = $("downloadBtn");

  button.disabled = false;

  button.innerHTML = `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
      <path d="m7 10 5 5 5-5M12 15V3"/>
    </svg>
    Download
  `;
}


$("downloadBtn").addEventListener("click", event => {
  event.stopPropagation();

  downloadCurrent();
});


/* =========================================
   KEYBOARD CONTROLS
========================================= */

document.addEventListener("keydown", event => {
  if (!$("reader").classList.contains("open")) return;

  if (event.target.matches("input, textarea")) return;

  if (event.key === "Escape") {
    closeReader();
  }

  if (event.key === "ArrowRight") {
    nextShayari();
  }

  if (event.key === "ArrowLeft") {
    previousShayari();
  }

  if (event.key.toLowerCase() === "d") {
    showDownloadOption();
  }

  if (event.key.toLowerCase() === "c") {
    copyCurrent();
  }
});


/* =========================================
   THEME SWITCH
========================================= */

function setTheme(theme) {
  const dark = theme === "dark";

  document.body.classList.toggle("dark", dark);

  $("sunIcon").hidden = dark;

  $("moonIcon").hidden = !dark;

  $("themeLabel").textContent =
    dark ? "Light" : "Dark";

  document.querySelector(
    'meta[name="theme-color"]'
  ).setAttribute(
    "content",
    dark ? "#101522" : "#fbf8fc"
  );

  try {
    localStorage.setItem("alfaaz-theme", theme);
  } catch {}
}


$("themeBtn").addEventListener("click", () => {
  const dark = document.body.classList.contains("dark");

  setTheme(dark ? "light" : "dark");
});


// Light mode is default.

try {
  const savedTheme = localStorage.getItem("alfaaz-theme");

  setTheme(savedTheme === "dark" ? "dark" : "light");

} catch {
  setTheme("light");
}


/* =========================================
   BROWSER BACK BUTTON
========================================= */

window.addEventListener("popstate", () => {
  if ($("reader").classList.contains("open")) {
    closeReader();
  }
});


/* =========================================
   START
========================================= */

loadData();
