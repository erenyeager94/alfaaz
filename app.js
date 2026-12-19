// ⚙️ Apna GitHub repo yahan likho (username/repo-name)
const CONFIG = { repo: "erenyeager94/alfaaz" };

const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const fmt = s => s.poem + (s.author ? "\n\n— " + s.author : "");

function toast(msg) {
  const t = $("toast"); t.textContent = msg; t.classList.add("show");
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), 2200);
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); }
  catch { const x = document.createElement("textarea"); x.value = text; document.body.append(x); x.select(); document.execCommand("copy"); x.remove(); }
  toast("Copy ho gaya!");
}

function show(view) {
  document.querySelectorAll(".view").forEach(v => v.classList.toggle("on", v.id === view));
  document.querySelectorAll(".tab").forEach(t => t.classList.toggle("on", t.dataset.view === view));
  window.scrollTo({ top: 0 });
}
document.querySelectorAll(".tab").forEach(t => t.onclick = () => show(t.dataset.view));

async function load() {
  let all = [];
  try { all = await (await fetch("data/shayaris.json?v=" + Date.now())).json(); } catch {}
  const feed = $("feed"); feed.replaceChildren();
  if (!all.length) { feed.append(el("div", "empty", "Abhi koi shayari nahi hai. Pehli shayari tum likho ♡")); return; }
  all.forEach(s => {
    const c = el("article", "card");
    const cp = el("button", "cp", "Copy"); cp.onclick = () => copyText(fmt(s));
    c.append(el("div", "p", s.poem), el("div", "a", s.author || "Anonymous"), cp);
    feed.append(c);
  });
}

function livePreview() {
  const p = $("poem").value.trim();
  $("chars").textContent = $("poem").value.length + " / 1500";
  $("preview").textContent = p ? fmt({ poem: p, author: $("author").value.trim() }) : "";
}
$("poem").addEventListener("input", livePreview);
$("author").addEventListener("input", livePreview);

$("publish").onclick = () => {
  const poem = $("poem").value.trim();
  if (!poem) { toast("Pehle shayari likho!"); $("poem").focus(); return; }
  const author = $("author").value.trim() || "Anonymous";
  const title = "[Shayari] " + author;
  const body = `Author: ${author}\n\n---\n\n${poem}`;
  window.open(`https://github.com/${CONFIG.repo}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`, "_blank", "noopener");
  $("poem").value = ""; $("author").value = ""; livePreview(); show("read");
  toast("GitHub par 'Submit new issue' dabao ✓");
};
load();
