
const $ = id => document.getElementById(id);

const el = (tag, cls, content) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (content != null) node.textContent = content;
  return node;
};

// ==========================================
// 1. WEBSITE SETTINGS
// ==========================================

const PAGE = 24;

// Total images in images folder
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

// ==========================================
// 2. RANDOM COLOUR COLLECTION
// ==========================================

const THEMES = [
  {
    name: "Rose Dream",
    accent: "#ffc4df",
    overlay: "rgba(57, 18, 45, .43)"
  },
  {
    name: "Lavender Sky",
    accent: "#d7c5ff",
    overlay: "rgba(34, 22, 66, .43)"
  },
  {
    name: "Peach Glow",
    accent: "#ffd2b4",
    overlay: "rgba(75, 36, 22, .42)"
  },
  {
    name: "Ocean Blue",
    accent: "#b9e5ff",
    overlay: "rgba(13, 35, 58, .46)"
  },
  {
    name: "Mint Dreams",
    accent: "#c3f4dc",
    overlay: "rgba(17, 47, 40, .43)"
  },
  {
    name: "Cherry Night",
    accent: "#ffb6c8",
    overlay: "rgba(65, 16, 32, .48)"
  },
  {
    name: "Golden Hour",
    accent: "#ffe2a8",
    overlay: "rgba(69, 44, 17, .43)"
  },
  {
    name: "Moonlight",
    accent: "#dce0ff",
    overlay: "rgba(24, 27, 55, .46)"
  },
  {
    name: "Lilac Love",
    accent: "#edc7ff",
    overlay: "rgba(55, 25, 66, .43)"
  },
  {
    name: "Sage Garden",
    accent: "#d4e9bd",
    overlay: "rgba(34, 46, 26, .44)"
  }
];

let all = [];
let cat = "all";
let shown = PAGE;

let currentShayari = null;
let currentImage = "";
let currentTheme = THEMES[0];

let previousImage = "";
let previousTheme = -1;

// ==========================================
// 3. RANDOM IMAGE
// ==========================================

function randomImage() {
  if (!IMAGES.length) return "";

  let image;

  if (IMAGES.length === 1) return IMAGES[0];

  do {
    image = IMAGES[
      Math.floor(Math.random() * IMAGES.length)
    ];
  } while (image === previousImage);

  previousImage = image;

  return image;
}

// ==========================================
// 4. RANDOM THEME
// ==========================================

function randomTheme() {
  let index;

  if (THEMES.length === 1) return THEMES[0];

  do {
    index = Math.floor(Math.random() * THEMES.length);
  } while (index === previousTheme);

  previousTheme = index;

  return THEMES[index];
}

// ==========================================
// 5. SHAYARI PARSER
// ==========================================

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

// ==========================================
// 6. TOAST
// ==========================================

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

// ==========================================
// 7. COPY SHAYARI
// ==========================================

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

  toast("♡ Shayari copied!");
}

// ==========================================
// 8. LOAD ALL SHAYARIS
// ==========================================

async function load() {
  $("count").textContent = "Loading...";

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

  // Remove duplicate poems

  const seen = new Set();

  all = all.filter(s => {
    const key = s.poem.replace(/\s+/g, "");

    if (seen.has(key)) return false;

    seen.add(key);
    return true;
  });

  // Shuffle poems

  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));

    [all[i], all[j]] = [all[j], all[i]];
  }

  render();
}

// ==========================================
// 9. CATEGORY FILTERS
// ==========================================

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

// ==========================================
// 10. SHAYARI CARDS
// ==========================================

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
      el("div", "empty", "Abhi koi Shayari nahi mili.")
    );

    $("more").hidden = true;

    return;
  }

  list.slice(0, shown).forEach(s => {
    const card = el("article", "card");

    card.append(
      el("span", "tag", NAME[s.cat] || "Shayari")
    );

    card.append(
      el("div", "p", s.poem)
    );

    if (s.author) {
      card.append(el("div", "a", s.author));
    }

    const actions = el("div", "card-actions");

    const view = el("button", "view-btn", "◉ View");

    view.onclick = () => openShayari(s);

    const copy = el("button", "download-card", "▣ Copy");

    copy.onclick = () => {
      copyText(
        s.poem +
        (s.author ? "\n\n— " + s.author : "")
      );
    };

    const download = el(
      "button",
      "download-card",
      "↓ Download"
    );

    download.onclick = () => downloadShayari(s);

    actions.append(view, copy, download);

    card.append(actions);

    feed.append(card);
  });

  $("more").hidden = list.length <= shown;
}

// ==========================================
// 11. OPEN FULL SCREEN READER
// ==========================================

function openShayari(shayari) {
  currentShayari = shayari;

  currentImage = randomImage();
  currentTheme = randomTheme();

  $("readerPoem").textContent = shayari.poem;

  $("readerAuthor").textContent =
    shayari.author ? "— " + shayari.author : "";

  $("readerCategory").textContent =
    NAME[shayari.cat] || "SHAYARI";

  $("readerBg").style.backgroundImage =
    `url("${currentImage}")`;

  $("readerOverlay").style.background =
    currentTheme.overlay;

  $("reader").style.setProperty(
    "--reader-accent",
    currentTheme.accent
  );

  const modal = $("viewModal");

  modal.classList.add("show");
  modal.setAttribute("aria-hidden", "false");

  document.body.style.overflow = "hidden";
}

// ==========================================
// 12. CLOSE READER
// ==========================================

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

// ==========================================
// 13. DRAW TEXT ON CANVAS
// ==========================================

function wrapText(ctx, text, maxWidth) {
  const result = [];

  text.split("\n").forEach(paragraph => {
    const words = paragraph.split(/\s+/);
    let line = "";

    words.forEach(word => {
      const test = line ? line + " " + word : word;

      if (
        ctx.measureText(test).width > maxWidth &&
        line
      ) {
        result.push(line);
        line = word;
      } else {
        line = test;
      }
    });

    result.push(line);
  });

  return result;
}

// ==========================================
// 14. DOWNLOAD SHAYARI AS JPG
// ==========================================

async function downloadShayari(shayari) {
  const poem = shayari.poem;

  // Reader se download karne par wahi image/theme use hogi.
  // Card se download karne par nayi random image/theme milegi.

  const isCurrent =
    currentShayari === shayari &&
    $("viewModal").classList.contains("show");

  const imagePath = isCurrent ? currentImage : randomImage();

  const theme = isCurrent ? currentTheme : randomTheme();

  try {
    toast("Preparing your Shayari...");

    await document.fonts.load('40px "Noto Serif Devanagari"');
    await document.fonts.ready;

    const image = new Image();

    image.src = imagePath;

    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
    });

    const canvas = document.createElement("canvas");

    canvas.width = 1080;
    canvas.height = 1350;

    const ctx = canvas.getContext("2d");

    const W = canvas.width;
    const H = canvas.height;

    // Background image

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

    // Same theme overlay as reader

    ctx.fillStyle = theme.overlay;
    ctx.fillRect(0, 0, W, H);

    // Soft dark gradient for readable text

    const gradient = ctx.createLinearGradient(0, 0, 0, H);

    gradient.addColorStop(0, "rgba(10,8,17,.12)");
    gradient.addColorStop(.5, "rgba(10,8,17,.12)");
    gradient.addColorStop(1, "rgba(10,8,17,.38)");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);

    // Minimal border

    ctx.strokeStyle = theme.accent + "90";
    ctx.lineWidth = 2;

    ctx.strokeRect(35, 35, W - 70, H - 70);

    // Category

    ctx.textAlign = "center";
    ctx.fillStyle = theme.accent;
    ctx.font = "bold 23px Inter";

    ctx.fillText(
      (NAME[shayari.cat] || "SHAYARI").toUpperCase(),
      W / 2,
      250
    );

    // Calculate poem lines

    let fontSize = 43;
    let lineHeight = 85;
    let lines = [];

    while (fontSize >= 24) {
      ctx.font = `${fontSize}px "Noto Serif Devanagari", serif`;

      lines = wrapText(ctx, poem, 880);

      lineHeight = fontSize * 2.0;

      if (lines.length * lineHeight <= 790) break;

      fontSize -= 2;
    }

    // Centre poem

    const poemHeight = lines.length * lineHeight;

    const authorSpace = shayari.author ? 100 : 0;

    const startY =
      (H - poemHeight - authorSpace) / 2 + 50;

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    ctx.font = `${fontSize}px "Noto Serif Devanagari", serif`;
    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = "#000000";
    ctx.shadowBlur = 12;

    lines.forEach((line, index) => {
      ctx.fillText(
        line,
        W / 2,
        startY + index * lineHeight,
        900
      );
    });

    ctx.shadowBlur = 0;

    // Author

    if (shayari.author) {
      ctx.fillStyle = theme.accent;
      ctx.font = "italic 29px Georgia";

      ctx.fillText(
        "— " + shayari.author,
        W / 2,
        startY + poemHeight + 55
      );
    }

    // Download exact poster design

    const link = document.createElement("a");

    link.download = "Alfaaz-Shayari.jpg";

    link.href = canvas.toDataURL("image/jpeg", 0.96);

    document.body.appendChild(link);

    link.click();

    link.remove();

    toast("♡ Your Shayari is ready!");

  } catch (error) {
    console.error("Download error:", error);

    toast("Download failed. Please check your image.");
  }
}

// ==========================================
// 15. DARK / LIGHT MODE
// ==========================================

function setTheme(theme) {
  document.body.dataset.theme = theme;

  $("themeBtn").textContent =
    theme === "dark" ? "☀️ Light" : "🌙 Dark";
}

$("themeBtn").onclick = () => {
  const current = document.body.dataset.theme;

  setTheme(current === "dark" ? "light" : "dark");
};

// ==========================================
// 16. LOAD MORE
// ==========================================

$("more").onclick = () => {
  shown += PAGE;
  render();
};

// ==========================================
// 17. START
// ==========================================

load();
