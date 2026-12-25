import { HEX, rgba, SHADOW, PROP_RULE, RIM } from './palette.js';
import { drawBosses } from './bosses.js';
// Procedural sprite atlas. Every sprite in Emberwake is drawn here with Canvas2D
// into ONE texture source, so all ParticleContainers can batch from it.
import { Texture, Rectangle, CanvasSource } from 'pixi.js';

// Logical atlas size; the backing canvas is supersampled SS× for crisp sprites on
// HiDPI screens and camera zoom. Pixi maps it back via the source's resolution.
const SIZE = 2048, SIZE_H = 2048;
export const SS = 2;
export const atlasCanvas = document.createElement('canvas');
atlasCanvas.width = SIZE * SS;
atlasCanvas.height = SIZE_H * SS;
let actx = atlasCanvas.getContext('2d', { willReadFrequently: true });

const frames = {};
export const T = {};
let sx = 0, sy = 0, sh = 0;
const PAD = 2;
const gradCounts = {};
let gradName = '';
let gradDepth = 0;

function alloc(w, h) {
  if (sx + w + PAD > SIZE) { sx = 0; sy += sh + PAD; sh = 0; }
  if (sy + h > SIZE_H) console.warn('atlas overflow', w, h);
  const r = { x: sx, y: sy, w, h };
  sx += w + PAD;
  sh = Math.max(sh, h);
  return r;
}

function make(name, w, h, draw) {
  const r = alloc(w, h);
  actx.save();
  actx.translate(r.x * SS, r.y * SS);
  actx.scale(SS, SS);
  actx.beginPath();
  actx.rect(0, 0, w, h);
  actx.clip();
  gradName = name;
  actx.frameW = w; actx.frameH = h;
  draw(actx, w, h);
  gradName = '';
  actx.restore();
  frames[name] = r;
  return r;
}

// Hit-flash variant of a frame: solid body pixels turn white, while soft pixels
// (drop shadows, glows, coronas) keep their colour so flashes read as the creature.
function whitenImage(img) {
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a > 150) { const k = (a - 150) / 105; d[i] += (255 - d[i]) * k; d[i + 1] += (255 - d[i + 1]) * k; d[i + 2] += (255 - d[i + 2]) * k; }
  }
}
function makeWhite(name) {
  const src = frames[name];
  const r = alloc(src.w, src.h);
  const img = actx.getImageData(src.x * SS, src.y * SS, src.w * SS, src.h * SS);
  whitenImage(img);
  actx.putImageData(img, r.x * SS, r.y * SS);
  frames[name + '_w'] = r;
}
// Boss frames past 0 do not fit in the atlas (row 2042 of 2048). These textures
// are drawn by a Sprite, not a Particle: a ParticleContainer samples one atlas.
export const bossFlashTex = {};

// ---------- drawing helpers ----------
const TAU = Math.PI * 2;
let seed = 1337;
export let groundSeed = seed;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function circle(c, x, y, r, fill, stroke, lw = 2.5) {
  c.beginPath(); c.arc(x, y, r, 0, TAU);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.lineWidth = lw; c.strokeStyle = stroke; c.stroke(); }
}
function ellipse(c, x, y, rx, ry, fill, stroke, lw = 2.5) {
  c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.lineWidth = lw; c.strokeStyle = stroke; c.stroke(); }
}
function noteGrad() {
  if (gradName && gradDepth === 0) gradCounts[gradName] = (gradCounts[gradName] || 0) + 1;
}
function radial(c, x, y, r, stops) {
  noteGrad();
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  for (const [o, col] of stops) g.addColorStop(o, col);
  return g;
}
function lin(c, x0, y0, x1, y1, stops) {
  noteGrad();
  const g = c.createLinearGradient(x0, y0, x1, y1);
  for (const [o, col] of stops) g.addColorStop(o, col);
  return g;
}
function glowDot(c, x, y, r, col) {
  gradDepth++;
  c.fillStyle = radial(c, x, y, r, [[0, HEX.WHITE], [0.3, col], [1, rgba(HEX.INK, 0)]]);
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  gradDepth--;
}
// Soft disc at alpha ≤ 0.55. Drawn after prop dim so it shows, and excluded from the core mean.
function wash(c, x, y, r, col, a = 0.5) {
  gradDepth++;
  c.fillStyle = radial(c, x, y, r, [[0, rgba(col, a)], [1, rgba(col, 0)]]);
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  gradDepth--;
}
function shadow(c, x, y, rx, ry = rx * 0.35, alpha = SHADOW.alpha) {
  gradDepth++;
  c.fillStyle = radial(c, 0, 0, 1, [[0, rgba(HEX.INK, alpha)], [1, rgba(HEX.INK, 0)]]);
  c.save(); c.translate(x, y); c.scale(rx, ry);
  c.beginPath(); c.arc(0, 0, 1, 0, TAU); c.fill(); c.restore();
  gradDepth--;
}
// Creatures that hop, float or lean keep their shadow out of the sprite: the game draws it on the
// ground beneath them (see FOOT in game.js). Values are relative to the frame centre, in logical px.
export const FOOT = {};
function foot(c, x, y, rx, ry, alpha = SHADOW.alpha) {
  const f = { w: c.frameW, h: c.frameH };
  FOOT[gradName.replace(/(\d+|_s\d)$/, '')] = { x: x - f.w / 2, y, h: f.h, rx, ry, alpha };
}
function eye(c, x, y, r, col) {
  glowDot(c, x, y, r * 2.2, col);
  circle(c, x, y, r, HEX.WHITE);
  circle(c, x, y, r * 0.5, col);
}
function poly(c, pts, fill, stroke, lw = 2.5) {
  c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.lineWidth = lw; c.strokeStyle = stroke; c.lineJoin = 'round'; c.stroke(); }
}
function star(x, y, r1, r2, n, rot = 0) {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const a = rot + (i / (n * 2)) * TAU, r = i % 2 ? r2 : r1;
    pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r]);
  }
  return pts;
}
const OUT = HEX.INK;

// ---------- FX ----------
function drawFX() {
  make('glow', 64, 64, (c) => {
    c.fillStyle = radial(c, 32, 32, 32, [[0, HEX.WHITE], [0.25, rgba(HEX.WHITE, 0.6)], [1, rgba(HEX.WHITE, 0)]]);
    c.fillRect(0, 0, 64, 64);
  });
  make('softglow', 128, 128, (c) => {
    c.fillStyle = radial(c, 64, 64, 64, [[0, rgba(HEX.WHITE, 0.7)], [0.5, rgba(HEX.WHITE, 0.18)], [1, rgba(HEX.WHITE, 0)]]);
    c.fillRect(0, 0, 128, 128);
  });
  make('dot', 12, 12, (c) => {
    c.fillStyle = radial(c, 6, 6, 6, [[0, HEX.WHITE], [0.5, rgba(HEX.WHITE, 0.9)], [1, rgba(HEX.WHITE, 0)]]);
    c.fillRect(0, 0, 12, 12);
  });
  make('spark', 24, 24, (c) => {
    c.fillStyle = radial(c, 12, 12, 12, [[0, rgba(HEX.WHITE, 0.8)], [1, rgba(HEX.WHITE, 0)]]);
    c.fillRect(0, 0, 24, 24);
    poly(c, star(12, 12, 12, 2, 4, 0), HEX.WHITE);
  });
  make('shard', 12, 12, (c) => poly(c, [[6, 0], [12, 6], [6, 12], [0, 6]], HEX.WHITE));
  make('streak', 32, 6, (c) => {
    c.fillStyle = lin(c, 0, 0, 32, 0, [[0, rgba(HEX.WHITE, 0)], [0.7, rgba(HEX.WHITE, 0.8)], [1, HEX.WHITE]]);
    c.beginPath(); c.ellipse(16, 3, 16, 3, 0, 0, TAU); c.fill();
  });
  make('smoke', 40, 40, (c) => {
    for (let i = 0; i < 6; i++) {
      const x = 20 + (rnd() - 0.5) * 14, y = 20 + (rnd() - 0.5) * 14;
      c.fillStyle = radial(c, x, y, 13, [[0, rgba(HEX.WHITE, 0.35)], [1, rgba(HEX.WHITE, 0)]]);
      c.beginPath(); c.arc(x, y, 13, 0, TAU); c.fill();
    }
  });
  make('ring', 128, 128, (c) => {
    c.strokeStyle = rgba(HEX.WHITE, 0.25); c.lineWidth = 10;
    c.beginPath(); c.arc(64, 64, 57, 0, TAU); c.stroke();
    c.strokeStyle = rgba(HEX.WHITE, 0.9); c.lineWidth = 2.5;
    c.beginPath(); c.arc(64, 64, 58, 0, TAU); c.stroke();
  });
  make('aura', 160, 160, (c) => {
    c.fillStyle = radial(c, 80, 80, 80, [[0, rgba(HEX.WHITE, 0)], [0.65, rgba(HEX.WHITE, 0.05)], [0.92, rgba(HEX.WHITE, 0.35)], [1, rgba(HEX.WHITE, 0)]]);
    c.fillRect(0, 0, 160, 160);
    c.strokeStyle = rgba(HEX.WHITE, 0.7); c.lineWidth = 2.5; c.setLineDash([10, 8]);
    c.beginPath(); c.arc(80, 80, 72, 0, TAU); c.stroke();
  });
  make('beam', 64, 28, (c) => {
    c.fillStyle = lin(c, 0, 0, 0, 28, [[0, rgba(HEX.WHITE, 0)], [0.3, rgba(HEX.WHITE, 0.4)], [0.5, HEX.WHITE], [0.7, rgba(HEX.WHITE, 0.4)], [1, rgba(HEX.WHITE, 0)]]);
    c.fillRect(0, 0, 64, 28);
  });
  make('bolt_seg', 32, 10, (c) => {
    c.fillStyle = lin(c, 0, 0, 0, 10, [[0, rgba(HEX.WHITE, 0)], [0.5, HEX.WHITE], [1, rgba(HEX.WHITE, 0)]]);
    c.fillRect(0, 0, 32, 10);
  });
  make('slash', 128, 128, (c) => {
    // crescent arc pointing right
    c.save(); c.translate(64, 64);
    const g = c.createLinearGradient(0, -60, 0, 60);
    g.addColorStop(0, rgba(HEX.WHITE, 0)); g.addColorStop(0.5, HEX.WHITE); g.addColorStop(1, rgba(HEX.WHITE, 0));
    c.fillStyle = g;
    c.beginPath(); c.arc(0, 0, 60, -1.3, 1.3); c.arc(-18, 0, 50, 1.2, -1.2, true); c.closePath(); c.fill();
    c.restore();
  });
  make('target', 64, 64, (c) => {
    c.strokeStyle = rgba(HEX.WHITE, 0.9); c.lineWidth = 2.5; c.setLineDash([8, 6]);
    c.beginPath(); c.arc(32, 32, 28, 0, TAU); c.stroke();
    c.setLineDash([]);
    c.fillStyle = rgba(HEX.WHITE, 0.15); c.beginPath(); c.arc(32, 32, 28, 0, TAU); c.fill();
  });
  make('shadow', 48, 18, (c) => shadow(c, 24, 9, 23, 8));
  make('pixel', 4, 4, (c) => { c.fillStyle = HEX.WHITE; c.fillRect(0, 0, 4, 4); });
}

// ---------- projectiles ----------
function drawProjectiles() {
  // Ember Bolt: comet-shaped flame pointing right (+x), two flicker frames
  for (const f of [0, 1]) make('flame' + f, 44, 26, (c) => {
    c.save(); c.translate(30, 13);
    c.fillStyle = radial(c, 0, 0, 16, [[0, rgba(HEX.EMBER, 0.8)], [1, rgba(HEX.EMBER_D, 0)]]);
    c.beginPath(); c.arc(0, 0, 13, 0, TAU); c.fill();
    const tail = f ? 30 : 26, wob = f ? 2 : -2;
    const shape = (len, w, col) => {
      c.beginPath(); c.moveTo(9, 0);
      c.bezierCurveTo(8, -w, -len * 0.4, -w * 0.8 + wob, -len, wob * 0.5);
      c.bezierCurveTo(-len * 0.4, w * 0.8 + wob, 8, w, 9, 0);
      c.fillStyle = col; c.fill();
    };
    shape(tail, 8, rgba(HEX.EMBER_D, 0.85));
    shape(tail * 0.72, 5.5, HEX.EMBER);
    shape(tail * 0.42, 3.4, HEX.EMBER_H);
    circle(c, 4, 0, 3, HEX.WHITE);
    c.restore();
  });
  make('bolt', 32, 32, (c) => {
    glowDot(c, 16, 16, 16, rgba(HEX.EMBER, 0.9));
    circle(c, 16, 16, 7, HEX.EMBER_L);
    circle(c, 16, 16, 4, HEX.WHITE);
  });
  make('blade', 40, 40, (c) => {
    c.save(); c.translate(20, 20);
    glowDot(c, 0, 0, 18, rgba(HEX.FROST, 0.35));
    c.beginPath(); c.arc(0, 0, 16, -2.4, 1.05); c.arc(1, -1, 7, 0.85, -2.15, true); c.closePath();
    c.fillStyle = lin(c, -14, -14, 14, 14, [[0, HEX.FROST_H], [1, HEX.FROST]]); c.fill();
    c.lineWidth = 2.5; c.strokeStyle = HEX.INK; c.stroke();
    c.restore();
  });
  // Wisp spirit: teal teardrop with tiny eyes, pointing right (+x), two flutter frames
  for (const f of [0, 1]) make('spirit' + f, 36, 24, (c) => {
    c.save(); c.translate(24, 12);
    glowDot(c, 0, 0, 12, rgba(HEX.OBJ, 0.55));
    const w = f ? 2.5 : -2.5;
    c.beginPath(); c.moveTo(8, 0);
    c.bezierCurveTo(7, -7, -6, -6 + w, -20, w);
    c.bezierCurveTo(-6, 6 + w, 7, 7, 8, 0);
    c.fillStyle = lin(c, -20, 0, 8, 0, [[0, rgba(HEX.OBJ_D, 0)], [0.5, rgba(HEX.OBJ, 0.85)], [1, HEX.FROST_H]]); c.fill();
    circle(c, 1, 0, 5.5, HEX.OBJ);
    circle(c, 2.6, -1.8, 1.2, HEX.MOSS_D); circle(c, 2.6, 1.8, 1.2, HEX.MOSS_D);
    c.restore();
  });
  // Drone spark: cyan core with jagged electric arcs, two crackle frames
  for (const f of [0, 1]) make('zap' + f, 22, 22, (c) => {
    glowDot(c, 11, 11, 11, rgba(HEX.FROST, 0.75));
    c.strokeStyle = HEX.FROST_H; c.lineWidth = 1.4; c.lineCap = 'round';
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + (f ? 0.6 : 0.1);
      c.beginPath(); c.moveTo(11, 11);
      c.lineTo(11 + Math.cos(a + 0.4) * 5, 11 + Math.sin(a + 0.4) * 5);
      c.lineTo(11 + Math.cos(a - 0.2) * 9, 11 + Math.sin(a - 0.2) * 9);
      c.stroke();
    }
    circle(c, 11, 11, 3.2, HEX.WHITE);
  });
  make('wisp', 28, 28, (c) => {
    glowDot(c, 14, 14, 14, rgba(HEX.OBJ, 0.8));
    circle(c, 14, 14, 5, HEX.FROST_H);
  });
  make('glaive', 48, 48, (c) => {
    c.save(); c.translate(24, 24);
    glowDot(c, 0, 0, 24, rgba(HEX.SLATE_H, 0.4));
    for (let i = 0; i < 3; i++) {
      c.rotate(TAU / 3);
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(14, -6, 20, -18); c.quadraticCurveTo(10, -4, 0, 0);
      c.fillStyle = HEX.FROST_H; c.fill(); c.lineWidth = 1.5; c.strokeStyle = HEX.INK; c.stroke();
    }
    circle(c, 0, 0, 6, HEX.MOON, HEX.INK, 1.5);
    c.restore();
  });
  make('meteor', 160, 48, (c) => {
    const rock = 80;
    c.fillStyle = lin(c, 8, 24, rock - 14, 24, [[0, rgba(HEX.EMBER_D, 0)], [0.3, rgba(HEX.EMBER, 0.4)], [0.75, HEX.EMBER], [1, HEX.EMBER_L]]);
    c.beginPath(); c.moveTo(8, 24); c.quadraticCurveTo(36, 12, rock - 14, 16); c.lineTo(rock - 14, 32); c.quadraticCurveTo(36, 36, 8, 24); c.fill();
    c.beginPath();
    c.moveTo(rock - 16, 14); c.lineTo(rock - 2, 6); c.lineTo(rock + 12, 16); c.lineTo(rock + 14, 28); c.lineTo(rock, 40); c.lineTo(rock - 16, 34); c.lineTo(rock - 20, 24);
    c.closePath();
    c.fillStyle = radial(c, rock - 10, 10, 22, [[0, HEX.SAND], [0.4, HEX.WOOD], [1, HEX.WOOD_D]]);
    c.fill();
    c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
    c.strokeStyle = HEX.EMBER_L; c.lineWidth = 1.4; c.lineCap = 'round';
    c.beginPath();
    c.moveTo(rock - 2, 20); c.lineTo(rock + 8, 10); c.lineTo(rock + 12, 14);
    c.moveTo(rock - 2, 20); c.lineTo(rock + 10, 24); c.lineTo(rock + 14, 32);
    c.moveTo(rock - 2, 20); c.lineTo(rock - 8, 32); c.lineTo(rock - 12, 36);
    c.stroke();
    circle(c, rock - 12, 9, 2.6, HEX.EMBER_H);
  });
  make('mine', 32, 32, (c) => {
    c.save(); c.translate(16, 16);
    for (let i = 0; i < 6; i++) {
      c.rotate(TAU / 6);
      ellipse(c, 0, -8, 4.5, 8, HEX.R_PINK, HEX.INK, 1.5);
    }
    circle(c, 0, 0, 6, HEX.R_GOLD, HEX.INK, 1.5);
    c.restore();
  });
  make('drone', 36, 36, (c) => {
    c.save(); c.translate(18, 18);
    glowDot(c, 0, 4, 14, rgba(HEX.FROST, 0.4));
    ellipse(c, -11, -6, 6, 2.5, HEX.SLATE_H, OUT, 1.2); ellipse(c, 11, -6, 6, 2.5, HEX.SLATE_H, OUT, 1.2);
    poly(c, [[-9, -2], [9, -2], [11, 6], [0, 11], [-11, 6]], HEX.SAND, OUT, 2.5);
    circle(c, 0, 3, 4, HEX.OBJ);
    circle(c, 0, 3, 2, HEX.WHITE);
    c.restore();
  });
  make('orb', 20, 20, (c) => {
    circle(c, 10, 10, 8, HEX.HFIRE, OUT, 1.5);
    c.fillStyle = radial(c, 5, 5, 8, [[0, HEX.WHITE], [0.4, HEX.HFIRE_H], [1, rgba(HEX.HFIRE_H, 0)]]);
    c.beginPath(); c.arc(10, 10, 8, 0, TAU); c.fill();
    circle(c, 11, 11, 2.4, HEX.HEYE);
    circle(c, 5, 5, 2.4, HEX.WHITE);
  });
  make('icicle', 28, 12, (c) => {
    poly(c, [[0, 6], [8, 1], [28, 6], [8, 11]], HEX.FROST_H, HEX.INK, 1.5);
  });
  make('vortex', 128, 128, (c) => {
    c.save(); c.translate(64, 64);
    c.fillStyle = radial(c, 0, 0, 64, [[0, rgba(HEX.WHITE, 0.95)], [0.12, rgba(HEX.VOID, 0.9)], [0.35, rgba(HEX.R_VIOLET, 0.55)], [1, rgba(HEX.INK, 0)]]);
    c.beginPath(); c.arc(0, 0, 64, 0, TAU); c.fill();
    for (let arm = 0; arm < 4; arm++) {
      c.save(); c.rotate((arm / 4) * TAU);
      c.beginPath();
      for (let t = 0; t <= 1; t += 0.04) {
        const r = 8 + t * 54, a = t * 3.4;
        const x = Math.cos(a) * r, y = Math.sin(a) * r;
        if (t === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.lineWidth = 4; c.strokeStyle = rgba(HEX.MOON, 0.75); c.lineCap = 'round'; c.stroke();
      c.restore();
    }
    circle(c, 0, 0, 7, HEX.INK, rgba(HEX.WHITE, 0.9), 2.5);
    c.restore();
  });
  make('feather', 30, 14, (c) => {
    glowDot(c, 15, 7, 12, rgba(HEX.EMBER_H, 0.5));
    ellipse(c, 15, 7, 13, 4, HEX.R_LIGHT, HEX.INK, 1.2);
  });
}

// ---------- pickups ----------
// pips: tier marks (0-4) so gem value reads without relying on colour
// thin light rim just inside an outline: assumes the shape's path is current
function rim(c, light, dark, lw = 1.6) {
  c.save(); c.clip(); c.lineWidth = lw * 2 + 1.4; c.strokeStyle = light; c.stroke(); c.restore();
  c.lineWidth = lw; c.strokeStyle = dark; c.lineJoin = 'round'; c.stroke();
}
function gem(name, light, mid, dark, s = 1, pips = 0) {
  const w = Math.round(22 * s), h = Math.round(28 * s);
  make(name, w, h, (c) => {
    c.save(); c.scale(s, s);
    glowDot(c, 11, 14, 12, rgba(mid, 0.62));
    const body = [[11, 2], [19, 12], [11, 26], [3, 12]];
    poly(c, body, mid);
    poly(c, [[11, 2], [3, 12], [11, 14]], light);
    poly(c, [[19, 12], [11, 14], [11, 26]], dark);
    c.fillStyle = radial(c, 11, 11, 8, [[0, rgba(HEX.WHITE, 0.55)], [1, rgba(HEX.WHITE, 0)]]);
    c.beginPath(); c.arc(11, 11, 8, 0, TAU); c.fill();
    poly(c, body); rim(c, rgba(HEX.WHITE, 0.8), dark, 1.6);
    circle(c, 9, 9, 1.8, HEX.WHITE);
    for (let i = 0; i < pips; i++) {
      const x = 11 + (i - (pips - 1) / 2) * 3.4;
      poly(c, [[x, 17], [x + 1.4, 18.6], [x, 20.2], [x - 1.4, 18.6]], HEX.WHITE, rgba(HEX.INK, 0.55), 1.2);
    }
    c.restore();
  });
}
// ---- treasure chests: 44x38, a halo, lid ajar with light leaking out (all but bronze) ----
function chest(name, o) {
  make(name, 44, 38, (c) => {
    shadow(c, 22, 34, 20, 5);
    glowDot(c, 22, 19, 22, o.halo);
    c.strokeStyle = OUT; c.lineWidth = 2.5; c.lineJoin = 'round';
    // body
    c.fillStyle = lin(c, 0, 17, 0, 33, [[0, o.body[0]], [1, o.body[1]]]);
    c.beginPath(); c.roundRect(5, 17, 34, 16, 3); c.fill(); c.stroke();
    // light leaking from the gap
    c.fillStyle = radial(c, 22, 15, 20, [[0, o.leak], [0.5, o.leakMid], [1, rgba(HEX.WHITE, 0)]]);
    c.beginPath(); c.moveTo(7, 16); c.lineTo(2, 0); c.lineTo(42, 0); c.lineTo(37, 16); c.closePath(); c.fill();
    c.fillStyle = o.leak; c.fillRect(7, 14.5, 30, 3);
    // lid, tilted open a touch
    c.save(); c.translate(22, 14); c.rotate(-0.07); c.translate(-22, -14);
    c.fillStyle = lin(c, 0, 3, 0, 14, [[0, o.lid[0]], [1, o.lid[1]]]);
    c.beginPath(); c.roundRect(4, 3, 36, 11.5, [9, 9, 2, 2]); c.fill(); c.stroke();
    c.fillStyle = o.trim; c.fillRect(4.6, 11, 34.8, 2.2);
    c.fillStyle = o.trimL; c.fillRect(19, 3.6, 6, 10);
    c.strokeRect(19, 3, 6, 11.5);
    ellipse(c, 13, 7, 6, 1.6, rgba(HEX.WHITE, 0.28));
    c.restore();
    // body trim
    c.fillStyle = o.trim; c.fillRect(19, 17, 6, 16); c.fillRect(5.2, 28, 33.6, 2.6);
    c.strokeRect(19, 17, 6, 16);
    c.fillStyle = o.trimL; c.fillRect(20.5, 17.5, 1.6, 15);
    for (const x of [8, 36]) for (const y of [20, 31]) circle(c, x, y, 1.3, o.rivet);
    // rim light on the front edge
    c.strokeStyle = o.edge; c.lineWidth = 1.2; c.beginPath(); c.moveTo(6.5, 18.5); c.lineTo(37.5, 18.5); c.stroke();
    o.lock(c);
  });
}
function drawChests() {
  chest('chest_silver', {
    halo: rgba(HEX.FROST, 0.55), body: [HEX.SLATE_L, HEX.SLATE], lid: [HEX.SLATE_H, HEX.FROST_D],
    trim: HEX.FROST_L, trimL: HEX.FROST_H, rivet: HEX.FROST_H, edge: rgba(HEX.FROST_L, 0.8),
    leak: rgba(HEX.FROST_L, 0.95), leakMid: rgba(HEX.FROST, 0.35),
    lock: (c) => { glowDot(c, 22, 22, 9, rgba(HEX.OBJ, 0.9)); poly(c, [[22, 17.5], [26, 22], [22, 27], [18, 22]], HEX.FROST, OUT, 1.6); poly(c, [[22, 17.5], [26, 22], [22, 22]], HEX.FROST_H); },
  });
  chest('chest_gold', {
    halo: rgba(HEX.R_GOLD, 0.7), body: [HEX.R_BRONZE, HEX.R_GOLD_D], lid: [HEX.R_GOLD, HEX.R_BRONZE],
    trim: HEX.R_GOLD, trimL: HEX.R_LIGHT, rivet: HEX.R_LIGHT, edge: rgba(HEX.R_LIGHT, 0.9),
    leak: HEX.R_LIGHT, leakMid: rgba(HEX.R_GOLD, 0.45),
    lock: (c) => {
      glowDot(c, 22, 22, 11, HEX.R_GOLD);
      circle(c, 22, 22, 4.6, HEX.R_LIGHT, OUT, 1.8); circle(c, 22, 22, 2.4, HEX.R_BRONZE); circle(c, 21.2, 21.2, 0.9, HEX.WHITE);
      circle(c, 11, 24, 2, HEX.R_PINK, OUT, 1); circle(c, 33, 24, 2, HEX.R_GREEN, OUT, 1); circle(c, 22, 8.5, 1.8, HEX.FROST, OUT, 1.2);
    },
  });
  chest('chest_ascend', {
    halo: rgba(HEX.R_VIOLET, 0.8), body: [HEX.R_VIOLET, HEX.SLATE], lid: [HEX.R_VIOLET, HEX.VOID],
    trim: lin(actx, 0, 0, 44, 0, [[0, HEX.R_PINK], [0.25, HEX.R_GOLD], [0.5, HEX.R_GREEN], [0.75, HEX.FROST], [1, HEX.VOID]]),
    trimL: HEX.WHITE, rivet: HEX.WHITE, edge: rgba(HEX.SLATE_H, 0.9),
    leak: HEX.WHITE, leakMid: rgba(HEX.VOID, 0.6),
    lock: (c) => {
      glowDot(c, 22, 22, 13, HEX.R_PINK);
      poly(c, star(22, 22, 7.5, 3.2, 5, -Math.PI / 2), HEX.WHITE, OUT, 1.6);
      circle(c, 22, 22, 2, HEX.R_PINK);
      for (const [x, y, col] of [[10, 22, HEX.FROST], [34, 22, HEX.R_GOLD], [12, 9, HEX.R_GREEN], [32, 9, HEX.R_PINK]]) circle(c, x, y, 1.7, col, OUT, 1.2);
    },
  });
  // light pillar (tinted + additive): 48x256, white core fading at the edges and top
  make('chestbeam', 48, 256, (c) => {
    const t = document.createElement('canvas'); t.width = 48; t.height = 256;
    const k = t.getContext('2d');
    k.fillStyle = lin(k, 0, 0, 48, 0, [[0, rgba(HEX.WHITE, 0)], [0.3, rgba(HEX.WHITE, 0.35)], [0.5, HEX.WHITE], [0.7, rgba(HEX.WHITE, 0.35)], [1, rgba(HEX.WHITE, 0)]]);
    k.fillRect(0, 0, 48, 256);
    k.globalCompositeOperation = 'destination-in';
    k.fillStyle = lin(k, 0, 0, 0, 256, [[0, rgba(HEX.INK, 0)], [0.35, rgba(HEX.INK, 0.5)], [0.85, rgba(HEX.INK, 0.9)], [1, HEX.INK]]);
    k.fillRect(0, 0, 48, 256);
    c.drawImage(t, 0, 0);
  });
  make('chestring', 64, 64, (c) => {
    c.lineCap = 'round';
    for (const [lw, a] of [[11, 0.12], [7, 0.22], [4, 0.5], [1.8, 1]]) {
      c.strokeStyle = rgba(HEX.WHITE, a); c.lineWidth = lw;
      c.beginPath(); c.arc(32, 32, 26, 0, TAU); c.stroke();
    }
  });
}
function drawPickups() {
  gem('gem0', HEX.FROST_L, HEX.R_BLUE, HEX.FROST_D);
  gem('gem1', HEX.OBJ, HEX.R_GREEN, HEX.MOSS, 1, 1);
  gem('gem2', HEX.R_LIGHT, HEX.R_PINK, HEX.INK, 1, 2);
  gem('gem3', HEX.SLATE_H, HEX.R_VIOLET, HEX.SLATE, 1, 3);
  gem('gem4', HEX.R_LIGHT, HEX.R_GOLD, HEX.R_GOLD_D, 1.4, 4);
  make('heart', 28, 26, (c) => {
    glowDot(c, 14, 13, 14, rgba(HEX.R_PINK, 0.65));
    c.beginPath(); c.moveTo(14, 23); c.bezierCurveTo(-2, 12, 4, 0, 14, 7); c.bezierCurveTo(24, 0, 30, 12, 14, 23);
    c.fillStyle = radial(c, 11, 10, 14, [[0, HEX.R_PINK], [0.6, HEX.R_PINK], [1, HEX.R_PINK]]); c.fill();
    rim(c, rgba(HEX.WHITE, 0.85), HEX.INK, 2.5);
    ellipse(c, 9, 9, 3, 2, HEX.R_LIGHT);
  });
  make('magnet', 28, 28, (c) => {
    glowDot(c, 14, 14, 14, rgba(HEX.R_BLUE, 0.65));
    c.lineCap = 'butt'; c.lineWidth = 8; c.strokeStyle = OUT;
    c.beginPath(); c.arc(14, 13, 8, Math.PI, 0); c.lineTo(22, 22); c.moveTo(6, 13); c.lineTo(6, 22); c.stroke();
    c.lineWidth = 4; c.strokeStyle = HEX.R_BLUE;
    c.beginPath(); c.arc(14, 13, 8, Math.PI, 0); c.stroke();
    c.lineWidth = 1.2; c.strokeStyle = rgba(HEX.WHITE, 0.8); c.beginPath(); c.arc(14, 13, 9.4, Math.PI * 1.05, Math.PI * 1.7); c.stroke();
    c.lineWidth = 4; c.strokeStyle = HEX.FROST_H; c.beginPath(); c.moveTo(6, 13); c.lineTo(6, 22); c.moveTo(22, 13); c.lineTo(22, 22); c.stroke();
  });
  make('bomb', 30, 30, (c) => {
    glowDot(c, 15, 15, 15, rgba(HEX.R_GOLD, 0.7));
    const pts = star(15, 16, 13, 6, 8, -Math.PI / 2);
    poly(c, pts, HEX.R_GOLD);
    c.fillStyle = radial(c, 15, 16, 11, [[0, rgba(HEX.R_LIGHT, 0.8)], [1, rgba(HEX.WHITE, 0)]]); c.beginPath(); c.arc(15, 16, 11, 0, TAU); c.fill();
    poly(c, pts); rim(c, rgba(HEX.R_LIGHT, 0.9), HEX.R_GOLD_D, 2.5);
    circle(c, 15, 16, 5, HEX.R_LIGHT);
  });
  make('freeze', 30, 30, (c) => {
    glowDot(c, 15, 15, 15, rgba(HEX.FROST, 0.7));
    c.save(); c.translate(15, 15); c.strokeStyle = HEX.SLATE_D; c.lineWidth = 4; c.lineCap = 'round';
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < 3; i++) {
        c.save(); c.rotate((i * Math.PI) / 3);
        c.beginPath(); c.moveTo(0, -11); c.lineTo(0, 11); c.moveTo(-4, -8); c.lineTo(0, -5); c.lineTo(4, -8); c.moveTo(-4, 8); c.lineTo(0, 5); c.lineTo(4, 8); c.stroke();
        c.restore();
      }
      c.strokeStyle = HEX.FROST_H; c.lineWidth = 2.5;
    }
    c.restore();
    glowDot(c, 15, 15, 5, rgba(HEX.WHITE, 0.9));
  });
  make('cinder', 18, 18, (c) => {
    glowDot(c, 9, 9, 9, rgba(HEX.R_BRONZE, 0.85));
    circle(c, 9, 9, 6, HEX.R_GOLD);
    c.beginPath(); c.arc(9, 9, 6, 0, TAU); rim(c, rgba(HEX.R_LIGHT, 0.9), HEX.R_GOLD_D, 1.5);
    poly(c, [[9, 4], [11.5, 9], [9, 14], [6.5, 9]], HEX.R_LIGHT);
  });
  make('flareorb', 28, 28, (c) => {
    glowDot(c, 14, 14, 14, rgba(HEX.R_PINK, 0.85));
    const pts = star(14, 14, 10, 4, 4, Math.PI / 4);
    poly(c, pts, HEX.WHITE);
    c.fillStyle = radial(c, 14, 14, 7, [[0, HEX.WHITE], [1, rgba(HEX.SLATE_H, 0)]]); c.beginPath(); c.arc(14, 14, 7, 0, TAU); c.fill();
    poly(c, pts); rim(c, rgba(HEX.WHITE, 0.9), HEX.SLATE, 1.5);
  });
  make('chest', 44, 38, (c) => {
    shadow(c, 22, 33, 20, 5);
    glowDot(c, 22, 18, 22, rgba(HEX.R_BRONZE, 0.4));
    c.fillStyle = HEX.R_BRONZE; c.strokeStyle = OUT; c.lineWidth = 2.5;
    c.beginPath(); c.roundRect(5, 15, 34, 18, 3); c.fill(); c.stroke();
    c.fillStyle = HEX.R_BRONZE; c.beginPath(); c.roundRect(4, 6, 36, 12, [8, 8, 2, 2]); c.fill(); c.stroke();
    ellipse(c, 13, 10, 6, 1.6, rgba(HEX.BONE, 0.25));
    c.fillStyle = HEX.R_BRONZE; c.fillRect(19, 6, 6, 27); c.fillRect(4, 15, 36, 3);
    c.strokeRect(19, 6, 6, 27);
    for (const x of [8, 36]) circle(c, x, 25, 1.2, HEX.SAND);
    circle(c, 22, 19, 3.5, HEX.SAND, OUT, 1.5);
  });
  drawChests();
}

// ---------- characters ----------
// ---------- volume helpers ----------
// Short horizontal ramps. A single ramp across a boss is under one level per pixel, which the
// flat-share test counts as no shading. Each band is one plate.
function fillSteep(c, path, x0, y0, x1, y1, stops) {
  c.save();
  path();
  c.clip();
  const left = Math.min(x0, x1), right = Math.max(x0, x1);
  const top = Math.min(y0, y1), bot = Math.max(y0, y1);
  const band = 9, run = 32;
  for (let y = top; y < bot; y += band) {
    for (let x = left; x < right; x += run) {
      c.fillStyle = lin(c, x, y, x + run, y + band, stops);
      c.fillRect(x, y, run + 0.8, band + 0.8);
    }
  }
  c.globalAlpha = 0.28;
  c.fillStyle = lin(c, left, top, right, bot, [[0, HEX.WHITE], [1, rgba(HEX.INK, 0)]]);
  c.fillRect(left, top, right - left, bot - top);
  c.restore();
}
// A lit solid: one ramp from upper left to lower right, a bright edge on the lit side, a shaded edge
// on the far side, then the ink outline. trace() adds the outline to the current path.
function solid(c, trace, x0, y0, x1, y1, L, M, D, lw = 2.5) {
  const w = x1 - x0, h = y1 - y0;
  const edge = (dx, dy, col) => {
    c.save();
    c.translate(dx, dy);
    c.beginPath(); c.rect(x0 - w, y0 - h, w * 3, h * 3); trace(c);
    c.fillStyle = col; c.fill('evenodd');
    c.restore();
  };
  c.save();
  c.beginPath(); trace(c);
  c.fillStyle = lin(c, x0, y0, x1, y1, [[0, L], [0.5, M], [1, D]]); c.fill();
  c.clip();
  // capped, so the light on a boss is a rim and not a stripe
  edge(-Math.min(9, w * 0.13), -Math.min(9, h * 0.12), rgba(D, 0.6));
  edge(Math.min(4, w * 0.07), Math.min(4, h * 0.08), rgba(HEX.WHITE, 0.4));
  c.restore();
  c.beginPath(); trace(c);
  c.lineWidth = lw; c.lineJoin = 'round'; c.strokeStyle = OUT; c.stroke();
}
const outline = (list) => (c) => { list.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
// slanted, lit eye, outer corner raised (side is -1 for the left eye): reads as a glare even at phone size
function glare(c, x, y, s, side, col) {
  glowDot(c, x, y, s * 2.4, rgba(col, 0.5));
  poly(c, [[x + side * s, y - s * 0.9], [x - side * s * 1.1, y + s * 0.2], [x - side * s * 0.3, y + s], [x + side * s * 0.8, y + s * 0.5]], col, HEX.INK, 1.2);
}
// STEP (-1, 0, 1) poses the legs for the walk cycle frames
let STEP = 0;
// Each Bearer gets an idle frame plus two stepping frames (_s1, _s2)
// fit scales a wide pose about the feet, and dx slides it, so props stay inside the frame
function makeChar(name, draw, fit = 1, dx = 0) {
  for (const [suffix, st] of [['', 0], ['_s1', 1], ['_s2', -1]]) {
    STEP = st;
    make(name + suffix, 64, 64, (c) => { c.translate(32 + dx, 59 - (st ? 1 : 0)); c.scale(fit, fit); c.translate(-32, -59); draw(c); });
  }
  STEP = 0;
}
// Bearers are drawn chibi: oversized heads, big glossy eyes, a strong silhouette and one signature prop each.
function bigEye(c, x, y, iris, rx = 3.6, ry = 4.6) {
  ellipse(c, x, y, rx, ry, HEX.WHITE, OUT, 1.6);
  ellipse(c, x + 0.4, y + 0.7, rx * 0.72, ry * 0.78, iris);
  circle(c, x + 0.4, y + 1, rx * 0.36, HEX.INK);
  circle(c, x - 0.9, y - 1.5, 1.3, HEX.WHITE);
}
function smile(c, x, y, w, col = OUT) {
  c.strokeStyle = col; c.lineWidth = 1.6; c.lineCap = 'round';
  c.beginPath(); c.arc(x, y, w, 0.25, Math.PI - 0.25); c.stroke();
}
function blush(c, x, y) { ellipse(c, x, y, 3.2, 2, rgba(HEX.CRIMSON, 0.55)); }
// Two short legs that really step: the lifted foot tucks up under the coat
function stride(c, cx, L, M, D, w = 5.5) {
  for (const s of [-1, 1]) {
    const y = -Math.max(0, STEP * s) * 5, x = cx + s * w;
    solid(c, (k) => k.roundRect(x - 3.5, 46 + y, 7, 11, 2), x - 3.5, 46 + y, x + 3.5, 57 + y, M, M, D);
    solid(c, (k) => k.roundRect(x - 5, 53.5 + y, 10, 6, 2.5), x - 5, 53 + y, x + 5, 60 + y, L, M, D);
  }
}
// an arm that widens to the cuff, with a hand on the end of it
function sleeve(c, x0, y0, x1, y1, L, M, D, hand = HEX.SKIN) {
  const a = Math.atan2(y1 - y0, x1 - x0), ca = Math.cos(a), sa = Math.sin(a);
  circle(c, x1 + ca * 2, y1 + sa * 2, 3.2, hand, OUT, 1.6);
  solid(c, outline([[x0 - sa * 3, y0 + ca * 3], [x1 - sa * 4.4, y1 + ca * 4.4], [x1 + sa * 4.4, y1 - ca * 4.4], [x0 + sa * 3, y0 - ca * 3]]),
    Math.min(x0, x1) - 4, Math.min(y0, y1) - 4, Math.max(x0, x1) + 4, Math.max(y0, y1) + 4, L, M, D);
}
function face(c, x, y, r, L = HEX.EMBER_H, M = HEX.SKIN, D = HEX.SKIN_D) {
  solid(c, (k) => k.arc(x, y, r, 0, TAU), x - r, y - r, x + r * 1.25, y + r * 1.25, L, M, D);
}
// cloth streaming off the shoulders to the left
function stream(c, x, y, len, w, L, M, D) {
  const s = STEP * 2.5;
  solid(c, (k) => {
    k.moveTo(x, y); k.quadraticCurveTo(x - len * 0.55, y - 1 + s, x - len, y + len * 0.42 - s);
    k.lineTo(x - len * 0.78, y + len * 0.45 - s * 0.6); k.lineTo(x - len * 0.72, y + len * 0.42 + w * 0.8 - s * 0.5);
    k.quadraticCurveTo(x - len * 0.4, y + w + 1, x + 2, y + w); k.closePath();
  }, x - len, y - 2, x + 2, y + len * 0.42 + w, L, M, D);
}
function drawCharacters() {
  // Kael — Ashen Warden: hood with a bent tip, amber eyes in the dark of it, streaming ember scarf, the last Ember in a lantern
  makeChar('warden', (c) => {
    const [L, M, D] = [HEX.SLATE_H, HEX.SLATE_L, HEX.SLATE];
    foot(c, 32, 59, 17, 5);
    // cloak behind
    solid(c, (k) => { k.moveTo(22, 32); k.quadraticCurveTo(13, 44, 12 - STEP, 55); k.lineTo(20, 52); k.lineTo(26, 56); k.lineTo(38, 56); k.lineTo(44, 52); k.lineTo(50 - STEP, 55); k.quadraticCurveTo(50, 42, 42, 32); k.closePath(); }, 12, 32, 50, 56, M, HEX.SLATE, HEX.SLATE_D);
    stride(c, 32, M, HEX.SLATE, HEX.SLATE_D);
    stream(c, 25, 34, 22, 7, HEX.EMBER_L, HEX.EMBER, HEX.EMBER_D);
    solid(c, outline([[21, 51], [23, 33], [41, 33], [43, 51], [32, 53]]), 21, 33, 43, 53, L, M, D);
    c.fillStyle = HEX.WOOD; c.fillRect(22.5, 43.5, 19, 3.4); circle(c, 32, 45, 2.2, HEX.EMBER_L, OUT, 1.4);
    sleeve(c, 23, 37, 18, 45 + STEP, L, M, D);
    sleeve(c, 41, 37, 49, 39 + STEP, L, M, D);
    // the last Ember
    const ly = 48 + STEP;
    glowDot(c, 53, ly, 15, rgba(HEX.EMBER, 0.9));
    c.strokeStyle = OUT; c.lineWidth = 1.6; c.beginPath(); c.arc(53, ly - 7, 3.4, Math.PI, TAU); c.stroke();
    solid(c, (k) => k.roundRect(47.5, ly - 7, 11, 14, 3), 47, ly - 7, 59, ly + 7, HEX.EMBER_H, HEX.EMBER_L, HEX.EMBER_D);
    poly(c, [[53, ly - 5], [56, ly + 1], [53, ly + 4.5], [50, ly + 1]], HEX.WHITE);
    // hood
    solid(c, (k) => {
      k.moveTo(15, 31); k.bezierCurveTo(12, 14, 20, 5, 29, 3); k.quadraticCurveTo(24, 1, 19, 6); k.quadraticCurveTo(19, -1, 37, 3.5);
      k.bezierCurveTo(48, 8, 51, 18, 49, 31); k.quadraticCurveTo(32, 39, 15, 31); k.closePath();
    }, 14, 0, 50, 35, L, M, D);
    c.beginPath(); c.moveTo(20.5, 28); c.bezierCurveTo(18, 12, 28, 9, 32, 9); c.bezierCurveTo(36, 9, 46, 12, 43.5, 28); c.quadraticCurveTo(32, 33, 20.5, 28); c.closePath();
    c.fillStyle = HEX.INK; c.fill();
    glowDot(c, 27, 21, 9, rgba(HEX.EMBER, 0.5)); glowDot(c, 37, 21, 9, rgba(HEX.EMBER, 0.5));
    bigEye(c, 27, 21, HEX.EMBER, 4, 4.8); bigEye(c, 37, 21, HEX.EMBER, 4, 4.8);
    // scarf wrap
    solid(c, (k) => k.roundRect(20, 30.5, 24, 7, 3.5), 20, 30, 44, 38, HEX.EMBER_L, HEX.EMBER, HEX.EMBER_D);
  }, 0.98);
  // Ysolde — Rime Oracle: hair to the floor, a crown of ice, tiered gown, crystal staff
  makeChar('oracle', (c) => {
    foot(c, 32, 59, 17, 5);
    solid(c, (k) => { k.moveTo(18, 14); k.bezierCurveTo(6, 28, 13, 40, 6 + STEP * 2, 52); k.quadraticCurveTo(14, 53, 18 + STEP, 49); k.lineTo(21 + STEP, 56); k.lineTo(43 + STEP, 56); k.quadraticCurveTo(54, 44, 50, 28); k.quadraticCurveTo(52, 18, 45, 13); k.closePath(); }, 6, 12, 54, 56, HEX.WHITE, HEX.FROST_H, HEX.FROST);
    stride(c, 32, HEX.FROST, HEX.FROST_D, HEX.FROST_D);
    // gown: two tiers over a pale underskirt
    solid(c, outline([[14 + STEP * 2, 55], [22, 40], [42, 40], [50 + STEP * 2, 55], [42 + STEP, 52], [37 + STEP, 57], [32 + STEP, 53], [27 + STEP, 57], [22 + STEP, 52]]), 14, 40, 50, 57, HEX.WHITE, HEX.FROST_L, HEX.FROST);
    solid(c, outline([[18 + STEP, 48], [24, 32], [40, 32], [46 + STEP, 48], [39, 46], [32, 50], [25, 46]]), 18, 32, 46, 50, HEX.FROST_L, HEX.R_BLUE, HEX.FROST_D);
    circle(c, 32, 39, 2.6, HEX.EMBER_L, OUT, 1.4);
    sleeve(c, 25, 36, 18, 43 - STEP, HEX.FROST_L, HEX.R_BLUE, HEX.FROST_D);
    // staff
    c.lineCap = 'round'; c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.moveTo(54, 58); c.lineTo(54, 26); c.stroke();
    c.strokeStyle = HEX.SLATE_H; c.lineWidth = 1.6; c.stroke();
    glowDot(c, 54, 17 + STEP, 14, rgba(HEX.FROST, 0.95));
    solid(c, outline([[54, 5 + STEP], [59.5, 16 + STEP], [54, 28 + STEP], [48.5, 16 + STEP]]), 48, 5, 60, 28, HEX.WHITE, HEX.FROST_L, HEX.FROST_D);
    sleeve(c, 39, 36, 49, 40, HEX.FROST_L, HEX.R_BLUE, HEX.FROST_D);
    face(c, 32, 22, 13);
    // fringe
    solid(c, (k) => { k.moveTo(18, 27); k.bezierCurveTo(14, 4, 50, 4, 46, 27); k.quadraticCurveTo(43, 18, 38, 14); k.quadraticCurveTo(36, 19, 27, 19); k.quadraticCurveTo(21, 20, 18, 27); k.closePath(); }, 16, 8, 48, 27, HEX.WHITE, HEX.FROST_H, HEX.FROST);
    bigEye(c, 27, 24.5, HEX.R_BLUE, 3.5, 4.4); bigEye(c, 37, 24.5, HEX.R_BLUE, 3.5, 4.4);
    blush(c, 22.5, 30); blush(c, 41.5, 30); smile(c, 32, 29.5, 2.4);
    glowDot(c, 32, 6, 10, rgba(HEX.FROST_L, 0.8));
    solid(c, outline([[20, 14], [20, 7], [25, 10], [27, 4], [31, 8], [34, 2.5], [37, 8], [41, 4.5], [42, 10], [46, 8], [44, 14], [32, 11]]), 20, 0, 46, 13, HEX.WHITE, HEX.FROST_L, HEX.FROST);
  });
  // Pip — Clockwork Tinker: tiny, spiky ginger hair, huge goggles, gap-toothed grin, a turning gear on the back
  makeChar('tinker', (c) => {
    foot(c, 32, 59, 17, 5);
    // backpack gear
    c.save(); c.translate(48, 38); c.rotate(STEP * 0.4);
    const teeth = [];
    for (let i = 0; i < 32; i++) { const a = (i / 32) * TAU, r = i % 4 < 2 ? 13 : 9.6; teeth.push([Math.cos(a) * r, Math.sin(a) * r]); }
    solid(c, outline(teeth), -13, -13, 13, 13, HEX.EMBER_L, HEX.R_BRONZE, HEX.R_GOLD_D);
    circle(c, 0, 0, 4.5, HEX.OBJ, OUT, 2.5);
    c.restore();
    stride(c, 30, HEX.WOOD_L, HEX.WOOD, HEX.WOOD_D);
    // shirt, dungarees
    solid(c, (k) => k.roundRect(19, 32, 23, 20, 6), 19, 32, 42, 52, HEX.EMBER_H, HEX.EMBER_L, HEX.EMBER_D);
    solid(c, outline([[19, 53], [20, 43], [24, 38], [37, 38], [41, 43], [42, 53]]), 19, 38, 42, 53, HEX.FROST, HEX.R_BLUE, HEX.FROST_D);
    c.strokeStyle = OUT; c.lineWidth = 1.4; c.strokeRect(26, 42, 9, 6); circle(c, 26, 39.5, 1.5, HEX.EMBER_H); circle(c, 35, 39.5, 1.5, HEX.EMBER_H);
    sleeve(c, 40, 37, 45, 45 - STEP, HEX.EMBER_H, HEX.EMBER_L, HEX.EMBER_D, HEX.WOOD_L);
    // spanner, held up
    c.save(); c.translate(9, 34 + STEP); c.rotate(-0.25 + STEP * 0.12);
    solid(c, (k) => { k.moveTo(-2.5, 12); k.lineTo(-2.5, -6); k.quadraticCurveTo(-8, -9, -6, -17); k.lineTo(-2.5, -11); k.lineTo(2.5, -11); k.lineTo(6, -17); k.quadraticCurveTo(8, -9, 2.5, -6); k.lineTo(2.5, 12); k.closePath(); }, -7, -17, 7, 12, HEX.WHITE, HEX.SLATE_H, HEX.SLATE_L);
    c.restore();
    sleeve(c, 21, 37, 13, 38 + STEP, HEX.EMBER_H, HEX.EMBER_L, HEX.EMBER_D, HEX.WOOD_L);
    face(c, 30, 24, 13.5);
    solid(c, outline([[14, 25], [11, 17], [16, 16], [12, 7], [20, 10], [20, 1], [27, 7], [31, 1.5], [35, 7], [43, 1.5], [42, 10], [50, 8], [45, 16], [49, 20], [45, 25], [42, 16], [35, 13], [30, 16], [25, 13], [18, 16]]), 11, 0, 50, 25, HEX.EMBER_L, HEX.EMBER, HEX.EMBER_D);
    // goggles
    for (const x of [24, 36]) {
      circle(c, x, 22, 6.2, lin(c, x - 6, 16, x + 6, 28, [[0, HEX.EMBER_L], [1, HEX.R_GOLD_D]]), OUT, 1.6);
      circle(c, x, 22, 4.4, radial(c, x - 2, 20, 6, [[0, HEX.WHITE], [0.4, HEX.OBJ], [1, HEX.OBJ_D]]), OUT, 1.2);
      circle(c, x + 0.6, 22.8, 1.7, HEX.INK); ellipse(c, x - 1.6, 20.2, 1.6, 1, HEX.WHITE);
    }
    blush(c, 20.5, 30.5); blush(c, 39.5, 30.5);
    c.beginPath(); c.arc(30, 30.5, 4, 0, Math.PI); c.closePath(); c.fillStyle = HEX.WOOD_D; c.fill(); c.strokeStyle = OUT; c.lineWidth = 1.4; c.stroke();
    c.fillStyle = HEX.WHITE; c.fillRect(27.6, 31, 2, 1.8); c.fillRect(30.6, 31, 2, 1.8);
  }, 0.94, 2);
  // Grahm — Blood Reaver: ram-horned helm, spiked pauldrons, an axe as tall as the Bearer
  makeChar('reaver', (c) => {
    const [L, M, D] = [HEX.SLATE_H, HEX.SLATE_L, HEX.SLATE];
    foot(c, 32, 59, 20, 5);
    stride(c, 32, M, HEX.SLATE, HEX.SLATE_D, 7);
    solid(c, outline([[17, 53], [18, 33], [46, 33], [47, 53], [40, 49], [32, 55], [24, 49]]), 17, 33, 47, 55, HEX.R_LIGHT, HEX.CRIMSON, HEX.WOOD_D);
    solid(c, outline([[22, 33], [42, 33], [39, 43], [32, 46], [25, 43]]), 22, 33, 42, 46, L, M, D);
    c.fillStyle = HEX.WOOD_D; c.fillRect(18.5, 45, 27, 4); circle(c, 32, 47, 3.2, HEX.EMBER_L, OUT, 1.6);
    sleeve(c, 14, 39, 11, 48 + STEP, L, M, D, HEX.WOOD_L);
    // great axe, planted head-down
    c.save(); c.translate(52, 46); c.rotate(STEP * 0.06);
    c.lineCap = 'round'; c.strokeStyle = OUT; c.lineWidth = 8; c.beginPath(); c.moveTo(0, 9); c.lineTo(0, -12); c.stroke();
    c.strokeStyle = HEX.WOOD_L; c.lineWidth = 2.5; c.stroke();
    for (const s of [-1, 1]) solid(c, (k) => { k.moveTo(s * 1.5, -4); k.lineTo(s * 6, -8); k.quadraticCurveTo(s * 13.5, 2, s * 6, 12); k.lineTo(s * 1.5, 8); k.closePath(); }, s * 6 - 6, -8, s * 6 + 6, 12, HEX.WHITE, HEX.FROST_H, HEX.SLATE_L);
    c.restore();
    sleeve(c, 49, 36, 51, 35, L, M, D, HEX.WOOD_L);
    for (const s of [-1, 1]) {
      const x = 32 + s * 17;
      for (const k of [2, 8]) poly(c, [[x + s * k - 3, 30], [x + s * (k + 3), 21 + k * 0.5], [x + s * k + 3, 30]], HEX.BONE, OUT, 1.6);
      solid(c, (k) => { k.ellipse(x, 36, 9.5, 8, 0, Math.PI, TAU); k.quadraticCurveTo(x + 6, 41, x, 41); k.quadraticCurveTo(x - 6, 41, x - 9.5, 36); }, x - 9, 28, x + 9, 41, L, M, D);
    }
    // horns curl forward
    for (const s of [-1, 1]) solid(c, (k) => {
      k.moveTo(32 + s * 11, 11); k.quadraticCurveTo(32 + s * 24, 8, 32 + s * 21, -1); k.quadraticCurveTo(32 + s * 32, 10, 32 + s * 23, 20); k.quadraticCurveTo(32 + s * 18, 24, 32 + s * 12, 20); k.closePath();
    }, 32 + s * 21 - 10, 0, 32 + s * 21 + 10, 22, HEX.WHITE, HEX.BONE, HEX.WOOD_L);
    solid(c, (k) => { k.moveTo(17, 32); k.lineTo(17, 17); k.bezierCurveTo(17, 1, 47, 1, 47, 17); k.lineTo(47, 32); k.lineTo(38, 36); k.lineTo(26, 36); k.closePath(); }, 17, 4, 47, 36, L, M, D);
    poly(c, [[30, 5], [34, 5], [34, 18], [32, 21], [30, 18]], HEX.SLATE_H, OUT, 1.4);
    // visor, lit from within
    poly(c, [[20, 15], [31, 20], [33, 20], [44, 15], [43, 26], [34, 27], [32, 24], [30, 27], [21, 26]], HEX.INK);
    for (const s of [-1, 1]) { glowDot(c, 32 + s * 6, 22, 8, rgba(HEX.EMBER, 0.7)); poly(c, [[32 + s * 10, 18.6], [32 + s * 2.6, 22.4], [32 + s * 4, 24.6], [32 + s * 9.6, 24]], HEX.EMBER_L); }
    c.fillStyle = HEX.WOOD_D; c.beginPath(); c.roundRect(25, 28.5, 14, 5, 2); c.fill(); c.strokeStyle = OUT; c.lineWidth = 1.4; c.stroke();
    for (const x of [27.5, 31, 34.5]) poly(c, [[x - 1.6, 29], [x + 1.6, 29], [x, 33]], HEX.WHITE);
  }, 0.94);
  // Brannoc — The Bellwright: round and jolly, braided copper beard, great bronze bell on the back, big hammer
  makeChar('bellwright', (c) => {
    foot(c, 32, 59, 21, 5);
    c.save(); c.translate(46, 25); c.rotate(0.16 + STEP * 0.12);
    circle(c, 0, 19, 4, HEX.WOOD_L, OUT, 2.5);
    c.strokeStyle = OUT; c.lineWidth = 2.5; c.beginPath(); c.arc(0, -17, 4, Math.PI, TAU); c.stroke();
    solid(c, (k) => { k.moveTo(-8, -11); k.quadraticCurveTo(0, -21, 8, -11); k.quadraticCurveTo(9, 6, 16, 14); k.lineTo(16, 18); k.lineTo(-16, 18); k.lineTo(-16, 14); k.quadraticCurveTo(-9, 6, -8, -11); k.closePath(); }, -16, -17, 16, 18, HEX.EMBER_H, HEX.EMBER_L, HEX.R_GOLD_D);
    c.strokeStyle = HEX.R_GOLD_D; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-12, 11); c.lineTo(12, 11); c.moveTo(-8, -6); c.lineTo(8, -6); c.stroke();
    c.restore();
    stride(c, 30, HEX.WOOD_L, HEX.WOOD, HEX.WOOD_D, 7);
    solid(c, (k) => { k.moveTo(20, 31); k.lineTo(41, 31); k.quadraticCurveTo(51, 42, 46, 53); k.lineTo(15, 53); k.quadraticCurveTo(10, 42, 20, 31); k.closePath(); }, 12, 31, 48, 53, HEX.R_BRONZE, HEX.WOOD_L, HEX.WOOD);
    solid(c, outline([[21, 40], [40, 40], [41, 55], [20, 55]]), 20, 40, 41, 55, HEX.EMBER_H, HEX.SAND, HEX.WOOD_L, 1.6);
    sleeve(c, 44, 37, 49, 46 - STEP, HEX.R_BRONZE, HEX.WOOD_L, HEX.WOOD);
    // hammer, shouldered
    c.save(); c.translate(13, 36 + STEP); c.rotate(-0.14 + STEP * 0.1);
    c.lineCap = 'round'; c.strokeStyle = OUT; c.lineWidth = 8; c.beginPath(); c.moveTo(0, 16); c.lineTo(0, -8); c.stroke();
    c.strokeStyle = HEX.WOOD_L; c.lineWidth = 2.5; c.stroke();
    solid(c, (k) => k.roundRect(-9, -19, 18, 13, 3), -9, -19, 9, -6, HEX.WHITE, HEX.SLATE_H, HEX.SLATE_L);
    c.restore();
    sleeve(c, 19, 37, 13, 42 + STEP, HEX.R_BRONZE, HEX.WOOD_L, HEX.WOOD);
    face(c, 31, 20, 14);
    // beard in three braids
    solid(c, (k) => {
      k.moveTo(17, 19); k.quadraticCurveTo(13, 34, 20, 40); k.lineTo(22 + STEP * 0.5, 47); k.lineTo(26, 42); k.lineTo(31 + STEP * 0.5, 51); k.lineTo(36, 42); k.lineTo(40 + STEP * 0.5, 47); k.lineTo(42, 40);
      k.quadraticCurveTo(49, 34, 45, 19); k.quadraticCurveTo(42, 27, 36, 26); k.quadraticCurveTo(31, 24, 26, 26); k.quadraticCurveTo(20, 27, 17, 19); k.closePath();
    }, 14, 19, 48, 50, HEX.EMBER, HEX.EMBER_D, HEX.EMBER_D);
    c.strokeStyle = HEX.WOOD; c.lineWidth = 1.4; c.beginPath(); c.moveTo(25, 34); c.lineTo(23, 41); c.moveTo(31, 35); c.lineTo(31, 45); c.moveTo(37, 34); c.lineTo(39, 41); c.stroke();
    for (const [x, y] of [[22, 43], [31, 46], [40, 43]]) { c.fillStyle = HEX.EMBER_L; c.fillRect(x - 2, y - 1.5, 4, 2.6); }
    c.beginPath(); c.arc(31, 29, 3.6, 0, Math.PI); c.closePath(); c.fillStyle = HEX.WOOD_D; c.fill(); c.strokeStyle = OUT; c.lineWidth = 1.4; c.stroke();
    // felt cap
    solid(c, (k) => { k.moveTo(15, 13); k.bezierCurveTo(16, -2, 46, -2, 47, 13); k.quadraticCurveTo(31, 9, 15, 13); k.closePath(); }, 15, 0, 47, 13, HEX.R_LIGHT, HEX.CRIMSON, HEX.WOOD_D);
    c.strokeStyle = HEX.EMBER_D; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(21, 14.5); c.lineTo(28, 15.5); c.moveTo(41, 14.5); c.lineTo(34, 15.5); c.stroke();
    bigEye(c, 26, 19.5, HEX.WOOD_L, 3, 3.6); bigEye(c, 36, 19.5, HEX.WOOD_L, 3, 3.6);
    ellipse(c, 31, 24, 3.4, 2.6, HEX.SKIN_D, OUT, 1.4);
  }, 0.97);
  // Lune — Moon Dancer: violet ponytail, moon circlet, a cheeky wink, a crescent glaive on the turn
  makeChar('dancer', (c) => {
    const [L, M, D] = [HEX.MOON, HEX.R_VIOLET, HEX.VOID];
    foot(c, 32, 59, 15, 5);
    solid(c, (k) => { k.moveTo(42, 7); k.bezierCurveTo(66, 0 + STEP * 2, 64, 26, 53, 42 - STEP * 3); k.bezierCurveTo(54, 30, 52, 22, 43, 19); k.closePath(); }, 42, 4, 62, 42, L, M, D);
    stream(c, 26, 34, 23, 6, L, M, D);
    stride(c, 32, HEX.MOON, HEX.SLATE_H, HEX.SLATE_L);
    // petal skirt
    solid(c, outline([[17 + STEP * 2, 51], [25, 41], [39, 41], [47 + STEP * 2, 51], [40, 50], [36 + STEP, 55], [32, 50], [28 + STEP, 55], [24, 50]]), 17, 41, 47, 55, HEX.WHITE, HEX.MOON, HEX.R_VIOLET);
    solid(c, outline([[24, 33], [40, 33], [38, 41], [40, 45], [24, 45], [26, 41]]), 24, 33, 40, 45, HEX.WHITE, HEX.FROST_H, HEX.MOON);
    circle(c, 32, 42.5, 2.2, HEX.EMBER_L, OUT, 1.4);
    // glaive
    c.save(); c.translate(52, 43); c.rotate(STEP * 0.3);
    glowDot(c, 0, 0, 14, rgba(HEX.MOON, 0.6));
    solid(c, (k) => { k.arc(0, 0, 12, -1.9, 1.9); k.quadraticCurveTo(6, 0, Math.cos(-1.9) * 12, Math.sin(-1.9) * 12); k.closePath(); }, -4, -12, 12, 12, HEX.WHITE, HEX.FROST_H, HEX.MOON);
    c.restore();
    sleeve(c, 39, 36, 47, 42, HEX.WHITE, HEX.MOON, HEX.R_VIOLET);
    sleeve(c, 25, 36, 18, 31 + STEP, HEX.WHITE, HEX.MOON, HEX.R_VIOLET);
    face(c, 32, 21, 13);
    solid(c, (k) => { k.moveTo(17, 26); k.bezierCurveTo(12, 0, 52, 0, 47, 26); k.quadraticCurveTo(45, 16, 38, 13); k.quadraticCurveTo(30, 21, 21, 19); k.quadraticCurveTo(18, 21, 17, 26); k.closePath(); }, 15, 4, 49, 26, L, M, D);
    bigEye(c, 37, 23.5, M, 3.6, 4.5);
    c.strokeStyle = OUT; c.lineWidth = 2.5; c.lineCap = 'round'; c.beginPath(); c.arc(26.5, 25, 3.4, Math.PI + 0.2, TAU - 0.2); c.stroke();
    blush(c, 22.5, 29); blush(c, 41.5, 29);
    c.beginPath(); c.moveTo(29, 28.5); c.quadraticCurveTo(32.5, 30, 36, 28); c.quadraticCurveTo(34, 33, 31.5, 32); c.closePath(); c.fillStyle = HEX.CRIMSON; c.fill(); c.strokeStyle = OUT; c.lineWidth = 1.4; c.stroke();
    // circlet
    glowDot(c, 31, 8, 9, rgba(HEX.EMBER_L, 0.7));
    solid(c, (k) => { k.arc(31, 7, 6.5, 0.1, Math.PI - 0.1); k.quadraticCurveTo(31, 11.5, 31 + Math.cos(0.1) * 6.5, 7 + Math.sin(0.1) * 6.5); k.closePath(); }, 24, 5, 38, 14, HEX.WHITE, HEX.EMBER_L, HEX.EMBER, 1.6);
  }, 0.96);
  // Sable — Gloam Hunter: pointed hood, fur collar, sharp amber eyes, crossbow levelled across the body, quiver
  makeChar('hunter', (c) => {
    const [L, M, D] = [HEX.MOSS_L, HEX.MOSS_L, HEX.MOSS];
    foot(c, 32, 59, 16, 5);
    // quiver
    c.save(); c.translate(47, 30); c.rotate(0.45);
    for (const x of [-3, 0.5, 4]) poly(c, [[x - 2, -4], [x - 2.4, -12], [x, -15], [x + 2.4, -12], [x + 2, -4]], x === 0.5 ? HEX.R_LIGHT : HEX.EMBER, OUT, 1.4);
    solid(c, (k) => k.roundRect(-5, -6, 11, 22, 3), -5, -6, 6, 16, HEX.WOOD_L, HEX.WOOD, HEX.WOOD_D);
    c.restore();
    stream(c, 25, 34, 23, 7, HEX.EMBER_L, HEX.EMBER, HEX.EMBER_D);
    solid(c, (k) => { k.moveTo(23, 32); k.quadraticCurveTo(16, 44, 15 - STEP, 55); k.lineTo(24, 51); k.lineTo(40, 51); k.lineTo(49 - STEP, 55); k.quadraticCurveTo(48, 44, 41, 32); k.closePath(); }, 15, 32, 49, 55, M, D, HEX.MOSS_D);
    stride(c, 32, HEX.WOOD_L, HEX.WOOD, HEX.WOOD_D);
    solid(c, outline([[23, 50], [24, 33], [40, 33], [41, 50], [32, 53]]), 23, 33, 41, 53, HEX.EMBER_H, HEX.SAND, HEX.WOOD_L);
    c.fillStyle = HEX.WOOD_D; c.fillRect(24, 45, 16, 3.4); circle(c, 32, 46.6, 2.2, HEX.EMBER_L, OUT, 1.4);
    // hood
    solid(c, (k) => { k.moveTo(15, 31); k.bezierCurveTo(12, 14, 22, 6, 30, 0); k.quadraticCurveTo(38, -3, 41, 4); k.bezierCurveTo(50, 12, 51, 20, 49, 31); k.quadraticCurveTo(32, 37, 15, 31); k.closePath(); }, 14, -1, 50, 34, L, M, D);
    const opening = () => { c.beginPath(); c.moveTo(20.5, 29); c.bezierCurveTo(19, 14, 28, 12, 32, 9); c.bezierCurveTo(36, 12, 45, 14, 43.5, 29); c.quadraticCurveTo(32, 34, 20.5, 29); c.closePath(); };
    c.save(); opening();
    c.fillStyle = lin(c, 24, 14, 42, 34, [[0, HEX.EMBER_H], [0.4, HEX.SKIN], [1, HEX.SKIN_D]]); c.fill(); c.clip();
    c.fillStyle = HEX.MOSS_D; c.beginPath(); c.moveTo(18, 6); c.lineTo(46, 6); c.lineTo(46, 17); c.lineTo(32, 20); c.lineTo(18, 17); c.fill(); c.restore();
    opening(); c.strokeStyle = OUT; c.lineWidth = 1.6; c.stroke();
    bigEye(c, 27, 23, HEX.EMBER, 3.6, 3.8); bigEye(c, 37, 23, HEX.EMBER, 3.6, 3.8);
    c.strokeStyle = OUT; c.lineWidth = 2.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(22.5, 18.5); c.lineTo(30, 21); c.moveTo(41.5, 18.5); c.lineTo(34, 21); c.stroke();
    c.lineWidth = 1.6; c.beginPath(); c.moveTo(30, 30); c.quadraticCurveTo(33, 30.6, 36, 29); c.stroke();
    // fur collar
    for (const [x, y] of [[19, 33], [45, 33], [24, 35.5], [40, 35.5], [32, 36.5]]) solid(c, (k) => k.arc(x, y, 4.4, 0, TAU), x - 4, y - 4, x + 4, y + 4, HEX.WHITE, HEX.BONE, HEX.SAND, 1.6);
    // crossbow
    c.save(); c.translate(31, 45); c.rotate(-0.18 + STEP * 0.06);
    c.strokeStyle = HEX.WHITE; c.lineWidth = 1.4; c.beginPath(); c.moveTo(15, -11); c.lineTo(8, 0); c.lineTo(15, 11); c.stroke();
    solid(c, (k) => k.roundRect(-15, -3, 32, 6, 2), -15, -3, 17, 3, HEX.WOOD_L, HEX.WOOD, HEX.WOOD_D);
    solid(c, (k) => { k.moveTo(14, -14); k.quadraticCurveTo(24, 0, 14, 14); k.lineTo(12, 11); k.quadraticCurveTo(17, 0, 12, -11); k.closePath(); }, 12, -14, 21, 14, HEX.WHITE, HEX.SLATE_H, HEX.SLATE_L);
    poly(c, [[17, -2.6], [27, 0], [17, 2.6]], HEX.EMBER_L, OUT, 1.4);
    circle(c, -8, 1, 3.2, HEX.SKIN, OUT, 1.6); circle(c, 4, 2.4, 3.2, HEX.SKIN, OUT, 1.6);
    c.restore();
  }, 0.94);
  // Orin — Hearthkeeper: broad, fur-collared, kindly bearded face, pole lantern and an iron-and-ember shield
  makeChar('hearthkeeper', (c) => {
    foot(c, 32, 59, 21, 5);
    stride(c, 32, HEX.WOOD_L, HEX.WOOD, HEX.WOOD_D, 8);
    // stocky coat
    solid(c, (k) => { k.moveTo(20, 31); k.lineTo(44, 31); k.quadraticCurveTo(54, 40, 51, 54); k.lineTo(13, 54); k.quadraticCurveTo(10, 40, 20, 31); k.closePath(); }, 11, 31, 53, 54, HEX.EMBER_L, HEX.R_BRONZE, HEX.R_GOLD_D);
    poly(c, [[27, 34], [37, 34], [39, 55], [25, 55]], HEX.EMBER_H, OUT, 1.4);
    c.fillStyle = HEX.WOOD_D; c.fillRect(13.5, 46, 37, 4); c.fillStyle = HEX.EMBER_L; c.fillRect(29, 45, 6, 6); c.strokeStyle = OUT; c.lineWidth = 1.4; c.strokeRect(29, 45, 6, 6);
    // pole and great lantern
    c.strokeStyle = OUT; c.lineWidth = 2.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(7.6, 58); c.lineTo(7.6, 20); c.moveTo(11.4, 58); c.lineTo(11.4, 20); c.stroke();
    c.fillStyle = HEX.WOOD_L; c.fillRect(8, 20, 3, 38);
    glowDot(c, 10, 12, 19, rgba(HEX.EMBER, 0.95));
    solid(c, (k) => k.roundRect(3, 4, 14, 17, 3), 3, 4, 17, 21, HEX.WHITE, HEX.EMBER_L, HEX.EMBER_D);
    poly(c, [[10, 6], [13.6, 13], [10, 18], [6.4, 13]], HEX.WHITE);
    solid(c, outline([[1.5, 6], [6, 0.5], [14, 0.5], [18.5, 6]]), 1, 0, 19, 6, HEX.WOOD_L, HEX.WOOD, HEX.WOOD_D);
    sleeve(c, 18, 38, 13, 38 + STEP * 0.5, HEX.EMBER_L, HEX.R_BRONZE, HEX.R_GOLD_D);
    // fur collar
    for (const [x, y] of [[18, 34], [46, 34], [23, 36], [41, 36]]) solid(c, (k) => k.arc(x, y, 5, 0, TAU), x - 5, y - 5, x + 5, y + 5, HEX.WHITE, HEX.BONE, HEX.SAND);
    face(c, 32, 19, 14);
    // beard
    solid(c, (k) => { k.moveTo(18, 18); k.quadraticCurveTo(13, 36, 22, 41); k.lineTo(26, 40); k.lineTo(32, 48); k.lineTo(38, 40); k.lineTo(42, 41); k.quadraticCurveTo(51, 36, 46, 18); k.quadraticCurveTo(43, 27, 37, 26); k.quadraticCurveTo(32, 23, 27, 26); k.quadraticCurveTo(21, 27, 18, 18); k.closePath(); }, 15, 18, 49, 48, HEX.WHITE, HEX.BONE, HEX.SAND);
    c.strokeStyle = HEX.SAND; c.lineWidth = 1.6; c.beginPath(); c.moveTo(25, 32); c.quadraticCurveTo(24, 36, 26, 38); c.moveTo(32, 34); c.lineTo(32, 43); c.moveTo(39, 32); c.quadraticCurveTo(40, 36, 38, 38); c.stroke();
    smile(c, 32, 27.6, 3.2);
    // swept hair, heavy brows
    solid(c, (k) => { k.moveTo(17, 19); k.bezierCurveTo(11, -1, 53, -1, 47, 19); k.quadraticCurveTo(44, 11, 36, 10); k.quadraticCurveTo(25, 13, 17, 19); k.closePath(); }, 15, 3, 49, 19, HEX.WHITE, HEX.BONE, HEX.SAND);
    c.strokeStyle = HEX.WOOD; c.lineWidth = 2.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(22.5, 15); c.quadraticCurveTo(26, 12.5, 29.5, 15); c.moveTo(41.5, 15); c.quadraticCurveTo(38, 12.5, 34.5, 15); c.stroke();
    bigEye(c, 26.5, 19.5, HEX.R_GOLD_D, 3, 3.7); bigEye(c, 37.5, 19.5, HEX.R_GOLD_D, 3, 3.7);
    ellipse(c, 32, 24, 3.4, 2.6, HEX.SKIN_D, OUT, 1.4);
    // shield
    c.save(); c.translate(50, 43 + STEP);
    glowDot(c, 0, 0, 17, rgba(HEX.EMBER, 0.6));
    solid(c, (k) => k.arc(0, 0, 12, 0, TAU), -12, -12, 12, 12, HEX.WHITE, HEX.SLATE_H, HEX.SLATE);
    circle(c, 0, 0, 7.6, HEX.SLATE_D, OUT, 1.4);
    glowDot(c, 0, 0, 8, HEX.EMBER); poly(c, [[0, -5.5], [3.4, 0.5], [0, 4.6], [-3.4, 0.5]], HEX.EMBER_H);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.5; circle(c, Math.cos(a) * 9.6, Math.sin(a) * 9.6, 1, HEX.WHITE); }
    c.restore();
  }, 0.94);
}

// ---------- enemies ----------
function drawEnemies() {
  // Gloomling — horned scrap of the dark: glaring eyes, a toothed maw that gapes as it leaps, grabbing hands
  for (const f of [0, 1, 2, 3]) make('gloomling' + f, 40, 40, (c) => {
    foot(c, 20, 36, 14, 4);
    const gape = [0, 0.5, 1, 0.5][f], sw = [-2, 0, 2, 0][f];
    c.save(); c.translate(20, 37); c.scale([1.04, 0.92, 0.8, 0.92][f], [0.84, 0.95, 1.02, 0.95][f]); c.translate(-20, -37);
    for (const [x, y, dir] of [[5, 24 - gape * 5, -1], [35, 22 + gape * 4, 1]]) {
      solid(c, outline([[x - dir * 5, y - 2], [x + dir, y - 5], [x + dir * 3.4, y - 1], [x + dir * 1.4, y + 1], [x + dir * 2.6, y + 4], [x - dir * 4, y + 4]]), x - 4, y - 5, x + 4, y + 5, HEX.GLOOM_L, HEX.GLOOM, HEX.GLOOM_D, 1.5);
    }
    solid(c, (k) => {
      k.moveTo(7, 30); k.bezierCurveTo(4, 18, 6, 12, 10, 10); k.lineTo(8, 2); k.quadraticCurveTo(13, 3, 16, 7);
      k.quadraticCurveTo(20, 5, 24, 7); k.quadraticCurveTo(28, 3, 32, 2); k.lineTo(30, 10); k.bezierCurveTo(35, 13, 36, 20, 33, 30);
      k.lineTo(31 + sw, 37); k.lineTo(26, 32); k.lineTo(21 + sw, 38); k.lineTo(17, 32); k.lineTo(11 + sw, 37); k.closePath();
    }, 6, 3, 34, 37, HEX.GLOOM_L, HEX.GLOOM, HEX.GLOOM_D);
    glare(c, 14, 16, 3.4, -1, HEX.HGLARE); glare(c, 26, 16, 3.4, 1, HEX.HGLARE);
    ellipse(c, 11.5, 11.5, 2.6, 1.6, HEX.WHITE);
    const m = 2.5 + gape * 3.5;
    c.beginPath(); c.ellipse(20, 24.5, 6.4, m, 0, 0, TAU); c.fillStyle = HEX.INK; c.fill();
    ellipse(c, 20, 24.5 + m * 0.5, 3.6, m * 0.4, HEX.HEYE);
    for (const x of [15.6, 18.6, 21.4, 24.4]) poly(c, [[x - 1.3, 24 - m * 0.72], [x + 1.3, 24 - m * 0.72], [x, 26 - m * 0.3]], HEX.WHITE);
    c.restore();
  });
  // Dusk Moth — false eyes on the wings, a furred collar, four beats to a flap
  for (const f of [0, 1, 2, 3]) make('moth' + f, 40, 40, (c) => {
    foot(c, 20, 36, 10 * SHADOW.floatWidth, 3 * SHADOW.floatWidth, SHADOW.floatAlpha);
    c.save(); c.translate(20, 20);
    const wy = [1, 0.62, 0.3, 0.62][f];
    for (const s of [-1, 1]) {
      c.save(); c.scale(s, wy);
      solid(c, (k) => { k.moveTo(1, 3); k.quadraticCurveTo(9, 5, 14, 9); k.lineTo(10, 10); k.lineTo(11, 16); k.quadraticCurveTo(3, 14, 1, 6); k.closePath(); }, 1, 3, 14, 16, HEX.ROSE, HEX.ROSE, HEX.ROSE_D, 1.6);
      solid(c, (k) => { k.moveTo(1, -3); k.quadraticCurveTo(8, -18, 18.5, -17); k.lineTo(16, -11); k.lineTo(18.5, -5); k.quadraticCurveTo(14, 5, 1, 4); k.closePath(); }, 1, -17, 18, 4, HEX.ROSE_L, HEX.ROSE, HEX.ROSE_D);
      if (s < 0) ellipse(c, 14.5, -14, 2.4, 1.4, HEX.WHITE);
      circle(c, 11, -8, 3.6, HEX.ROSE_D); circle(c, 11, -8, 2.5, HEX.HGLARE); circle(c, 11, -8, 1.2, HEX.INK);
      c.restore();
    }
    c.strokeStyle = HEX.ROSE_L; c.lineWidth = 1.4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-2, -8); c.quadraticCurveTo(-4, -14, -8, -15); c.moveTo(2, -8); c.quadraticCurveTo(4, -14, 8, -15); c.stroke();
    solid(c, (k) => k.ellipse(0, 4, 3.6, 9, 0, 0, TAU), -4, -5, 4, 13, HEX.ROSE_L, HEX.ROSE, HEX.ROSE_D);
    ellipse(c, 0, -2, 5.4, 3, HEX.ROSE_L, OUT, 1.4);
    circle(c, 0, -6, 4.4, HEX.ROSE_D, OUT, 1.6);
    eye(c, -2, -6.4, 1.6, HEX.HEYE); eye(c, 2, -6.4, 1.6, HEX.HEYE);
    c.restore();
  });
  // Husk — a walking cairn: slab shoulders, stone fists that swing against the stride, a furnace in the chest
  for (const f of [0, 1, 2, 3]) make('husk' + f, 60, 60, (c) => {
    foot(c, 30, 55, 22, 6);
    const st = [-1, 0, 1, 0][f], up = f % 2 ? 1.5 : 0;
    for (const s of [-1, 1]) {
      const lift = Math.max(0, s * st) * 5;
      solid(c, (k) => k.roundRect(30 + s * 9 - 6, 43 - lift, 12, 13, 3), 20, 42, 42, 57, HEX.HULK, HEX.HULK_D, HEX.HULK_D);
    }
    solid(c, outline([[9, 26 - up], [15, 15 - up], [30, 10 - up], [45, 15 - up], [51, 26 - up], [45, 42], [37, 49], [23, 49], [15, 42]]), 9, 10, 51, 49, HEX.HULK_L, HEX.HULK, HEX.HULK_D);
    poly(c, [[14, 23 - up], [18, 17 - up], [23, 16 - up], [18, 24 - up]], rgba(HEX.WHITE, 0.55));
    // slab seams, then the furnace behind them
    c.strokeStyle = HEX.HULK_D; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(15, 24 - up); c.lineTo(23, 27); c.lineTo(20, 40); c.moveTo(45, 24 - up); c.lineTo(37, 27); c.lineTo(40, 40); c.stroke();
    glowDot(c, 30, 35, 13, rgba(HEX.HFIRE, 0.7));
    poly(c, [[30, 27], [35, 33], [33, 41], [27, 42], [25, 33]], HEX.HFIRE_B, OUT, 1.6);
    poly(c, [[30, 31], [32.6, 34.6], [31, 39], [28, 38], [27.6, 34]], HEX.HFIRE_H);
    // head sunk between the shoulders
    solid(c, outline([[21, 20 - up], [23, 9 - up], [30, 6 - up], [37, 9 - up], [39, 20 - up], [30, 24 - up]]), 21, 6, 39, 24, HEX.HULK_L, HEX.HULK, HEX.HULK_D);
    c.fillStyle = HEX.INK; c.beginPath(); c.roundRect(23.5, 13 - up, 13, 5, 2); c.fill();
    eye(c, 27, 15.5 - up, 1.8, HEX.HFIRE); eye(c, 33, 15.5 - up, 1.8, HEX.HFIRE);
    for (const s of [-1, 1]) {
      const y = 25 - up, sw = -s * st * 5;
      solid(c, (k) => k.roundRect(30 + s * 22 - 5, y, 10, 15 + sw * 0.5, 4), 3, 24, 57, 46, HEX.HULK_L, HEX.HULK, HEX.HULK_D);
      solid(c, (k) => k.roundRect(30 + s * 22 - 6.5, y + 12 + sw, 13, 12, 4), 30 + s * 22 - 7, y + 11, 30 + s * 22 + 7, y + 25, HEX.HULK_L, HEX.HULK, HEX.HULK_D);
    }
  });
  // Wraith — deep hood, burning gaze, hands out for you, rags that stream behind it
  for (const f of [0, 1, 2, 3]) make('wraith' + f, 48, 52, (c) => {
    foot(c, 24, 49, 12 * SHADOW.floatWidth, 4 * SHADOW.floatWidth, SHADOW.floatAlpha);
    c.save(); c.translate(24, 0);
    const w = [-3, 0, 3, 0][f], u = [0, -2, 0, 2][f];
    solid(c, (k) => {
      k.moveTo(-13, 20); k.quadraticCurveTo(-15, 7, 1, 1); k.quadraticCurveTo(14, 6, 13, 20);
      k.quadraticCurveTo(13, 30, 15 + w * 0.5, 39); k.lineTo(9 + w * 0.5, 35); k.lineTo(6 + w, 46); k.lineTo(1 + w * 0.6, 38);
      k.lineTo(-4 + w * 1.3, 50); k.lineTo(-6 + w * 0.4, 37); k.lineTo(-13 + w, 42); k.quadraticCurveTo(-12, 30, -13, 20); k.closePath();
    }, -14, 1, 14, 48, HEX.SPIRIT_L, HEX.SPIRIT, HEX.SPIRIT_D);
    ellipse(c, 0, 16, 8.6, 8.6, HEX.INK);
    ellipse(c, -6, 6.5, 3, 1.5, HEX.WHITE);
    glare(c, -4, 16, 3, -1, HEX.HGLARE); glare(c, 4, 16, 3, 1, HEX.HGLARE);
    for (const s of [-1, 1]) {
      const y = 28 + s * u;
      solid(c, outline([[s * 9, y - 4], [s * 17, y - 3], [s * 22, y - 7], [s * 20, y - 1], [s * 23, y + 1], [s * 18, y + 2], [s * 19, y + 6], [s * 14, y + 3], [s * 8, y + 4]]), s < 0 ? -22 : 8, y - 7, s < 0 ? -8 : 22, y + 6, HEX.SPIRIT_L, HEX.SPIRIT, HEX.SPIRIT_D, 1.6);
    }
    c.restore();
  });
  // Bloater — a stretched sac with its brood already looking out
  const bloater = (c, inf) => {
    foot(c, 24, 44, 14, 4);
    const k0 = inf ? 1 : 0;
    for (const x of [13, 24, 35]) solid(c, (k) => k.ellipse(x, 42, 4.4, 3, 0, 0, TAU), x - 4, 39, x + 4, 45, HEX.BOG, HEX.BOG_D, HEX.BOG_D, 1.6);
    solid(c, (k) => {
      k.moveTo(2 + k0 * 2, 37); k.bezierCurveTo(1 + k0 * 2, 30, 8, 28, 17, 29); // small lobe
      k.bezierCurveTo(16, 14 - k0 * 5, 24, 8 - k0 * 5, 33, 9 - k0 * 5); // big lobe
      k.bezierCurveTo(45 - k0 * 3, 12 - k0 * 4, 47 - k0 * 4, 27, 43 - k0 * 3, 36); k.bezierCurveTo(38, 44, 8, 44, 2 + k0 * 2, 37); k.closePath();
    }, 3, 8, 46, 42, HEX.BOG_L, HEX.BOG, HEX.BOG_D);
    for (const [x, y, r, e] of [[29, 20 - k0 * 5, 6.4, 1.3], [36, 32 - k0 * 2, 4.8, 1], [12, 35 - k0 * 0.5, 4.2, 1]]) {
      circle(c, x, y, r, HEX.BOG_D, OUT, 1.6);
      eye(c, x - r * 0.35, y, 1.4 * e, HEX.HEYE); eye(c, x + r * 0.4, y, 1.4 * e, HEX.HEYE);
    }
    ellipse(c, 23, 15 - k0 * 4, 3.4, 2.2, HEX.WHITE);
  };
  make('splitter0', 48, 48, (c) => bloater(c, 0));
  make('splitter1', 48, 48, (c) => bloater(c, 5));
  // Broodling — the Matron's young: all legs and fangs
  for (const f of [0, 1]) make('broodling' + f, 28, 28, (c) => {
    foot(c, 14, 25, 8, 2.5);
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (const [col, lw] of [[OUT, 4], [HEX.BOG_L, 1.4]]) {
      c.strokeStyle = col; c.lineWidth = lw; c.beginPath();
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
        const k = (i + f + (s > 0 ? 1 : 0)) % 2 ? 1.6 : -1.6;
        c.moveTo(14 + s * 5, 13 + i * 3); c.lineTo(14 + s * 10.5, 7 + i * 5 + k); c.lineTo(14 + s * 11.5, 14 + i * 5 + k * 0.5);
      }
      c.stroke();
    }
    solid(c, (k) => k.arc(14, 13.5, 8, 0, TAU), 6, 5.5, 22, 21.5, HEX.WHITE, HEX.BOG_L, HEX.BOG, 1.5);
    for (const s of [-1, 1]) {
      poly(c, [[14 + s * 4.5, 17], [14 + s * 1.2, 17.5], [14 + s * 2.4, 22 + f]], HEX.BONE, OUT, 1.2);
      poly(c, [[14 + s * 6, 10.5], [14 + s * 0.8, 13.5], [14 + s * 2, 15.6], [14 + s * 5.4, 14.6]], HEX.HEYE, OUT, 1.2);
    }
  });
  // Ram Beetle (charger) — forked ram, armour plates, legs that scurry
  for (const f of [0, 1]) make('beetle' + f, 52, 48, (c) => {
    foot(c, 26, 43, 19, 5);
    c.strokeStyle = OUT; c.lineWidth = 4; c.lineCap = 'round'; c.lineJoin = 'round';
    for (const [col, lw] of [[OUT, 4], [HEX.ROSE, 1.6]]) {
      c.strokeStyle = col; c.lineWidth = lw;
      for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
        const k = (i + f + (s > 0 ? 1 : 0)) % 2 ? 3 : -2;
        c.beginPath(); c.moveTo(26 + s * 10, 24 + i * 6); c.lineTo(26 + s * 19, 22 + i * 7 + k); c.lineTo(26 + s * 22, 28 + i * 6 + k); c.stroke();
      }
    }
    solid(c, (k) => k.ellipse(26, 29, 15, 14.5, 0, 0, TAU), 13, 15, 37, 40, HEX.ROSE_L, HEX.ROSE, HEX.HEYE_D);
    ellipse(c, 17.5, 25.5, 3.4, 2, rgba(HEX.WHITE, 0.8));
    c.strokeStyle = OUT; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(26, 20); c.lineTo(26, 43); c.moveTo(13, 26); c.quadraticCurveTo(26, 32, 39, 26); c.moveTo(14, 35); c.quadraticCurveTo(26, 41, 38, 35); c.stroke();
    solid(c, (k) => k.roundRect(16, 13, 20, 11, 5), 16, 13, 36, 24, HEX.ROSE, HEX.ROSE, HEX.HEYE_D);
    solid(c, outline([[22, 16], [23, 8], [15, 1], [26, 4], [37, 1], [29, 8], [30, 16]]), 15, 1, 37, 16, HEX.WHITE, HEX.BONE, HEX.BONE);
    glare(c, 20, 18.5, 2.6, -1, HEX.HGLARE); glare(c, 32, 18.5, 2.6, 1, HEX.HGLARE);
  });
  // Spitter — bloated toad that lobs venom orbs
  for (const f of [0, 1]) make('spitter' + f, 46, 44, (c) => {
    foot(c, 23, 40, 17, 4);
    const y = f ? -1 : 1, [L, M, D] = [HEX.SPIRIT_L, HEX.SPIRIT, HEX.SPIRIT_D];
    for (const s of [-1, 1]) {
      // folded hind leg, splayed front foot
      solid(c, (k) => k.ellipse(23 + s * 15, 31, 6, 7.5, s * 0.4, 0, TAU), 23 + s * 15 - 7, 23, 23 + s * 15 + 7, 39, M, M, D);
      solid(c, outline([[23 + s * 9, 33], [23 + s * 20, 40], [23 + s * 15, 39], [23 + s * 13, 42], [23 + s * 10, 39], [23 + s * 6, 41]]), 23 + s * 13 - 7, 33, 23 + s * 13 + 7, 42, L, M, D, 1.5);
    }
    solid(c, (k) => { k.moveTo(8, 27 + y); k.bezierCurveTo(8, 18 + y, 14, 16 + y, 23, 16 + y); k.bezierCurveTo(32, 16 + y, 38, 18 + y, 38, 27 + y); k.bezierCurveTo(38, 36, 32, 39, 23, 39); k.bezierCurveTo(14, 39, 8, 36, 8, 27 + y); k.closePath(); }, 6, 12, 40, 39, L, M, D);
    for (const [x, dy, r] of [[19, 20, 1.6], [27, 19.6, 1.8], [23, 21.5, 1.2]]) circle(c, x, dy + y, r, HEX.HGLARE);
    // throat sac swells before it spits
    if (f) {
      solid(c, (k) => k.ellipse(23, 32, 11, 7.5, 0, 0, TAU), 12, 25, 34, 39, HEX.WHITE, HEX.SPIRIT_L, HEX.SPIRIT, 1.6);
      ellipse(c, 23, 26, 8.5, 4, HEX.ROSE_D, OUT, 1.6); circle(c, 23, 26, 2.8, HEX.HGLARE);
    } else {
      solid(c, (k) => k.ellipse(23, 33, 9, 4.6, 0, 0, TAU), 14, 28, 32, 38, HEX.WHITE, HEX.SPIRIT_L, HEX.SPIRIT, 1.4);
      c.strokeStyle = OUT; c.lineWidth = 2.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(9.5, 25); c.quadraticCurveTo(23, 31, 36.5, 25); c.stroke();
      for (const s of [-1, 1]) poly(c, [[23 + s * 8.5, 26.5], [23 + s * 5, 27.5], [23 + s * 7, 31.5]], HEX.WHITE, OUT, 1.2);
    }
    for (const s of [-1, 1]) {
      const x = 23 + s * 12.5;
      solid(c, (k) => k.arc(x, 11 + y, 6.4, 0, TAU), x - 6, 5 + y, x + 6, 17 + y, L, M, D);
      circle(c, x, 11.5 + y, 3.8, HEX.HGLARE, OUT, 1.4); c.fillStyle = HEX.INK; c.fillRect(x - 3, 10.8 + y, 6, 1.6);
      poly(c, [[x - 6, 7.5 + y + (s < 0 ? -1.5 : 3)], [x + 6, 7.5 + y + (s < 0 ? 3 : -1.5)], [x + 5, 6 + y], [x, 4.4 + y], [x - 5, 6 + y]], D);
    }
  });
  // Sentinel — floating spiked eye (late-game elite fodder)
  for (const f of [0, 1]) make('sentinel' + f, 64, 64, (c) => {
    foot(c, 32, 60, 14 * SHADOW.floatWidth, 4 * SHADOW.floatWidth, SHADOW.floatAlpha);
    c.save(); c.translate(32, 29);
    // eight hooked horns, turning
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + (f ? 0.3 : 0), len = i % 2 ? 23 : 28;
      const p = (t, r) => [Math.cos(a + t) * r, Math.sin(a + t) * r];
      const pts = [p(-0.3, 14), p(0.02, len * 0.72), p(0.2, len), p(0.32, 14)], xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
      solid(c, outline(pts), Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), HEX.WHITE, HEX.SHROUD, HEX.SHROUD_D);
    }
    solid(c, (k) => k.arc(0, 0, 18, 0, TAU), -18, -18, 18, 18, HEX.RIM, HEX.SHROUD, HEX.SHROUD_D);
    // the eye between two armoured lids
    const o = f ? 7 : 11;
    c.beginPath(); c.moveTo(-15.5, 1); c.quadraticCurveTo(0, -o * 1.9, 15.5, 1); c.quadraticCurveTo(0, o * 1.9, -15.5, 1); c.closePath();
    c.fillStyle = radial(c, -4, -5, 18, [[0, HEX.WHITE], [1, HEX.GLOOM_L]]); c.fill();
    c.save(); c.clip();
    glowDot(c, 0, 0, 14, rgba(HEX.HEYE, 0.8));
    circle(c, 0, 0, 8.4, radial(c, 0, 0, 9, [[0, HEX.HFIRE_H], [0.5, HEX.HEYE], [1, HEX.HEYE_D]]), OUT, 1.4);
    ellipse(c, 0, 0, 2.6, 7, HEX.INK); circle(c, -3.4, -3.4, 2, HEX.WHITE);
    c.restore();
    c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
    for (const [x, y] of [[-11, -10.5], [0, -14.5], [11, -10.5], [-9, 12], [9, 12]]) circle(c, x, y, 1.3, HEX.WHITE, OUT, 1.2);
    c.restore();
  });
  // ---- Bosses ----
  drawBosses(make, { HEX, rgba, OUT, TAU, lin, radial, circle, ellipse, poly, shadow, glowDot, solid, outline, glare });

  // Cinder Imp — squat ember-bodied imp with a flame tuft (Ashfields)
  for (const f of [0, 1]) make('imp' + f, 40, 42, (c) => {
    foot(c, 20, 38, 11, 3.5);
    c.save(); c.translate(0, f ? -1 : 0);
    // hair of fire
    glowDot(c, 20, 10, 14, rgba(HEX.HFIRE, 0.6));
    const w = f ? 2 : -2;
    solid(c, (k) => { k.moveTo(10, 18); k.quadraticCurveTo(8 + w, 10, 13 + w, 5); k.quadraticCurveTo(14, 9, 17, 9); k.quadraticCurveTo(16 - w, 4, 21 - w, 1.5); k.quadraticCurveTo(22, 6, 25, 8.5); k.quadraticCurveTo(27, 6, 28 + w, 5); k.quadraticCurveTo(32, 11, 30, 18); k.closePath(); }, 9, 1, 31, 18, HEX.HFIRE_H, HEX.HFIRE, HEX.HFIRE_B, 1.5);
    poly(c, [[15, 17], [16, 11], [19, 13], [21 - w * 0.5, 7], [24, 13], [26, 12], [26, 17]], HEX.HFIRE_H);
    // legs, arms thrown up in turn
    for (const s of [-1, 1]) {
      const up = (f ? s : -s) > 0;
      poly(c, [[20 + s * 2, 32], [20 + s * 9, 32], [20 + s * 9, 37 - (up ? 2 : 0)], [20 + s * 11, 39 - (up ? 2 : 0)], [20 + s * 3, 39 - (up ? 2 : 0)]], HEX.HFIRE_B, OUT, 1.5);
      const hx = 20 + s * 15.5, hy = up ? 17 : 31;
      c.lineCap = 'round'; c.strokeStyle = OUT; c.lineWidth = 8; c.beginPath(); c.moveTo(20 + s * 9, 26); c.lineTo(hx, hy); c.stroke();
      c.strokeStyle = HEX.HFIRE; c.lineWidth = 4; c.stroke();
      for (const k of [-3, 0, 3]) poly(c, [[hx + k - 1.4, hy], [hx + k + 1.4, hy], [hx + k * 1.3, hy + (up ? -5 : 5)]], HEX.BONE, OUT, 1.2);
    }
    // horns
    for (const s of [-1, 1]) solid(c, (k) => { k.moveTo(20 + s * 6, 16); k.quadraticCurveTo(20 + s * 15, 14, 20 + s * 13, 6); k.quadraticCurveTo(20 + s * 19, 15, 20 + s * 10, 21); k.closePath(); }, 20 + s * 11 - 5, 6, 20 + s * 11 + 5, 21, HEX.WHITE, HEX.BONE, HEX.SAND, 1.5);
    solid(c, (k) => { k.moveTo(9, 23); k.bezierCurveTo(9, 12, 31, 12, 31, 23); k.bezierCurveTo(31, 33, 27, 36, 20, 36); k.bezierCurveTo(13, 36, 9, 33, 9, 23); k.closePath(); }, 9, 14, 31, 36, HEX.HFIRE_H, HEX.HFIRE, HEX.HFIRE_B);
    glare(c, 15.5, 22, 3.6, -1, HEX.HGLARE); glare(c, 24.5, 22, 3.6, 1, HEX.HGLARE);
    // a grin with a furnace behind it
    c.beginPath(); c.moveTo(12, 26.5); c.quadraticCurveTo(20, 30, 28, 26.5); c.quadraticCurveTo(26, 34, 20, 34); c.quadraticCurveTo(14, 34, 12, 26.5); c.closePath();
    c.fillStyle = HEX.HFIRE_D; c.fill(); c.strokeStyle = OUT; c.lineWidth = 1.4; c.stroke();
    for (const x of [15, 18.4, 21.8, 25]) poly(c, [[x - 1.6, 28], [x + 1.6, 28], [x, 31.6]], HEX.WHITE);
    c.restore();
  });
  // Frost Wisp — drifting pale flame of ice with orbiting crystal shards (Rimewood)
  for (const f of [0, 1]) make('frostwisp' + f, 44, 48, (c) => {
    foot(c, 22, 44, 9 * SHADOW.floatWidth, 3 * SHADOW.floatWidth, SHADOW.floatAlpha);
    glowDot(c, 22, 20, 21, rgba(HEX.FROST, 0.5));
    // shards in orbit, behind the flame
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + f * 0.7 + 0.5, x = 22 + Math.cos(a) * 17, y = 25 + Math.sin(a) * 11;
      solid(c, outline([[x, y - 6], [x + 3.4, y], [x, y + 6], [x - 3.4, y]]), x - 3, y - 6, x + 3, y + 6, HEX.WHITE, HEX.FROST_L, HEX.FROST_D, 1.5);
    }
    const w = f ? 3 : -3;
    // cold flame, tail curling away under it
    solid(c, (k) => {
      k.moveTo(22 + w * 0.5, 2); k.bezierCurveTo(24, 8, 37, 12, 35, 24); k.bezierCurveTo(34, 33, 26, 32, 27 + w, 43); k.bezierCurveTo(19 + w, 40, 20, 36, 18, 34);
      k.bezierCurveTo(9, 32, 7, 24, 10, 17); k.quadraticCurveTo(12, 19, 14, 18); k.bezierCurveTo(13, 11, 21, 9, 22 + w * 0.5, 2); k.closePath();
    }, 8, 2, 36, 43, HEX.WHITE, HEX.FROST_L, HEX.FROST);
    // skull of ice
    solid(c, (k) => { k.moveTo(14, 21); k.quadraticCurveTo(15, 13, 22, 13); k.quadraticCurveTo(30, 13, 31, 21); k.lineTo(28, 28); k.lineTo(25, 33); k.lineTo(20, 33); k.lineTo(17, 28); k.closePath(); }, 14, 13, 31, 33, HEX.WHITE, HEX.FROST_H, HEX.FROST, 1.6);
    for (const s of [-1, 1]) { poly(c, [[22.5 + s * 7, 18.5], [22.5 + s * 1.6, 21.5], [22.5 + s * 2.6, 25], [22.5 + s * 6.4, 24]], HEX.INK); circle(c, 22.5 + s * 4.2, 22.4, 1.5, HEX.HEYE); }
    c.strokeStyle = OUT; c.lineWidth = 1.2; c.beginPath(); c.moveTo(20, 30); c.lineTo(20, 33); c.moveTo(22.5, 30); c.lineTo(22.5, 33); c.moveTo(25, 30); c.lineTo(25, 33); c.stroke();
  });
  // Mire Lurker — bog creature: mossy hump with lantern-eyes (Drowned Marsh). Frame 0 surfaced, frame 1 mid-sink
  for (const f of [0, 1]) make('lurker' + f, 48, 40, (c) => {
    c.fillStyle = rgba(HEX.MOSS_D, 0.5); c.beginPath(); c.ellipse(24, 33, 21, 5.5, 0, 0, TAU); c.fill();
    c.strokeStyle = rgba(HEX.SPIRIT_L, 0.45); c.lineWidth = 1.5; c.beginPath(); c.ellipse(24, 33, 22, 6, 0, 0, TAU); c.stroke();
    const [L, M, D] = [HEX.BOG_L, HEX.BOG, HEX.BOG_D], top = f ? 19 : 7;
    c.save(); c.beginPath(); c.rect(0, 0, 48, 34); c.clip();
    // spines down the back
    for (const [x, dy] of [[15, 5], [24, 0], [33, 5]]) poly(c, [[x - 4, top + dy + 8], [x, top + dy - 5], [x + 4, top + dy + 8]], HEX.MOSS, OUT, 1.6);
    // webbed ears
    for (const s of [-1, 1]) solid(c, outline([[24 + s * 12, top + 6], [24 + s * 22, top + 3], [24 + s * 20, top + 8], [24 + s * 22.5, top + 12], [24 + s * 13, top + 15]]), 24 + s * 17 - 6, top + 3, 24 + s * 17 + 6, top + 15, L, M, D, 1.6);
    solid(c, (k) => { k.moveTo(9, 38); k.bezierCurveTo(8, top + 4, 15, top, 24, top); k.bezierCurveTo(33, top, 40, top + 4, 39, 38); k.closePath(); }, 9, top, 39, 38, L, M, D);
    // weed draped over it
    c.strokeStyle = HEX.MOSS; c.lineWidth = 2.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(33, top + 4); c.quadraticCurveTo(37, top + 9, 36, top + 13); c.stroke();
    for (const s of [-1, 1]) glare(c, 24 + s * 7, top + (f ? 9 : 8), f ? 3.6 : 4.4, s, HEX.HGLARE);
    // jaws break the surface, then close as it goes under
    if (!f) {
      c.beginPath(); c.moveTo(12, 22); c.quadraticCurveTo(24, 17, 36, 22); c.lineTo(35, 36); c.lineTo(13, 36); c.closePath(); c.fillStyle = HEX.ROSE_D; c.fill(); c.strokeStyle = OUT; c.lineWidth = 2.5; c.stroke();
      for (const [x, h] of [[14.6, 6], [19.3, 8], [24, 5], [28.7, 8], [33.4, 6]]) poly(c, [[x - 2.4, 20.6], [x + 2.4, 20.6], [x, 20.6 + h]], HEX.WHITE, OUT, 1.2);
      for (const x of [14.5, 24, 33.5]) poly(c, [[x - 2.6, 35], [x + 2.6, 35], [x, 28.5]], HEX.WHITE, OUT, 1.2);
    }
    c.restore();
    c.strokeStyle = HEX.SPIRIT_L; c.lineWidth = 1.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(6, 34); c.quadraticCurveTo(14, 37, 22, 35.5); c.moveTo(28, 36); c.quadraticCurveTo(36, 36.5, 42, 34); c.stroke();
  });
  // Gloom Totem — frame 1 opens the casing and rings the crystal
  for (const f of [0, 1]) make('totem' + f, 40, 60, (c) => {
    shadow(c, 20, 54, 15, 4);
    const open = f ? 2 : 0;
    const casing = () => {
      c.beginPath();
      c.moveTo(20, 4);
      c.lineTo(32 + open, 20);
      c.lineTo(28 + open, 52);
      c.lineTo(12 - open, 52);
      c.lineTo(8 - open, 20);
      c.closePath();
    };
    fillSteep(c, casing, 8, 4, 34, 52, [[0, HEX.SHROUD], [0.5, HEX.WHITE], [1, HEX.SHROUD_D]]);
    casing(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
    poly(c, [[20, 12], [26 + open, 24], [20, 44], [14 - open, 24]], lin(c, 14, 12, 26, 44, [[0, HEX.GLOOM_L], [0.5, HEX.VOID], [1, HEX.GLOOM]]));
    if (f) {
      c.strokeStyle = rgba(HEX.VOID, 0.5); c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(20, 6); c.lineTo(32, 22); c.lineTo(26, 48); c.lineTo(14, 48); c.lineTo(8, 22); c.closePath(); c.stroke();
    }
    // carved face over the crystal, two broken horns
    for (const k of [-1, 1]) {
      solid(c, outline([[20 + k * 7, 13], [20 + k * (15 + open), 2 + open], [20 + k * (13 + open), 19]]), 20 + k * 11 - 5, 2, 20 + k * 11 + 5, 19, HEX.WHITE, HEX.SHROUD, HEX.SHROUD_D, 1.6);
      glare(c, 20 + k * 5, 24, 3.6, k, HEX.HGLARE);
    }
    c.beginPath(); c.roundRect(13, 34, 14, 7 + open, 2); c.fillStyle = HEX.INK; c.fill();
    for (const x of [15.4, 20, 24.6]) poly(c, [[x - 2, 34], [x + 2, 34], [x, 38.5]], HEX.WHITE);
    c.strokeStyle = OUT; c.lineWidth = 1.4; c.beginPath(); c.moveTo(12, 46); c.lineTo(28, 46); c.stroke();
  });
  // Glass Scarab — fast glassy desert beetle: iridescent turquoise/gold shell, wings and legs flicker
  for (const f of [0, 1]) make('scarab' + f, 40, 40, (c) => {
    foot(c, 20, 35, 11, 3);
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (const [col, lw] of [[OUT, 4], [HEX.BONE, 1.6]]) {
      c.strokeStyle = col; c.lineWidth = lw; c.beginPath();
      for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
        const k = (i + f + (s > 0 ? 1 : 0)) % 2 ? 2.5 : -2;
        c.moveTo(20 + s * 7, 19 + i * 5); c.lineTo(20 + s * 15, 15 + i * 7 + k); c.lineTo(20 + s * 17.5, 21 + i * 7 + k);
      }
      c.stroke();
    }
    // glass wings, blurred open and shut
    for (const s of [-1, 1]) {
      c.save(); c.translate(20 + s * 4, 17); c.rotate(s * (f ? -0.75 : -0.35));
      ellipse(c, 0, 8.5, 5, 11, rgba(HEX.SPIRIT_L, 0.75), OUT, 1.4);
      c.strokeStyle = HEX.WHITE; c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 15); c.stroke();
      c.restore();
    }
    // two shell halves
    for (const s of [-1, 1]) {
      c.save(); c.translate(20, 14); c.rotate(s * (f ? -0.12 : 0.06));
      solid(c, (k) => { k.moveTo(0, 0); k.bezierCurveTo(s * 15, -1, s * 14, 18, 0, 22); k.closePath(); }, Math.min(0, s * 11), 0, Math.max(0, s * 11), 21, HEX.WHITE, s < 0 ? HEX.SPIRIT_L : HEX.FROST, s < 0 ? HEX.FROST : HEX.GLOOM);
      c.restore();
    }
    solid(c, (k) => { k.moveTo(10, 16); k.quadraticCurveTo(10, 7, 20, 7); k.quadraticCurveTo(30, 7, 30, 16); k.quadraticCurveTo(20, 20, 10, 16); k.closePath(); }, 10, 7, 30, 18, HEX.WHITE, HEX.FROST, HEX.FROST_D);
    for (const s of [-1, 1]) {
      solid(c, (k) => { k.moveTo(20 + s * 3, 9); k.quadraticCurveTo(20 + s * 11, 8, 20 + s * 5, 1); k.quadraticCurveTo(20 + s * 7, 6, 20 + s * 1, 7); k.closePath(); }, 20 + s * 5 - 4, 1, 20 + s * 5 + 4, 9, HEX.WHITE, HEX.BONE, HEX.SAND, 1.4);
      glare(c, 20 + s * 4.6, 13, 2.8, s, HEX.HGLARE);
    }
  });
  // Candle Acolyte — hooded cultist wraith of a ruined cathedral, pale tattered robes, guttering candle
  for (const f of [0, 1]) make('acolyte' + f, 46, 50, (c) => {
    foot(c, 23, 46, 13, 3.5);
    const w = f ? 2.5 : -2.5, [L, M, D] = [HEX.WHITE, HEX.BONE, HEX.HULK];
    const flame = (x, y, h) => {
      glowDot(c, x, y - h * 0.4, h * 1.3, rgba(HEX.HFIRE, 0.6));
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x - h * 0.5, y - h * 0.4, x + w * 0.4, y - h); c.quadraticCurveTo(x + h * 0.5, y - h * 0.4, x, y); c.closePath();
      c.fillStyle = HEX.HFIRE; c.fill(); c.strokeStyle = OUT; c.lineWidth = 1.2; c.stroke(); circle(c, x, y - h * 0.3, h * 0.17, HEX.WHITE);
    };
    // robe, trailing sleeve
    solid(c, outline([[14, 24], [32, 24], [36, 42], [31, 40], [28 + w * 0.5, 47], [23, 41], [18 + w * 0.5, 47], [14, 41], [9, 44]]), 9, 24, 36, 47, M, HEX.HULK_L, HEX.HULK_D);
    c.strokeStyle = HEX.HEYE_D; c.lineWidth = 4; c.beginPath(); c.moveTo(21, 26); c.lineTo(20 + w * 0.3, 40); c.stroke();
    // crown of candles melted onto the hood
    for (const [x, y] of [[14, 13], [23, 10], [32, 13]]) { c.beginPath(); c.roundRect(x - 2.5, y - 3, 5, 9, 1.5); c.fillStyle = HEX.BONE; c.fill(); c.strokeStyle = OUT; c.lineWidth = 1.5; c.stroke(); flame(x, y - 3, x === 23 ? 7 : 6); }
    solid(c, (k) => { k.moveTo(10, 27); k.bezierCurveTo(8, 14, 16, 11, 23, 11); k.bezierCurveTo(30, 11, 38, 14, 36, 27); k.lineTo(30, 30); k.lineTo(23, 28); k.lineTo(16, 30); k.closePath(); }, 9, 11, 37, 30, L, M, D);
    // wax running down
    c.strokeStyle = HEX.WHITE; c.lineWidth = 2.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(18, 14); c.lineTo(18, 17); c.moveTo(24, 13); c.lineTo(24, 15); c.stroke();
    ellipse(c, 23, 22.5, 8.4, 6.6, HEX.INK);
    glare(c, 19.4, 22.5, 3, -1, HEX.HGLARE); glare(c, 26.6, 22.5, 3, 1, HEX.HGLARE);
    // held candle
    const hy = 30 + w * 0.3;
    solid(c, outline([[28, 27], [38, hy - 2], [40, hy + 7], [28, 34]]), 28, 27, 40, 37, L, M, D, 1.6);
    c.beginPath(); c.roundRect(37, hy - 8, 5, 12, 1.5); c.fillStyle = HEX.BONE; c.fill(); c.strokeStyle = OUT; c.lineWidth = 1.5; c.stroke();
    flame(39.5, hy - 8, 8);
  });
  drawExtraEnemies();
  for (const n of Object.keys(frames)) if (/^(gloomling|moth|husk|wraith|splitter|broodling|beetle|spitter|sentinel|matron|colossus|herald|tyrant|imp|frostwisp|lurker|hollow|scarab|acolyte|stormkite|forge|totem)\d+$/.test(n)) rimFrame(n);
  // White flash variants
  for (const n of ['gloomling0', 'gloomling1', 'moth0', 'moth1', 'husk0', 'husk1', 'wraith0', 'wraith1',
    'splitter0', 'splitter1', 'broodling0', 'broodling1', 'beetle0', 'beetle1', 'spitter0', 'spitter1',
    'sentinel0', 'sentinel1', 'matron0', 'colossus0', 'tyrant0', 'totem0', 'totem1', 'herald0', 'hollow0',
    'imp0', 'imp1', 'frostwisp0', 'frostwisp1', 'lurker0', 'lurker1', 'scarab0', 'scarab1', 'acolyte0', 'acolyte1',
    'forge0', 'forge1', 'sunbearer0', 'sunbearer1', 'stormkite0', 'stormkite1']) makeWhite(n);
}

// ---------- decor ----------
// Background props sit back: desaturate + darken the finished sprite so pickups and enemies pop.
function dimFrame(name, target) {
  normFrame(name, target);
}
// One prop rule: solid pixels (skipping the ink outline) land on the same luminance, lightly desaturated.
// A single multiply misses that target once highlights clip or darkened pixels fall inside the ink
// exclusion, so the gain is adjusted until the measured core mean actually sits on the target.
function normFrame(name, target = PROP_RULE.targetLuminance) {
  const src = frames[name];
  const img = actx.getImageData(src.x * SS, src.y * SS, src.w * SS, src.h * SS);
  const d = img.data;
  const base = new Uint8ClampedArray(d);
  const li = (ch) => { ch /= 255; return ch <= 0.04045 ? ch / 12.92 : ((ch + 0.055) / 1.055) ** 2.4; };
  const en = (v) => Math.round(255 * Math.min(1, v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
  const ir = parseInt(HEX.INK.slice(1, 3), 16), ig = parseInt(HEX.INK.slice(3, 5), 16), ib = parseInt(HEX.INK.slice(5, 7), 16);
  const yOf = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const coreY = () => {
    let n = 0, s = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 150) continue;
      if (Math.abs(d[i] - ir) + Math.abs(d[i + 1] - ig) + Math.abs(d[i + 2] - ib) < 40) continue;
      n++;
      s += yOf(li(d[i]), li(d[i + 1]), li(d[i + 2]));
    }
    return n ? s / n : 0;
  };
  const apply = (k, lift) => {
    const ds = PROP_RULE.desaturate;
    for (let i = 0; i < d.length; i += 4) {
      d[i + 3] = base[i + 3];
      if (!base[i + 3]) { d[i] = d[i + 1] = d[i + 2] = 0; continue; }
      const r = li(base[i]), g = li(base[i + 1]), b = li(base[i + 2]);
      const y = yOf(r, g, b);
      d[i] = en(Math.min(1, (r + (y - r) * ds) * k + lift));
      d[i + 1] = en(Math.min(1, (g + (y - g) * ds) * k + lift));
      d[i + 2] = en(Math.min(1, (b + (y - b) * ds) * k + lift));
    }
  };
  const y0 = coreY();
  if (!y0) return;
  let k = target / y0;
  apply(k, 0);
  let y = coreY();
  for (let i = 0; i < 8 && y && Math.abs(y - target) >= 0.001; i++) {
    const next = Math.min(8, Math.max(0.02, k * target / y));
    if (Math.abs(next - k) < 1e-4) break;
    k = next;
    apply(k, 0);
    y = coreY();
  }
  if (y && y < target - 0.001) {
    let lift = 0;
    for (let i = 0; i < 8 && Math.abs(y - target) >= 0.001; i++) {
      lift = Math.max(0, lift + (target - y) * 0.85);
      apply(k, lift);
      y = coreY();
    }
  }
  actx.putImageData(img, src.x * SS, src.y * SS);
}
function rimFrame(name) {
  const f = frames[name];
  if (!f) return;
  const W = f.w * SS, H = f.h * SS;
  const img = actx.getImageData(f.x * SS, f.y * SS, W, H);
  const d = img.data, a0 = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) a0[i] = d[i * 4 + 3];
  const rc = [(RIM.color >> 16) & 255, (RIM.color >> 8) & 255, RIM.color & 255];
  const ra = Math.round(RIM.alpha * 255), rad = RIM.width * SS;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (a0[i] >= 60) continue;
      let hit = false;
      for (let dy = -rad; dy <= rad && !hit; dy++) {
        for (let dx = -rad; dx <= rad; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
          if (a0[yy * W + xx] >= 200) { hit = true; break; }
        }
      }
      if (!hit) continue;
      const a = a0[i] / 255, na = ra / 255, oa = na + a * (1 - na);
      for (let ch = 0; ch < 3; ch++) d[i * 4 + ch] = Math.round((rc[ch] * na + d[i * 4 + ch] * a * (1 - na)) / oa);
      d[i * 4 + 3] = Math.round(oa * 255);
    }
  }
  actx.putImageData(img, f.x * SS, f.y * SS);
}
function accent(name, draw) {
  const r = frames[name];
  if (!r) return;
  const x = r.x * SS, y = r.y * SS, w = r.w * SS, h = r.h * SS;
  const before = new Uint8ClampedArray(actx.getImageData(x, y, w, h).data);
  actx.save();
  actx.translate(x, y);
  actx.scale(SS, SS);
  actx.beginPath(); actx.rect(0, 0, r.w, r.h); actx.clip();
  draw(actx);
  actx.restore();
  const img = actx.getImageData(x, y, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    if (before[i + 3] >= 150) {
      d[i] = before[i]; d[i + 1] = before[i + 1]; d[i + 2] = before[i + 2]; d[i + 3] = before[i + 3];
    } else if (d[i + 3] > 140) d[i + 3] = 140;
  }
  actx.putImageData(img, x, y);
}
// Paint that stays on the dimmed sprite. accent() restores opaque pixels, so snow and edge lines never landed.
function paint(name, draw) {
  const r = frames[name];
  if (!r) return;
  actx.save();
  actx.translate(r.x * SS, r.y * SS);
  actx.scale(SS, SS);
  actx.beginPath();
  actx.rect(0, 0, r.w, r.h);
  actx.clip();
  draw(actx);
  actx.restore();
}
function drawDecor() {
  const dm = (name, w, h, draw, target) => { make(name, w, h, draw); dimFrame(name, target); };
  // ---- Ashfields props ----
  dm('stump', 40, 44, (c) => {
    shadow(c, 20, 39, 16, 4);
    poly(c, [[8, 38], [10, 18], [14, 14], [26, 14], [30, 18], [32, 38]], HEX.WOOD_D, OUT, 2.5);
    c.strokeStyle = HEX.INK; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(15, 18); c.lineTo(14, 36); c.moveTo(22, 17); c.lineTo(23, 37); c.stroke();
    ellipse(c, 20, 15, 10, 3.5, HEX.WOOD, OUT, 2.5);
    c.strokeStyle = HEX.HFIRE; c.lineWidth = 1.4;
    c.beginPath(); c.moveTo(11, 28); c.lineTo(14, 25); c.moveTo(27, 32); c.lineTo(29, 27); c.stroke();
    poly(c, [[28, 20], [36, 8], [31, 19]], HEX.WOOD_D, OUT, 1.5);
  });
  make('vent', 52, 38, (c) => {
    c.beginPath(); c.ellipse(26, 20, 14, 7, 0, 0, TAU);
    c.fillStyle = radial(c, 22, 17, 16, [[0, HEX.HFIRE_H], [0.4, HEX.HFIRE], [0.75, HEX.HFIRE_B], [1, HEX.HFIRE_D]]);
    c.fill();
    c.lineWidth = 4; c.strokeStyle = OUT; c.stroke();
    wash(c, 26, 18, 10, HEX.HFIRE, 0.45);
  });
  dm('basalt', 34, 30, (c) => {
    shadow(c, 17, 26, 15, 4);
    poly(c, [[4, 26], [6, 12], [12, 6], [22, 8], [30, 14], [30, 26]], HEX.WOOD_D, OUT, 2.5);
    poly(c, [[12, 6], [22, 8], [18, 14], [10, 12]], HEX.HULK_D);
    c.strokeStyle = HEX.HFIRE; c.lineWidth = 1.2; c.beginPath(); c.moveTo(9, 20); c.lineTo(15, 17); c.lineTo(20, 22); c.stroke();
  });
  // ---- Rimewood props ----
  dm('pine', 44, 70, (c) => {
    shadow(c, 22, 64, 16, 5);
    c.fillStyle = HEX.WOOD_D; c.fillRect(19, 52, 6, 12);
    for (let i = 0; i < 3; i++) {
      const y = 14 + i * 14, w = 10 + i * 6;
      poly(c, [[22, y - 12], [22 + w, y + 10], [22 - w, y + 10]], HEX.MOSS, OUT, 2.5);
      poly(c, [[22, y - 11], [22 - w * 0.45, y + 2], [22 - w * 0.05, y - 2]], HEX.FROST_L);
    }
  }, 0.055);
  dm('icecluster', 36, 34, (c) => {
    shadow(c, 18, 30, 14, 3.5);
    glowDot(c, 18, 18, 16, rgba(HEX.FROST, 0.35));
    for (const [x, h, w] of [[11, 18, 4], [19, 26, 5], [26, 14, 4]]) {
      poly(c, [[x, 30 - h], [x + w, 30 - h * 0.35], [x + w * 0.4, 30], [x - w * 0.6, 30], [x - w, 30 - h * 0.35]], HEX.FROST_L, HEX.FROST_D, 1.5);
      poly(c, [[x, 30 - h], [x - w * 0.55, 30 - h * 0.55], [x - w * 0.1, 30 - h * 0.2]], HEX.FROST_H);
      c.strokeStyle = HEX.FROST_H; c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(x - 1, 30 - h); c.lineTo(x - 2, 30 - h * 0.72); c.stroke();
    }
  });
  dm('snowrock', 36, 28, (c) => {
    shadow(c, 18, 24, 16, 4);
    poly(c, [[4, 22], [8, 10], [18, 4], [30, 9], [33, 22]], HEX.SLATE, OUT, 2.5);
    c.beginPath(); c.moveTo(7, 12); c.quadraticCurveTo(18, 1, 31, 10); c.quadraticCurveTo(20, 9, 7, 12);
    c.fillStyle = HEX.FROST_H; c.fill();
  }, 0.055);
  // ---- Drowned Marsh props ----
  dm('reeds', 30, 40, (c) => {
    c.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const x = 6 + i * 3.6, h = 18 + ((i * 7) % 13);
      c.strokeStyle = i % 2 ? HEX.MOSS : HEX.MOSS; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(x, 38); c.quadraticCurveTo(x + (i % 3 - 1) * 4, 38 - h * 0.6, x + (i % 3 - 1) * 5, 38 - h); c.stroke();
      if (i % 2 === 0) ellipse(c, x + (i % 3 - 1) * 5, 38 - h + 3, 1.8, 4.5, HEX.WOOD, OUT, 1.2);
    }
  });
  dm('lilypad', 34, 20, (c) => {
    c.beginPath(); c.ellipse(17, 10, 15, 8, 0, 0.35, TAU - 0.15); c.lineTo(17, 10); c.closePath();
    c.fillStyle = HEX.MOSS; c.fill(); c.strokeStyle = OUT; c.lineWidth = 1.5; c.stroke();
    c.strokeStyle = HEX.MOSS_L; c.lineWidth = 1.2; c.beginPath(); c.moveTo(17, 10); c.lineTo(6, 8); c.moveTo(17, 10); c.lineTo(22, 16); c.stroke();
    glowDot(c, 24, 8, 6, rgba(HEX.SLATE_H, 0.5));
    for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; circle(c, 24 + Math.cos(a) * 2.6, 8 + Math.sin(a) * 2.6, 2, HEX.SLATE_H); }
    circle(c, 24, 8, 1.4, HEX.BOG_L);
  });
  dm('sunklantern', 30, 40, (c) => {
    c.fillStyle = rgba(HEX.MOSS_D, 0.45); c.beginPath(); c.ellipse(15, 34, 13, 4, 0, 0, TAU); c.fill();
    glowDot(c, 15, 18, 14, rgba(HEX.BOG_L, 0.5));
    c.save(); c.translate(15, 22); c.rotate(-0.25);
    c.fillStyle = HEX.MOSS_D; c.strokeStyle = OUT; c.lineWidth = 2.5;
    c.beginPath(); c.roundRect(-6, -10, 12, 16, 2); c.fill(); c.stroke();
    c.fillStyle = rgba(HEX.BOG_L, 0.85); c.fillRect(-4, -7, 8, 9);
    c.beginPath(); c.moveTo(-5, -10); c.lineTo(0, -15); c.lineTo(5, -10); c.stroke();
    c.restore();
  });
  accent('sunklantern', (c) => { wash(c, 14, 8, 9, HEX.CANDLE, 0.5); });
  dm('rock0', 36, 28, (c) => {
    shadow(c, 18, 24, 16, 4);
    poly(c, [[4, 22], [8, 10], [18, 4], [30, 9], [33, 22]], HEX.SLATE, OUT, 2.5);
    poly(c, [[9, 12], [18, 6], [27, 10], [20, 14]], HEX.SLATE);
  });
  dm('rock1', 24, 20, (c) => {
    shadow(c, 12, 17, 10, 3);
    poly(c, [[3, 16], [6, 7], [14, 3], [21, 8], [21, 16]], HEX.SLATE_D, OUT, 2.5);
  });
  dm('grass', 28, 22, (c) => {
    c.strokeStyle = HEX.MOSS; c.lineWidth = 2.5; c.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const x = 5 + i * 3;
      c.beginPath(); c.moveTo(x, 20); c.quadraticCurveTo(x + (rnd() - 0.5) * 8, 10, x + (rnd() - 0.5) * 10, 3 + rnd() * 6); c.stroke();
    }
  });
  dm('shroom', 24, 24, (c) => {
    glowDot(c, 12, 10, 12, rgba(HEX.SPIRIT_L, 0.5));
    c.fillStyle = HEX.FROST_H; c.fillRect(10, 11, 4, 10);
    c.beginPath(); c.arc(12, 11, 8, Math.PI, 0); c.fillStyle = HEX.SPIRIT; c.fill(); c.strokeStyle = OUT; c.lineWidth = 1.5; c.stroke();
    circle(c, 9, 8, 1.4, HEX.FROST_H); circle(c, 15, 7, 1.1, HEX.FROST_H);
  });
  accent('shroom', (c) => { wash(c, 12, 6, 7, HEX.MOSS_L, 0.45); });
  paint('shroom', (c) => {
    circle(c, 8, 7, 1, HEX.MOSS_L);
    circle(c, 12, 5, 1, HEX.MOSS_L);
    circle(c, 15, 8, 1, HEX.MOSS_L);
  });
  dm('bones', 32, 20, (c) => {
    c.strokeStyle = HEX.BONE; c.lineWidth = 2.5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(4, 15); c.lineTo(22, 6); c.moveTo(10, 4); c.lineTo(26, 16); c.stroke();
    circle(c, 25, 11, 5, HEX.BONE, OUT, 1.5);
    circle(c, 23.5, 10, 1.2, OUT); circle(c, 26.5, 10, 1.2, OUT);
  }, 0.052);
  dm('pillar', 40, 72, (c) => {
    shadow(c, 20, 66, 18, 5);
    c.fillStyle = HEX.SLATE; c.strokeStyle = OUT; c.lineWidth = 2.5;
    c.beginPath(); c.roundRect(9, 18, 22, 48, 2); c.fill(); c.stroke();
    c.fillStyle = HEX.SLATE; c.fillRect(13, 20, 4, 44);
    poly(c, [[7, 18], [10, 8], [18, 12], [24, 4], [33, 18]], HEX.SLATE, OUT, 2.5);
    c.fillStyle = HEX.MOSS; c.beginPath(); c.ellipse(16, 60, 9, 4, 0, 0, TAU); c.fill();
  });
  dm('flower', 20, 20, (c) => {
    glowDot(c, 10, 9, 9, rgba(HEX.ROSE_L, 0.45));
    c.strokeStyle = HEX.MOSS; c.lineWidth = 1.5; c.beginPath(); c.moveTo(10, 19); c.lineTo(10, 10); c.stroke();
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; circle(c, 10 + Math.cos(a) * 3.5, 8 + Math.sin(a) * 3.5, 2.6, HEX.ROSE_L); }
    circle(c, 10, 8, 2, HEX.BOG_L);
  });

  drawStageDecor();
  drawNewScenery();
}
// Props for the Gothic reliquary and Glass desert stages: muted, low contrast, clearly background.
function drawStageDecor() {
  const mk = (name, w, h, draw, target) => { make(name, w, h, draw); dimFrame(name, target); };
  // ---- Ruined Reliquary ----
  mk('tomb', 56, 44, (c) => {
    shadow(c, 28, 39, 25, 5);
    poly(c, [[5, 38], [6, 20], [50, 20], [51, 38]], HEX.SLATE, OUT, 2.5);
    poly(c, [[8, 36], [9, 23], [47, 23], [48, 36]], HEX.SLATE);
    c.strokeStyle = HEX.SLATE_D; c.lineWidth = 1.2; c.beginPath(); c.moveTo(14, 36); c.lineTo(14, 26); c.moveTo(28, 36); c.lineTo(28, 26); c.moveTo(42, 36); c.lineTo(42, 26); c.stroke();
    // lid
    poly(c, [[3, 21], [9, 8], [47, 8], [53, 21]], HEX.SLATE_L, OUT, 2.5);
    poly(c, [[10, 10], [46, 10], [49, 19], [7, 19]], HEX.SLATE_L);
    c.strokeStyle = HEX.SLATE; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(28, 11); c.lineTo(28, 18); c.moveTo(24, 14.5); c.lineTo(32, 14.5); c.stroke();
    c.beginPath(); c.moveTo(38, 9); c.lineTo(34, 14); c.lineTo(37, 18); c.moveTo(16, 12); c.lineTo(19, 16); c.stroke();
    ellipse(c, 20, 40, 7, 2, rgba(HEX.MOSS, 0.5));
    poly(c, [[44, 8], [47, 3], [50, 9]], HEX.SLATE, OUT, 1.4);
  });
  mk('candelabra', 40, 76, (c) => {
    c.save(); c.translate(6, 12);
    shadow(c, 14, 60, 11, 3);
    c.strokeStyle = OUT; c.lineWidth = 4; c.lineCap = 'round';
    const arms = () => { c.beginPath(); c.moveTo(14, 58); c.lineTo(14, 22); c.moveTo(14, 26); c.quadraticCurveTo(4, 26, 4, 15); c.moveTo(14, 26); c.quadraticCurveTo(24, 26, 24, 15); c.moveTo(14, 22); c.lineTo(14, 13); c.stroke(); };
    arms(); c.strokeStyle = HEX.SLATE; c.lineWidth = 2.5; arms();
    poly(c, [[7, 60], [10, 52], [18, 52], [21, 60]], HEX.SLATE, OUT, 2.5);
    for (const [x, y] of [[4, 15], [14, 13], [24, 15]]) {
      c.fillStyle = HEX.BONE; c.strokeStyle = OUT; c.lineWidth = 1.4; c.beginPath(); c.roundRect(x - 2.2, y - 2, 4.4, 8, 1); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(x, y - 2); c.quadraticCurveTo(x - 3, y - 6, x + 0.4, y - 10); c.quadraticCurveTo(x + 3, y - 6, x, y - 2);
      c.fillStyle = HEX.CANDLE; c.fill();
    }
    c.restore();
  });
  accent('candelabra', (c) => {
    for (const [x, y] of [[10, 22], [20, 20], [30, 22]]) wash(c, x, y, 6, HEX.CANDLE, 0.5);
  });
  mk('banner', 36, 70, (c) => {
    shadow(c, 18, 66, 12, 3);
    c.strokeStyle = OUT; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(10, 66); c.lineTo(10, 6); c.stroke();
    c.strokeStyle = HEX.WOOD; c.lineWidth = 2.5; c.beginPath(); c.moveTo(10, 66); c.lineTo(10, 6); c.stroke();
    c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.moveTo(6, 10); c.lineTo(32, 8); c.stroke();
    c.strokeStyle = HEX.WOOD; c.lineWidth = 2.5; c.beginPath(); c.moveTo(6, 10); c.lineTo(32, 8); c.stroke();
    c.beginPath(); c.moveTo(12, 11); c.lineTo(30, 10); c.lineTo(29, 30); c.lineTo(27, 44); c.lineTo(23, 38); c.lineTo(20, 52); c.lineTo(17, 40); c.lineTo(13, 46); c.closePath();
    c.fillStyle = lin(c, 12, 10, 30, 52, [[0, HEX.SLATE_L], [0.35, HEX.SLATE], [0.7, HEX.SLATE_D], [1, HEX.SLATE]]);
    c.fill();
    c.beginPath(); c.moveTo(14, 14); c.lineTo(20, 16); c.lineTo(18, 40); c.lineTo(13, 36); c.closePath();
    c.fillStyle = lin(c, 13, 14, 20, 40, [[0, HEX.WHITE], [0.4, HEX.SLATE_L], [1, HEX.SLATE]]);
    c.fill();
    c.lineWidth = 2.5; c.strokeStyle = OUT;
    c.beginPath(); c.moveTo(12, 11); c.lineTo(30, 10); c.lineTo(29, 30); c.lineTo(27, 44); c.lineTo(23, 38); c.lineTo(20, 52); c.lineTo(17, 40); c.lineTo(13, 46); c.closePath();
    c.stroke();
    c.strokeStyle = HEX.BONE; c.lineWidth = 1.4; c.beginPath(); c.moveTo(21, 14); c.lineTo(21, 30); c.moveTo(16, 19); c.lineTo(26, 19); c.stroke();
    c.strokeStyle = HEX.WOOD_L; c.beginPath(); c.moveTo(14, 13); c.lineTo(29, 12); c.stroke();
  });
  mk('cobble', 48, 24, (c) => {
    c.fillStyle = rgba(HEX.SLATE_D, 0.55); c.beginPath(); c.ellipse(24, 13, 22, 9, 0, 0, TAU); c.fill();
    for (const [x, y, w, h, a] of [[12, 9, 11, 7, -0.1], [27, 8, 10, 6, 0.1], [20, 15, 12, 7, 0.05], [35, 15, 9, 6, -0.12], [8, 17, 8, 5, 0.1]]) {
      c.save(); c.translate(x, y); c.rotate(a);
      c.fillStyle = y < 12 ? HEX.SLATE_H : HEX.SLATE; c.strokeStyle = rgba(HEX.INK, 0.7); c.lineWidth = 1.4;
      c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, 2.5); c.fill(); c.stroke();
      if (y < 12) {
        c.fillStyle = HEX.SLATE_H;
        c.beginPath();
        c.moveTo(-w / 2 + 0.5, -h / 2 + 0.5);
        c.lineTo(-w / 2 + w * 0.85, -h / 2 + 0.5);
        c.lineTo(-w / 2 + w * 0.15, -h / 2 + h * 0.55);
        c.closePath(); c.fill();
      }
      c.restore();
    }
    c.strokeStyle = HEX.BONE; c.lineWidth = 1.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(6, 6); c.lineTo(16, 4); c.stroke();
    circle(c, 8, 5, 1.3, HEX.BONE); circle(c, 18, 6, 1, HEX.BONE);
  });
  // ---- Glass Desert ----
  mk('glasscluster', 44, 52, (c) => {
    shadow(c, 22, 47, 18, 4);
    const shard = (x, h, w, lean, a, b) => {
      const top = [x + lean, 46 - h];
      poly(c, [top, [x + w, 46 - h * 0.6], [x + w * 0.5, 46], [x - w * 0.6, 46], [x - w, 46 - h * 0.55]], lin(c, x - w, 46 - h, x + w, 46, [[0, a], [1, b]]), HEX.SLATE_D, 1.5);
      poly(c, [top, [x - w * 0.7, 46 - h * 0.5], [x - w * 0.05, 46 - h * 0.4]], HEX.FROST_H);
    };
    shard(11, 26, 6, -2, HEX.FROST_L, HEX.FROST_D);
    shard(32, 22, 6, 2, HEX.SAND, HEX.FROST_D);
    shard(22, 46, 8, -2, HEX.FROST, HEX.FROST_D);
    shard(10, 38, 5, -4, HEX.FROST_H, HEX.FROST);
  });
  mk('bonespire', 36, 68, (c) => {
    shadow(c, 18, 63, 14, 4);
    ellipse(c, 18, 62, 13, 4, HEX.WOOD, OUT, 1.6);
    c.beginPath(); c.moveTo(8, 62); c.bezierCurveTo(6, 40, 14, 24, 28, 3); c.bezierCurveTo(26, 22, 28, 40, 27, 62); c.closePath();
    c.fillStyle = lin(c, 6, 0, 28, 0, [[0, HEX.BONE], [1, HEX.HULK]]); c.fill();
    c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
    c.strokeStyle = rgba(HEX.WOOD, 0.5); c.lineWidth = 1.4;
    for (const y of [24, 36, 48]) { c.beginPath(); c.moveTo(11 + (60 - y) * 0.05, y); c.quadraticCurveTo(18, y + 3, 26, y - 1); c.stroke(); }
    // smaller rib arc
    c.beginPath(); c.moveTo(25, 62); c.bezierCurveTo(34, 46, 33, 38, 31, 28); c.lineWidth = 4; c.strokeStyle = OUT; c.stroke();
    c.lineWidth = 1.6; c.strokeStyle = HEX.BONE; c.stroke();
  });
  mk('drift', 64, 22, (c) => {
    c.fillStyle = radial(c, 32, 12, 30, [[0, rgba(HEX.SAND, 0.28)], [1, rgba(HEX.SAND, 0)]]);
    c.beginPath(); c.ellipse(32, 12, 31, 9, 0, 0, TAU); c.fill();
    c.lineCap = 'round';
    for (const [y, x0, x1, a] of [[8, 10, 52, 0.35], [12, 6, 56, 0.4], [16, 14, 50, 0.3]]) {
      c.strokeStyle = 'rgba(255,225,170,' + a + ')'; c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(x0, y); c.quadraticCurveTo((x0 + x1) / 2, y - 4, x1, y + 0.5); c.stroke();
      c.strokeStyle = 'rgba(80,50,30,' + a * 0.6 + ')'; c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(x0 + 2, y + 2); c.quadraticCurveTo((x0 + x1) / 2, y - 2, x1 - 2, y + 2.5); c.stroke();
    }
  });
}

// ---------- objectives, coast/march scenery, extra enemies, new Bearers ----------
// Objective entities must pop against the dark ground: bright rims, hot glows, no dimming.
function drawObjectives() {
  const rimLine = (c, col, lw = 1.4) => { c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.stroke(); };
  // Waystone — carved standing stone, ember glyph (frame 1 lit)
  for (const f of [0, 1]) make('waystone' + f, 40, 64, (c) => {
    shadow(c, 20, 60, 16, 4);
    glowDot(c, 20, 30, f ? 26 : 19, f ? rgba(HEX.EMBER, 0.75) : rgba(HEX.EMBER, 0.35));
    poly(c, [[7, 59], [9, 16], [15, 5], [26, 4], [32, 15], [34, 59]], lin(c, 7, 0, 34, 0, [[0, HEX.SLATE_L], [0.5, HEX.SLATE_L], [1, HEX.SLATE]]), OUT, 2.5);
    poly(c, [[9, 16], [15, 5], [26, 4], [22, 14]], HEX.SLATE_H);
    c.beginPath(); c.moveTo(10, 56); c.lineTo(11, 17); c.lineTo(15, 8); rimLine(c, rgba(HEX.FROST_H, 0.75));
    c.fillStyle = HEX.SLATE_D; c.beginPath(); c.roundRect(4, 54, 32, 8, 3); c.fill(); c.strokeStyle = OUT; c.lineWidth = 2.5; c.stroke();
    c.fillStyle = rgba(HEX.WHITE, 0.12); c.fillRect(7, 55.5, 26, 1.5);
    // glyph: flame in a ring with tick runes
    const g = f ? HEX.EMBER_L : HEX.EMBER;
    c.strokeStyle = g; c.lineWidth = 2.5; c.beginPath(); c.arc(20, 30, 8.5, 0, TAU); c.stroke();
    c.beginPath(); c.moveTo(20, 21); c.quadraticCurveTo(26, 29, 20, 37); c.quadraticCurveTo(14, 29, 20, 21);
    c.fillStyle = g; c.fill(); c.lineWidth = 1.2; c.strokeStyle = OUT; c.stroke();
    glowDot(c, 20, 31, f ? 8 : 5, f ? HEX.EMBER_H : rgba(HEX.EMBER_H, 0.8));
    c.strokeStyle = g; c.lineWidth = 1.6; c.beginPath(); c.moveTo(20, 15); c.lineTo(20, 18); c.moveTo(20, 45); c.lineTo(20, 49); c.moveTo(13, 49); c.lineTo(27, 49); c.stroke();
    if (f) for (const [x, y] of [[8, 12], [33, 20], [12, 4], [30, 8]]) circle(c, x, y, 1.3, HEX.EMBER_H);
  });
  // Cinder forge / nest — squat, spewing sparks (enemy texture)
  for (const f of [0, 1]) make('forge' + f, 72, 64, (c) => {
    const [L, M, D] = [HEX.HULK_L, HEX.HULK, HEX.HULK_D];
    shadow(c, 36, 58, 31, 6);
    glowDot(c, 36, 34, f ? 36 : 31, rgba(HEX.HFIRE, 0.6));
    // chimneys, lit in turn
    for (const [x, y, w, on] of [[18, 9, 6, !f], [36, 5, 8, f], [54, 9, 6, !f]]) {
      solid(c, outline([[x - w, 30], [x - w * 0.8, y + 4], [x + w * 0.8, y + 4], [x + w, 30]]), x - w, y + 4, x + w, 30, L, M, D);
      if (on) glowDot(c, x, y + 2, 12, rgba(HEX.HFIRE, 0.9));
      ellipse(c, x, y + 4, w, 2.8, on ? HEX.HFIRE_H : HEX.HFIRE, OUT, 1.6);
    }
    // a skull of slag
    solid(c, outline([[4, 58], [6, 38], [14, 24], [26, 19], [46, 19], [58, 24], [66, 38], [68, 58], [54, 55], [48, 59], [24, 59], [18, 55]]), 4, 19, 68, 59, L, M, D);
    c.strokeStyle = f ? HEX.HFIRE_H : HEX.HFIRE; c.lineWidth = 1.6; c.lineCap = 'round';
    c.beginPath(); c.moveTo(10, 40); c.lineTo(15, 44); c.lineTo(12, 52); c.moveTo(62, 40); c.lineTo(57, 45); c.lineTo(60, 52); c.moveTo(36, 20); c.lineTo(34, 25); c.lineTo(37, 28); c.stroke();
    for (const s of [-1, 1]) glare(c, 36 + s * 13, 32, 7, s, f ? HEX.HGLARE : HEX.HEYE);
    // furnace mouth behind iron teeth
    c.beginPath(); c.moveTo(17, 43); c.quadraticCurveTo(36, 36, 55, 43); c.lineTo(50, 57); c.lineTo(22, 57); c.closePath();
    c.fillStyle = radial(c, 36, 52, 21, [[0, HEX.WHITE], [0.3, HEX.HFIRE_H], [0.7, HEX.HFIRE], [1, HEX.HFIRE_D]]); c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
    for (const [x, y] of [[23, 42], [31.5, 40.2], [40.5, 40.2], [49, 42]]) poly(c, [[x - 3.8, y], [x + 3.8, y], [x, y + 8.5]], HEX.SLATE_L, OUT, 1.6);
    for (const x of [27, 36, 45]) poly(c, [[x - 3.8, 57], [x + 3.8, 57], [x, 50]], HEX.SLATE_L, OUT, 1.6);
    const sp = f ? [[27, 5], [46, 6], [64, 14]] : [[28, 9], [44, 3], [8, 13]];
    for (const [x, y] of sp) { glowDot(c, x, y, 4, rgba(HEX.HFIRE_H, 0.9)); circle(c, x, y, 1.2, HEX.WHITE); }
  });
  // Hearthstone — flat ring-shaped stone hearth, empty bowl
  make('hearthstone', 56, 48, (c) => {
    shadow(c, 28, 44, 24, 4);
    c.fillStyle = HEX.SLATE_L; c.strokeStyle = OUT; c.lineWidth = 2.5;
    c.beginPath(); c.roundRect(8, 34, 40, 8, 2); c.fill(); c.stroke();
    ellipse(c, 28, 24, 22, 10, HEX.SLATE_L, OUT, 2.5);
    ellipse(c, 28, 22, 18, 7.5, lin(c, 10, 14, 46, 30, [[0, HEX.SLATE_H], [1, HEX.SLATE_L]]), OUT, 2.5);
    ellipse(c, 28, 23, 14, 6, HEX.EMBER, OUT, 1.5);
    ellipse(c, 28, 23, 9, 3.6, HEX.EMBER_L);
    circle(c, 24, 21, 3.2, HEX.EMBER_H);
  });
  // Frozen brazier — iron bowl, ice-blue flame (frame 1 slightly different glow)
  for (const f of [0, 1]) make('brazier' + f, 36, 48, (c) => {
    shadow(c, 18, 44, 14, 3.5);
    glowDot(c, 18, 20, f ? 24 : 19, f ? rgba(HEX.FROST_L, 0.65) : rgba(HEX.FROST, 0.5));
    c.strokeStyle = OUT; c.lineWidth = 4; c.lineCap = 'round';
    const legs = () => { c.beginPath(); c.moveTo(12, 28); c.lineTo(8, 44); c.moveTo(24, 28); c.lineTo(28, 44); c.moveTo(18, 30); c.lineTo(18, 45); c.stroke(); };
    legs(); c.strokeStyle = HEX.SLATE_L; c.lineWidth = 2.5; legs();
    // ice crystal flame
    for (const [x, h, w, lean] of [[13, 12, 4, -2], [18, 18 + f * 2, 5, 0], [23, 11, 4, 2]]) {
      poly(c, [[x + lean, 22 - h], [x + w, 22 - h * 0.3], [x + w * 0.6, 24], [x - w * 0.6, 24], [x - w, 22 - h * 0.3]], HEX.FROST_L, HEX.FROST_D, 1.5);
      poly(c, [[x + lean, 22 - h], [x + w, 22 - h * 0.3], [x, 22 - h * 0.2]], HEX.WHITE);
    }
    glowDot(c, 18, 18, f ? 8 : 6, rgba(HEX.WHITE, 0.9));
    c.beginPath(); c.moveTo(5, 24); c.quadraticCurveTo(7, 36, 18, 36); c.quadraticCurveTo(29, 36, 31, 24); c.closePath();
    c.fillStyle = lin(c, 5, 24, 31, 36, [[0, HEX.SLATE_L], [1, HEX.SLATE_D]]); c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
    ellipse(c, 18, 24, 13.5, 3.4, HEX.SLATE_L, OUT, 2.5);
    ellipse(c, 18, 24, 10, 2, HEX.FROST_L);
    c.strokeStyle = rgba(HEX.FROST_H, 0.8); c.lineWidth = 1.2; c.beginPath(); c.moveTo(8, 27); c.lineTo(10, 31); c.moveTo(27, 28); c.lineTo(25, 32); c.stroke();
    for (const [x, y] of [[9, 40], [27, 41], [14, 18 - f * 4], [24, 12 + f * 2]]) poly(c, [[x, y - 2.6], [x + 1.6, y], [x, y + 2.6], [x - 1.6, y]], HEX.FROST_H);
  });
  // Heartflame — living flame pickup
  make('heartflame', 24, 32, (c) => {
    glowDot(c, 12, 19, 16, rgba(HEX.EMBER, 0.8));
    c.beginPath(); c.moveTo(12, 30); c.bezierCurveTo(-1, 28, 1, 16, 8, 11); c.bezierCurveTo(8, 6, 11, 3, 13, 1); c.bezierCurveTo(14, 7, 17, 8, 19, 13); c.bezierCurveTo(24, 20, 24, 28, 12, 30);
    c.fillStyle = radial(c, 12, 24, 14, [[0, HEX.WHITE], [0.5, HEX.EMBER_L], [1, HEX.EMBER_D]]); c.fill();
    c.lineWidth = 2.5; c.strokeStyle = HEX.R_GOLD_D; c.stroke();
    c.beginPath(); c.moveTo(12, 28); c.bezierCurveTo(6, 27, 7, 21, 11, 17); c.bezierCurveTo(14, 20, 17, 22, 17, 25); c.bezierCurveTo(16, 28, 14, 28, 12, 28);
    c.fillStyle = HEX.WHITE; c.fill();
    ellipse(c, 8, 17, 1.6, 3.4, rgba(HEX.WHITE, 0.8));
  });
  // Ruined candle-chapel with a glowing doorway
  make('chapel', 64, 72, (c) => {
    shadow(c, 32, 67, 28, 5);
    glowDot(c, 32, 52, 30, rgba(HEX.EMBER_L, 0.55));
    poly(c, [[7, 66], [8, 28], [56, 26], [57, 66]], lin(c, 0, 26, 0, 66, [[0, HEX.SLATE_L], [1, HEX.SLATE_L]]), OUT, 2.5);
    // broken roof: gable with a bite taken out
    poly(c, [[3, 30], [24, 8], [32, 14], [38, 6], [61, 30]], HEX.SLATE, OUT, 2.5);
    poly(c, [[24, 8], [32, 14], [38, 6], [34, 20], [28, 18]], HEX.SLATE_D);
    c.strokeStyle = rgba(HEX.WHITE, 0.55); c.lineWidth = 1.4; c.beginPath(); c.moveTo(5, 30); c.lineTo(23, 10); c.stroke();
    // stones & cracks
    c.strokeStyle = rgba(HEX.INK, 0.55); c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(10, 40); c.lineTo(20, 40); c.moveTo(44, 36); c.lineTo(54, 36); c.moveTo(48, 48); c.lineTo(55, 48); c.moveTo(14, 52); c.lineTo(22, 52); c.moveTo(46, 30); c.lineTo(48, 36); c.lineTo(45, 42); c.stroke();
    // glowing doorway
    c.beginPath(); c.moveTo(22, 66); c.lineTo(22, 44); c.quadraticCurveTo(32, 32, 42, 44); c.lineTo(42, 66); c.closePath();
    c.fillStyle = radial(c, 32, 56, 16, [[0, HEX.R_LIGHT], [0.5, HEX.EMBER_L], [1, HEX.EMBER_D]]); c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
    c.strokeStyle = HEX.R_LIGHT; c.lineWidth = 1.2; c.beginPath(); c.moveTo(24, 66); c.lineTo(24, 45); c.quadraticCurveTo(32, 35, 40, 45); c.lineTo(40, 66); c.stroke();
    poly(c, [[29, 66], [30, 54], [34, 54], [35, 66]], rgba(HEX.WOOD_D, 0.55));
    // tiny bell cross + candles
    c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.moveTo(32, 15); c.lineTo(32, 4); c.moveTo(28, 8); c.lineTo(36, 8); c.stroke();
    c.strokeStyle = HEX.BONE; c.lineWidth = 1.6; c.stroke();
    for (const x of [12, 52]) {
      c.fillStyle = HEX.R_LIGHT; c.strokeStyle = OUT; c.lineWidth = 1.4; c.beginPath(); c.roundRect(x - 2, 56, 4, 8, 1); c.fill(); c.stroke();
      glowDot(c, x, 52, 7, rgba(HEX.EMBER_L, 0.95));
      c.beginPath(); c.moveTo(x, 56); c.quadraticCurveTo(x - 3, 52, x, 47); c.quadraticCurveTo(x + 3, 52, x, 56); c.fillStyle = HEX.EMBER_L; c.fill();
    }
    circle(c, 32, 22, 2, HEX.EMBER_H); glowDot(c, 32, 22, 6, rgba(HEX.EMBER_L, 0.7));
  });
  // Pilgrim — the Last Acolyte, small hooded traveller with a candle
  for (const f of [0, 1]) make('pilgrim' + f, 46, 50, (c) => {
    shadow(c, 23, 46, 13, 3.5);
    const w = f ? 2 : -2;
    c.save(); c.translate(0, f ? -1 : 0);
    solid(c, outline([[14, 24], [32, 24], [36, 43], [29, 42], [24 + w, 46], [18, 42], [10, 44]]), 10, 24, 36, 46, HEX.SAND, HEX.WOOD_L, HEX.WOOD);
    c.fillStyle = HEX.EMBER; c.fillRect(13.5, 31, 20, 3.4); c.strokeStyle = OUT; c.lineWidth = 1.2; c.strokeRect(13.5, 31, 20, 3.4);
    solid(c, (k) => { k.moveTo(10, 26); k.bezierCurveTo(8, 11, 17, 7, 25, 3); k.quadraticCurveTo(26, 7, 30, 9); k.bezierCurveTo(38, 13, 38, 20, 36, 26); k.quadraticCurveTo(23, 32, 10, 26); k.closePath(); }, 9, 3, 37, 30, HEX.EMBER_H, HEX.SAND, HEX.WOOD_L);
    ellipse(c, 23, 20, 8.6, 7.6, lin(c, 16, 14, 32, 28, [[0, HEX.EMBER_H], [0.5, HEX.SKIN], [1, HEX.SKIN_D]]), OUT, 1.6);
    bigEye(c, 19.6, 19.5, HEX.R_GOLD_D, 2.4, 3); bigEye(c, 26.4, 19.5, HEX.R_GOLD_D, 2.4, 3);
    blush(c, 17, 24); blush(c, 29, 24); smile(c, 23, 23, 1.8);
    solid(c, outline([[29, 27], [37, 28], [38, 35], [29, 33]]), 29, 27, 38, 35, HEX.SAND, HEX.WOOD_L, HEX.WOOD, 1.6);
    c.fillStyle = HEX.R_LIGHT; c.strokeStyle = OUT; c.lineWidth = 1.6; c.beginPath(); c.roundRect(36, 23, 5.5, 11, 1.5); c.fill(); c.stroke();
    glowDot(c, 38.7, 16, 13 + f * 2, rgba(HEX.EMBER_L, 0.95));
    c.beginPath(); c.moveTo(38.7, 23); c.quadraticCurveTo(34, 17, 38.7 + w * 0.4, 10 - f); c.quadraticCurveTo(43, 17, 38.7, 23); c.closePath(); c.fillStyle = HEX.EMBER_L; c.fill(); c.strokeStyle = OUT; c.lineWidth = 1.2; c.stroke();
    ellipse(c, 38.7, 19.4, 1.4, 2.4, HEX.WHITE);
    c.restore();
  });
  // Sun shard pickup
  make('sunshard', 24, 24, (c) => {
    glowDot(c, 12, 12, 12, rgba(HEX.R_GOLD, 0.85));
    const pts = [[12, 1.5], [19, 9], [15.5, 22], [8.5, 22], [5, 9]];
    poly(c, pts, lin(c, 4, 2, 20, 22, [[0, HEX.R_LIGHT], [0.5, HEX.R_GOLD], [1, HEX.EMBER]]));
    poly(c, [[12, 1.5], [19, 9], [12, 11]], rgba(HEX.WHITE, 0.8));
    poly(c, [[12, 11], [5, 9], [8.5, 22]], rgba(HEX.EMBER_D, 0.45));
    poly(c, pts); rim(c, rgba(HEX.R_LIGHT, 0.95), HEX.R_GOLD_D, 1.6);
    circle(c, 12, 12, 2.2, HEX.WHITE);
  });
  // Sunbearer — golden scarab carrying a glowing sun disc (enemy texture)
  for (const f of [0, 1]) make('sunbearer' + f, 40, 40, (c) => {
    foot(c, 20, 37, 14, 3);
    const [L, M, D] = [HEX.EMBER_H, HEX.EMBER_L, HEX.EMBER_D];
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (const [col, lw] of [[OUT, 4], [HEX.EMBER_L, 1.6]]) {
      c.strokeStyle = col; c.lineWidth = lw; c.beginPath();
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const k = (i + f + (s > 0 ? 1 : 0)) % 2 ? 2 : -1.5; c.moveTo(20 + s * 8, 25 + i * 3); c.lineTo(20 + s * 15.5, 21 + i * 4.5 + k); c.lineTo(20 + s * 17.5, 28 + i * 4 + k * 0.5); }
      c.stroke();
    }
    // the sun it stole
    glowDot(c, 20, 13, 18, rgba(HEX.R_GOLD, 0.85));
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU + (f ? 0.31 : 0), p = (t, r) => [20 + Math.cos(a + t) * r, 13.5 + Math.sin(a + t) * r];
      poly(c, [p(-0.26, 9), p(0, 13), p(0.26, 9)], HEX.R_GOLD, HEX.R_GOLD_D, 1.2);
    }
    circle(c, 20, 13.5, 9, radial(c, 17.5, 11, 11, [[0, HEX.WHITE], [0.55, HEX.EMBER_L], [1, HEX.EMBER]]), HEX.R_GOLD_D, 1.6);
    solid(c, (k) => k.ellipse(20, 27.5, 12.5, 8, 0, 0, TAU), 7.5, 19.5, 32.5, 35.5, L, M, D);
    c.strokeStyle = OUT; c.lineWidth = 1.4; c.beginPath(); c.moveTo(20, 20); c.lineTo(20, 30); c.stroke();
    solid(c, (k) => { k.moveTo(12.5, 33); k.quadraticCurveTo(13, 28.5, 20, 28.5); k.quadraticCurveTo(27, 28.5, 27.5, 33); k.quadraticCurveTo(25, 38, 20, 38); k.quadraticCurveTo(15, 38, 12.5, 33); k.closePath(); }, 12.5, 28.5, 27.5, 38, L, HEX.R_BRONZE, HEX.R_GOLD_D, 1.6);
    // it runs, so its eyes are wide
    bigEye(c, 16.8, 32.5, HEX.EMBER_D, 2.4, 2.8); bigEye(c, 23.2, 32.5, HEX.EMBER_D, 2.4, 2.8);
  });
  // Lighthouse — tall stone tower, glowing lantern room
  make('lighthouse', 64, 120, (c) => {
    shadow(c, 32, 112, 28, 6);
    glowDot(c, 32, 20, 32, rgba(HEX.EMBER_L, 0.6));
    for (const [x, y, r] of [[10, 110, 8], [52, 111, 7], [22, 114, 6]]) { poly(c, [[x - r, y + 3], [x - r * 0.6, y - r * 0.7], [x + r * 0.3, y - r], [x + r, y + 3]], HEX.SLATE, OUT, 2); }
    // tower with stripes
    c.beginPath(); c.moveTo(14, 112); c.lineTo(22, 38); c.lineTo(42, 38); c.lineTo(50, 112); c.closePath();
    c.save(); c.clip();
    c.fillStyle = lin(c, 14, 0, 50, 0, [[0, HEX.BONE], [0.55, HEX.SLATE_H], [1, HEX.SLATE_L]]); c.fillRect(0, 30, 64, 90);
    c.fillStyle = HEX.CRIMSON; for (const y of [50, 74, 98]) c.fillRect(0, y, 64, 12);
    c.fillStyle = rgba(HEX.INK, 0.12); c.fillRect(38, 30, 20, 90);
    c.restore();
    c.beginPath(); c.moveTo(14, 112); c.lineTo(22, 38); c.lineTo(42, 38); c.lineTo(50, 112); c.closePath(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
    c.strokeStyle = rgba(HEX.WHITE, 0.7); c.lineWidth = 1.4; c.beginPath(); c.moveTo(18, 104); c.lineTo(24, 42); c.stroke();
    c.fillStyle = HEX.INK; c.beginPath(); c.roundRect(28, 94, 8, 16, [4, 4, 0, 0]); c.fill(); c.lineWidth = 1.6; c.strokeStyle = OUT; c.stroke();
    ellipse(c, 32, 62, 2.6, 3.6, HEX.INK, OUT, 1.4); ellipse(c, 32, 84, 2.6, 3.6, HEX.INK, OUT, 1.4);
    // gallery
    c.fillStyle = HEX.SLATE_D; c.beginPath(); c.roundRect(15, 33, 34, 7, 2); c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
    c.strokeStyle = HEX.SLATE_L; c.lineWidth = 1.2; c.beginPath(); for (let x = 18; x < 48; x += 5) { c.moveTo(x, 33); c.lineTo(x, 28); } c.moveTo(17, 28); c.lineTo(47, 28); c.stroke();
    // lantern room
    c.fillStyle = radial(c, 32, 20, 14, [[0, HEX.WHITE], [0.45, HEX.EMBER_H], [1, HEX.EMBER]]);
    c.beginPath(); c.roundRect(20, 9, 24, 20, 3); c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
    c.strokeStyle = HEX.SLATE_D; c.lineWidth = 2.5; c.beginPath(); c.moveTo(26, 9); c.lineTo(26, 29); c.moveTo(38, 9); c.lineTo(38, 29); c.stroke();
    glowDot(c, 32, 19, 10, HEX.WHITE);
    poly(c, [[17, 10], [32, -0.5], [47, 10]], HEX.CRIMSON, OUT, 2.5);
    circle(c, 32, 1.5, 2, HEX.EMBER_L, OUT, 1.2);
    // light beams
    c.fillStyle = rgba(HEX.EMBER_H, 0.35); poly(c, [[20, 17], [-2, 12], [-2, 24]]); poly(c, [[44, 17], [66, 12], [66, 24]]);
  });
  // Rot pool — scenery and objective only. Murky moss, not a teal pond and not the Bog ramp.
  make('rotpool', 64, 32, (c) => {
    c.beginPath(); c.ellipse(32, 17, 28, 12, 0, 0, TAU);
    c.fillStyle = radial(c, 26, 14, 30, [[0, HEX.MOSS_L], [0.4, HEX.OBJ_D], [0.78, HEX.MOSS_L], [1, HEX.MOSS]]);
    c.fill();
    c.lineWidth = 1.5; c.strokeStyle = OUT; c.stroke();
    c.strokeStyle = HEX.OBJ; c.lineWidth = 1.4;
    c.beginPath(); c.ellipse(32, 17, 20, 7, 0, 0, TAU); c.stroke();
    for (const [x, y, r] of [[18, 15, 1.8], [40, 16, 1.5], [30, 13, 1.2]]) circle(c, x, y, r, HEX.MOSS_L);
  });
}

function drawNewScenery() {
  const dm = (name, w, h, draw, target) => { make(name, w, h, draw); dimFrame(name, target); };
  // ---- Stormbreak Coast ----
  dm('cliffrock', 40, 34, (c) => {
    shadow(c, 20, 30, 17, 4);
    poly(c, [[3, 30], [6, 14], [14, 5], [22, 8], [30, 3], [37, 16], [37, 30]], HEX.SLATE, OUT, 2.5);
    poly(c, [[14, 5], [22, 8], [30, 3], [26, 13], [16, 14]], HEX.SLATE_L);
    c.strokeStyle = HEX.SLATE_D; c.lineWidth = 1.2; c.beginPath(); c.moveTo(10, 28); c.lineTo(12, 18); c.moveTo(26, 28); c.lineTo(24, 18); c.stroke();
    ellipse(c, 12, 29, 6, 2, rgba(HEX.SPIRIT, 0.4));
  });
  dm('wreck', 56, 34, (c) => {
    shadow(c, 28, 30, 25, 4);
    c.beginPath(); c.moveTo(3, 30); c.quadraticCurveTo(4, 14, 14, 9); c.lineTo(46, 12); c.quadraticCurveTo(54, 18, 53, 30); c.closePath();
    c.fillStyle = lin(c, 0, 9, 0, 30, [[0, HEX.WOOD], [1, HEX.WOOD_D]]); c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
    c.strokeStyle = rgba(HEX.INK, 0.7); c.lineWidth = 1.4; c.beginPath(); for (const y of [16, 22]) { c.moveTo(6, y); c.lineTo(50, y + 1); } c.stroke();
    for (const x of [18, 30, 42]) { c.fillStyle = HEX.WOOD; c.fillRect(x, 8 - (x === 30 ? 6 : 0), 3, 14); }
    c.strokeStyle = OUT; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(33, 3); c.lineTo(46, -1); c.stroke();
    c.strokeStyle = HEX.WOOD; c.lineWidth = 1.6; c.stroke();
    poly(c, [[9, 30], [14, 22], [20, 30]], rgba(HEX.MOSS_L, 0.6));
    for (const [x, y] of [[22, 13], [34, 14]]) circle(c, x, y, 1.5, HEX.WOOD_L);
  });
  dm('tidepool', 40, 22, (c) => {
    ellipse(c, 20, 12, 18, 8, rgba(HEX.SLATE_D, 0.55), rgba(HEX.INK, 0.7), 1.6);
    ellipse(c, 20, 12, 13, 5, rgba(HEX.FROST_D, 0.5));
    ellipse(c, 16, 11, 6, 1.8, rgba(HEX.FROST_L, 0.3));
    circle(c, 31, 8, 1.8, HEX.WOOD_L, OUT, 0.8); circle(c, 8, 14, 1.4, HEX.HULK_L);
  });
  dm('kelp', 28, 36, (c) => {
    c.lineCap = 'round';
    for (const [x, h, col] of [[8, 26, HEX.MOSS], [14, 32, HEX.MOSS_L], [20, 24, HEX.MOSS]]) {
      c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.moveTo(x, 34); c.bezierCurveTo(x - 6, 34 - h * 0.4, x + 6, 34 - h * 0.7, x - 1, 34 - h); c.stroke();
      c.strokeStyle = col; c.lineWidth = 2.5; c.stroke();
    }
    for (const [x, y] of [[6, 18], [22, 20], [12, 8]]) circle(c, x, y, 2, HEX.MOSS_L, OUT, 1.2);
    ellipse(c, 14, 34, 10, 2.4, HEX.SLATE_D, OUT, 1.4);
  });
  make('lightrod', 28, 68, (c) => {
    c.save(); c.translate(4, 6);
    shadow(c, 10, 56, 8, 2.5);
    c.beginPath(); c.moveTo(10, 48); c.lineTo(10, 16);
    c.strokeStyle = OUT; c.lineWidth = 4; c.lineCap = 'round'; c.stroke();
    c.strokeStyle = HEX.WOOD; c.lineWidth = 1.6; c.stroke();
    poly(c, [[4, 56], [7, 50], [13, 50], [16, 56]], HEX.SLATE_D, OUT, 2.5);
    circle(c, 10, 12, 7, HEX.HFIRE_H);
    c.beginPath(); c.arc(10, 12, 7, 0, TAU); c.lineWidth = 4; c.strokeStyle = OUT; c.stroke();
    circle(c, 10, 12, 3, HEX.HGLARE);
    c.restore();
    wash(c, 14, 16, 8, HEX.HFIRE_H, 0.45);
  });
  // ---- Wayfarer's March ----
  dm('milestone', 24, 40, (c) => {
    shadow(c, 12, 36, 10, 3);
    poly(c, [[4, 36], [5, 14], [9, 6], [16, 6], [20, 14], [20, 36]], HEX.SLATE_L, OUT, 2.5);
    poly(c, [[5, 14], [9, 6], [16, 6], [13, 13]], HEX.SLATE_L);
    c.strokeStyle = HEX.SLATE_D; c.lineWidth = 1.5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(9, 20); c.lineTo(15, 20); c.moveTo(9, 25); c.lineTo(15, 25); c.moveTo(9, 30); c.lineTo(13, 30); c.stroke();
    ellipse(c, 7, 36, 5, 1.8, rgba(HEX.BOG_D, 0.55));
  });
  dm('signpost', 28, 44, (c) => {
    shadow(c, 14, 40, 10, 3);
    c.strokeStyle = OUT; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(14, 41); c.lineTo(14, 4); c.stroke();
    c.strokeStyle = HEX.WOOD; c.lineWidth = 2.5; c.stroke();
    poly(c, [[5, 8], [21, 8], [26, 12], [21, 16], [5, 16]], HEX.WOOD_L, OUT, 2.5);
    poly(c, [[7, 22], [22, 22], [22, 30], [7, 30], [3, 26]], HEX.WOOD_L, OUT, 2.5);
    c.strokeStyle = HEX.WOOD_D; c.lineWidth = 1.2; c.beginPath(); c.moveTo(8, 12); c.lineTo(18, 12); c.moveTo(10, 26); c.lineTo(19, 26); c.stroke();
    circle(c, 7, 12, 1, HEX.SAND); circle(c, 20, 26, 1, HEX.SAND);
  });
}

// Storm kite enemy — crackling storm ray, 2-frame flap
function drawExtraEnemies() {
  // Storm Kite — a ray that carries its own lightning
  for (const f of [0, 1]) make('stormkite' + f, 40, 40, (c) => {
    foot(c, 20, 37, 11 * SHADOW.floatWidth, 3 * SHADOW.floatWidth, SHADOW.floatAlpha);
    glowDot(c, 20, 17, 20, rgba(HEX.FROST, 0.45));
    const up = f ? 5 : 0, t = f ? 3 : -3;
    // whip tail ending in a bolt
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (const [col, lw] of [[OUT, 4], [HEX.GLOOM_L, 1.6]]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(20, 24); c.quadraticCurveTo(20 + t * 1.6, 29, 20 + t, 33); c.stroke(); }
    poly(c, [[20 + t + 2, 29], [20 + t - 4, 34.5], [20 + t, 34.5], [20 + t - 2, 39], [20 + t + 5, 33], [20 + t + 1, 33]], HEX.FROST_H, OUT, 1.2);
    for (const s of [-1, 1]) {
      const X = (x) => 20 + s * x;
      solid(c, (k) => { k.moveTo(X(2), 9); k.quadraticCurveTo(X(10), 8 - up, X(18.5), 3 + up * 2.2); k.quadraticCurveTo(X(18), 14 + up, X(14), 19 + up * 0.5); k.quadraticCurveTo(X(12), 16, X(9), 22); k.quadraticCurveTo(X(6), 20, X(2), 26); k.closePath(); }, X(10) - 9, 3, X(10) + 9, 26, HEX.GLOOM_L, HEX.GLOOM, HEX.GLOOM_D);
      c.strokeStyle = HEX.FROST_H; c.lineWidth = 1.4; c.beginPath(); c.moveTo(X(5), 14); c.lineTo(X(9), 11 + up * 0.3); c.lineTo(X(10), 14 + up * 0.4); c.lineTo(X(15.5), 8 + up * 1.4); c.stroke();
    }
    solid(c, (k) => { k.moveTo(14, 7); k.lineTo(12.5, 2.5); k.lineTo(17, 5); k.quadraticCurveTo(20, 4, 23, 5); k.lineTo(27.5, 2.5); k.lineTo(26, 7); k.quadraticCurveTo(28, 16, 20, 27); k.quadraticCurveTo(12, 16, 14, 7); k.closePath(); }, 12, 3, 28, 27, HEX.WHITE, HEX.GLOOM_L, HEX.GLOOM_D);
    glare(c, 16.8, 11.5, 2.8, -1, HEX.HGLARE); glare(c, 23.2, 11.5, 2.8, 1, HEX.HGLARE);
    c.beginPath(); c.moveTo(16.5, 16); c.quadraticCurveTo(20, 18, 23.5, 16); c.quadraticCurveTo(20, 21 + f, 16.5, 16); c.closePath(); c.fillStyle = HEX.INK; c.fill();
  });
}

// ---------- new Bearers ----------
function drawNewBearers() {
  // Wren — the Wayfarer: wide-brim hat, windblown teal cloak, satchel, crook with a hanging lantern
  makeChar('wren', (c) => {
    const [L, M, D] = [HEX.OBJ, HEX.OBJ_D, HEX.MOSS];
    foot(c, 32, 59, 16, 5);
    // cloak caught by the wind
    solid(c, (k) => { k.moveTo(27, 32); k.quadraticCurveTo(14, 36 + STEP * 2, 3, 38 - STEP * 3); k.lineTo(7, 44 - STEP * 2); k.lineTo(2, 50 - STEP * 2); k.quadraticCurveTo(12, 55, 24, 53); k.lineTo(38, 52); k.lineTo(39, 32); k.closePath(); }, 2, 32, 39, 55, L, M, D);
    stride(c, 32, HEX.WOOD_L, HEX.WOOD, HEX.WOOD_D);
    solid(c, outline([[22, 50], [24, 33], [40, 33], [43, 50], [32, 53]]), 22, 33, 43, 53, HEX.WHITE, HEX.EMBER_H, HEX.SAND);
    c.strokeStyle = HEX.WOOD; c.lineWidth = 2.5; c.beginPath(); c.moveTo(25, 35); c.lineTo(42, 45); c.stroke();
    solid(c, (k) => k.roundRect(37, 42, 13, 11, 3), 37, 42, 50, 53, HEX.R_BRONZE, HEX.WOOD_L, HEX.WOOD);
    c.strokeStyle = OUT; c.lineWidth = 1.4; c.beginPath(); c.moveTo(38, 46.5); c.lineTo(49, 46.5); c.stroke(); circle(c, 43.5, 47, 1.7, HEX.EMBER_L, OUT, 1.2);
    // crook and lantern
    for (const [col, lw] of [[OUT, 4], [HEX.WOOD_L, 1.6]]) {
      c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round';
      c.beginPath(); c.moveTo(52, 58); c.lineTo(53, 18); c.bezierCurveTo(53, 8, 62, 9, 60, 17); c.stroke();
    }
    const lx = 59 - STEP;
    glowDot(c, lx, 26, 13, rgba(HEX.EMBER, 0.95));
    solid(c, (k) => k.roundRect(lx - 4.5, 19, 8.5, 12, 2.5), lx - 5, 19, lx + 4, 31, HEX.WHITE, HEX.EMBER_L, HEX.EMBER_D, 1.6);
    poly(c, [[lx, 21], [lx + 2, 25], [lx, 28.5], [lx - 2, 25]], HEX.WHITE);
    sleeve(c, 40, 36, 49, 38, HEX.WHITE, HEX.EMBER_H, HEX.SAND);
    sleeve(c, 25, 37, 20, 45 + STEP, HEX.WHITE, HEX.EMBER_H, HEX.SAND);
    solid(c, outline([[20, 32], [44, 32], [41, 38], [32, 40], [23, 38]]), 20, 32, 44, 40, L, M, D);
    face(c, 32, 22, 12.5);
    for (const s of [-1, 1]) solid(c, (k) => { k.moveTo(32 + s * 8, 15); k.lineTo(32 + s * 15, 16); k.quadraticCurveTo(32 + s * 17, 24, 32 + s * 13, 31); k.quadraticCurveTo(32 + s * 11, 24, 32 + s * 8, 15); k.closePath(); }, 32 + s * 12 - 5, 15, 32 + s * 12 + 5, 31, HEX.EMBER, HEX.EMBER_D, HEX.R_GOLD_D, 1.6);
    bigEye(c, 27.5, 23.5, HEX.OBJ_D, 3.4, 4.2); bigEye(c, 36.5, 23.5, HEX.OBJ_D, 3.4, 4.2);
    blush(c, 24, 29); blush(c, 40, 29); smile(c, 32, 28, 2.6);
    // hat: crown behind a brim that dips over one eye
    c.save(); c.translate(32, 14); c.rotate(-0.1);
    solid(c, (k) => { k.moveTo(-12, 1); k.bezierCurveTo(-11, -17, 4, -16, 5, -11); k.bezierCurveTo(12, -12, 12, -4, 12, 1); k.closePath(); }, -12, -15, 12, 2, HEX.EMBER_H, HEX.SAND, HEX.WOOD_L);
    c.fillStyle = HEX.OBJ_D; c.fillRect(-11, -4.5, 22, 4);
    poly(c, [[6, -3], [13, -13], [15, -9], [11, -2]], HEX.EMBER, OUT, 1.4);
    solid(c, (k) => { k.moveTo(-23, 0); k.quadraticCurveTo(0, -6, 22, -1); k.quadraticCurveTo(25, 3, 16, 5); k.quadraticCurveTo(0, 1, -16, 6); k.quadraticCurveTo(-26, 5, -23, 0); k.closePath(); }, -24, -5, 24, 6, HEX.EMBER_H, HEX.SAND, HEX.WOOD_L);
    c.restore();
  }, 0.93, -2);
  // Mordrel — the Pactbound: gaunt and pale, split black-and-crimson coat, contracts circling, the brand alight in one hand
  makeChar('mordrel', (c) => {
    foot(c, 32, 59, 16, 5);
    const scroll = (x, y, rot) => {
      c.save(); c.translate(x, y); c.rotate(rot);
      glowDot(c, 0, 0, 13, rgba(HEX.EMBER, 0.55));
      solid(c, (k) => k.roundRect(-4.5, -8, 9, 16, 1.5), -4.5, -8, 4.5, 8, HEX.WHITE, HEX.BONE, HEX.SAND, 1.6);
      c.fillStyle = HEX.CRIMSON; c.fillRect(-2.4, -4, 4.8, 1.4); c.fillRect(-2.4, -1, 4.8, 1.4); circle(c, 0, 4, 1.8, HEX.CRIMSON);
      for (const e of [-8, 8]) { c.beginPath(); c.roundRect(-6, e - 1.8, 12, 3.6, 1.8); c.fillStyle = HEX.EMBER_L; c.fill(); c.strokeStyle = OUT; c.lineWidth = 1.4; c.stroke(); }
      c.restore();
    };
    scroll(9.5, 20 - STEP * 2, -0.25); scroll(54.5, 19 + STEP * 2, 0.25);
    stride(c, 32, HEX.SLATE_L, HEX.SLATE, HEX.SLATE_D);
    // coat tails
    solid(c, (k) => { k.moveTo(23, 32); k.lineTo(41, 32); k.quadraticCurveTo(47, 44, 50 + STEP * 2, 57); k.lineTo(38, 53); k.lineTo(32, 46); k.lineTo(26, 53); k.lineTo(14 + STEP * 2, 57); k.quadraticCurveTo(17, 44, 23, 32); k.closePath(); }, 14, 32, 50, 57, HEX.R_LIGHT, HEX.CRIMSON, HEX.WOOD_D);
    solid(c, outline([[26, 33], [38, 33], [37, 44], [32, 49], [27, 44]]), 26, 33, 38, 49, HEX.SLATE_L, HEX.SLATE_D, HEX.INK, 1.6);
    for (const y of [38, 42]) circle(c, 32, y, 1.3, HEX.EMBER_L);
    // chain
    for (let i = 0; i < 6; i++) circle(c, 22 + i * 4, 46.5 + Math.sin((i / 5) * Math.PI) * 3.4, 1.8, HEX.SLATE_H, OUT, 1.2);
    sleeve(c, 41, 37, 46, 46 - STEP, HEX.R_LIGHT, HEX.CRIMSON, HEX.WOOD_D, HEX.FROST_H);
    // the brand
    const by = 42 + STEP;
    glowDot(c, 11, by - 1, 14, rgba(HEX.EMBER, 0.95));
    poly(c, star(10, by - 2, 7.5, 3, 5, -Math.PI / 2), HEX.EMBER_L, OUT, 1.4);
    circle(c, 10, by - 2, 2.2, HEX.WHITE);
    sleeve(c, 23, 37, 16, by + 4, HEX.R_LIGHT, HEX.CRIMSON, HEX.WOOD_D, HEX.FROST_H);
    // standing collar
    for (const s of [-1, 1]) solid(c, outline([[32 + s * 5, 37], [32 + s * 17, 24], [32 + s * 14, 38]]), 32 + s * 11 - 6, 24, 32 + s * 11 + 6, 38, HEX.R_LIGHT, HEX.CRIMSON, HEX.WOOD_D);
    solid(c, (k) => { k.moveTo(19.5, 18); k.quadraticCurveTo(20, 5, 32, 5); k.quadraticCurveTo(44, 5, 44.5, 18); k.quadraticCurveTo(44, 29, 32, 37); k.quadraticCurveTo(20, 29, 19.5, 18); k.closePath(); }, 19, 5, 45, 37, HEX.WHITE, HEX.FROST_H, HEX.SLATE_H);
    // hair, swept back to points
    solid(c, (k) => { k.moveTo(19, 23); k.quadraticCurveTo(11, 17, 13, 7); k.quadraticCurveTo(17, 10, 19, 8); k.bezierCurveTo(24, -2, 40, -2, 45, 8); k.quadraticCurveTo(47, 10, 51, 7); k.quadraticCurveTo(53, 17, 45, 23); k.quadraticCurveTo(44, 14, 37, 12); k.lineTo(32, 18); k.lineTo(27, 12); k.quadraticCurveTo(20, 14, 19, 23); k.closePath(); }, 12, 0, 52, 23, HEX.SLATE_L, HEX.SLATE_D, HEX.INK);
    c.strokeStyle = HEX.CRIMSON; c.lineWidth = 2.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(36, 3.5); c.quadraticCurveTo(41, 6, 42, 12); c.stroke();
    bigEye(c, 26.5, 22, HEX.EMBER, 3.4, 3.9); bigEye(c, 37.5, 22, HEX.EMBER, 3.4, 3.9);
    c.strokeStyle = OUT; c.lineWidth = 1.6; c.beginPath(); c.moveTo(22, 16.6); c.lineTo(30, 19); c.moveTo(42, 16.6); c.lineTo(34, 19); c.moveTo(29, 30.4); c.quadraticCurveTo(33, 31.4, 36, 28.8); c.stroke();
  }, 0.96);
}

// ---------- digits for damage numbers ----------
function drawDigits() {
  const chars = '0123456789!';
  for (const ch of chars) {
    make('d' + ch, 18, 24, (c) => {
      c.font = '700 22px "Chakra Petch", sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineWidth = 4; c.strokeStyle = HEX.INK; c.lineJoin = 'round';
      c.strokeText(ch, 9, 13); c.fillStyle = HEX.WHITE; c.fillText(ch, 9, 13);
    });
  }
}

// ---------- weapon/passive icons (atlas regions reused for HTML UI) ----------
function iconBG(c, col) {
  c.fillStyle = radial(c, 24, 24, 30, [[0, col], [1, HEX.PANEL]]);
  c.beginPath(); c.roundRect(1, 1, 46, 46, 8); c.fill();
}
function drawIcons() {
  const I = (name, col, fn) => make('icon_' + name, 48, 48, (c) => { iconBG(c, col); c.save(); fn(c); c.restore(); });
  const blit = (c, frame, x, y, s = 1, rot = 0) => {
    const f = frames[frame];
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s);
    c.drawImage(atlasCanvas, f.x * SS, f.y * SS, f.w * SS, f.h * SS, -f.w / 2, -f.h / 2, f.w, f.h);
    c.restore();
  };
  // weapons
  I('emberBolt', HEX.HFIRE_D, (c) => { blit(c, 'bolt', 30, 18, 0.9); blit(c, 'bolt', 18, 30, 1.1); });
  I('haloBlades', HEX.FROST_D, (c) => { blit(c, 'blade', 16, 16, 0.8, 0); blit(c, 'blade', 32, 32, 0.8, 3); c.strokeStyle = rgba(HEX.FROST_L, 0.5); c.lineWidth = 2.5; c.beginPath(); c.arc(24, 24, 13, 0, TAU); c.stroke(); });
  I('stormCoil', HEX.GLOOM_D, (c) => { c.strokeStyle = HEX.FROST_L; c.lineWidth = 2.5; c.shadowColor = HEX.R_BLUE; c.shadowBlur = 8; c.beginPath(); c.moveTo(28, 6); c.lineTo(16, 24); c.lineTo(26, 24); c.lineTo(18, 42); c.stroke(); });
  I('frostPulse', HEX.FROST_D, (c) => { blit(c, 'freeze', 24, 24, 1.1); c.strokeStyle = rgba(HEX.FROST_L, 0.7); c.lineWidth = 2.5; c.beginPath(); c.arc(24, 24, 19, 0, TAU); c.stroke(); });
  I('wispSwarm', HEX.SPIRIT_D, (c) => { blit(c, 'wisp', 16, 30); blit(c, 'wisp', 30, 16); blit(c, 'wisp', 32, 32, 0.7); });
  I('crescentArc', HEX.HEYE_D, (c) => { blit(c, 'slash', 26, 24, 0.33); });
  I('starfall', HEX.HFIRE_D, (c) => { blit(c, 'meteor', 22, 26, 0.9); blit(c, 'spark', 36, 12, 0.7); });
  I('moonglaive', HEX.GLOOM_D, (c) => { blit(c, 'glaive', 24, 24, 0.85); });
  I('prismBeam', HEX.ROSE_D, (c) => { const cols = [HEX.HEYE, HEX.EMBER_L, HEX.R_GREEN, HEX.FROST]; cols.forEach((col, i) => { c.strokeStyle = col; c.lineWidth = 2.5; c.beginPath(); c.moveTo(8, 40 - i * 3); c.lineTo(42, 10 + i * 4); c.stroke(); }); circle(c, 10, 38, 5, HEX.WHITE); });
  I('bloomMines', HEX.ROSE_D, (c) => { blit(c, 'mine', 24, 24, 1.1); });
  I('sparkDrones', HEX.MOSS_D, (c) => { blit(c, 'drone', 24, 24, 1.05); });
  I('sunRing', HEX.R_GOLD_D, (c) => { c.strokeStyle = HEX.EMBER_L; c.lineWidth = 4; c.setLineDash([6, 4]); c.beginPath(); c.arc(24, 24, 15, 0, TAU); c.stroke(); glowDot(c, 24, 24, 10, rgba(HEX.EMBER, 0.9)); });
  I('iceLance', HEX.SLATE_D, (c) => { blit(c, 'icicle', 24, 24, 1.3, -0.7); blit(c, 'icicle', 18, 32, 0.9, -0.7); });
  I('sanctum', HEX.R_GOLD_D, (c) => { blit(c, 'feather', 24, 18, 1); blit(c, 'feather', 22, 30, 1, 0.4); });
  I('gravewell', HEX.ROSE_D, (c) => { blit(c, 'vortex', 24, 24, 0.36); });
  // fusions
  I('cataclysm', HEX.HFIRE_D, (c) => { blit(c, 'meteor', 24, 24, 1.05); blit(c, 'bolt', 34, 14, 0.8); blit(c, 'bolt', 12, 34, 0.7); });
  I('thousandEdges', HEX.FROST_D, (c) => { for (let i = 0; i < 6; i++) blit(c, 'blade', 24 + Math.cos(i) * 13, 24 + Math.sin(i) * 13, 0.55, i); });
  I('tempestHeart', HEX.GLOOM_D, (c) => { blit(c, 'freeze', 24, 24, 1); c.strokeStyle = HEX.WHITE; c.lineWidth = 2.5; c.beginPath(); c.moveTo(34, 4); c.lineTo(26, 20); c.lineTo(34, 20); c.lineTo(24, 40); c.stroke(); });
  I('seraphChoir', HEX.GLOOM_D, (c) => { blit(c, 'wisp', 24, 24, 1.4); c.strokeStyle = HEX.WHITE; c.lineWidth = 2.5; for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; c.beginPath(); c.moveTo(24 + Math.cos(a) * 9, 24 + Math.sin(a) * 9); c.lineTo(24 + Math.cos(a) * 21, 24 + Math.sin(a) * 21); c.stroke(); } });
  I('eclipseDisc', HEX.ROSE_D, (c) => { circle(c, 24, 24, 15, HEX.INK, HEX.EMBER_L, 3); blit(c, 'glaive', 24, 24, 0.6); });
  I('hiveFoundry', HEX.WOOD, (c) => { blit(c, 'drone', 30, 18, 0.9); blit(c, 'mine', 16, 32, 0.8); });
  I('glacierSpire', HEX.FROST_D, (c) => { for (let i = 0; i < 5; i++) blit(c, 'icicle', 24, 24, 1, (i / 5) * TAU); });
  I('eventHorizon', HEX.PANEL, (c) => { blit(c, 'vortex', 24, 26, 0.34); blit(c, 'meteor', 32, 14, 0.55); blit(c, 'meteor', 13, 16, 0.4); });
  // passives
  I('might', HEX.HFIRE_D, (c) => { glowDot(c, 24, 24, 18, rgba(HEX.HFIRE, 0.9)); poly(c, [[24, 10], [33, 24], [24, 38], [15, 24]], HEX.R_BRONZE, OUT, 2); });
  I('haste', HEX.SLATE_D, (c) => { circle(c, 24, 24, 14, HEX.FROST_L, OUT, 2.5); c.strokeStyle = OUT; c.lineWidth = 2.5; c.beginPath(); c.moveTo(24, 24); c.lineTo(24, 14); c.moveTo(24, 24); c.lineTo(31, 28); c.stroke(); });
  I('reach', HEX.SLATE_D, (c) => { circle(c, 24, 24, 15, rgba(HEX.FROST_L, 0.25), HEX.FROST_L, 2.5); circle(c, 24, 24, 7, HEX.FROST_H, OUT, 2); });
  I('velocity', HEX.SLATE, (c) => { blit(c, 'feather', 24, 24, 1.2, -0.6); });
  I('multicast', HEX.GLOOM_D, (c) => { poly(c, [[24, 6], [34, 24], [24, 42], [14, 24]], HEX.MOON, OUT, 2); poly(c, [[24, 6], [34, 24], [24, 24]], HEX.WHITE); });
  I('vitality', HEX.WOOD, (c) => { blit(c, 'heart', 24, 25, 1.3); });
  I('regen', HEX.BOG_D, (c) => { c.fillStyle = HEX.R_GREEN; c.fillRect(20, 10, 8, 28); c.fillRect(10, 20, 28, 8); });
  I('swift', HEX.WOOD_D, (c) => { poly(c, [[12, 34], [16, 14], [26, 14], [26, 28], [36, 30], [36, 36], [12, 36]], HEX.WOOD_L, OUT, 2); c.strokeStyle = HEX.WHITE; c.lineWidth = 2.5; c.beginPath(); c.moveTo(4, 20); c.lineTo(12, 20); c.moveTo(2, 28); c.lineTo(10, 28); c.stroke(); });
  I('magnet', HEX.SLATE_D, (c) => { blit(c, 'magnet', 24, 24, 1.3); });
  I('luck', HEX.BOG_D, (c) => { for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.78; circle(c, 24 + Math.cos(a) * 7, 24 + Math.sin(a) * 7, 7, HEX.R_GREEN, OUT, 2); } circle(c, 24, 24, 3, HEX.BOG_D); });
  I('crit', HEX.HFIRE_D, (c) => { circle(c, 24, 24, 15, null, HEX.HFIRE, 3); circle(c, 24, 24, 7, null, HEX.HFIRE, 3); circle(c, 24, 24, 2.5, HEX.WHITE); });
  I('duration', HEX.WOOD, (c) => { poly(c, [[14, 8], [34, 8], [24, 24], [34, 40], [14, 40], [24, 24]], HEX.SKIN, OUT, 2.5); });
  I('armor', HEX.HULK_D, (c) => { poly(c, [[24, 6], [38, 12], [36, 28], [24, 42], [12, 28], [10, 12]], HEX.SLATE_H, OUT, 2.5); poly(c, [[24, 10], [34, 14], [33, 27], [24, 37]], HEX.SLATE_H); });
  I('growth', HEX.ROSE_D, (c) => { c.fillStyle = HEX.GLOOM; c.strokeStyle = OUT; c.lineWidth = 2.5; c.beginPath(); c.roundRect(11, 10, 26, 30, 3); c.fill(); c.stroke(); c.fillStyle = HEX.SLATE_H; c.fillRect(14, 12, 4, 26); glowDot(c, 28, 24, 7, rgba(HEX.BOG_L, 0.9)); });
  I('greed', HEX.WOOD, (c) => { blit(c, 'cinder', 18, 28, 1.4); blit(c, 'cinder', 30, 20, 1.4); });
  I('reservoir', HEX.ROSE_D, (c) => { c.fillStyle = HEX.SLATE; c.strokeStyle = OUT; c.lineWidth = 2.5; c.beginPath(); c.roundRect(14, 10, 20, 30, 6); c.fill(); c.stroke(); c.fillStyle = lin(c, 0, 22, 0, 38, [[0, HEX.ROSE_L], [1, HEX.R_PINK]]); c.beginPath(); c.roundRect(16, 22, 16, 16, 4); c.fill(); glowDot(c, 24, 28, 9, rgba(HEX.ROSE_L, 0.8)); c.fillStyle = HEX.SHROUD; c.fillRect(18, 6, 12, 5); });
  I('thorns', HEX.MOSS_D, (c) => { poly(c, [[24, 6], [38, 12], [36, 28], [24, 42], [12, 28], [10, 12]], HEX.MOSS, OUT, 2.5); for (const [x, y, a] of [[10, 12, -2.4], [38, 12, -0.7], [12, 28, 2.6], [36, 28, 0.5], [24, 42, 1.57], [24, 6, -1.57]]) poly(c, [[x + Math.cos(a) * 7, y + Math.sin(a) * 7], [x + Math.cos(a + 1.6) * 2.5, y + Math.sin(a + 1.6) * 2.5], [x + Math.cos(a - 1.6) * 2.5, y + Math.sin(a - 1.6) * 2.5]], HEX.BONE, OUT, 1.2); circle(c, 24, 24, 5, HEX.MOSS_L, OUT, 1.5); });
  I('pact', HEX.PANEL, (c) => { poly(c, star(24, 24, 15, 6.5, 5, -Math.PI / 2), HEX.VOID, HEX.WHITE, 2); circle(c, 24, 24, 3.5, HEX.WHITE); });
  I('overcharge', HEX.WOOD, (c) => { glowDot(c, 24, 24, 20, rgba(HEX.R_GOLD, 0.9)); poly(c, [[26, 6], [14, 26], [23, 26], [20, 42], [34, 20], [25, 20]], HEX.EMBER_H, OUT, 2); });
  I('heal', HEX.HEYE_D, (c) => { blit(c, 'heart', 24, 25, 1.3); });
  I('cinderBag', HEX.WOOD, (c) => { blit(c, 'cinder', 24, 24, 2); });
  // seals + keepsake
  const seal = (c, col, dark, hi) => {
    glowDot(c, 24, 24, 23, col.replace('1)', '0.45)'));
    c.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, r = i % 2 ? 17 : 20; c.lineTo(24 + Math.cos(a) * r, 24 + Math.sin(a) * r); } c.closePath();
    c.fillStyle = radial(c, 19, 18, 26, [[0, hi], [0.55, col], [1, dark]]); c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
    circle(c, 24, 24, 14, null, rgba(HEX.INK, 0.35), 1.6); circle(c, 24, 24, 12.8, null, rgba(HEX.WHITE, 0.25), 1.2);
  };
  I('seal_dawn', HEX.R_GOLD_D, (c) => {
    seal(c, HEX.EMBER_L, HEX.R_GOLD_D, HEX.EMBER_H);
    c.fillStyle = HEX.EMBER_H; c.strokeStyle = HEX.R_GOLD_D; c.lineWidth = 1.4; c.beginPath(); c.arc(24, 30, 7, Math.PI, 0); c.fill(); c.stroke();
    c.strokeStyle = HEX.EMBER_H; c.lineWidth = 2.5; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i < 5; i++) { const a = Math.PI + 0.35 + i * 0.6; c.moveTo(24 + Math.cos(a) * 10, 30 + Math.sin(a) * 10); c.lineTo(24 + Math.cos(a) * 14, 30 + Math.sin(a) * 14); } c.moveTo(12, 31); c.lineTo(36, 31); c.stroke();
  });
  I('seal_swift', HEX.SLATE_D, (c) => {
    seal(c, HEX.SLATE_H, HEX.SLATE, HEX.FROST_H);
    c.beginPath(); c.moveTo(14, 33); c.quadraticCurveTo(14, 16, 33, 14); c.quadraticCurveTo(28, 22, 30, 24); c.quadraticCurveTo(24, 26, 26, 28); c.quadraticCurveTo(20, 30, 14, 33);
    c.fillStyle = HEX.WHITE; c.fill(); c.lineWidth = 1.6; c.strokeStyle = HEX.SLATE_D; c.stroke();
    c.strokeStyle = HEX.SLATE_H; c.lineWidth = 1.2; c.beginPath(); c.moveTo(16, 31); c.quadraticCurveTo(22, 22, 31, 16); c.stroke();
  });
  I('seal_ember', HEX.HFIRE_D, (c) => {
    seal(c, HEX.HFIRE, HEX.HFIRE_D, HEX.EMBER_L);
    c.beginPath(); c.moveTo(24, 35); c.bezierCurveTo(14, 34, 15, 25, 20, 21); c.bezierCurveTo(20, 17, 23, 14, 25, 12); c.bezierCurveTo(26, 17, 30, 19, 31, 24); c.bezierCurveTo(34, 31, 30, 35, 24, 35);
    c.fillStyle = HEX.EMBER_L; c.fill(); c.lineWidth = 1.6; c.strokeStyle = HEX.HFIRE_D; c.stroke();
    c.beginPath(); c.moveTo(24, 33); c.quadraticCurveTo(19, 31, 22, 26); c.quadraticCurveTo(26, 28, 26, 31); c.fillStyle = HEX.R_LIGHT; c.fill();
  });
  I('seal_iron', HEX.SLATE_D, (c) => {
    seal(c, HEX.SLATE_L, HEX.SLATE_D, HEX.SLATE_H);
    poly(c, [[24, 12], [34, 16], [33, 27], [24, 36], [15, 27], [14, 16]], HEX.SLATE, HEX.SLATE_H, 1.6);
    poly(c, [[24, 14], [32, 17.5], [31, 26], [24, 33]], HEX.SLATE);
    c.strokeStyle = HEX.SLATE_H; c.lineWidth = 1.6; c.beginPath(); c.moveTo(24, 14); c.lineTo(24, 33); c.moveTo(16.5, 21); c.lineTo(31.5, 21); c.stroke();
  });
  I('seal_fellow', HEX.MOSS_D, (c) => {
    seal(c, HEX.SPIRIT, HEX.SPIRIT_D, HEX.SPIRIT_L);
    for (const [x, y, col] of [[17, 29, HEX.EMBER_H], [31, 29, HEX.EMBER_H], [24, 21, HEX.R_LIGHT]]) {
      circle(c, x, y - 4, 3.2, col, HEX.MOSS_D, 1.4);
      c.beginPath(); c.moveTo(x - 4.4, y + 7); c.quadraticCurveTo(x, y - 3, x + 4.4, y + 7); c.closePath(); c.fillStyle = col; c.fill(); c.lineWidth = 1.4; c.stroke();
    }
    c.strokeStyle = HEX.MOSS_D; c.lineWidth = 1.6; c.beginPath(); c.moveTo(21, 31); c.lineTo(27, 31); c.moveTo(20, 24); c.lineTo(22, 28); c.moveTo(28, 24); c.lineTo(26, 28); c.stroke();
  });
  I('keepsake', HEX.ROSE_D, (c) => {
    glowDot(c, 24, 28, 18, rgba(HEX.EMBER_L, 0.5));
    c.strokeStyle = HEX.EMBER_L; c.lineWidth = 2.5; c.beginPath(); c.moveTo(14, 6); c.quadraticCurveTo(24, 20, 34, 6); c.stroke();
    c.strokeStyle = HEX.EMBER_L; c.lineWidth = 2.5; c.beginPath(); c.arc(24, 15, 3, 0, TAU); c.stroke();
    poly(c, [[24, 18], [35, 28], [24, 42], [13, 28]], lin(c, 13, 18, 35, 42, [[0, HEX.EMBER_H], [0.5, HEX.EMBER], [1, HEX.R_GOLD_D]]), OUT, 2.5);
    poly(c, [[24, 18], [35, 28], [24, 28]], rgba(HEX.WHITE, 0.45));
    circle(c, 24, 29, 3.6, HEX.HFIRE, OUT, 1.4); circle(c, 23, 28, 1.1, HEX.WHITE);
  });
}

// ---------- ground tile (separate texture for TilingSprite) ----------
export function makeGroundCanvas(pal) {
  seed = groundSeed;
  const S = 512;
  const g = document.createElement('canvas');
  g.width = S; g.height = S;
  const c = g.getContext('2d');
  c.fillStyle = pal.base;
  c.fillRect(0, 0, S, S);
  // tile-safe stamping: draw everything wrapped
  const stamp = (fn) => { for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { c.save(); c.translate(ox, oy); fn(); c.restore(); } };
  for (let i = 0; i < 70; i++) {
    const x = rnd() * S, y = rnd() * S, r = 30 + rnd() * 90;
    const cols = pal.blobs;
    const col = cols[(rnd() * cols.length) | 0];
    stamp(() => { c.fillStyle = radial(c, x, y, r, [[0, col], [1, 'rgba(0,0,0,0)']]); c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); });
  }
  // flagstone path fragments
  for (let i = 0; i < 18; i++) {
    const x = rnd() * S, y = rnd() * S, w = 18 + rnd() * 26, h = 12 + rnd() * 16, a = rnd() * 0.6;
    stamp(() => {
      c.save(); c.translate(x, y); c.rotate(a);
      c.fillStyle = pal.stone; c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 2.5;
      c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, 4); c.fill(); c.stroke();
      c.restore();
    });
  }
  // cracks
  c.lineCap = 'round';
  for (let i = 0; i < 24; i++) {
    let x = rnd() * S, y = rnd() * S;
    const pts = [[x, y]];
    for (let k = 0; k < 4; k++) { x += (rnd() - 0.5) * 30; y += (rnd() - 0.5) * 30; pts.push([x, y]); }
    stamp(() => {
      c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (const p of pts) c.lineTo(p[0], p[1]); c.stroke();
    });
  }
  // speckle
  for (let i = 0; i < 1600; i++) {
    const x = rnd() * S, y = rnd() * S;
    c.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.12)';
    c.fillRect(x, y, 2, 2);
  }
  return g;
}

// ---------- vignette (screen-space darkness: "the Gloam") ----------
export function makeVignetteCanvas() {
  const S = 512;
  const g = document.createElement('canvas');
  g.width = S; g.height = S;
  const c = g.getContext('2d');
  c.fillStyle = radial(c, S / 2, S / 2, S * 0.72, [[0, rgba(HEX.INK, 0)], [0.45, rgba(HEX.INK, 0)], [0.8, rgba(HEX.INK, 0.55)], [1, rgba(HEX.INK, 0.9)]]);
  c.fillRect(0, 0, S, S);
  return g;
}

// white edge glow (transparent centre): tinted + additive for hurt flashes and the Kindle glow
export function makeEdgeGlowCanvas() {
  const S = 512;
  const g = document.createElement('canvas');
  g.width = S; g.height = S;
  const c = g.getContext('2d');
  c.fillStyle = radial(c, S / 2, S / 2, S * 0.72, [[0, rgba(HEX.WHITE, 0)], [0.5, rgba(HEX.WHITE, 0)], [0.82, rgba(HEX.WHITE, 0.35)], [1, rgba(HEX.WHITE, 0.8)]]);
  c.fillRect(0, 0, S, S);
  return g;
}

// Icons are only ever shown as <img>, so they live on their own sheet and leave atlas rows to the sprites.
const iconCanvas = document.createElement('canvas');
function drawIconSheet() {
  const keep = [actx, sx, sy, sh];
  iconCanvas.width = SIZE * SS; iconCanvas.height = 256 * SS;
  actx = iconCanvas.getContext('2d');
  sx = sy = sh = 0;
  drawIcons();
  [actx, sx, sy, sh] = keep;
}

export function buildAtlas() {
  drawFX();
  drawProjectiles();
  drawPickups();
  drawCharacters();
  drawNewBearers();
  drawObjectives();
  drawEnemies();
  drawDecor();
  drawDigits();
  drawIconSheet();
  groundSeed = seed;
  if (import.meta.env.DEV) { window.__frames = frames; window.__grads = gradCounts; window.__atlasUse = sy + sh; }
  const source = new CanvasSource({ resource: atlasCanvas, resolution: SS, scaleMode: 'linear', autoGenerateMipmaps: false });
  for (const k in frames) {
    if (k.startsWith('icon_')) continue;
    const f = frames[k];
    T[k] = new Texture({ source, frame: new Rectangle(f.x, f.y, f.w, f.h) });
  }
  for (const n of Object.keys(frames)) {
    if (!/^(matron|colossus|herald|tyrant|hollow)\d+$/.test(n)) continue;
    if (frames[n + '_w']) { bossFlashTex[n] = T[n + '_w']; continue; }
    const src = frames[n];
    const cv = document.createElement('canvas');
    cv.width = src.w * SS; cv.height = src.h * SS;
    const img = actx.getImageData(src.x * SS, src.y * SS, src.w * SS, src.h * SS);
    whitenImage(img);
    cv.getContext('2d').putImageData(img, 0, 0);
    bossFlashTex[n] = new Texture({
      source: new CanvasSource({ resource: cv, resolution: SS, scaleMode: 'linear', autoGenerateMipmaps: false }),
    });
  }
  return T;
}

const iconCache = {};
export function iconURL(name) {
  if (iconCache[name]) return iconCache[name];
  const icon = frames['icon_' + name], f = icon || frames[name];
  if (!f) return '';
  const cv = document.createElement('canvas');
  cv.width = f.w * SS; cv.height = f.h * SS;
  cv.getContext('2d').drawImage(icon ? iconCanvas : atlasCanvas, f.x * SS, f.y * SS, f.w * SS, f.h * SS, 0, 0, f.w * SS, f.h * SS);
  return (iconCache[name] = cv.toDataURL());
}
export function spriteURL(name, scale = 1) {
  const key = name + '@' + scale;
  if (iconCache[key]) return iconCache[key];
  const f = frames[name];
  const cv = document.createElement('canvas');
  cv.width = f.w * scale; cv.height = f.h * scale;
  const c = cv.getContext('2d');
  c.imageSmoothingEnabled = true;
  const ft = FOOT[name.replace(/(\d+|_s\d)$/, '')];
  if (ft) { c.save(); c.scale(scale, scale); shadow(c, ft.x + f.w / 2, ft.y, ft.rx, ft.ry, ft.alpha); c.restore(); }
  c.drawImage(atlasCanvas, f.x * SS, f.y * SS, f.w * SS, f.h * SS, 0, 0, f.w * scale, f.h * scale);
  return (iconCache[key] = cv.toDataURL());
}
