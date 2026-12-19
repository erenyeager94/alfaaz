# Alfaaz — Shayari Community ❀

Ishq, judai aur yaadon ki shayari padho, pasand karo aur apni khud ki likho.
Pure HTML, CSS aur JavaScript se bana, GitHub Pages par free host hota hai. Kisi server ya database ki zaroorat nahi.

**Live site:** https://erenyeager94.github.io/alfaaz/

## Features
- Shayari feed, categories (Ishq, Judai, Dard, Yaadein, Dil se) aur search
- Aaj ki shayari, Pasand (♡), Copy aur Share
- Mobile-friendly design
- Shayari likhne ka popup, live preview ke saath
- Saari shayari `data/shayaris.json` mein save hoti hai

## Kaise kaam karta hai
1. Visitor shayari likhkar **Publish** dabata hai.
2. GitHub ka prefilled issue page khulta hai, wahan **Submit new issue** dabata hai.
3. Owner issue padhkar `approved` label lagata hai.
4. GitHub Action shayari ko `data/shayaris.json` mein jod deti hai aur issue band kar deti hai.
5. Site kuch minute mein update ho jaati hai.

## Setup
1. Repo ko **Public** rakho.
2. **Settings → Pages**: Source `Deploy from a branch`, Branch `main`, folder `/ (root)`.
3. **Settings → Actions → General → Workflow permissions**: *Read and write permissions*.
4. **Issues → Labels**: ek label banao, naam exactly `approved`.
5. `app.js` ki pehli line mein apna repo likho: `const CONFIG = { repo: "username/repo" };`

## Files
```
index.html                      page
style.css                       design
app.js                          site ka logic
data/shayaris.json              saari shayari yahan save hoti hai
.github/workflows/publish.yml   approved issue ko shayari mein badalta hai
```

## Manually shayari jodna
`data/shayaris.json` mein ek naya object jod do:
```json
{ "id": "seed-99", "category": "ishq", "title": "", "author": "Naam", "poem": "Line 1\nLine 2", "date": "2026-12-19" }
```
`category` ye mein se ek ho: `ishq`, `judai`, `dard`, `yaadein`, `dil`.

Made with ♡ by [erenyeager94](https://github.com/erenyeager94)
