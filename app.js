const $ = id => document.getElementById(id);
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };

// PARSER START
// Text file se shayari alag karta hai: har shayari ke end mein "!!!" ya "....!!" hota hai
function parseShayari(text) {
  const out = []; let buf = [];
  const end = /(!{3,}|[.\u2026]{2,}!{2,})\s*$/;
  const strip = s => s.replace(/[.\u2026!\s]+$/, "");
  for (const raw of text.replace(/[\u200b-\u200d\ufeff]/g, "").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (!/[\u0900-\u097F]/.test(line) && /shayari|messages collection/i.test(line)) continue; // heading / footer
    if (end.test(line)) { buf.push(strip(line)); out.push(buf.filter(Boolean).join("\n")); buf = []; }
    else buf.push(line);
  }
  if (buf.length) out.push(buf.join("\n"));
  return out.filter(Boolean);
}
// PARSER END

const PAGE = 24;
const CATS = [
  { k: "attitude", n: "Attitude", f: "data/attitude.txt" },
  { k: "love", n: "Love", f: "data/love.txt" },
  { k: "heart", n: "Heart Touching", f: "data/heart.txt" },
  { k: "sad", n: "Sad · Bewafa", f: "data/sad.txt" },
  { k: "classic", n: "Mashhoor Shayar", f: "data/shayaris.json" }
];
const NAME = Object.fromEntries(CATS.map(c => [c.k, c.n]));
let all = [], cat = "all", shown = PAGE;

function toast(msg) {
  const t = $("toast"); t.textContent = msg; t.classList.add("show");
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), 1800);
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); }
  catch { const x = document.createElement("textarea"); x.value = text; document.body.append(x); x.select(); document.execCommand("copy"); x.remove(); }
  toast("Copy ho gaya!");
}

async function load() {
  const v = "?v=" + Date.now();
  await Promise.all(CATS.map(async c => {
    try {
      const r = await fetch(c.f + v); if (!r.ok) return;
      if (c.f.endsWith(".json")) (await r.json()).forEach(s => all.push({ poem: s.poem, author: s.author || "", cat: c.k }));
      else parseShayari(await r.text()).forEach(p => all.push({ poem: p, author: "", cat: c.k }));
    } catch {}
  }));
  const seen = new Set();
  all = all.filter(s => { const k = s.poem.replace(/\s+/g, ""); if (seen.has(k)) return false; seen.add(k); return true; });
  for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
  render();
}

function renderChips() {
  const c = $("chips"); c.replaceChildren();
  const make = (k, n, count) => {
    const b = el("button", "chip" + (cat === k ? " on" : ""), n);
    b.append(el("small", "", count));
    b.onclick = () => { cat = k; shown = PAGE; render(); window.scrollTo({ top: 0, behavior: "smooth" }); };
    c.append(b);
  };
  make("all", "Sab", all.length);
  CATS.forEach(x => { const n = all.filter(s => s.cat === x.k).length; if (n) make(x.k, x.n, n); });
}

function render() {
  renderChips();
  const list = all.filter(s => cat === "all" || s.cat === cat);
  $("count").textContent = list.length + " shayari";
  const feed = $("feed"); feed.replaceChildren();
  if (!list.length) {
    feed.append(el("div", "empty", "Abhi koi shayari nahi mili.\ndata folder mein attitude.txt, love.txt, heart.txt, sad.txt files rakho."));
    $("more").hidden = true; return;
  }
  list.slice(0, shown).forEach(s => {
    const c = el("article", "card");
    if (cat === "all") c.append(el("span", "tag", NAME[s.cat]));
    const cp = el("button", "cp", "Copy");
    cp.onclick = () => copyText(s.poem + (s.author ? "\n\n— " + s.author : ""));
    c.append(el("div", "p", s.poem));
    if (s.author) c.append(el("div", "a", s.author));
    c.append(cp); feed.append(c);
  });
  $("more").hidden = list.length <= shown;
}
$("more").onclick = () => { shown += PAGE; render(); };
load();
