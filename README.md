# Glowing Lilies — Luminous Glass ASCII Studio

An interactive multi-pass HDR WebGL2 recreation of luminous translucent pink glass lilies emerging through copper-rose smoke with glowing energy fibers, animated caustic petals, 440 twinkling cross-star sparkles, multi-radius neon bloom, and luminance-ramp ASCII typography — built for GitHub Pages.

## Features

- **Translucent Glass Lilies & Twisted Bud**: Two dynamically blooming glass lilies (with 7 radial glowing veins, bright midribs, luminous rims, and rippling caustic shimmer waves) plus a 3-lobed spiral bud, sculpted directional anthers, and 3-lobed stigmas.
- **Growing Stems, Folded Leaves & 120 Energy Fibers**: Three Bezier stems, four twisted folded leaves, and 120 wavy botanical light-fibers that illuminate upward with bright traveling light-front pulses during the 4-second intro.
- **Flowing Copper-Rose Smoke & Multi-Radius Neon Bloom**: Real-time GPU domain-warped fBM smoke veils hugging the flower silhouettes, exponential filmic tone mapping, and a 3-scale separable neon-pink optical glow pyramid.
- **Luminance-Ramp ASCII & Interactive Controls**: Switch live between **Glass ASCII**, **Terminal**, and **Luminous 3D**, orbit freely in 3D, tune neon glow, smoke veil, glyph size, and color palettes, capture PNG snapshots, or record full 15-second loop videos directly in the browser.

## Deploy to GitHub Pages

1. Push this repository to GitHub (default branch `main`).
2. Open **Settings → Pages** in your GitHub repository.
3. Under **Build and deployment → Source**, choose **GitHub Actions**.
4. The included `.github/workflows/deploy.yml` workflow builds (`vite build` with `base: './'`) and deploys `./dist` automatically on every push.

## Keyboard Shortcuts

- `Space` — Play / Pause
- `R` — Replay 4-second growth intro
- `H` — Toggle Cinema / Zen mode (hide controls)
- `1` / `2` / `3` — Switch between Glass ASCII, Terminal, and Luminous 3D
- `P` — Save PNG snapshot
