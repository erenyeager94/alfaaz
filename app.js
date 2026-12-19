
const $ = id => document.getElementById(id);

const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
};

// ======================================
// CONFIGURATION
// ======================================

const PAGE = 24;

// Images folder mein total images ki sankhya.
// Nayi images add karne par is number ko badha dena.
const IMAGE_COUNT = 13;

const IMAGES = Array.from(
  { length: IMAGE_COUNT },
  (_, i) => `images/img%20(${i + 1}).jpg`
);

const CATS = [
  { k: "attitude", n: "Attitude", f: "data/attitude.txt" },
  { k: "love", n: "Love", f: "data/love.txt" },
  { k: "heart", n: "Heart Touching", f: "data/heart.txt" },
  { k: "sad", n: "Sad · Bewafa", f: "data/sad.txt" },
  { k: "classic", n: "Mashhoor Shayar", f: "data/shayaris.json" }
];

const NAME = Object.fromEntries(
  CATS.map(c => [c.k, c.n])
);

let all = [];
let cat = "all";
let shown = PAGE;

let currentShayari = null;
let currentImage = null;

// ======================================
// RANDOM IMAGE
// ======================================

function randomImage() {
  if (!IMAGES.length) return "";

  if (IMAGES.length === 1) return IMAGES[0];

  let image;

  do {
    image = IMAGES[Math.floor(Math.random() * IMAGES.length)];
  } while (image === currentImage);

  currentImage = image;
  return image;
}

// ======================================
// SHAYARI TEXT PARSER
// ======================================

function parseShayari(text) {
  const out = [];
  let buf = [];

  const end = /(?:!{3,}|[.…]{2,}!{2,})\s*$/;

  const strip = s =>
    s.replace(/[.!…\s]+$/, "");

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

    if (end.test(line)) {
      buf.push(strip(line));

      const poem = buf.filter(Boolean).join("\n");

      if (poem) out.push(poem);

      buf = [];
    } else {
      buf.push(line);
    }
  }

  if (buf.length) {
    out.push(buf.join("\n"));
  }

  return out.filter(Boolean);
}

// ======================================
// TOAST MESSAGE
// ======================================

let toastTimer;

function toast(message) {
  const t = $("toast");

  t.textContent = message;
  t.classList.add("show");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    t.classList.remove("show");
  }, 2000);
}

// ======================================
// COPY SHAYARI
// ======================================

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const input = document.createElement("textarea");

    input.value = text;
    document.body.appendChild(input);

    input.select();
    document.execCommand("copy");

    input.remove();
  }

  toast("♡ Shayari copied successfully!");
}

// ======================================
// LOAD SHAYARI DATA
// ======================================

async function load() {
  $("count").textContent = "Loading Shayari...";

  const results = await Promise.all(
    CATS.map(async c => {
      try {
        const response = await fetch(c.f);

        if (!response.ok) {
          console.warn("File not found:", c.f);
          return [];
        }

        if (c.f.endsWith(".json")) {
          const data = await response.json();

          return data
            .filter(s => s.poem)
            .map(s => ({
              poem: s.poem,
              author: s.author || "",
              cat: c.k
            }));
        }

        const text = await response.text();

        return parseShayari(text).map(poem => ({
          poem,
          author: "",
          cat: c.k
        }));

      } catch (error) {
        console.error("Loading error:", c.f, error);
        return [];
      }
    })
  );

  all = results.flat();

  // Duplicate Shayari remove

  const seen = new Set();

  all = all.filter(s => {
    const key = s.poem.replace(/\s+/g, "");

    if (seen.has(key)) return false;

    seen.add(key);
    return true;
  });

  // Random order

  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));

    [all[i], all[j]] = [all[j], all[i]];
  }

  render();
}

// ======================================
// CATEGORY BUTTONS
// ======================================

function renderChips() {
  const container = $("chips");

  container.replaceChildren();

  function makeChip(key, name, count) {
    const button = el(
      "button",
      "chip" + (cat === key ? " on" : ""),
      name
    );

    button.append(el("small", "", count));

    button.onclick = () => {
      cat = key;
      shown = PAGE;

      render();

      window.scrollTo({
        top: 0,
        behavior: "smooth"
      });
    };

    container.append(button);
  }

  makeChip("all", "Sabhi", all.length);

  CATS.forEach(c => {
    const count = all.filter(s => s.cat === c.k).length;

    if (count) {
      makeChip(c.k, c.n, count);
    }
  });
}

// ======================================
// RENDER SHAYARI CARDS
// ======================================

function render() {
  renderChips();

  const list = all.filter(
    s => cat === "all" || s.cat === cat
  );

  $("count").textContent = `${list.length} Shayari`;

  const feed = $("feed");

  feed.replaceChildren();

  if (!list.length) {
    feed.append(
      el(
        "div",
        "empty",
        "Abhi koi Shayari nahi mili. Apni data files check karo."
      )
    );

    $("more").hidden = true;

    return;
  }

  list.slice(0, shown).forEach(s => {
    const card = el("article", "card");

    const tag = el(
      "span",
      "tag",
      NAME[s.cat] || "Shayari"
    );

    const poem = el("div", "p", s.poem);

    card.append(tag, poem);

    if (s.author) {
      card.append(el("div", "a", s.author));
    }

    const actions = el("div", "card-actions");

    const view = el("button", "view-btn", "◉ View Shayari");

    view.onclick = () => openShayari(s);

    const copy = el("button", "copy-btn", "▣ Copy");

    copy.onclick = () => {
      copyText(
        s.poem +
        (s.author ? "\n\n— " + s.author : "")
      );
    };

    actions.append(view, copy);

    card.append(actions);

    feed.append(card);
  });

  $("more").hidden = list.length <= shown;
}

// ======================================
// OPEN SHAYARI READER
// ======================================

function openShayari(shayari) {
  currentShayari = shayari;

  const modal = $("viewModal");
  const image = randomImage();

  $("readerPoem").textContent = shayari.poem;

  $("readerAuthor").textContent = shayari.author
    ? "— " + shayari.author
    : "";

  $("readerCategory").textContent =
    NAME[shayari.cat] || "SHAYARI";

  // Random background photo

  $("readerBg").style.backgroundImage =
    `url("${image}")`;

  modal.classList.add("show");
  modal.setAttribute("aria-hidden", "false");

  document.body.style.overflow = "hidden";
}

// ======================================
// CLOSE READER
// ======================================

function closeReader() {
  $("viewModal").classList.remove("show");

  $("viewModal").setAttribute("aria-hidden", "true");

  document.body.style.overflow = "";
}

$("closeModal").onclick = closeReader;

$("modalBackdrop").onclick = closeReader;

document.addEventListener("keydown", e => {
  if (e.key === "Escape") {
    closeReader();
  }
});

// ======================================
// READER COPY BUTTON
// ======================================

$("readerCopy").onclick = () => {
  if (!currentShayari) return;

  copyText(
    currentShayari.poem +
    (
      currentShayari.author
        ? "\n\n— " + currentShayari.author
        : ""
    )
  );
};

// ======================================
// DOWNLOAD SHAYARI AS JPG
// ======================================

async function downloadShayari() {
  if (!currentShayari) return;

  const button = $("readerDownload");

  button.disabled = true;
  button.textContent = "Preparing Image...";

  try {
    await document.fonts.ready;

    const canvas = document.createElement("canvas");

    canvas.width = 1080;
    canvas.height = 1350;

    const ctx = canvas.getContext("2d");

    const image = new Image();

    image.src = currentImage;

    // Load selected background image

    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
    });

    // Background image cover

    const cw = canvas.width;
    const ch = canvas.height;

    const scale = Math.max(
      cw / image.width,
      ch / image.height
    );

    const iw = image.width * scale;
    const ih = image.height * scale;

    ctx.drawImage(
      image,
      (cw - iw) / 2,
      (ch - ih) / 2,
      iw,
      ih
    );

    // Dark overlay

    const gradient = ctx.createLinearGradient(
      0, 0, 0, ch
    );

    gradient.addColorStop(0, "#100d19b0");
    gradient.addColorStop(0.5, "#100d19d9");
    gradient.addColorStop(1, "#100d19f5");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, cw, ch);

    // Border

    ctx.strokeStyle = "#dfb0d080";
    ctx.lineWidth = 2;

    ctx.strokeRect(45, 45, cw - 90, ch - 90);

    // Brand

    ctx.textAlign = "center";

    ctx.fillStyle = "#e7b8d5";
    ctx.font = "bold 28px Inter";

    ctx.fillText("✦ ALFAAZ ✦", cw / 2, 125);

    // Category

    ctx.fillStyle = "#e5b6d4";
    ctx.font = "bold 22px Inter";

    ctx.fillText(
      (NAME[currentShayari.cat] || "SHAYARI").toUpperCase(),
      cw / 2,
      205
    );

    // Quote

    ctx.fillStyle = "#e4b6d5";
    ctx.font = "120px Georgia";

    ctx.fillText("“", cw / 2, 340);

    // Shayari text

    let fontSize = 39;

    const maxWidth = 850;
    const lineHeight = 76;

    const originalLines = currentShayari.poem.split("\n");

    function makeLines(size) {
      ctx.font = `${size}px "Noto Serif Devanagari", serif`;

      const lines = [];

      originalLines.forEach(paragraph => {
        const words = paragraph.split(/\s+/);
        let line = "";

        words.forEach(word => {
          const test = line ? line + " " + word : word;

          if (
            ctx.measureText(test).width > maxWidth &&
            line
          ) {
            lines.push(line);
            line = word;
          } else {
            line = test;
          }
        });

        if (line) lines.push(line);
      });

      return lines;
    }

    let lines = makeLines(fontSize);

    // Long Shayari ke liye font size adjust

    while (
      lines.length * lineHeight > 690 &&
      fontSize > 23
    ) {
      fontSize -= 2;
      lines = makeLines(fontSize);
    }

    const totalHeight = lines.length * lineHeight;

    const startY = Math.max(
      400,
      (ch - totalHeight) / 2 + 50
    );

    ctx.font = `${fontSize}px "Noto Serif Devanagari", serif`;
    ctx.fillStyle = "#fff8fd";
    ctx.textAlign = "center";
    ctx.shadowColor = "#000";
    ctx.shadowBlur = 12;

    lines.forEach((line, index) => {
      ctx.fillText(
        line,
        cw / 2,
        startY + index * lineHeight,
        maxWidth
      );
    });

    ctx.shadowBlur = 0;

    // Author

    if (currentShayari.author) {
      ctx.fillStyle = "#e9b9d7";
      ctx.font = "italic 27px Georgia";

      ctx.fillText(
        "— " + currentShayari.author,
        cw / 2,
        Math.min(ch - 170, startY + totalHeight + 75)
      );
    }

    // Footer

    ctx.fillStyle = "#d9b6d0";
    ctx.font = "20px Inter";

    ctx.fillText(
      "SOME FEELINGS LIVE FOREVER IN WORDS",
      cw / 2,
      ch - 105
    );

    // Download JPG

    const link = document.createElement("a");

    link.download = "Alfaaz-Shayari.jpg";

    link.href = canvas.toDataURL("image/jpeg", 0.95);

    link.click();

    toast("♡ Shayari image downloaded!");

  } catch (error) {
    console.error("Download error:", error);

    toast("Image download nahi ho paya. Photo check karo.");
  }

  button.disabled = false;
  button.innerHTML = "<span>↓</span> Download Image";
}

$("readerDownload").onclick = downloadShayari;

// ======================================
// DARK / LIGHT MODE
// ======================================

const themeBtn = $("themeBtn");

function setTheme(theme) {
  document.body.dataset.theme = theme;

  themeBtn.textContent =
    theme === "dark" ? "☀️ Light" : "🌙 Dark";
}

themeBtn.onclick = () => {
  const current = document.body.dataset.theme;

  setTheme(current === "dark" ? "light" : "dark");
};

// ======================================
// LOAD MORE
// ======================================

$("more").onclick = () => {
  shown += PAGE;
  render();
};

// ======================================
// START WEBSITE
// ======================================

load();
