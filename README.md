# 3D PrinceBot

Circuit By Prince Bot is a browser-based 3D circuit prototype with board inspection, wiring, and a limited Arduino-style simulator.

## Run locally

```bash
npm install
npm run dev
```

Open the local URL shown by Vite for the circuit prototype. The original React Three Fiber scene is available at `/scaffold.html`.

Run `npm run build` to build both pages.

## Board models

- `nkp-one-three.js`, `nkp-v2-three.js` — detailed Three.js models of the boards, measured from product photos
- `board-kit.js` — parts that both boards use: PCB artwork, headers, chips, capacitors, terminals and the OLED screen
- `esp32-devkit.js` — the ESP32 DevKit and its USB-C cable, which both boards carry
- `basic-parts.js` — Three.js models of the LED, resistor, switch, DHT22, 74HC00 and servo
- `mesh-batch.js` — merges the small static pieces of a model into one mesh per finish
- `nkp-three.js` — rotatable, zoomable preview that shows the NKP_ONE or NKP_V2 model
- `nkp-board.js` — pin and control positions, which must match the model
- `nkp-model.js` — 2D board-library thumbnail

## React scene structure

- `src/components/BoardPalette.tsx` — available components
- `src/components/SceneCanvas.tsx` — React Three Fiber scene
- `src/components/PropertiesPanel.tsx` — selected component inspector
- `src/App.tsx` — application layout and state
- `src/types.ts` — shared TypeScript data models
