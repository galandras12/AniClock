/*
 * Fotószerű kéz: az ujjak, a tenyér, a toll és az ingujj 3D-s „kapszulákból” áll,
 * ezekből magasságtérkép készül, amit egyszer, képpontonként megvilágítunk.
 */
(function () {
  'use strict';

  const UNIT = 130;                       // képpont / kézegység
  const MIN_X = -1.7, MIN_Y = -2.9, MAX_X = 7.8, MAX_Y = 8.2;
  const cache = {};

  const MATERIAL = {
    skin: { color: [226, 168, 137], shade: [128, 66, 50], spec: 0.16, gloss: 14 },
    nail: { color: [228, 160, 146], shade: [140, 76, 66], spec: 0.28, gloss: 26 },
    black: { color: [52, 56, 64], shade: [8, 9, 12], spec: 0.75, gloss: 36 },
    silver: { color: [205, 211, 218], shade: [80, 86, 96], spec: 0.9, gloss: 30 },
    ink: { color: [40, 90, 180], shade: [10, 25, 60], spec: 0.55, gloss: 30 },
    cuff: { color: [240, 242, 245], shade: [140, 148, 165], spec: 0.05, gloss: 6 },
    jacket: { color: [62, 74, 96], shade: [16, 20, 30], spec: 0.07, gloss: 8 },
    cloth: { color: [236, 186, 84], shade: [140, 92, 30], spec: 0.03, gloss: 4 }
  };

  // Ízületlánc → kapszulák. Pont: [x, y, magasság, sugár]
  const chain = (material, group, ...points) =>
    points.slice(1).map((b, i) => ({ a: points[i], b, material, group }));

  // Köröm az ujj utolsó ízén
  function nail(group, dip, tip) {
    const at = k => [0, 1, 2, 3].map(i => dip[i] + (tip[i] - dip[i]) * k);
    const a = at(0.45), b = at(0.92);
    for (const p of [a, b]) { p[2] += p[3] * 0.5; p[3] *= 0.56; }
    return [{ a, b, material: 'nail', group }];
  }

  function arm(a, b, c, d) {
    const flat = (material, from, to, group) => ({ a: from, b: to, material, group, flat: true });
    const along = (p, q, k) => [0, 1, 2, 3].map(i => p[i] + (q[i] - p[i]) * k);
    const cuffEnd = along(c, d, 0.13);
    cuffEnd[3] = 0.84;
    return [
      ...chain('skin', 9, a, b, c),
      flat('cuff', along(b, c, 0.72).map((v, i) => i === 3 ? 0.76 : i === 2 ? v + 0.08 : v), cuffEnd, 10),
      flat('jacket', along(c, d, 0.05).map((v, i) => i === 3 ? 0.9 : i === 2 ? v + 0.14 : v),
        [d[0], d[1], d[2] + 0.14, 1.3], 11)
    ];
  }

  function markerParts() {
    const index = [[1.62, -0.72, 0.5, 0.33], [0.98, -1.08, 0.74, 0.215], [0.6, -0.98, 0.68, 0.18], [0.38, -0.7, 0.54, 0.15]];
    const thumb = [[2.0, 0.55, 0.3, 0.5], [1.35, 0.1, 0.52, 0.31], [1.0, -0.22, 0.6, 0.23], [0.68, -0.47, 0.5, 0.165]];
    return [
      // tenyér és a kisebb ujjak (a toll alatt, ökölbe hajlítva)
      ...chain('skin', 1, [1.6, -0.68, 0.3, 0.38], [2.2, 0.4, 0.3, 0.64]),
      ...chain('skin', 1, [1.55, -0.2, 0.15, 0.4], [2.2, 0.7, 0.2, 0.66]),
      ...chain('skin', 1, [1.5, 0.42, 0.12, 0.4], [2.25, 0.85, 0.2, 0.6]),
      ...chain('skin', 3, [1.65, -0.34, 0.26, 0.29], [0.92, -0.1, 0.32, 0.2], [0.6, -0.24, 0.14, 0.17], [0.55, -0.45, 0.04, 0.14]),
      ...chain('skin', 4, [1.75, 0.1, 0.18, 0.28], [1.02, 0.34, 0.2, 0.2], [0.72, 0.22, 0.04, 0.165], [0.66, 0.02, -0.04, 0.135]),
      ...chain('skin', 5, [1.82, 0.52, 0.08, 0.26], [1.22, 0.76, 0.08, 0.185], [0.96, 0.66, -0.02, 0.145]),
      // filctoll: a hegye a (0, 0) pontban
      ...chain('ink', 20, [0.02, -0.025, 0.05, 0.02], [0.2, -0.25, 0.12, 0.085]),
      ...chain('silver', 21, [0.21, -0.27, 0.14, 0.125], [0.36, -0.45, 0.2, 0.135]),
      ...chain('black', 22, [0.38, -0.48, 0.24, 0.185], [1.85, -2.33, 0.7, 0.2]),
      ...chain('ink', 23, [1.12, -1.41, 0.48, 0.207], [1.52, -1.91, 0.6, 0.21]),
      ...chain('ink', 24, [1.85, -2.33, 0.7, 0.185], [2.0, -2.52, 0.75, 0.17]),
      // mutató- és hüvelykujj (a toll fölött)
      ...chain('skin', 2, ...index), ...nail(2, index[2], index[3]),
      ...chain('skin', 6, ...thumb), ...nail(6, thumb[2], thumb[3]),
      ...arm([2.2, 0.6, 0.24, 0.66], [2.95, 1.65, 0.28, 0.6], [3.75, 2.75, 0.3, 0.72], [6.4, 6.4, 0.3, 1.2])
    ];
  }

  function ragParts() {
    const fingers = [
      [2, [0.55, 0.5, 0.5, 0.29], [0.08, 0.04, 0.62, 0.2], [-0.2, -0.2, 0.52, 0.175], [-0.45, -0.4, 0.4, 0.15]],
      [3, [0.86, 0.34, 0.52, 0.29], [0.48, -0.26, 0.66, 0.2], [0.28, -0.56, 0.55, 0.175], [0.1, -0.82, 0.42, 0.15]],
      [4, [1.16, 0.36, 0.48, 0.28], [0.94, -0.26, 0.6, 0.195], [0.8, -0.53, 0.5, 0.17], [0.66, -0.77, 0.4, 0.145]],
      [5, [1.42, 0.56, 0.4, 0.25], [1.38, 0.0, 0.47, 0.17], [1.3, -0.24, 0.42, 0.15], [1.2, -0.46, 0.34, 0.13]],
      [6, [1.2, 1.42, 0.35, 0.44], [0.5, 1.2, 0.46, 0.28], [0.06, 1.02, 0.42, 0.2], [-0.36, 0.78, 0.34, 0.165]]
    ];
    const cloth = [[-0.42, -0.34, 0.56, 0.04], [0.28, -0.5, 0.48, -0.02], [0.68, 0.08, 0.55, 0.0], [0.12, 0.42, 0.66, 0.01],
      [-0.52, 0.28, 0.46, 0.03], [0.46, 0.74, 0.42, -0.02], [-0.1, -0.06, 0.8, 0.06]];
    return [
      ...cloth.map(([x, y, r, z]) => ({ a: [x, y, z, r], b: [x + 0.18, y + 0.1, z, r], material: 'cloth', group: 30 })),
      ...chain('skin', 1, [0.68, 0.55, 0.3, 0.45], [1.42, 1.32, 0.35, 0.6]),
      ...chain('skin', 1, [1.05, 0.42, 0.3, 0.42], [1.55, 1.25, 0.35, 0.56]),
      ...fingers.flatMap(([group, ...joints]) => [...chain('skin', group, ...joints), ...nail(group, joints[2], joints[3])]),
      ...arm([1.45, 1.35, 0.32, 0.62], [2.25, 2.4, 0.3, 0.6], [3.05, 3.5, 0.3, 0.72], [5.7, 7.0, 0.3, 1.2])
    ];
  }

  // Egyszerű, ismételhető zaj a bőr és a szövet foltosságához
  const hash = (x, y) => {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return n - Math.floor(n);
  };
  function noise(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    return (hash(ix, iy) * (1 - u) + hash(ix + 1, iy) * u) * (1 - v) +
      (hash(ix, iy + 1) * (1 - u) + hash(ix + 1, iy + 1) * u) * v;
  }

  function boxBlur(src, w, h, r) {
    const tmp = new Float32Array(src.length), out = new Float32Array(src.length);
    const pass = (from, to, lines, length, step, stride) => {
      for (let l = 0; l < lines; l++) {
        const start = l * stride;
        let sum = 0;
        for (let i = -r; i <= r; i++) sum += from[start + Math.max(0, i) * step];
        for (let i = 0; i < length; i++) {
          to[start + i * step] = sum / (2 * r + 1);
          sum += from[start + Math.min(length - 1, i + r + 1) * step] - from[start + Math.max(0, i - r) * step];
        }
      }
    };
    pass(src, tmp, h, w, 1, w);
    pass(tmp, out, w, h, w, 1);
    return out;
  }

  function render(parts, ink) {
    const w = Math.round((MAX_X - MIN_X) * UNIT), h = Math.round((MAX_Y - MIN_Y) * UNIT);
    const height = new Float32Array(w * h).fill(-9), cover = new Float32Array(w * h);
    const owner = new Array(w * h), group = new Uint8Array(w * h), crease = new Float32Array(w * h);

    for (const part of parts) {
      const [ax, ay, az, ar] = part.a, [bx, by, bz, br] = part.b;
      const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy || 1e-6, r = Math.max(ar, br) + (part.material === 'cloth' ? 0.2 : 0);
      const x0 = Math.max(0, Math.floor((Math.min(ax, bx) - r - MIN_X) * UNIT)), x1 = Math.min(w - 1, Math.ceil((Math.max(ax, bx) + r - MIN_X) * UNIT));
      const y0 = Math.max(0, Math.floor((Math.min(ay, by) - r - MIN_Y) * UNIT)), y1 = Math.min(h - 1, Math.ceil((Math.max(ay, by) + r - MIN_Y) * UNIT));
      for (let py = y0; py <= y1; py++) {
        const y = MIN_Y + py / UNIT;
        for (let px = x0; px <= x1; px++) {
          const x = MIN_X + px / UNIT;
          let t = ((x - ax) * dx + (y - ay) * dy) / len2;
          if (part.flat && t < 0) continue;
          t = t < 0 ? 0 : t > 1 ? 1 : t;
          const radius = ar + (br - ar) * t, d = Math.hypot(x - ax - dx * t, y - ay - dy * t);
          const ragged = part.material === 'cloth' ? (noise(x * 3.1 + 7, y * 3.1) - 0.5) * 0.3 + (noise(x * 11, y * 11) - 0.5) * 0.05 : 0;
          const inside = (radius + ragged - d) * UNIT + 0.5;
          if (inside <= 0) continue;
          const i = py * w + px;
          let z = az + (bz - az) * t + Math.sqrt(Math.max(0, radius * radius - d * d));
          if (part.material === 'cloth') { // lapos anyag, ráncokkal
            z = az + Math.min(1, (radius + ragged - d) * 5) * 0.12 +
              Math.sin((x * 1.7 + y) * 6 + noise(x * 2, y * 2) * 6) * 0.035 + (noise(x * 4.5, y * 4.5) - 0.5) * 0.14;
          }
          if (inside > cover[i]) cover[i] = Math.min(1, inside);
          if (z > height[i]) {
            owner[i] = part.material;
            group[i] = part.group;
            height[i] = z;
          }
        }
      }
    }

    const floor = new Float32Array(w * h);
    for (let i = 0; i < floor.length; i++) floor[i] = cover[i] > 0 ? height[i] : -0.3;
    const smooth = boxBlur(boxBlur(floor, w, h, 3), w, h, 2);
    // a tenyér és a csukló tájékán erősebb simítás tünteti el a formák illesztését (csak bőrön)
    const skin = new Float32Array(w * h), skinHeight = new Float32Array(w * h), palm = new Float32Array(w * h);
    for (let i = 0; i < skin.length; i++) {
      if (cover[i] > 0 && owner[i] === 'skin') {
        skin[i] = 1;
        skinHeight[i] = height[i];
        if (group[i] === 1 || group[i] === 9) palm[i] = 1;
      }
    }
    const twice = (a, r) => boxBlur(boxBlur(a, w, h, r), w, h, r);
    const broadSum = twice(skinHeight, 11), broadWeight = twice(skin, 11), palmness = twice(palm, 13);
    for (let i = 0; i < smooth.length; i++) {
      if (!skin[i]) continue;
      const k = Math.min(1, palmness[i] * 1.4);
      smooth[i] += (broadSum[i] / broadWeight[i] - smooth[i]) * k;
    }
    const around = boxBlur(boxBlur(floor, w, h, 14), w, h, 14);

    const image = new ImageData(w, h), data = image.data;
    const lx = -0.48, ly = -0.62, lz = 0.62;
    const half = [lx, ly, lz + 1].map(v => v / Math.hypot(lx, ly, lz + 1));
    const at = (i, fallback) => (cover[i] > 0 ? smooth[i] : fallback);
    for (let py = 1; py < h - 1; py++) {
      for (let px = 1; px < w - 1; px++) {
        const i = py * w + px;
        if (!cover[i]) continue;
        const name = owner[i], m = MATERIAL[name], z = smooth[i];
        let nx = (at(i - 1, z - 0.02) - at(i + 1, z - 0.02)) * UNIT / 2;
        let ny = (at(i - w, z - 0.02) - at(i + w, z - 0.02)) * UNIT / 2;
        const norm = Math.hypot(nx, ny, 1);
        nx /= norm; ny /= norm;
        const nz = 1 / norm;
        const diffuse = Math.max(0, (nx * lx + ny * ly + nz * lz + 0.45) / 1.45);
        const shine = Math.pow(Math.max(0, nx * half[0] + ny * half[1] + nz * half[2]), m.gloss) * m.spec;
        const occlusion = Math.max(0.55, 1 - Math.max(0, around[i] - z) * 0.9) * (1 - crease[i] * 0.22);
        const x = MIN_X + px / UNIT, y = MIN_Y + py / UNIT;
        let color = name === 'ink' ? ink : m.color;
        const shade = name === 'ink' ? ink.map(v => v * 0.3) : m.shade;
        let red = 0, grain = 0;
        if (name === 'skin') {
          red = (noise(x * 2.3, y * 2.3) - 0.45) * 22;
          grain = (noise(x * 34, y * 34) - 0.5) * 12 + (noise(x * 11, y * 11) - 0.5) * 8;
        } else if (name === 'cloth' || name === 'jacket') {
          grain = (noise(x * 45, y * 45) - 0.5) * (name === 'cloth' ? 34 : 14);
        }
        for (let c = 0; c < 3; c++) {
          let v = shade[c] + (color[c] - shade[c]) * diffuse;
          v = (v + grain * diffuse + (c === 0 ? red : c === 1 ? -red * 0.35 : -red * 0.2)) * occlusion;
          data[i * 4 + c] = v + shine * 210;
        }
        data[i * 4 + 3] = cover[i] * 255;
      }
    }

    // puha vetett árnyék a papíron
    const flat = document.createElement('canvas'), shaded = document.createElement('canvas');
    flat.width = shaded.width = w;
    flat.height = shaded.height = h;
    flat.getContext('2d').putImageData(image, 0, 0);
    const g = shaded.getContext('2d');
    g.shadowColor = 'rgba(60,40,20,.34)';
    g.shadowBlur = 0.3 * UNIT;
    g.shadowOffsetX = 0.2 * UNIT;
    g.shadowOffsetY = 0.22 * UNIT;
    g.drawImage(flat, 0, 0);
    return shaded;
  }

  /** tool: 'rag' | 'marker'; color: a toll színe (#rrggbb). (x, y): az eszköz pontja a képen. */
  AniClock.hand = function (tool, color) {
    const key = tool + color;
    if (!cache[key]) {
      const ink = color ? [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16)) : [40, 90, 180];
      cache[key] = {
        canvas: render(tool === 'marker' ? markerParts() : ragParts(), ink),
        x: -MIN_X * UNIT, y: -MIN_Y * UNIT, unit: UNIT
      };
    }
    return cache[key];
  };
})();
