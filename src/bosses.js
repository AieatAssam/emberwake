// Boss sprites. Smooth volume shading only: no tiled ramps, no noise.
// Frames 0–7 are the idle/move cycle. Later frames are the attack the boss already has.

const WALK = 8;

export function drawBosses(make, H) {
  const { HEX, rgba, OUT, TAU, lin, radial, circle, ellipse, poly, shadow, glowDot, solid, outline, glare } = H;
  // tapered limb segment
  const limb = (c, x0, y0, x1, y1, w0, w1, L, M, D, lw = 4) => {
    const a = Math.atan2(y1 - y0, x1 - x0) + Math.PI / 2, px = Math.cos(a), py = Math.sin(a), m = Math.max(w0, w1);
    solid(c, outline([[x0 + px * w0, y0 + py * w0], [x1 + px * w1, y1 + py * w1], [x1 - px * w1, y1 - py * w1], [x0 - px * w0, y0 - py * w0]]),
      Math.min(x0, x1) - m, Math.min(y0, y1) - m, Math.max(x0, x1) + m, Math.max(y0, y1) + m, L, M, D, lw);
  };
  drawMatron();
  drawColossus();
  drawHerald();
  drawTyrant();
  drawHollow();

  // A brood spider met head-on: fanged skull low in front, the swollen egg sac towering behind it
  function drawMatron() {
    const FW = 208, FH = 148;
    const LEGS = [[56, 88, 44, 135], [76, 70, 68, 132], [86, 52, 84, 122], [80, 34, 89, 104]];
    for (let f = 0; f < 12; f++) make('matron' + f, FW, FH, (c) => {
      const atk = f >= WALK ? f - WALK : -1;
      const phase = ((f % WALK) / WALK) * TAU;
      const rear = atk === 0 || atk === 1;
      const bob = atk < 0 ? Math.sin(phase * 2) * 2.5 : [-5, -8, 5, 1][atk];
      const pulse = atk < 0 ? 1 + Math.sin(phase) * 0.05 : [1.12, 1.2, 1.02, 1][atk];
      const mand = atk < 0 ? 2 + Math.sin(phase * 2) * 2 : [7, 12, 5, 3][atk];
      c.lineJoin = 'round'; c.lineCap = 'round';
      shadow(c, 104, 136, 66, 6);
      const leg = (i, s) => {
        const ph = phase + i * 2.2 + (s < 0 ? Math.PI : 0);
        const swing = atk < 0 ? Math.sin(ph) : 0, lift = atk < 0 ? Math.max(0, Math.cos(ph)) : 0;
        let [kx, ky, fx, fy] = LEGS[i];
        if (rear && i < 2) [kx, ky, fx, fy] = i ? [82, 58, 90, 22 - atk * 6] : [58, 50, 64, 14 - atk * 3];
        if (atk === 2 && i < 2) { fx += 8; ky -= 8; }
        kx = 104 + s * (kx + swing * 5); ky += bob * 0.6 - lift * 9;
        fx = 104 + s * Math.min(90, fx + swing * 9); fy -= lift * 13;
        limb(c, 104 + s * (22 + i * 5), 84 - i * 5 + bob, kx, ky, 8 - i * 0.6, 5.5, HEX.BROOD_L, HEX.BROOD_L, HEX.BROOD);
        // spur on the knee, then a shin that tapers to a bone claw
        poly(c, [[kx - 5, ky], [kx + s * 5, ky - 11], [kx + 5, ky]], HEX.ROSE, OUT, 2.5);
        limb(c, kx, ky, fx, fy, 5.5, 2, HEX.ROSE, HEX.BROOD_L, HEX.BROOD);
        circle(c, kx, ky, 5, HEX.BROOD_L, OUT, 2.5);
        const a = Math.atan2(fy - ky, fx - kx), ca = Math.cos(a), sa = Math.sin(a);
        poly(c, [[fx - ca * 9 - sa * 3, fy - sa * 9 + ca * 3], [fx + ca * 5, fy + sa * 5], [fx - ca * 9 + sa * 3, fy - sa * 9 - ca * 3]], HEX.BONE, OUT, 2.5);
      };
      for (let i = 3; i >= 2; i--) for (const s of [-1, 1]) leg(i, s);
      // egg sac: split plates over a lit brood
      const ay = 54 + bob * 0.4, rx = 56 * pulse, ry = 37 * pulse;
      solid(c, (k) => k.ellipse(104, ay, rx, ry, 0, 0, TAU), 104 - rx, ay - ry, 104 + rx, ay + ry, HEX.ROSE, HEX.BROOD_L, HEX.BROOD, 4);
      for (const s of [-1, 1]) for (const k of [0, 1]) {
        const x = 104 + s * (rx * (0.72 + k * 0.14)), y = ay - ry * (0.62 - k * 0.5);
        poly(c, [[x - s * 5, y - 5], [x + s * 10, y - 9], [x + s * 2, y + 6]], HEX.ROSE_L, OUT, 2.5);
      }
      for (const [dx, dy, r] of [[-30, -4, 10], [-8, -20, 9], [16, -12, 12], [38, 2, 8.5], [-44, 12, 7]]) {
        const x = 104 + dx * pulse, y = ay + dy * pulse;
        glowDot(c, x, y, r * 2, rgba(HEX.ROSE_L, 0.6));
        circle(c, x, y, r, radial(c, x - r * 0.4, y - r * 0.4, r * 1.5, [[0, HEX.ROSE_L], [0.55, HEX.ROSE], [1, HEX.ROSE_D]]), OUT, 2.5);
        circle(c, x - r * 0.3, y + 1, r * 0.17, HEX.WHITE); circle(c, x + r * 0.3, y + 1, r * 0.17, HEX.WHITE);
        ellipse(c, x - r * 0.35, y - r * 0.55, r * 0.3, r * 0.16, HEX.WHITE);
      }
      for (let i = 1; i >= 0; i--) for (const s of [-1, 1]) leg(i, s);
      // skull: heavy brow, hooked fangs around a lit throat
      const y = 98 + bob;
      solid(c, (k) => {
        k.moveTo(70, y - 10); k.lineTo(62, y - 24); k.lineTo(80, y - 21); k.quadraticCurveTo(104, y - 33, 128, y - 21); k.lineTo(146, y - 24); k.lineTo(138, y - 10);
        k.quadraticCurveTo(142, y + 12, 124, y + 20); k.lineTo(84, y + 20); k.quadraticCurveTo(66, y + 12, 70, y - 10); k.closePath();
      }, 62, y - 30, 146, y + 22, HEX.ROSE_L, HEX.BROOD_L, HEX.BROOD, 4);
      ellipse(c, 84, y - 16, 8, 3, rgba(HEX.WHITE, 0.8));
      ellipse(c, 104, y + 15, 16 + mand * 0.4, 7 + mand * 0.45, HEX.INK);
      ellipse(c, 104, y + 17, 9, 3 + mand * 0.3, HEX.HEYE);
      for (const s of [-1, 1]) {
        const o = mand * 0.8;
        solid(c, (k) => {
          k.moveTo(104 + s * 26, y + 8); k.quadraticCurveTo(104 + s * (32 + o), y + 26, 104 + s * (9 + o), y + 38);
          k.quadraticCurveTo(104 + s * (16 + o), y + 24, 104 + s * 12, y + 12); k.closePath();
        }, 104 + s * 20 - 14, y + 8, 104 + s * 20 + 14, y + 38, HEX.WHITE, HEX.BONE, HEX.ROSE, 2.5);
        glare(c, 104 + s * 16, y - 3, 8.5, s, HEX.HGLARE);
        eye(c, 104 + s * 31, y - 5, 3.2); eye(c, 104 + s * 25, y - 15, 2.6); eye(c, 104 + s * 8, y - 17, 2.6);
      }
    });
    function eye(c, x, y, r) { glowDot(c, x, y, r * 2.2, rgba(HEX.HEYE, 0.7)); circle(c, x, y, r, HEX.HEYE, OUT, 1.4); circle(c, x - r * 0.3, y - r * 0.3, r * 0.35, HEX.WHITE); }
  }

  // A walking volcano: crags on its back, a furnace for a heart, fists that touch the ground
  function drawColossus() {
    const [L, M, D] = [HEX.HULK_L, HEX.HULK, HEX.HULK_D];
    for (let f = 0; f < 11; f++) make('colossus' + f, 190, 190, (c) => {
      const atk = f >= WALK ? f - WALK : -1;
      const w = atk < 0 ? Math.sin(((f % WALK) / WALK) * TAU) : 0;
      const bob = atk < 0 ? -Math.abs(w) * 4 : [-7, 9, 4][atk], sx = w * 5, heat = atk < 0 ? 0.55 : [1, 1, 0.7][atk];
      c.lineJoin = 'round'; c.lineCap = 'round';
      shadow(c, 95, 174, 64, 8);
      for (const s of [-1, 1]) {
        const up = Math.max(0, w * s) * 11, x = 95 + s * 27;
        limb(c, x, 134 + bob, x + s * 3, 162 - up, 17, 14, L, D, D);
        solid(c, outline([[x - 17, 178 - up], [x - 15, 163 - up], [x + 15, 163 - up], [x + 19, 178 - up]]), x - 17, 162 - up, x + 19, 179 - up, L, M, D, 4);
      }
      // crags, hot at the root
      for (const [x, y, tx, ty, b] of [[52, 56, 34, 24, 13], [138, 56, 158, 26, 13], [76, 44, 68, 8, 14], [116, 44, 126, 10, 14]]) {
        const X = x + sx, Y = y + bob, tX = tx + sx, tY = Math.max(6, ty + bob);
        solid(c, outline([[X - b, Y + 8], [tX - 3, tY + 6], [tX + 2, tY], [tX + 6, tY + 9], [X + b, Y + 8]]), Math.min(X - b, tX), tY, Math.max(X + b, tX), Y + 8, L, M, D, 4);
        glowDot(c, X, Y + 2, 15, rgba(HEX.HFIRE, heat));
        c.strokeStyle = HEX.HFIRE; c.lineWidth = 2.5; c.beginPath(); c.moveTo(X, Y + 4); c.lineTo((X + tX) / 2 + 2, (Y + tY) / 2 + 6); c.stroke();
      }
      const arm = (s) => {
        const sw = w * s * 10;
        const [hx, hy] = atk === 0 ? [95 + s * 58, 30] : atk === 1 ? [95 + s * 42, 154] : atk === 2 ? [95 + s * 58, 142] : [95 + s * 67, 132 - sw];
        const X = 95 + s * 55 + sx, Y = 74 + bob;
        const ex = atk === 0 ? 95 + s * 72 : (X + hx) / 2 + s * 9, ey = atk === 0 ? 62 : (Y + hy) / 2;
        limb(c, X, Y, ex, ey, 14, 12, L, M, D);
        glowDot(c, ex, ey, 14, rgba(HEX.HFIRE, heat)); circle(c, ex, ey, 8, HEX.HFIRE_B, OUT, 2.5); circle(c, ex - 1, ey - 1, 4, HEX.HFIRE_H);
        limb(c, ex, ey, hx, hy, 11, 15, L, M, D);
        solid(c, outline([[hx - 19, hy - 9], [hx - 11, hy - 18], [hx + 12, hy - 18], [hx + 19, hy - 8], [hx + 18, hy + 12], [hx + 9, hy + 19], [hx - 11, hy + 19], [hx - 19, hy + 11]]), hx - 19, hy - 18, hx + 19, hy + 19, L, M, D, 4);
        c.strokeStyle = OUT; c.lineWidth = 2.5;
        c.beginPath(); for (const k of [-7, 1, 9]) { c.moveTo(hx + k, hy + 18); c.lineTo(hx + k - 1, hy + 6); } c.stroke();
        c.strokeStyle = HEX.HFIRE; c.lineWidth = 2.5; c.beginPath(); c.moveTo(hx - 13, hy - 7); c.lineTo(hx - 3, hy - 1); c.lineTo(hx + 4, hy - 9); c.lineTo(hx + 13, hy - 4); c.stroke();
        solid(c, outline([[X - 21, Y + 8], [X - 18, Y - 13], [X - 2, Y - 21], [X + 17, Y - 15], [X + 21, Y + 6], [X + 6, Y + 17], [X - 11, Y + 17]]), X - 21, Y - 21, X + 21, Y + 17, L, M, D, 4);
        poly(c, [[X - 14, Y - 4], [X - 9, Y - 12], [X + 1, Y - 15], [X - 5, Y - 5]], rgba(HEX.WHITE, 0.4));
      };
      if (atk !== 1) { arm(-1); arm(1); }
      const X = 95 + sx, Y = bob;
      solid(c, outline([[X - 47, 78 + Y], [X - 36, 52 + Y], [X, 40 + Y], [X + 36, 52 + Y], [X + 47, 78 + Y], [X + 38, 120 + Y], [X + 24, 146 + Y], [X - 24, 146 + Y], [X - 38, 120 + Y]]), X - 47, 40 + Y, X + 47, 146 + Y, L, M, D, 4);
      // furnace, with the rock split around it
      glowDot(c, X, 112 + Y, 38, rgba(HEX.HFIRE, heat));
      c.strokeStyle = HEX.HFIRE; c.lineWidth = 4;
      c.beginPath();
      for (const s of [-1, 1]) { c.moveTo(X + s * 13, 104 + Y); c.lineTo(X + s * 25, 96 + Y); c.lineTo(X + s * 33, 101 + Y); c.moveTo(X + s * 12, 121 + Y); c.lineTo(X + s * 22, 128 + Y); c.lineTo(X + s * 20, 139 + Y); }
      c.stroke();
      c.strokeStyle = HEX.HFIRE_H; c.lineWidth = 1.4; c.stroke();
      poly(c, [[X, 94 + Y], [X + 15, 104 + Y], [X + 13, 123 + Y], [X, 133 + Y], [X - 13, 123 + Y], [X - 15, 104 + Y]], HEX.HFIRE_B, OUT, 4);
      poly(c, [[X, 101 + Y], [X + 8, 108 + Y], [X + 7, 119 + Y], [X, 125 + Y], [X - 7, 119 + Y], [X - 8, 108 + Y]], radial(c, X, 112 + Y, 13, [[0, HEX.WHITE], [0.5, HEX.HFIRE_H], [1, HEX.HFIRE]]));
      // head thrust forward out of the shoulders, jaw like a grate
      const y = 68 + Y + (atk === 1 ? 6 : 0);
      solid(c, outline([[X - 25, y - 3], [X - 20, y - 19], [X, y - 26], [X + 20, y - 19], [X + 25, y - 3], [X + 18, y + 18], [X - 18, y + 18]]), X - 25, y - 26, X + 25, y + 18, L, M, D, 4);
      poly(c, [[X - 19, y - 7], [X - 14, y - 17], [X - 2, y - 21], [X - 7, y - 10]], rgba(HEX.WHITE, 0.45));
      poly(c, [[X - 24, y - 5], [X, y + 1], [X + 24, y - 5], [X + 19, y + 6], [X - 19, y + 6]], HEX.INK);
      glare(c, X - 10, y + 1, 6, -1, HEX.HFIRE_H); glare(c, X + 10, y + 1, 6, 1, HEX.HFIRE_H);
      c.beginPath(); c.roundRect(X - 12, y + 8, 24, 7, 2); c.fillStyle = HEX.HFIRE; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
      c.beginPath(); for (const k of [-6, 0, 6]) { c.moveTo(X + k, y + 8); c.lineTo(X + k, y + 15); } c.stroke();
      if (atk === 1) { arm(-1); arm(1); }
      if (atk > 0) for (const [dx, r] of [[-66, 5], [-20, 4], [16, 5], [64, 4]]) circle(c, 95 + dx, 176 - r - (atk === 1 ? 4 : 0), r, HEX.HULK_L, OUT, 1.4);
    });
  }

  // Antlered crier in a rotting mantle, carrying the Tyrant's colours
  function drawHerald() {
    for (let f = 0; f < 12; f++) make('herald' + f, 90, 120, (c) => {
      const atk = f >= WALK ? f - WALK : -1;
      const t = ((f % WALK) / WALK) * TAU;
      const bob = atk < 0 ? Math.sin(t) * 3 : [1, -3, 2, 0][atk];
      const hem = atk < 0 ? Math.sin(t + 0.8) * 5 : [2, -5, 5, 1][atk];
      const cl = atk < 0 ? Math.sin(t + 1) * 4 : [2, 6, 3, -2][atk];
      c.lineJoin = 'round'; c.lineCap = 'round';
      shadow(c, 52, 110, 18, 4, 0.28);
      c.save();
      c.globalAlpha = atk < 0 ? 1 : [0.88, 0.42, 0.14, 0.66][atk];
      // antlers
      for (const [col, lw] of [[OUT, 8], [HEX.BONE, 2.5]]) {
        c.strokeStyle = col; c.lineWidth = lw; c.beginPath();
        for (const s of [-1, 1]) {
          c.moveTo(54 + s * 7, 30 + bob); c.quadraticCurveTo(54 + s * 20, 26 + bob, 54 + s * 21, 10 + bob);
          c.moveTo(54 + s * 14, 26 + bob); c.lineTo(54 + s * 11, 13 + bob); c.moveTo(54 + s * 20, 19 + bob); c.lineTo(54 + s * 28, 14 + bob);
        }
        c.stroke();
      }
      const y = bob;
      solid(c, (k) => {
        k.moveTo(54, 34 + y); k.bezierCurveTo(72, 38 + y, 78, 56 + y, 78, 74); k.lineTo(80, 100); k.lineTo(71 + hem * 0.4, 94); k.lineTo(66 + hem, 112);
        k.lineTo(58 + hem * 0.4, 98); k.lineTo(50 + hem, 113); k.lineTo(43 + hem * 0.4, 97); k.lineTo(35 + hem * 0.6, 108); k.lineTo(30, 96);
        k.bezierCurveTo(28, 64 + y, 34, 38 + y, 54, 34 + y); k.closePath();
      }, 28, 34 + y, 80, 112, HEX.ASH_L, HEX.ASH_L, HEX.ASH, 4);
      // deep folds
      c.strokeStyle = HEX.ASH; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(47, 62 + y); c.quadraticCurveTo(42, 80, 45 + hem * 0.4, 95); c.moveTo(62, 62 + y); c.quadraticCurveTo(67, 80, 63 + hem * 0.4, 97); c.stroke();
      // bone mantle
      for (const [x, dy, r] of [[36, 6, 6], [72, 6, 6], [45, 9, 5.5], [63, 9, 5.5], [54, 11, 6]]) solid(c, outline([[x - r, 48 + y + dy - r], [x + r, 48 + y + dy - r], [x + r * 0.5, 48 + y + dy + r * 0.4], [x, 48 + y + dy + r * 1.7], [x - r * 0.5, 48 + y + dy + r * 0.4]]), x - r, 42 + y + dy, x + r, 58 + y + dy, HEX.WHITE, HEX.BONE, HEX.SLATE_H, 1.6);
      // hood
      solid(c, (k) => { k.moveTo(54, 20 + y); k.bezierCurveTo(70, 23 + y, 71, 40 + y, 65, 52 + y); k.lineTo(43, 52 + y); k.bezierCurveTo(37, 40 + y, 38, 23 + y, 54, 20 + y); k.closePath(); }, 38, 20 + y, 70, 52 + y, HEX.SPIRIT_L, HEX.ASH_L, HEX.ASH, 4);
      ellipse(c, 54, 39 + y, 9, 10, HEX.INK);
      glare(c, 49.6, 37 + y, 3.6, -1, HEX.FROST_H); glare(c, 58.4, 37 + y, 3.6, 1, HEX.FROST_H);
      // standard, flying
      c.strokeStyle = OUT; c.lineWidth = 8; c.beginPath(); c.moveTo(17, 111); c.lineTo(17, 12); c.stroke();
      c.strokeStyle = HEX.WOOD_L; c.lineWidth = 2.5; c.stroke();
      poly(c, [[12, 13], [17, 4], [22, 13], [17, 17]], HEX.BONE, OUT, 2.5);
      solid(c, (k) => {
        k.moveTo(18, 20); k.quadraticCurveTo(27, 17 + cl * 0.5, 38, 22 + cl * 0.4); k.quadraticCurveTo(42, 34, 37 + cl * 0.6, 46 + cl * 0.4); k.lineTo(32, 42); k.lineTo(29 + cl * 0.6, 55 + cl * 0.3); k.lineTo(24, 46); k.lineTo(18, 54); k.closePath();
      }, 16, 18, 41, 56, HEX.HEYE, HEX.HEYE, HEX.HEYE_D, 2.5);
      circle(c, 28, 32 + cl * 0.2, 5, HEX.INK); circle(c, 28, 32 + cl * 0.2, 2.6, HEX.SOL);
      // the hand that holds it
      limb(c, 36, 66 + y, 20, 72 + y * 0.5, 6, 4, HEX.ASH_L, HEX.ASH_L, HEX.ASH, 2.5);
      for (const k of [0, 4, 8]) ellipse(c, 17, 68 + k + y * 0.5, 5, 2, HEX.BONE, OUT, 1.4);
      c.restore();
      if (atk >= 0) {
        const lift = [4, 14, 26, 8][atk];
        for (let i = 0; i < 6; i++) ellipse(c, 28 + i * 9, 84 - lift - (i % 3) * 9, 4, 1.8, i % 2 ? HEX.ASH_L : HEX.SPIRIT);
      }
    });
  }

  // The eclipse itself: a black sun in a ring of fire, with a crown of blades and a furnace mouth
  function drawTyrant() {
    const hot = [[0, HEX.SOL_H], [0.74, HEX.SOL_H], [0.9, HEX.SOL], [1, HEX.HFIRE]];
    const fit = (x, y) => [Math.max(-114, Math.min(114, x)), Math.max(-142, Math.min(86, y))];
    for (let f = 0; f < 12; f++) make('tyrant' + f, 240, 240, (c) => {
      const atk = f >= WALK ? f - WALK : -1, idle = atk < 0, wind = atk === 0 || atk === 1;
      const phase = idle ? (f / WALK) * TAU : (f - WALK + 1) * 0.95;
      c.save(); c.translate(120, 148);
      c.lineJoin = 'round'; c.lineCap = 'round';
      shadow(c, 0, 76, 34, 4, 0.26);
      // flames: broad curling tongues, long ones and short ones, all leaning the way the fire turns
      const n = 16;
      for (const layer of [0, 1]) for (let i = 0; i < n; i++) {
        if (i % 2 !== layer) continue;
        const a = (i / n) * TAU + Math.sin(phase + i * 1.7) * 0.05;
        const len = (layer ? 22 : 32) + Math.sin(phase + i * 2.1) * 10 + (wind ? (atk ? 34 : 26) : atk === 2 ? -12 : 0);
        const lean = 0.2 + Math.sin(phase + i) * 0.09, b = 0.21, R = 66;
        const p = (ang, r) => fit(Math.cos(ang) * r, Math.sin(ang) * r);
        const [ax, ay] = p(a - b, R), [bx, by] = p(a + b, R), [tx, ty] = p(a + lean, R + len), [mx, my] = p(a - b * 0.5, R + len * 0.6), [nx, ny] = p(a + b * 1.1, R + len * 0.35);
        c.beginPath(); c.moveTo(ax, ay); c.quadraticCurveTo(mx, my, tx, ty); c.quadraticCurveTo(nx, ny, bx, by); c.closePath();
        c.fillStyle = lin(c, Math.cos(a) * 62, Math.sin(a) * 62, tx, ty, hot); c.fill();
        c.lineWidth = 2.5; c.strokeStyle = HEX.HFIRE; c.stroke();
      }
      const halo = wind ? 86 : 81 + (idle ? Math.cos(phase * 2) : 0);
      c.fillStyle = radial(c, 0, 0, halo, [[0, HEX.SOL_H], [0.9, HEX.SOL_H], [0.96, HEX.SOL], [1, HEX.HFIRE]]);
      c.beginPath(); c.arc(0, 0, halo, 0, TAU); c.fill();
      // crown
      for (const [a, h, w] of [[-2.36, 32, 7.5], [-0.78, 32, 7.5], [-1.97, 48, 9], [-1.17, 48, 9], [-1.57, 68, 11]]) {
        const H1 = 62 + h + (wind ? 8 : 0) + Math.sin(phase + a * 3) * 2, ca = Math.cos(a), sa = Math.sin(a);
        const q = (r, o) => fit(ca * r - sa * o, sa * r + ca * o);
        const pts = [q(58, -w), q(72, -w * 1.25), q(H1, 0), q(72, w * 1.25), q(58, w)];
        const xs = pts.map((v) => v[0]), ys = pts.map((v) => v[1]);
        // a hot rim, so the blades cut out of the fire
        c.beginPath(); outline(pts)(c); c.lineWidth = 8; c.strokeStyle = HEX.HFIRE; c.stroke();
        solid(c, outline(pts), Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), HEX.ECLIPSE_L, HEX.ECLIPSE_L, HEX.ECLIPSE, 4);
        const [jx, jy] = q(77, 0); circle(c, jx, jy, 4.4, HEX.HEYE, OUT, 1.6); circle(c, jx - 1.2, jy - 1.4, 1.2, HEX.WHITE);
      }
      const R = 64;
      c.beginPath(); c.arc(0, 0, R + 2, 0, TAU); c.lineWidth = 2.5; c.strokeStyle = HEX.HFIRE; c.stroke();
      c.beginPath(); c.arc(0, 0, R, 0, TAU);
      c.fillStyle = radial(c, -36, -32, 96, [[0, HEX.ECLIPSE_L], [1, HEX.ECLIPSE]]); c.fill();
      c.lineWidth = 4; c.strokeStyle = OUT; c.stroke();
      c.beginPath(); c.arc(0, 0, R - 5, 0, TAU); c.strokeStyle = HEX.SOL_H; c.lineWidth = 2.5; c.stroke();
      c.beginPath(); c.arc(0, 0, R - 10, Math.PI * 1.02, Math.PI * 1.62); c.strokeStyle = HEX.ECLIPSE_L; c.lineWidth = 8; c.stroke();
      // cracks run in from the rim, wider as it breaks open
      c.strokeStyle = HEX.HFIRE; c.lineWidth = atk >= 2 ? 4 : 1.6;
      c.beginPath();
      for (const [a, j] of [[0.35, 0.2], [2.7, -0.2], [1.25, 0.25], [1.95, -0.22]]) { c.moveTo(Math.cos(a) * 58, Math.sin(a) * 58); c.lineTo(Math.cos(a + j) * 49, Math.sin(a + j) * 49); c.lineTo(Math.cos(a) * (atk >= 2 ? 32 : 42), Math.sin(a) * (atk >= 2 ? 32 : 42)); }
      c.stroke();
      for (const s of [-1, 1]) {
        glowDot(c, s * 23, -8, 26, rgba(HEX.HEYE, 0.6));
        poly(c, [[s * 43, -25], [s * 7, -5], [s * 15, 4], [s * 33, 3], [s * 43, -9]], HEX.HEYE, OUT, 2.5);
        poly(c, [[s * 34, -14], [s * 15, -4], [s * 19, 0], [s * 31, -2]], HEX.SOL_H);
        ellipse(c, s * 23, -5, 2.6, 4.6, HEX.INK);
      }
      const m = idle ? 7 + Math.sin(phase) * 1.5 : [12, 19, 14, 9][atk];
      glowDot(c, 0, 26, 34, rgba(HEX.HFIRE, 0.6));
      c.beginPath(); c.moveTo(-35, 17); c.quadraticCurveTo(0, 27, 35, 17); c.quadraticCurveTo(24, 25 + m * 1.7, 0, 27 + m * 1.6); c.quadraticCurveTo(-24, 25 + m * 1.7, -35, 17); c.closePath();
      c.fillStyle = radial(c, 0, 29, 34, [[0, HEX.SOL_H], [0.5, HEX.SOL], [1, HEX.HFIRE]]); c.fill(); c.lineWidth = 2.5; c.strokeStyle = OUT; c.stroke();
      for (const x of [-22, -11, 0, 11, 22]) poly(c, [[x - 5, 20 + (5 - Math.abs(x) * 0.14)], [x + 5, 20 + (5 - Math.abs(x) * 0.14)], [x, 27 + m * 0.7 - Math.abs(x) * 0.12]], HEX.ECLIPSE, OUT, 1.4);
      c.restore();
    });
  }

  // It has no face, only a mask that is coming apart, and arms far too long for it
  function drawHollow() {
    for (let f = 0; f < WALK; f++) make('hollow' + f, 110, 120, (c) => {
      const t = (f / WALK) * TAU, sw = Math.sin(t) * 5, hem = Math.sin(t + 0.7) * 6;
      c.lineJoin = 'round'; c.lineCap = 'round';
      shadow(c, 55, 110, 24, 4, 0.26);
      solid(c, (k) => {
        k.moveTo(55 + sw * 0.2, 6); k.bezierCurveTo(78, 9, 80, 36, 80, 62); k.lineTo(88 + sw * 0.4, 96); k.lineTo(80 + hem * 0.3, 90); k.lineTo(77 + hem, 112); k.lineTo(66 + hem * 0.3, 95);
        k.lineTo(56 + hem, 113); k.lineTo(46 + hem * 0.3, 95); k.lineTo(35 + hem, 111); k.lineTo(28 + hem * 0.3, 91); k.lineTo(22 + sw * 0.4, 97); k.lineTo(30, 62);
        k.bezierCurveTo(30, 36, 32, 9, 55 + sw * 0.2, 6); k.closePath();
      }, 17, 6, 93, 112, HEX.ABYSS_L, HEX.ABYSS_L, HEX.ABYSS, 4);
      c.strokeStyle = HEX.ABYSS; c.lineWidth = 4;
      c.beginPath(); c.moveTo(40, 74); c.quadraticCurveTo(35, 84, 38 + hem * 0.4, 96); c.moveTo(56, 76); c.lineTo(57 + hem * 0.4, 97); c.moveTo(71, 74); c.quadraticCurveTo(76, 84, 73 + hem * 0.4, 96); c.stroke();
      for (const s of [-1, 1]) {
        const y = 50 + Math.sin(t + s) * 5, x = 55 + s * 44;
        limb(c, 55 + s * 22, 62, x, y, 8, 4, HEX.ABYSS_L, HEX.ABYSS_L, HEX.ABYSS, 2.5);
        for (const [dx, dy] of [[-6, -13], [0, -17], [5, -13]]) limb(c, x + dx * 0.4, y - 1, x + dx, y + dy, 2.4, 0.6, HEX.FROST_H, HEX.FROST_L, HEX.FROST_L, 1.6);
      }
      // mask
      solid(c, (k) => { k.moveTo(55, 18); k.bezierCurveTo(74, 19, 77, 36, 72, 50); k.lineTo(64, 68); k.lineTo(55, 73); k.lineTo(46, 68); k.lineTo(38, 50); k.bezierCurveTo(33, 36, 36, 19, 55, 18); k.closePath(); }, 34, 18, 76, 73, HEX.WHITE, HEX.FROST_H, HEX.FROST_L, 4);
      for (const s of [-1, 1]) {
        poly(c, [[55 + s * 16, 33], [55 + s * 4, 40], [55 + s * 6, 49], [55 + s * 13, 49], [55 + s * 17, 41]], HEX.INK);
        circle(c, 55 + s * 10, 43, 2, HEX.HEYE);
        c.strokeStyle = HEX.INK; c.lineWidth = 2.5; c.beginPath(); c.moveTo(55 + s * 10, 50); c.lineTo(55 + s * 9, 60 + s); c.stroke();
      }
      ellipse(c, 55, 62, 5, 6 + Math.sin(t) * 1.5, HEX.INK);
      c.strokeStyle = HEX.FROST_D; c.lineWidth = 1.6; c.beginPath(); c.moveTo(59, 19); c.lineTo(56, 27); c.lineTo(61, 32); c.lineTo(58, 38); c.stroke();
    });
  }

}
