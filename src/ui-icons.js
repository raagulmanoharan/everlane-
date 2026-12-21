const paths = {
  map: "m3 6 6-2.5 6 2.5 6-2.5V18l-6 2.5L9 18l-6 2.5ZM9 3.5V18m6-12v14.5",
  key: "M11.5 15.5a4.5 4.5 0 1 1-3-3L18 3h3v4h-3v3h-3v2h-1Z M7 17h.01",
  park: "M19 12a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM4 5a11 11 0 0 0 0 14M20 5a11 11 0 0 1 0 14M10.6 15.2V9h2a1.8 1.8 0 0 1 0 3.6h-2",
  boost: "m5 17 7-6 7 6M5 10l7-6 7 6",
  wheel: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3.5 11Q12 8 20.5 11M3.5 12q6 1 7 8.5M20.5 12q-6 1-7 8.5M12 12h.01",
  sound: "M3 9h4l6-5v16l-6-5H3zM16 8q4 4 0 8m3-11q7 7 0 14",
  muted: "M3 9h4l6-5v16l-6-5H3zM16.5 10l5 5m0-5-5 5",
  settings: "M10 3h4l.7 2.6 1.7 1 2.6-.7 2 3.5-1.9 1.9v1.6l1.9 1.9-2 3.4-2.6-.7-1.7 1L14 21h-4l-.7-2.5-1.7-1-2.6.7-2-3.4 1.9-1.9v-1.6L3 9.4l2-3.5 2.6.7 1.7-1ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  menu: "M4 7h16M4 12h16M4 17h16",
  info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-10v6m0-10v.1",
  hide: "m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.8 5.2A12 12 0 0 1 12 5c6 0 10 7 10 7a19 19 0 0 1-3.2 3.8M6.2 6.2A21 21 0 0 0 2 12s4 7 10 7a12 12 0 0 0 5.8-1.8",
  horn: "m5 10 8-4v12l-8-4H3v-4h2Zm12-2c3 2 3 6 0 8m3-11c5 4 5 10 0 14",
  radio: "M4 8h16v12H4zM7 8l10-5M7 12h4m-4 4h4m5-4v4",
  view: "m3 16 2-7h14l2 7H3Zm3 0v3m12-3v3M7 9l2-4h6l2 4M7 13h1m8 0h1",
  camera: "M3 7h5l2-3h4l2 3h5v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  reset: "M5 8a8 8 0 1 1-1 8M5 3v6h6",
  fullscreen: "M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5",
  arrow: "M4 12h15m-5-5 5 5-5 5",
  chevron: "m9 5 7 7-7 7",
};
export function uiIcon(name) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name] || paths.menu}"/></svg>`;
}
