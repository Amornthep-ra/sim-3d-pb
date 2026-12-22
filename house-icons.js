// Fixed glyphs only. Never insert user project data or a key into SVG markup.
const paths = Object.freeze({
  grass: 'M3 20h18M7 20Q7 15 3 10q5 1 7 6Q9 7 12 3q3 6 2 13 2-5 7-6-4 6-4 10',
  wood: 'M3 3h18v18H3zM3 9h18M3 15h18M10 3v6m5 0v6m-7 0v6M6 12h4m3 6h4',
  tile: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  stone: 'M2 11l3-7 7-1 3 5-4 6-6 1zM15 8l5-1 2 7-4 5-5-1-2-4M5 15l1 5 5 1 2-3',
  water: 'M3 7q3-3 6 0t6 0 6 0M3 12q3-3 6 0t6 0 6 0M3 17q3-3 6 0t6 0 6 0',
  room: 'M3 3h18v18h-7m-4 0H3zM3 11h7V3m11 12h-6v-5m-4 11v-4',
  fill: 'M8 3l9 9-7 7-8-8 7-7M3 11h13M6 2l5 5m9 6q-5 7 0 7t0-7M3 22h12',
  wall: 'M2 5h20v15H2zM2 10h20M2 15h20M8 5v5m8-5v5m-4 0v5m-5 0v5m10-5v5',
  door: 'M2 21h20M5 21V3h14v18M5 3l10 3v15M12 13h.2',
  window: 'M4 3h16v17H4zM2 20h20M12 3v17M4 11h16',
  tree: 'M8 17a5 5 0 0 1-2-9 6 6 0 0 1 12 0 5 5 0 0 1-2 9M12 9v13M9 11l3 3 4-4M8 22h8',
  shrub: 'M6 19a4 4 0 0 1-1-8 5 5 0 0 1 8-5 5 5 0 0 1 7 6 4 4 0 0 1-2 7zM12 19v-5l3-3M12 16l-3-3',
  sofa: 'M5 11V7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v4M6 14h12v-2a2 2 0 0 1 4 0v4q0 2-2 2H4q-2 0-2-2v-4a2 2 0 0 1 4 0zM5 18v2m14-2v2M12 5v9',
  bed: 'M3 19V7q0-3 3-3h12q3 0 3 3v12M3 11h18M3 17h18M6 11V8h5v3m2 0V8h5v3',
  table: 'M2 6h20v4H2zM5 10v10m14-10v10M5 13h14',
  chair: 'M6 12V5q0-2 2-2h8q2 0 2 2v7M4 12h16v3H4zM6 15l-1 6m13-6 1 6M6 8h12',
  car: 'M3 17v-5l2-2 2-5h10l2 5 2 2v5zM5 10h14M5 17v2h2v-2m10 0v2h2v-2M6 13h2m8 0h2',
  plant: 'M7 14h10l-1 7H8zM6 14h12M12 14Q10 7 4 7q0 5 8 5M12 12Q12 3 21 3q-1 8-9 9',
  rug: 'M5 4h14v16H5zM7 2v2m5-2v2m5-2v2M7 20v2m5-2v2m5-2v2M12 8l4 4-4 4-4-4z',
  lamp: 'M8 3h8l4 10H4zM12 13v8M7 21h10M17 13v4',
  fan: 'M12 10a2 2 0 1 0 0 4 2 2 0 1 0 0-4M11 10C5-1 22 1 16 7l-3 3M14 12c13-1 3 13 1 5l-2-3M11 14C5 25-2 10 6 12l4 1',
  device: 'M4 13h16v8H4zM8 17h.1M12 13V9M9 8q3-3 6 0M6 5q6-6 12 0',
  line_sensor: 'M3 8h18v8H3zM6 12h.1M9 12h.1M12 12h.1M15 12h.1M18 12h.1M4 19h16',
  color_sensor: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9 10a1.5 1.5 0 1 0 0 .1M15 10a1.5 1.5 0 1 0 0 .1M12 15a1.5 1.5 0 1 0 0 .1',
  imu_sensor: 'M12 3v18M3 12h18M12 3l-2.5 3M12 3l2.5 3M21 12l-3-2.5M21 12l-3 2.5M7 17a7 7 0 0 1 10-10',
  board: 'M5 5h14v14H5zM9 9h6v6H9zM8 2v3m4-3v3m4-3v3M8 19v3m4-3v3m4-3v3M2 8h3m-3 4h3m-3 4h3M19 8h3m-3 4h3m-3 4h3',
  television: 'M3 4h18v13H3zM12 17v3m-5 0h10',
  select: 'M4 3l16 9-7 1 4 7-3 1-4-7-5 5z',
  pan: 'M7 12V6a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-6a1.5 1.5 0 0 1 3 0v6-3a1.5 1.5 0 0 1 3 0v7q0 6-6 6h-2q-3 0-5-3l-3-5q0-3 2-2l2 2z',
  erase: 'M3 14L14 3l7 7-10 10H9zM7 10l7 7M11 20h10',
  paint: 'M4 3h13v6H4zM17 6h4v6h-9v3M10 15h4v6h-4z',
  rotate: 'M21 4v6h-6M21 10a9 9 0 1 0-2 8',
  home: 'M2 11l10-8 10 8M5 9v12h5v-7h4v7h5V9',
  circuit: 'M3 4h4v4H3zM17 16h4v4h-4zM7 6h5v12h5M3 18h5v-6h4m0 0h5V6h4',
})

export function icon(key) {
  const d = typeof key === 'string' && Object.hasOwn(paths, key) ? paths[key] : paths.home
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`
}
