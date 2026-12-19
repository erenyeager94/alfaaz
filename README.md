# Alfaaz — Shayari ❀

Do hi cheezein: **Shayari** padho aur **Likho** apni shayari. Pure HTML, CSS, JS, GitHub Pages par free.

**Live:** https://erenyeager94.github.io/alfaaz/

## Kaise kaam karta hai
1. Visitor "Likho" mein shayari likhkar **Publish** dabata hai.
2. GitHub ka prefilled issue khulta hai, wahan **Submit new issue** dabata hai.
3. Owner issue par `approved` label lagata hai.
4. GitHub Action shayari ko `data/shayaris.json` mein jod deti hai.

## Setup
- Repo **Public** ho
- **Settings → Pages**: branch `main`, folder `/ (root)`
- **Settings → Actions → General**: *Read and write permissions*
- **Issues → Labels**: label `approved`
- `app.js` ki pehli line mein apna `username/repo` likho

## Files
```
index.html  style.css  app.js
data/shayaris.json
.github/workflows/publish.yml
```

Shayari ke saath shayar ka naam har card par dikhta hai. Purane shayar (Ghalib, Mir, Zafar, Iqbal etc.) ki rachnayein public domain mein hain.
