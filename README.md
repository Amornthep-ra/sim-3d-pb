# 3D PrinceBot

Circuit By Prince Bot is a browser-based 3D circuit prototype with board inspection, wiring, and a limited Arduino-style simulator.

## Run locally

```bash
npm install
npm run dev
```

Open the local URL shown by Vite for the circuit prototype. The original React Three Fiber scene is available at `/scaffold.html`.

Run `npm run build` to build both pages.

## React scene structure

- `src/components/BoardPalette.tsx` — available components
- `src/components/SceneCanvas.tsx` — React Three Fiber scene
- `src/components/PropertiesPanel.tsx` — selected component inspector
- `src/App.tsx` — application layout and state
- `src/types.ts` — shared TypeScript data models
