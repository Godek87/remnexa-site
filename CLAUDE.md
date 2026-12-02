# Remnexa site
Static site, Node 22+, no deps. English UI.
- Landing markup: `pages/remnexa.mjs`; styles: `shared/remnexa.css` (overrides `base.css`/`product.css`).
- Copy/docs: `products.mjs`, `content.mjs`; shell/header/footer: `ui.mjs`; build: `build.mjs` → `dist/`.
- API/SDK docs page: `pages/developers.mjs` → `dist/developers.html` (styles `.dx-*` at end of `remnexa.css`; tabs/scrollspy in `shared/site.js`). SDKs live in `brain-memory/sdk/{python,typescript}`.
- Images: `assets/*.jpg` (public-domain paintings, copied by build).
- Build: `node build.mjs`; tests: `npm test --silent`; preview: `PORT=8820 node preview.mjs` (8810 may be taken).
- Keep JS hooks: `data-memory-type`, `#memory-demo`, `data-pilot`, `data-copy`; ≥8 `data-section`; no fetch/mailto.
- brain-memory tests: `brain-memory/scripts/test.sh` (unsets inherited VIRTUAL_ENV); see `brain-memory/CLAUDE.md`.
