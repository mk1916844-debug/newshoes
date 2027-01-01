# Architecture — New Shoes (permanent website)

## Stack
- React 19 + TypeScript + Vite 8 + Tailwind CSS 4, Arabic RTL storefront.
- State: StoreContext (cart/wishlist in localStorage, synced to Firebase profile when signed in).
- Backend data: owner's Firebase project `gen-lang-client-0426218536` (Firestore DB `ai-studio-866df678-dc81-4b69-b34b-9d0652ae1dec`, Auth, Storage) via `firebase-applet-config.json` + `src/lib/firebase.ts`. Kept as-is on import (owner's own service, not a builder tie).
- Optional Express server (`server.ts`, port 3000): admin portal login, order-status / price-drop email notifications (Resend/SMTP env). Not required for the static storefront; published Manus site serves the Vite build statically.
- 3D: procedural Three.js shoe (`src/three/shoeBuilder.ts`, `src/components/Shoe3DStage.tsx`) + optional real `.glb` via `model3dUrl`/upload.

## Design (existing brand, preserved)
- Movement: luxury editorial glass over Midnight Sapphire.
- Principles: sapphire depth, champagne-gold accents, frosted glass surfaces, cinematic motion (motion/react).
- Colors: Royal Sapphire `#1D3A72` (light CTA), Champagne Gold `#E6C08A` (dark CTA/accents), Pearl Alabaster surfaces.
- Typography: Cairo (display) + Tajawal (body), IBM Plex Mono (numbers).
- Signature: 5s BrandIntro curtain, gold-ring hero shoe, explodable 3D layers.
- Brand essence: premium everyday footwear in Egypt — confident step, lasting design, honest local payment/shipping.

## Serving
- Dev/Preview: Vite on 0.0.0.0:3000 (`npm run dev` declared in Manus runtime; falls back to `vite --port 3000` if tsx server unavailable).
- Published: static Vite build (`dist/`), SPA fallback to `/index.html`.
- Routes manifest: `public/manus-routes.json` (`/` storefront entry, `/admin` admin entry, noindex).
