
const DATA_FILES = [
  "data/shayaris.json",
  "data/attitude.txt",
  "data/love.txt",
  "data/heart.txt",
  "data/sad.txt"
];

const BATCH_SIZE = 20;

let allShayaris = [];
let filteredShayaris = [];
let visibleCount = 0;

const cardsContainer = document.querySelector("#shayariContainer");
const statusElement = document.querySelector("#loadingStatus");
const searchInput = document.querySelector("#searchInput");
const categorySelect = document.querySelector("#categoryFilter");
const sentinel = document.querySelector("#scrollSentinel");

function showStatus(message) {
  if (statusElement) statusElement.textContent = message;
}

function normalizePoem(item, fallbackCategory = "General") {
  if (typeof item === "string") {
    return {
      text: item.trim(),
      category: fallbackCategory
    };
  }

  if (!item || typeof item !== "object") return null;

  const text = String(
    item.text ?? item.shayari ?? item.content ?? item.poem ?? ""
  ).trim();

  if (!text) return null;

  return {
    text,
    category: String(item.category ?? fallbackCategory).trim() || fallbackCategory
  };
}

function parseTextFile(content, category) {
  const text = content.replace(/\r\n/g, "\n").trim();
  if (!text) return [];

  // First try the explicit shayari ending delimiter.
  const delimiterParts = text
    .split(/(?<=\.\.\.\.\.\.!!!)/g)
    .map(part => part.trim())
    .filter(Boolean);

  if (delimiterParts.length > 1) {
    return delimiterParts
      .map(part => normalizePoem(part, category))
      .filter(Boolean);
  }

  // Fallback: split poems separated by blank lines.
  return text
    .split(/\n\s*\n+/)
    .map(part => normalizePoem(part, category))
    .filter(Boolean);
}

async function loadFile(path) {
  const response = await fetch(`${path}?v=${Date.now()}`, {
    cache: "no-store"
  });

  if (!response.ok) {
    throw new Error(`${path} — HTTP ${response.status}`);
  }

  return response;
}

async function loadJson() {
  const response = await loadFile(DATA_FILES[0]);
  const data = await response.json();

  const items = Array.isArray(data)
    ? data
    : Array.isArray(data.shayaris)
      ? data.shayaris
      : Array.isArray(data.poems)
        ? data.poems
        : [];

  return items
    .map(item => normalizePoem(item))
    .filter(Boolean);
}

async function loadTxt(path) {
  const response = await loadFile(path);
  const content = await response.text();

  const filename = path.split("/").pop().replace(".txt", "");
  const category = filename.charAt(0).toUpperCase() + filename.slice(1);

  return parseTextFile(content, category);
}

async function loadAllPoems() {
  showStatus("Loading shayari...");

  const results = await Promise.allSettled([
    loadJson(),
    ...DATA_FILES.slice(1).map(loadTxt)
  ]);

  const loaded = [];
  const errors = [];

  results.forEach((result, index) => {
    if (result.status === "fulfilled") {
      loaded.push(...result.value);
    } else {
      errors.push(`${DATA_FILES[index]}: ${result.reason.message}`);
    }
  });

  const unique = new Map();

  loaded.forEach(poem => {
    const key = `${poem.category.toLowerCase()}|${poem.text}`;
    if (!unique.has(key)) unique.set(key, poem);
  });

  allShayaris = [...unique.values()];

  if (allShayaris.length === 0) {
    showStatus(
      "No shayari loaded. Check your data folder and file names. " +
      errors.join(" | ")
    );
    console.error("Shayari loading errors:", errors);
    return;
  }

  console.log("Total shayari loaded:", allShayaris.length);
  console.log("Loading errors:", errors);

  showStatus(`${allShayaris.length} shayari loaded`);

  applyFilters();
}

function applyFilters() {
  const query = (searchInput?.value || "").toLowerCase().trim();
  const category = categorySelect?.value || "all";

  filteredShayaris = allShayaris.filter(poem => {
    const matchesSearch = poem.text.toLowerCase().includes(query);
    const matchesCategory =
      category === "all" ||
      poem.category.toLowerCase() === category.toLowerCase();

    return matchesSearch && matchesCategory;
  });

  visibleCount = 0;

  if (cardsContainer) cardsContainer.innerHTML = "";

  if (filteredShayaris.length === 0) {
    showStatus("Is search/category mein koi shayari nahi mili.");
    if (sentinel) sentinel.hidden = true;
    return;
  }

  showStatus(`${filteredShayaris.length} shayari found`);

  renderNextBatch();
}

function renderNextBatch() {
  if (!cardsContainer) return;

  const nextItems = filteredShayaris.slice(
    visibleCount,
    visibleCount + BATCH_SIZE
  );

  nextItems.forEach((poem, index) => {
    const card = document.createElement("article");
    card.className = "shayari-card";

    const paragraph = document.createElement("p");
    paragraph.className = "shayari-text";
    paragraph.textContent = poem.text;

    const actions = document.createElement("div");
    actions.className = "card-actions";

    const viewButton = document.createElement("button");
    viewButton.textContent = "View";
    viewButton.addEventListener("click", () => openReader(poem));

    const downloadButton = document.createElement("button");
    downloadButton.textContent = "Download";
    downloadButton.addEventListener("click", () => downloadShayari(poem));

    actions.append(viewButton, downloadButton);
    card.append(paragraph, actions);
    cardsContainer.appendChild(card);
  });

  visibleCount += nextItems.length;

  if (sentinel) {
    sentinel.hidden = visibleCount >= filteredShayaris.length;
  }
}

function downloadShayari(poem) {
  const blob = new Blob([poem.text], {
    type: "text/plain;charset=utf-8"
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "shayari.txt";
  link.click();

  URL.revokeObjectURL(url);
}

function openReader(poem) {
  // Connect this to your existing reader function if it has a different name.
  if (typeof window.openShayariReader === "function") {
    window.openShayariReader(poem);
  } else {
    alert(poem.text);
  }
}

let observer;

function setupInfiniteScroll() {
  if (!sentinel) return;

  if (observer) observer.disconnect();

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

  observer.observe(sentinel);
}

searchInput?.addEventListener("input", applyFilters);
categorySelect?.addEventListener("change", applyFilters);

setupInfiniteScroll();
loadAllPoems();
