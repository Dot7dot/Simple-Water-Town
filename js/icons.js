// Line-art SVG icons in the same thick, rounded black-stroke style as the plant icons.
const line = (body, size = 24) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

// Bottles: black outlines on white (the colour argument is ignored in the simple style).
export function bottleSVG(icon, _color, size = 48) {
  const shapes = {
    flask: '<rect x="26" y="7" width="12" height="7" rx="2"/><path d="M28 14v7Q15 28 15 42q0 15 17 15t17-15q0-14-13-21v-7"/><path d="M19 44h26"/>',
    sport: '<rect x="27" y="4" width="10" height="6" rx="2"/><rect x="23" y="10" width="18" height="7" rx="2"/><rect x="20" y="17" width="24" height="42" rx="8"/><path d="M20 31h24M20 45h24"/>',
    jug: '<rect x="21" y="5" width="14" height="7" rx="2"/><path d="M19 12h18l8 11v30a7 7 0 0 1-7 7H18a7 7 0 0 1-7-7V23z"/><path d="M45 25h4a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5h-4"/><path d="M11 40h34"/>',
    cup: '<path d="M14 18h36"/><path d="M17 18l4 38a4 4 0 0 0 4 3.5h14a4 4 0 0 0 4-3.5l4-38"/><path d="M36 18l5-14"/><circle cx="28" cy="42" r="2.5"/><circle cx="36" cy="48" r="2.5"/>',
    thermos: '<rect x="23" y="4" width="18" height="9" rx="3"/><rect x="21" y="13" width="22" height="47" rx="7"/><path d="M21 26h22M21 50h22"/>',
  };
  return `<svg class="bottle-svg" viewBox="0 0 64 64" width="${size}" height="${size}" fill="#fff" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shapes[icon] || shapes.flask}</svg>`;
}

export const ICON = {
  shine: line('<path d="M10 4Q11 13 19 14Q11 15 10 23Q9 15 1 14Q9 13 10 4Z" fill="currentColor" stroke="none"/><path d="M19 2v6m-3-3h6"/>'),
  camera: line('<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.6"/>'),
  gear: line('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  city: line('<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>'),
  grid: line('<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><path d="M14 17h6M17 14v6"/>'),
  book: line('<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5"/><path d="M9 7h6"/>'),
  leaf: line('<path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15"/><path d="M5 19l7-7"/>'),
  close: line('<path d="M6 6l12 12M18 6L6 18"/>'),
  x: line('<path d="M6 6l12 12M18 6L6 18"/>'),
  check: line('<path d="M5 12l5 5 9-10"/>'),
  move: line('<path d="M12 3v18M3 12h18"/><path d="M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>'),
  trash: line('<path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13"/><path d="M9 7V4h6v3"/>'),
  plus: line('<path d="M12 5v14M5 12h14"/>'),
  minus: line('<path d="M5 12h14"/>'),
  fit: line('<path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4"/>'),
  edit: line('<path d="M4 20h4L19 9l-4-4L4 16z"/>'),
  chevL: line('<path d="M15 6l-6 6 6 6"/>'),
  chevR: line('<path d="M9 6l6 6-6 6"/>'),
  lock: line('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  star: line('<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>'),
  warnSmall: line('<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.5"/>'),
  download: line('<path d="M12 4v11"/><path d="M7 10l5 5 5-5"/><path d="M5 20h14"/>'),
  share: line('<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4"/>'),
  mound: line('<path d="M3 17h18"/><path d="M6 17c1-5 3.5-7 6-7s5 2 6 7"/>'),
  flip: line('<path d="M20 11a8 8 0 0 0-14.5-4.6L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.5 4.6L20 16"/><path d="M20 20v-4h-4"/>'),
  dropLine: line('<path d="M12 3C9 7.5 5.5 11 5.5 15a6.5 6.5 0 0 0 13 0C18.5 11 15 7.5 12 3z"/>'),
  coin: line('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5c-1.6 2.3-3 3.9-3 5.5a3 3 0 0 0 6 0c0-1.6-1.4-3.2-3-5.5z"/>'),
  shop: line('<path d="M4 9h16l-1.2 10.2a1 1 0 0 1-1 .8H6.2a1 1 0 0 1-1-.8z"/><path d="M8.5 9V7a3.5 3.5 0 0 1 7 0v2"/>'),
  harvest: line('<path d="M5 20c1-6 4-9.5 9.5-11"/><path d="M14.5 9c.5-3 2.5-5 5.5-5-.2 3.2-2.3 5.3-5.5 5z"/><path d="M9 14c-2.6-.2-4.4-1.8-5-4.5 2.7.1 4.4 1.7 5 4.5z"/>'),
  house: line('<path d="M7 20V11a5 5 0 0 1 10 0v9"/><path d="M5 20h14"/><path d="M10.5 20v-4.5a1.5 1.5 0 0 1 3 0V20"/>'),
  chat: line('<path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8l-4 3v-3H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/>'),
};

// Line drawings of the house decorations for the shop.
export const DECOR_ICON = {
  ivy: line('<path d="M6 21V9a6 6 0 0 1 12 0v12"/><path d="M8 20c1-3 0-5 1.5-8"/><path d="M8.6 17.5c-1.4-.2-2-1-2-2.2 1.3 0 2 .8 2 2.2zM9.4 13.5c1.3-.6 2.4-.2 2.8.9-1.2.6-2.3.3-2.8-.9z"/>', 44),
  windowbox: line('<path d="M6 21V9a6 6 0 0 1 12 0v12"/><rect x="10.5" y="7" width="3" height="6" rx="1.5"/><path d="M8.5 15.5h7l-.6 2.5H9.1z"/><circle cx="10" cy="14" r="1"/><circle cx="12" cy="13.6" r="1"/><circle cx="14" cy="14" r="1"/>', 44),
  moss: line('<path d="M6 21V11h12v10"/><path d="M5 11a7 7 0 0 1 14 0z"/><path d="M8 7.5c.6-1 1.6-1 2 0M12 5.5c.6-1 1.6-1 2 0M15 8c.6-1 1.6-1 2 0"/>', 44),
  gloryarch: line('<path d="M6 21V9a6 6 0 0 1 12 0v12"/><path d="M9.5 21v-6a2.5 2.5 0 0 1 5 0v6"/><path d="M8 21v-6.5a4 4 0 0 1 8 0V21"/><circle cx="8.3" cy="12.5" r="1.2"/><circle cx="12" cy="10.4" r="1.2"/><circle cx="15.7" cy="12.5" r="1.2"/>', 44),
  wisteria: line('<path d="M6 21V10a6 6 0 0 1 12 0v11"/><path d="M4.5 10h15"/><path d="M7 10.5l.8 4 .8-4M11.2 10.5l.8 5 .8-5M15.4 10.5l.8 4 .8-4"/>', 44),
};
