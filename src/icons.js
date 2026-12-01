const paths = {
  layers: '<path d="m3 8 9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  cube: '<path d="m3.5 7 8.5-5 8.5 5v10L12 22l-8.5-5zM4 7.4l8 4.6 8-4.6M12 12v9"/>',
  orbit:
    '<ellipse cx="12" cy="12" rx="10" ry="5.3" transform="rotate(-28 12 12)"/><circle cx="12" cy="12" r="1.3"/><path d="m8 3 3 .5-1.4 2.7"/>',
  rotate: '<path d="M4.5 10A8 8 0 1 1 5 16M4 4v6h6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  expand: '<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  move: '<path d="m3 12 3-3m-3 3 3 3m15-3-3-3m3 3-3 3M3 12h18"/>',
  mouse: '<rect x="6" y="2" width="12" height="20" rx="6"/><path d="M12 5v4"/>',
  target:
    '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  play: '<path d="m8 5 11 7-11 7z"/>',
  pause: '<path d="M8 5v14m8-14v14"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  menu: '<path d="M3 7h18M3 12h18M3 17h18"/>',
  droplet:
    '<path d="M12 2s7.5 8.5 7.5 13A7.5 7.5 0 0 1 4.5 15C4.5 10.5 12 2 12 2Z"/>',
};
export const icon = (key, size = 18) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${paths[key] || ""}</svg>`;
export const wordmark =
  '<svg viewBox="0 0 163 32" width="116" height="26" role="img" aria-label="PIGLO"><g stroke="currentColor" stroke-width="5.5" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M4 28V11q0-7 7-7h12a6 6 0 0 1 0 12H12M39 4v24M76 4H61q-11 0-11 12t11 12h15v-11H64M88 4v16q0 8 8 8h12"/><rect x="117" y="4" width="32" height="24" rx="11"/></g></svg>';
