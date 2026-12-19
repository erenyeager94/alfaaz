// ⚙️ Apna GitHub repo yahan likho (username/repo-name)
const CONFIG = { repo: "erenyeager94/alfaaz" };

const $ = id => document.getElementById(id);
let all = [];
let liked = new Set();
try { liked = new Set(JSON.parse(localStorage.getItem("alfaaz-liked") || "[]")); } catch {}

const saveLiked = () => { try { localStorage.setItem("alfaaz-liked", JSON.stringify([...liked])); } catch {} };
function toast(msg) {
  const t = $("toast"); t.textContent = msg; t.classList.add("show");
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), 1900);
}
const fmt = s => [s.title, s.poem, s.author ? "— " + s.author : ""].filter(Boolean).join("\n\n");
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); }
  catch { const x = document.createElement("textarea"); x.value = text; document.body.append(x); x.select(); document.execCommand("copy"); x.remove(); }
  toast("Copy ho gaya!");
}

async function load() {
  try {
    const r = await fetch("data/shayaris.json?v=" + Date.now());
    all = await r.json();
  } catch { all = []; }
  render();
}

function render() {
  const q = $("search").value.trim().toLowerCase();
  const sort = $("sort").value;
  let list = all.filter(s => !q || [s.title, s.poem, s.author].join(" ").toLowerCase().includes(q));
  if (sort === "liked") list = list.filter(s => liked.has(s.id));
  if (sort === "old") list = [...list].reverse();
  $("count").textContent = list.length + " shayari";
  const feed = $("feed"); feed.replaceChildren();
  if (!list.length) {
    const e = document.createElement("div"); e.className = "empty";
    e.textContent = all.length ? "Kuch nahi mila. Kuch aur dhundho ♡" : "Abhi koi shayari nahi hai. Pehli shayari tum likho ♡";
    feed.append(e); return;
  }
  list.forEach(s => {
    const c = document.createElement("article"); c.className = "card";
    const t = document.createElement("div"); t.className = "t"; t.textContent = s.title || "Untitled";
    const p = document.createElement("div"); p.className = "p"; p.textContent = s.poem;
    const a = document.createElement("div"); a.className = "a"; a.textContent = s.author ? "— " + s.author : "";
    const acts = document.createElement("div"); acts.className = "acts";
    const like = document.createElement("button"); like.className = "btn" + (liked.has(s.id) ? " on" : "");
    like.textContent = liked.has(s.id) ? "♥ Pasand" : "♡ Pasand";
    like.onclick = () => { liked.has(s.id) ? liked.delete(s.id) : liked.add(s.id); saveLiked(); render(); };
    const cp = document.createElement("button"); cp.className = "btn"; cp.textContent = "Copy"; cp.onclick = () => copyText(fmt(s));
    acts.append(like, cp);
    if (navigator.share) {
      const sh = document.createElement("button"); sh.className = "btn"; sh.textContent = "Share";
      sh.onclick = () => navigator.share({ title: "Alfaaz", text: fmt(s) }).catch(() => {});
      acts.append(sh);
    }
    c.append(t, p, a, acts); feed.append(c);
  });
}

// ---- Writer dialog ----
const dlg = $("writer");
function livePreview() {
  $("chars").textContent = $("poem").value.length + " / 1500";
  $("preview").textContent = $("poem").value.trim() ? fmt({ title: $("title").value.trim(), poem: $("poem").value.trim(), author: $("author").value.trim() }) : "";
}
["title", "poem", "author"].forEach(id => $(id).addEventListener("input", livePreview));
$("openWriter").onclick = () => dlg.showModal();
$("closeWriter").onclick = $("cancel").onclick = () => dlg.close();
$("publish").onclick = () => {
  const poem = $("poem").value.trim();
  if (!poem) { toast("Pehle shayari likho!"); $("poem").focus(); return; }
  const title = $("title").value.trim(), author = $("author").value.trim() || "Anonymous";
  const body = `Title: ${title}\nAuthor: ${author}\n---\n${poem}`;
  const url = `https://github.com/${CONFIG.repo}/issues/new?title=${encodeURIComponent("[Shayari] " + (title || "Untitled"))}&body=${encodeURIComponent(body)}`;
  window.open(url, "_blank", "noopener");
  dlg.close();
  ["title", "poem", "author"].forEach(id => $(id).value = ""); livePreview();
  toast("GitHub par 'Submit new issue' dabao ✓");
};
$("search").addEventListener("input", render);
$("sort").addEventListener("change", render);
load();
