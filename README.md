# My Khasiat&#10084;&#65039;&#10024;

A romantic 3D particle heart animation made with Three.js — a digital love gift for Khasiat.

- Black/dark cinematic background
- ~18,000 glowing pink/magenta particles that assemble into a beating 3D heart
- Khasiat's photo fades in at the center (circular, soft pink glow)
- Text reveal: **"My Khasiat&#10084;&#65039;&#10024;"**
- Subtitle: "Made with love, just for you &#10084;&#65039;"
- Drag / swipe to rotate the heart, tap for an extra heartbeat + sparkle burst
- Mobile-first, works in Safari & Chrome on iPhone/Android

## Files

```
my-khasiat/
  index.html      page + Three.js CDN imports
  style.css       styling, fonts, animations
  script.js       all the 3D logic (heart, particles, phases, interactions)
  assets/
    khasiat.jpg   the photo shown inside the heart
  README.md       this file
```

## 1. Run locally

You need Node.js OR Python (just to serve the folder).

```bash
cd my-khasiat
# with Python:
python3 -m http.server 8080
# or with Node:
npx serve .
```

Then open: `http://localhost:8080`

## 2. Test on your phone (same Wi-Fi)

1. Find your PC's local IP:
   ```bash
   hostname -I
   ```
2. On your phone's browser (Chrome/Safari), open:
   `http://YOUR_PC_IP:8080`

The heart, photo, text and interactions all work the same on mobile.

## 3. Deploy to Vercel (recommended)

```bash
npm i -g vercel
cd my-khasiat
vercel --prod
```

- Answer the prompts (login with your account the first time).
- Vercel automatically serves a static site; there are no build steps.
- You'll get a URL like `https://my-khasiat.vercel.app` — ready to share.

## 4. Deploy to GitHub Pages

```bash
cd my-khasiat
git init
git add .
git commit -m "My Khasiat heart animation"
gh repo create my-khasiat --public --source=. --remote=origin --push
gh api repos/<YOUR_USERNAME>/my-khasiat/pages -X POST -f "source[branch]=main" -f "source[path]=/"
```

Live at: `https://<YOUR_USERNAME>.github.io/my-khasiat/`

## 5. Send it on WhatsApp

1. Copy your public URL (Vercel or GitHub Pages).
2. Open WhatsApp, paste the link into the chat with Khasiat, and send.
3. Tapping the link opens the animation directly in her browser. No app, no login, nothing to download.

## Customizing

- **Color of the heart / particles** — edit `script.js` in the palette section (the `tempColor.setHSL(...)` lines near the top).
- **Timing** — adjust `T_PHOTO`, `T_TITLE`, `T_SUBTITLE` and the `BEAT_PERIOD` constants at the top of `script.js`.
- **Photo** — replace `assets/khasiat.jpg` with another image (same filename, or update the `src` in `index.html`).
