// ⚙️ Apna GitHub repo yahan likho (username/repo-name)
const CONFIG = { repo: "erenyeager94/alfaaz" };
const CATS = { ishq: "Ishq", judai: "Judai", dard: "Dard", yaadein: "Yaadein", dil: "Dil se" };

const $ = id => document.getElementById(id);
let all = [], cat = "all", liked = new Set();
try { liked = new Set(JSON.parse(localStorage.getItem("alfaaz-liked") || "[]")); } catch {}
const saveLiked = () => { try { localStorage.setItem("alfaaz-liked", JSON.stringify([...liked])); } catch {} };
const fmt = s => [s.title, s.poem, s.author ? "— " + s.author : ""].filter(Boolean).join("\n\n");
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

function toast(msg) {
  const t = $("toast"); t.textContent = msg; t.classList.add("show");
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), 2000);
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); }
  catch { const x = document.createElement("textarea"); x.value = text; document.body.append(x); x.select(); document.execCommand("copy"); x.remove(); }
  toast("Copy ho gaya!");
}

async function load() {
  try { all = await (await fetch("data/shayaris.json?v=" + Date.now())).json(); } catch { all = []; }
  renderDaily(); render();
}

function renderDaily() {
  const d = $("daily"); d.replaceChildren();
  if (!all.length) return;
  const s = all[Math.floor(Date.now() / 864e5) % all.length];
  const box = el("div", "box");
  box.append(el("div", "lbl", "AAJ KI SHAYARI"), el("div", "p", s.poem), el("div", "a", s.author ? "— " + s.author : ""));
  d.append(box);
}

function renderChips() {
  const c = $("chips"); c.replaceChildren();
  [["all", "Sab"], ...Object.entries(CATS)].forEach(([k, v]) => {
    const b = el("button", "chip" + (cat === k ? " on" : ""), v);
    b.onclick = () => { cat = k; render(); };
    c.append(b);
  });
}

function render() {
  renderChips();
  const q = $("search").value.trim().toLowerCase(), sort = $("sort").value;
  let list = all.filter(s => (cat === "all" || s.category === cat) && (!q || [s.title, s.poem, s.author].join(" ").toLowerCase().includes(q)));
  if (sort === "liked") list = list.filter(s => liked.has(s.id));
  if (sort === "old") list = [...list].reverse();
  $("count").textContent = list.length + " shayari";
  const feed = $("feed"); feed.replaceChildren();
  if (!list.length) {
    feed.append(el("div", "empty", all.length ? "Kuch nahi mila. Kuch aur dhundho ♡" : "Abhi koi shayari nahi hai. Pehli shayari tum likho ♡"));
    return;
  }
  list.forEach((s, i) => {
    const c = el("article", "card"); c.style.animationDelay = Math.min(i, 8) * 40 + "ms";
    if (CATS[s.category]) c.append(el("span", "tag", CATS[s.category]));
    if (s.title) c.append(el("div", "t", s.title));
    const acts = el("div", "acts");
    const like = el("button", "btn" + (liked.has(s.id) ? " on" : ""), liked.has(s.id) ? "♥ Pasand" : "♡ Pasand");
    like.onclick = () => { liked.has(s.id) ? liked.delete(s.id) : liked.add(s.id); saveLiked(); render(); };
    const cp = el("button", "btn", "Copy"); cp.onclick = () => copyText(fmt(s));
    acts.append(like, cp);
    if (navigator.share) { const sh = el("button", "btn", "Share"); sh.onclick = () => navigator.share({ title: "Alfaaz", text: fmt(s) }).catch(() => {}); acts.append(sh); }
    c.append(el("div", "p", s.poem), el("div", "a", s.author ? "— " + s.author : ""), acts);
    feed.append(c);
  });
}

// ---- Writer ----
const dlg = $("writer");
$("cat").append(...Object.entries(CATS).map(([k, v]) => { const o = el("option", "", v); o.value = k; return o; }));
function livePreview() {
  $("chars").textContent = $("poem").value.length + " / 1500";
  $("preview").textContent = $("poem").value.trim() ? fmt({ title: $("title").value.trim(), poem: $("poem").value.trim(), author: $("author").value.trim() }) : "";
}
["title", "poem", "author"].forEach(id => $(id).addEventListener("input", livePreview));
$("openWriter").onclick = $("fab").onclick = () => dlg.showModal();
$("closeWriter").onclick = $("cancel").onclick = () => dlg.close();
$("publish").onclick = () => {
  const poem = $("poem").value.trim();
  if (!poem) { toast("Pehle shayari likho!"); $("poem").focus(); return; }
  const title = $("title").value.trim(), author = $("author").value.trim() || "Anonymous";
  const body = `Title: ${title}\nAuthor: ${author}\nCategory: ${$("cat").value}\n---\n${poem}`;
  window.open(`https://github.com/${CONFIG.repo}/issues/new?title=${encodeURIComponent("[Shayari] " + (title || "Untitled"))}&body=${encodeURIComponent(body)}`, "_blank", "noopener");
  dlg.close();
  ["title", "poem", "author"].forEach(id => $(id).value = ""); livePreview();
  toast("GitHub par 'Submit new issue' dabao ✓");
};
$("search").addEventListener("input", render);
$("sort").addEventListener("change", render);
load();
