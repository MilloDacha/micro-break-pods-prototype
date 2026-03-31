# Micro-Break Pod App

A deployable single-page web app that simulates the Micro-Break Pod experience — a structured 5 or 10-minute mental reset designed for IIM Kozhikode students.

## What it does

Users flow through four screens:

| Screen | Purpose |
|---|---|
| **Home** | Pod availability, session count for the day |
| **Configure** | Choose duration (5/10 min), atmosphere (6 vibes), sound |
| **Session** | Live countdown timer, breathing guide, ambient audio, progress ring |
| **Done** | Completion, session count, option to go again |

## Features

- **Real countdown timer** with animated SVG arc ring
- **6 atmosphere vibes** — each changes the accent color and ambient background (Forest, Candlelight, Ocean, Night, Minimal, Sunrise)
- **4 sound modes** — Silence, Rain (Web Audio API), Brown Noise (Web Audio API), Breathing Guide
- **4-2-4-2 breathing engine** — visual breathing ring with animated fill and countdown
- **Session persistence** via `localStorage` — tracks sessions per day, resets at midnight
- **Gentle copy** that changes during the session ("settling in" → "deep in your rest" → "gently return")

## Stack

Plain HTML, CSS, JavaScript. Zero dependencies. Zero build step.

## Run locally

```bash
git clone https://github.com/YOUR_USERNAME/micro-break-pod.git
cd micro-break-pod
open index.html
```

Or use any static server:
```bash
npx serve .
python3 -m http.server 8080
```

## Deploy on GitHub Pages

1. Push to GitHub
2. Settings → Pages → Source: `main` branch, `/ (root)`
3. Done — live at `https://YOUR_USERNAME.github.io/micro-break-pod`

## File structure

```
micro-break-pod/
├── index.html    # Full app (styles inline for portability)
├── js/
│   └── app.js   # All logic: timer, audio, breathing, state, persistence
└── README.md
```

---

*IIM Kozhikode · PGP Year 1 · Innovation & Design Thinking*
