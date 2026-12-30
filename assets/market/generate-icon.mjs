#!/usr/bin/env node
// Generates the LIMITLESS product-line icon master SVGs (full + small-size simplified).
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));

function lobe(cx, cy, rInner, rOuter, strands, twist) {
  const out = [];
  for (let i = 0; i < strands; i++) {
    const a0 = (i / strands) * Math.PI * 2;
    const a1 = a0 + twist;
    const x0 = (cx + Math.cos(a0) * rInner).toFixed(2);
    const y0 = (cy + Math.sin(a0) * rInner).toFixed(2);
    const x1 = (cx + Math.cos(a1) * rOuter).toFixed(2);
    const y1 = (cy + Math.sin(a1) * rOuter).toFixed(2);
    const mx = (cx + Math.cos(a0 + twist * 0.45) * ((rInner + rOuter) / 2)).toFixed(2);
    const my = (cy + Math.sin(a0 + twist * 0.45) * ((rInner + rOuter) / 2)).toFixed(2);
    out.push(`<path d="M${x0} ${y0} Q${mx} ${my} ${x1} ${y1}" fill="none" stroke="#eef0f4" stroke-opacity=".72" stroke-width=".82"/>`);
  }
  out.push(`<circle cx="${cx}" cy="${cy}" r="${rInner}" fill="#1b1b1f" stroke="#eef0f4" stroke-opacity=".45" stroke-width=".9"/>`);
  return out.join('\n  ');
}

const full = `<svg viewBox="0 0 90 90" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0.6" y2="1"><stop offset="0" stop-color="#3b3b42"/><stop offset="1" stop-color="#151518"/></linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.42" r="0.55"><stop offset="0" stop-color="#ffffff" stop-opacity=".10"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="90" height="90" rx="20" fill="url(#bg)"/>
  <rect width="90" height="90" rx="20" fill="url(#glow)"/>
  <g>
  ${lobe(30, 36, 6.8, 18.5, 28, 0.55)}
  ${lobe(60, 36, 6.8, 18.5, 28, -0.55)}
  </g>
  <text x="45" y="73" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif" font-size="7.2" font-weight="300" letter-spacing="2.4" fill="#e8e8ec">LIMITLESS</text>
</svg>
`;

const small = `<svg viewBox="0 0 90 90" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0.6" y2="1"><stop offset="0" stop-color="#3b3b42"/><stop offset="1" stop-color="#151518"/></linearGradient>
  </defs>
  <rect width="90" height="90" rx="20" fill="url(#bg)"/>
  <path d="M45 45 C34 22 12 22 12 40 C12 58 34 58 45 45 C56 22 78 22 78 40 C78 58 56 58 45 45 Z" fill="none" stroke="#eef0f4" stroke-width="4.2" stroke-linejoin="round"/>
  <path d="M45 45 C34 28 20 28 20 40 C20 52 34 52 45 45 C56 28 70 28 70 40 C70 52 56 52 45 45 Z" fill="none" stroke="#eef0f4" stroke-opacity=".55" stroke-width="2"/>
</svg>
`;

const page = name => `<!doctype html>
<html><head><meta charset="utf-8"><style>html,body{margin:0;background:transparent}img{display:block;width:90px;height:90px}</style></head>
<body><img src="${name}" alt="LIMITLESS"></body></html>
`;
writeFileSync(path.join(here, 'icon.svg'), full);
writeFileSync(path.join(here, 'icon-small.svg'), small);
writeFileSync(path.join(here, 'icon.html'), page('icon.svg'));
writeFileSync(path.join(here, 'icon-small.html'), page('icon-small.svg'));
console.log('generated LIMITLESS icon masters');
