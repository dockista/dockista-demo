// Line icons on a 16 x 16 grid, drawn for these demos. Built as elements and not from HTML, so
// they also work with Trusted Types.
/** @type {Record<string, string>} */
const PATHS = {
  chart: 'M4 3v2M4 9v4M2.5 5h3v4h-3zM11.5 2v3M11.5 11v3M10 5h3v6h-3z',
  line: 'M2 11l3.5-4 3 2.5L14 4M2 14h12',
  list: 'M5.5 4H14M5.5 8H14M5.5 12H14M2 4h.5M2 8h.5M2 12h.5',
  book: 'M2 3.5h7M2 6.5h4M2 9.5h9M2 12.5h12',
  tape: 'M8 2v12M4 5l4-3 4 3M3 9h3M10 9h3M3 12h3M10 12h3',
  ticket: 'M2 5.5a1 1 0 011-1h10a1 1 0 011 1v1.5a1 1 0 000 2v1.5a1 1 0 01-1 1H3a1 1 0 01-1-1V9a1 1 0 000-2zM9.5 4.5v7',
  grid: 'M2.5 2.5h4.5v4.5H2.5zM9 2.5h4.5v4.5H9zM2.5 9h4.5v4.5H2.5zM9 9h4.5v4.5H9z',
  surface: 'M2 11l4-6 4 3 4-5M2 14l4-5 4 2.5 4-4',
  news: 'M3 3h8v10H4a1 1 0 01-1-1zM11 6h2v6a1 1 0 01-2 0M5 6h4M5 8.5h4M5 11h2.5',
  signal: 'M3 13V9M6.5 13V6M10 13V8M13.5 13V3',
  wallet: 'M2.5 4.5h10a1 1 0 011 1v6a1 1 0 01-1 1h-9a1 1 0 01-1-1zM2.5 4.5l7-2v2M10.5 8.5h.5',
  check: 'M8 14A6 6 0 108 2a6 6 0 000 12M5.5 8l2 2 3.5-4',
  layers: 'M8 2l6 3-6 3-6-3zM2 8l6 3 6-3M2 11l6 3 6-3',
  clock: 'M8 14A6 6 0 108 2a6 6 0 000 12M8 5v3l2 1.5',
  shield: 'M8 2l5 2v4c0 3-2 5-5 6-3-1-5-3-5-6V4z',
  users: 'M6 8a2.5 2.5 0 100-5 2.5 2.5 0 000 5M1.5 13.5c0-2.5 2-4 4.5-4s4.5 1.5 4.5 4M10.5 3.200a2.5 2.5 0 010 4.600M12 9.800c1.5.5 2.5 1.800 2.5 3.700',
  sun: 'M8 10.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.400 3.400l1 1M11.600 11.600l1 1M3.400 12.600l1-1M11.600 4.400l1-1',
  moon: 'M13.5 9.5A6 6 0 116.5 2.5a5 5 0 007 7',
  undo: 'M6 4L3 7l3 3M3 7h6a4 4 0 010 8H7',
  redo: 'M10 4l3 3-3 3M13 7H7a4 4 0 000 8h2',
  reset: 'M3 8a5 5 0 105-5H5M7.5 .5L5 3l2.5 2.5',
  plus: 'M8 3v10M3 8h10',
  search: 'M7 12A5 5 0 107 2a5 5 0 000 10M10.5 10.5L14 14',
  back: 'M10 3L5 8l5 5',
  star: 'M8 2l1.800 3.800 4.200.500-3.100 2.900.8 4.100L8 11.300l-3.700 2 .8-4.100L2 6.300l4.200-.500z',
  depth: 'M2 4h2v3h2v3h1.500v3H2zM14 5h-1.500v3h-2v2H9v3h5z',
  donut: 'M8 14A6 6 0 108 2a6 6 0 000 12M8 10.500a2.500 2.500 0 100-5 2.500 2.500 0 000 5M8 2v3.500M10 9.500l3 2.500',
  percent: 'M12.500 3.500l-9 9M5 6.500a1.500 1.500 0 100-3 1.500 1.500 0 000 3M11 12.500a1.500 1.500 0 100-3 1.500 1.500 0 000 3',
  bars: 'M2 8h12M4 8V4M7 8V2.500M10 8v4M13 8v5.500',
}

/** @param {string} name @returns {SVGSVGElement | null} */
export function icon(name, size = 16) {
  const d = PATHS[name]
  if (!d) return null
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  const attributes = { viewBox: '0 0 16 16', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': true }
  for (const [name, value] of Object.entries(attributes)) svg.setAttribute(name, String(value))
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  path.setAttribute('d', d)
  svg.append(path)
  return svg
}
