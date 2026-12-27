/* „Időjárás óra”: egy ház ablakán kinézve az aktuális időjárás, a vastag fapárkányba épített forgólapos kijelzővel. */
(function () {
  'use strict';

  const { pad, lerp, clamp } = AniClock.digits;

  // WMO időjáráskódok → leírás és jelenség
  function describe(code) {
    const table = [
      [0, 'Derült'], [1, 'Többnyire derült'], [2, 'Részben felhős'], [3, 'Borult'],
      [45, 'Köd', 'fog'], [48, 'Zúzmarás köd', 'fog'],
      [51, 'Gyenge szitálás', 'rain', 0.25], [53, 'Szitálás', 'rain', 0.35], [55, 'Erős szitálás', 'rain', 0.5],
      [56, 'Ónos szitálás', 'rain', 0.3], [57, 'Ónos szitálás', 'rain', 0.5],
      [61, 'Gyenge eső', 'rain', 0.4], [63, 'Eső', 'rain', 0.7], [65, 'Erős eső', 'rain', 1],
      [66, 'Ónos eső', 'rain', 0.5], [67, 'Erős ónos eső', 'rain', 0.9],
      [71, 'Gyenge havazás', 'snow', 0.35], [73, 'Havazás', 'snow', 0.65], [75, 'Erős havazás', 'snow', 1],
      [77, 'Hódara', 'snow', 0.4], [80, 'Zápor', 'rain', 0.55], [81, 'Zápor', 'rain', 0.8], [82, 'Felhőszakadás', 'rain', 1],
      [85, 'Hózápor', 'snow', 0.6], [86, 'Erős hózápor', 'snow', 1],
      [95, 'Zivatar', 'storm', 0.8], [96, 'Zivatar jégesővel', 'storm', 0.9], [99, 'Heves zivatar jégesővel', 'storm', 1]
    ];
    const row = table.find(r => r[0] === code) || table[0];
    return { code: row[0], text: row[1], kind: row[2] || '', strength: row[3] || 0 };
  }

  // Melyik rajzolt ikon tartozik az időjáráshoz
  function iconName(sky) {
    if (sky.kind) return sky.kind;
    return sky.code <= 1 ? 'clear' : sky.code === 2 ? 'partly' : 'cloudy';
  }

  // Ikon a forgólapon: value = "rain|nappal"; u a lap rövidebb oldala
  function paintIcon(g, value, x, y, u) {
    const [name, when] = value.split('|'), night = when === 'n', r = u * 0.3;
    g.lineCap = g.lineJoin = 'round';
    const dot = (dx, dy, k, color) => {
      g.fillStyle = color;
      g.beginPath();
      g.arc(x + dx * r, y + dy * r, k * r, 0, Math.PI * 2);
      g.fill();
    };
    const line = (points, width, color) => {
      g.strokeStyle = color;
      g.lineWidth = width * r;
      g.beginPath();
      points.forEach(([dx, dy], i) => (i ? g.lineTo(x + dx * r, y + dy * r) : g.moveTo(x + dx * r, y + dy * r)));
      g.stroke();
    };
    // nap (sugarakkal) vagy holdsarló
    const orb = (dx, dy, k) => {
      if (night) {
        g.fillStyle = '#dfe6ff';
        g.beginPath();
        g.arc(x + dx * r, y + dy * r, k * r, 0.55, Math.PI * 1.75);
        g.quadraticCurveTo(x + (dx - 0.15 * k) * r, y + (dy + 0.15 * k) * r, x + (dx + 0.853 * k) * r, y + (dy + 0.523 * k) * r);
        g.fill();
        return;
      }
      dot(dx, dy, k * 0.62, '#ffd23f');
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4, c = Math.cos(a), n = Math.sin(a);
        line([[dx + c * k * 0.82, dy + n * k * 0.82], [dx + c * k * 1.1, dy + n * k * 1.1]], 0.13 * k, '#ffd23f');
      }
    };
    const puffs = (dy, color) => {
      dot(-0.55, dy + 0.12, 0.38, color);
      dot(-0.05, dy - 0.15, 0.55, color);
      dot(0.52, dy + 0.08, 0.42, color);
      g.fillStyle = color;
      g.fillRect(x - 0.55 * r, y + dy * r, 1.07 * r, 0.5 * r);
    };

    if (name === 'clear') orb(0, 0, night ? 0.85 : 0.95);
    else if (name === 'partly') { orb(0.42, -0.38, 0.62); puffs(0.15, '#e8ebf0'); }
    else if (name === 'cloudy') { puffs(-0.38, '#7f8794'); puffs(0.14, '#e8ebf0'); }
    else if (name === 'fog') {
      puffs(-0.3, '#c3c9d3');
      for (const [dy, a, b] of [[0.45, -0.9, 0.7], [0.72, -0.6, 0.95], [0.99, -0.85, 0.5]]) line([[a, dy], [b, dy]], 0.13, '#e8ebf0');
    } else if (name === 'rain') {
      puffs(-0.25, '#dfe3e9');
      for (const dx of [-0.5, 0.02, 0.54]) line([[dx, 0.52], [dx - 0.18, 0.92]], 0.15, '#58b4ff');
    } else if (name === 'snow') {
      puffs(-0.25, '#e8ebf0');
      for (const [dx, dy] of [[-0.55, 0.62], [0, 0.82], [0.55, 0.62]]) {
        for (let i = 0; i < 3; i++) {
          const a = i * Math.PI / 3, c = Math.cos(a) * 0.17, n = Math.sin(a) * 0.17;
          line([[dx - c, dy - n], [dx + c, dy + n]], 0.07, '#ffffff');
        }
      }
    } else if (name === 'storm') {
      puffs(-0.3, '#aeb5c2');
      g.fillStyle = '#ffd23f';
      g.beginPath();
      [[0.08, 0.2], [-0.35, 0.72], [-0.04, 0.72], [-0.2, 1.12], [0.36, 0.52], [0.05, 0.52], [0.28, 0.2]]
        .forEach(([dx, dy]) => g.lineTo(x + dx * r, y + dy * r));
      g.fill();
    } else {
      g.fillStyle = '#8b9099';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `500 ${r * 1.6}px Helvetica, Arial, sans-serif`;
      g.fillText('?', x, y);
    }
  }

  // A bemutató által végigléptetett időjárások
  const PREVIEW = [
    { temperature: 24, code: 0, clouds: 5, day: true, sun: 0.45, wind: 8 }, { temperature: 19, code: 2, clouds: 55, day: true, sun: 0.85, wind: 15 },
    { temperature: 12, code: 63, clouds: 95, day: true, sun: 0.5, wind: 25 }, { temperature: 22, code: 95, clouds: 100, day: true, sun: 0.6, wind: 40 },
    { temperature: -3, code: 73, clouds: 90, day: true, sun: 0.4, wind: 12 }, { temperature: 4, code: 45, clouds: 80, day: true, sun: 0.2, wind: 3 },
    { temperature: -8, code: 0, clouds: 10, day: false, sun: 0.35, wind: 5 }
  ];
  const PREVIEW_STEP = 3500;

  // Ismételhető álvéletlen a csillagokhoz, cseppekhez
  const rand = i => { const n = Math.sin(i * 91.7 + 13.1) * 43758.5453; return n - Math.floor(n); };

  const mix = (a, b, k) => {
    const n = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
    const x = n(a), y = n(b);
    return '#' + x.map((v, i) => Math.round(lerp(v, y[i], k)).toString(16).padStart(2, '0')).join('');
  };

  function create() {
    const weather = AniClock.weather;
    const cards = {};
    for (const id of ['year', 'month', 'day', 'hour', 'minute', 'second', 'temp', 'icon']) cards[id] = AniClock.flipCard.create();
    let W = 0, H = 0, dpr = 1;
    let pane = { x: 0, y: 0, s: 1 };   // az ablaküveg
    let sill = { x: 0, y: 0, w: 1, h: 1, ledge: 0 }; // a fapárkány: felső lap (ledge) és homlokgerenda
    let slots = {};                    // a süllyesztett lapblokkok helye
    let room = null;
    let preview = 0;                   // a bemutató kezdete
    let last = 0;

    function resize(width, height, ctx) {
      W = width; H = height;
      dpr = ctx.getTransform().a;
      const portrait = H > W * 1.05;
      // méretek a lapblokk magasságához (h) képest
      const gap = 0.14, between = 0.36, edge = 0.28, side = 1.55, spacing = 0.3;
      const centre = 3.65 + 2 * gap, across = portrait ? centre + 2 * edge : 2 * (edge + side + spacing) + centre;
      const h = Math.max(18, portrait ? Math.min(W * 0.96 / across, H * 0.088) : Math.min(W * 0.97 / across, H * 0.13));
      const rows = portrait ? 2 + 1.35 + 2 * between : 2 + between;
      const beam = (rows + 2 * edge) * h, ledge = 0.26 * h;
      const head = 0.13; // keret + szemöldökdísz a s arányában
      const s = Math.max(60, Math.min(W * 0.84, (H - beam - ledge - 12) / (1 + head)));
      const y = Math.max(6, (H - (s * (1 + head) + ledge + beam)) / 2) + s * head;
      pane = { x: (W - s) / 2, y, s };
      sill = { x: (W - across * h) / 2, y: y + s + ledge * 0.6, w: across * h, h: beam, ledge };

      // lapblokkok: felül a dátum, alul az idő, balra a hőmérséklet, jobbra az ikon
      const top = sill.y + ledge * 0.4 + edge * h, left = sill.x + edge * h;
      const middle = left + (portrait ? 0 : (side + spacing) * h);
      const row = (ids, widths, ry) => {
        let x = middle + (centre * h - (widths.reduce((a, b) => a + b, 0) + gap * (widths.length - 1)) * h) / 2;
        ids.forEach((id, i) => {
          slots[id] = { x, y: ry, w: widths[i] * h, h };
          x += (widths[i] + gap) * h;
        });
      };
      row(['year', 'month', 'day'], [1.65, 1, 1], top);
      row(['hour', 'minute', 'second'], [1.15, 1.15, 1.15], top + (1 + between) * h);
      if (portrait) {
        const w = (centre - spacing) / 2 * h, ry = top + 2 * (1 + between) * h;
        slots.temp = { x: middle, y: ry, w, h: 1.35 * h };
        slots.icon = { x: middle + w + spacing * h, y: ry, w, h: 1.35 * h };
      } else {
        const full = (2 + between) * h;
        slots.temp = { x: left, y: top, w: side * h, h: full };
        slots.icon = { x: sill.x + sill.w - (edge + side) * h, y: top, w: side * h, h: full };
      }
      room = paintRoom();
    }

    /* ---------- a szoba: fal, régi faablak, beépített párkány (az üveg helye átlátszó) ---------- */

    // Öregített faerezet, egyszer kiszámolva (vízszintes szálirány)
    let grain = null;
    function grainTexture() {
      if (grain) return grain;
      const tw = 640, th = 256;
      const value = (x, y) => {
        const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
        const at = (i, j) => rand(((i % 64) + 64) % 64 * 57 + (((j % 64) + 64) % 64) * 131);
        const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
        return lerp(lerp(at(xi, yi), at(xi + 1, yi), sx), lerp(at(xi, yi + 1), at(xi + 1, yi + 1), sx), sy);
      };
      grain = document.createElement('canvas');
      grain.width = tw;
      grain.height = th;
      const g = grain.getContext('2d'), image = g.createImageData(tw, th);
      for (let y = 0; y < th; y++) {
        for (let x = 0; x < tw; x++) {
          const wave = value(x / 80, y / 32) * 2.2 + value(x / 20, y / 16) * 0.4;
          const ring = Math.pow(Math.abs(Math.sin(y * 0.11 + wave * 2.6)), 0.35); // évgyűrűk
          const fibre = value(x / 10, y / 1.5) - 0.5, patch = value(x / 160, y / 64) - 0.5;
          const pore = value(x / 3, y) > 0.83 ? -0.16 : 0;
          const k = 0.72 + 0.3 * ring + 0.22 * fibre + 0.28 * patch + pore;
          const o = (y * tw + x) * 4;
          image.data[o] = 122 * k;
          image.data[o + 1] = 76 * k;
          image.data[o + 2] = 42 * k;
          image.data[o + 3] = 255;
        }
      }
      g.putImageData(image, 0, 0);
      return grain;
    }

    // Fa felület tetszőleges sokszögben; tone: + világosabb, − sötétebb
    function wood(g, points, tone = 0, vertical = false) {
      const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
      const x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x, hh = Math.max(...ys) - y;
      g.save();
      g.beginPath();
      points.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py)));
      g.closePath();
      g.clip();
      g.translate(x, y);
      if (vertical) { g.transform(0, 1, 1, 0, 0, 0); }
      const along = vertical ? hh : w, across = vertical ? w : hh;
      const pattern = g.createPattern(grainTexture(), 'repeat');
      const k = Math.max(0.35, Math.min(1.4, pane.s / 620));
      g.translate(-rand(x + y * 3) * 300, -rand(x * 5 + y) * 120);
      g.scale(k, k);
      g.fillStyle = pattern;
      g.fillRect(0, 0, (along + 400) / k, (across + 200) / k);
      g.restore();
      if (tone) {
        g.fillStyle = tone > 0 ? `rgba(255,226,180,${tone})` : `rgba(15,6,0,${-tone})`;
        g.beginPath();
        points.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py)));
        g.fill();
      }
    }

    const box = (x, y, w, hh) => [[x, y], [x + w, y], [x + w, y + hh], [x, y + hh]];

    // Deszka lekerekített élhatással
    function plank(g, x, y, w, hh, tone = 0) {
      wood(g, box(x, y, w, hh), tone, hh > w);
      const e = Math.max(1, Math.min(w, hh) * 0.09);
      g.fillStyle = 'rgba(255,230,190,.28)';
      g.fillRect(x, y, w, e);
      g.fillRect(x, y, e, hh);
      g.fillStyle = 'rgba(0,0,0,.42)';
      g.fillRect(x, y + hh - e, w, e);
      g.fillRect(x + w - e, y, e, hh);
    }

    // Profilos, sarkaiban gérbe vágott keret; (x, y, w, hh) a belső nyílás, f a szélesség
    function moulding(g, x, y, w, hh, f) {
      const o = [x - f, y - f, x + w + f, y + hh + f], n = [x, y, x + w, y + hh];
      wood(g, [[o[0], o[1]], [o[2], o[1]], [n[2], n[1]], [n[0], n[1]]], 0.1);
      wood(g, [[o[0], o[3]], [o[2], o[3]], [n[2], n[3]], [n[0], n[3]]], -0.22);
      wood(g, [[o[0], o[1]], [n[0], n[1]], [n[0], n[3]], [o[0], o[3]]], 0.03, true);
      wood(g, [[o[2], o[1]], [n[2], n[1]], [n[2], n[3]], [o[2], o[3]]], -0.12, true);
      const ring = (d, color, width) => {
        g.strokeStyle = color;
        g.lineWidth = Math.max(1, width * f);
        g.strokeRect(x - d * f, y - d * f, w + 2 * d * f, hh + 2 * d * f);
      };
      ring(0.97, 'rgba(255,225,180,.35)', 0.05);
      ring(0.74, 'rgba(0,0,0,.5)', 0.07);
      ring(0.66, 'rgba(255,225,180,.28)', 0.05);
      ring(0.3, 'rgba(0,0,0,.35)', 0.14);
      ring(0.2, 'rgba(255,225,180,.3)', 0.05);
      ring(0.03, 'rgba(0,0,0,.6)', 0.08);
      g.strokeStyle = 'rgba(0,0,0,.45)'; // gérillesztések
      g.lineWidth = 1;
      for (const [a, b] of [[0, 1], [2, 1], [2, 3], [0, 3]]) {
        g.beginPath();
        g.moveTo(o[a], o[b]);
        g.lineTo(n[a], n[b]);
        g.stroke();
      }
    }

    // Sárgaréz alkatrészek
    function brass(g, x, y, w, hh, r = Math.min(w, hh) / 2) {
      const shine = g.createLinearGradient(x, y, x + w, y + hh);
      shine.addColorStop(0, '#f3d98a');
      shine.addColorStop(0.45, '#b08a35');
      shine.addColorStop(1, '#5e4716');
      g.fillStyle = shine;
      g.beginPath();
      g.roundRect(x, y, w, hh, r);
      g.fill();
    }

    function screw(g, x, y, r) {
      brass(g, x - r, y - r, 2 * r, 2 * r, r);
      g.strokeStyle = '#4a3810';
      g.lineWidth = Math.max(1, r * 0.3);
      g.beginPath();
      g.moveTo(x - r * 0.6, y - r * 0.6);
      g.lineTo(x + r * 0.6, y + r * 0.6);
      g.stroke();
    }

    function shadowed(g, blur, draw) {
      g.shadowColor = 'rgba(0,0,0,.55)';
      g.shadowBlur = blur * dpr;
      g.shadowOffsetY = blur * 0.4 * dpr;
      g.fillStyle = '#3a2210';
      draw();
      g.fill();
      g.shadowColor = 'transparent';
    }

    // Nyitott zsalugáter lécekkel és vasalattal
    function shutter(g, x, y, w, hh, side) {
      shadowed(g, w * 0.08, () => { g.beginPath(); g.rect(x, y, w, hh); });
      const rail = Math.min(w * 0.14, hh * 0.06);
      wood(g, box(x, y, w, hh), -0.5, true);
      const inner = hh - 3 * rail, slat = Math.max(5, inner / 2 / Math.max(6, Math.round(inner / 2 / (w * 0.12))));
      for (let part = 0; part < 2; part++) {
        const top = y + rail + part * (inner / 2 + rail);
        for (let ly = top; ly + slat * 0.5 < top + inner / 2; ly += slat) {
          wood(g, box(x + rail, ly, w - 2 * rail, slat * 0.82), 0.02);
          const tilt = g.createLinearGradient(0, ly, 0, ly + slat);
          tilt.addColorStop(0, 'rgba(255,225,180,.3)');
          tilt.addColorStop(0.5, 'rgba(0,0,0,0)');
          tilt.addColorStop(1, 'rgba(0,0,0,.6)');
          g.fillStyle = tilt;
          g.fillRect(x + rail, ly, w - 2 * rail, slat);
        }
      }
      plank(g, x, y, rail, hh);
      plank(g, x + w - rail, y, rail, hh);
      for (const ry of [y, y + rail + inner / 2, y + hh - rail]) plank(g, x + rail, ry, w - 2 * rail, rail);
      // kovácsoltvas pántok az ablak felőli oldalon
      const hinge = side < 0 ? x + w : x;
      for (const ry of [y + rail * 0.5, y + hh - rail * 0.5]) {
        g.fillStyle = '#17130f';
        g.beginPath();
        g.moveTo(hinge, ry - rail * 0.22);
        g.lineTo(hinge + side * w * 0.55, ry - rail * 0.08);
        g.arc(hinge + side * w * 0.58, ry, rail * 0.16, 0, Math.PI * 2);
        g.lineTo(hinge, ry + rail * 0.22);
        g.fill();
        screw(g, hinge + side * w * 0.14, ry, rail * 0.09);
        screw(g, hinge + side * w * 0.36, ry, rail * 0.08);
      }
    }

    // Osztott üvegű, kétszárnyú ablak
    function sashes(g, x, y, s) {
      const rail = s * 0.035, bar = s * 0.016, half = s / 2;
      for (const sx of [x, x + half]) {
        moulding(g, sx + rail, y + rail, half - 2 * rail, s - 2 * rail, rail);
        for (const k of [1 / 3, 2 / 3]) plank(g, sx + rail, y + s * k - bar / 2, half - 2 * rail, bar);
        // tükröződés és megült pára az üvegen
        const gx = sx + rail, gw = half - 2 * rail, gh = s - 2 * rail;
        const gleam = g.createLinearGradient(gx, y, gx + gw, y + gh);
        gleam.addColorStop(0.12, 'rgba(255,255,255,0)');
        gleam.addColorStop(0.22, 'rgba(255,255,255,.11)');
        gleam.addColorStop(0.3, 'rgba(255,255,255,0)');
        gleam.addColorStop(0.62, 'rgba(255,255,255,0)');
        gleam.addColorStop(0.68, 'rgba(255,255,255,.06)');
        gleam.addColorStop(0.74, 'rgba(255,255,255,0)');
        g.fillStyle = gleam;
        g.fillRect(gx, y + rail, gw, gh);
        for (let row = 0; row < 3; row++) {
          const cx = gx + gw / 2, cy = y + s * (row + 0.5) / 3;
          const edge = g.createRadialGradient(cx, cy, gw * 0.3, cx, cy, gw * 0.95);
          edge.addColorStop(0, 'rgba(40,30,15,0)');
          edge.addColorStop(1, 'rgba(40,30,15,.28)');
          g.fillStyle = edge;
          g.fillRect(gx, y + s * row / 3 + bar, gw, s / 3 - 2 * bar);
        }
      }
      // középzár rézkilinccsel és zsanérok
      g.fillStyle = 'rgba(0,0,0,.7)';
      g.fillRect(x + half - 1, y, 2, s);
      brass(g, x + half - s * 0.016, y + s * 0.56, s * 0.032, s * 0.09, s * 0.008);
      brass(g, x + half - s * 0.008, y + s * 0.595, s * 0.07, s * 0.018);
      screw(g, x + half, y + s * 0.575, s * 0.006);
      screw(g, x + half, y + s * 0.635, s * 0.006);
      for (const hx of [x - s * 0.006, x + s - s * 0.01]) {
        for (const k of [0.13, 0.8]) brass(g, hx, y + s * k, s * 0.016, s * 0.07, s * 0.006);
      }
    }

    function wallPaper(g) {
      const wall = g.createLinearGradient(0, 0, 0, H);
      wall.addColorStop(0, '#a89878');
      wall.addColorStop(1, '#6f624a');
      g.fillStyle = wall;
      g.fillRect(0, 0, W, H);
      // régi, mintás tapéta
      const step = Math.max(34, pane.s * 0.13);
      g.strokeStyle = 'rgba(72,52,30,.2)';
      g.fillStyle = 'rgba(72,52,30,.18)';
      g.lineWidth = Math.max(1, step * 0.025);
      for (let row = 0, y = 0; y < H + step; y += step / 2, row++) {
        for (let x = (row % 2) * step / 2; x < W + step; x += step) {
          const r = step * 0.2;
          g.beginPath();
          for (const a of [0, 1, 2, 3]) {
            const t = a * Math.PI / 2;
            g.moveTo(x, y);
            g.quadraticCurveTo(x + Math.cos(t - 0.8) * r, y + Math.sin(t - 0.8) * r, x + Math.cos(t) * r, y + Math.sin(t) * r);
            g.quadraticCurveTo(x + Math.cos(t + 0.8) * r, y + Math.sin(t + 0.8) * r, x, y);
          }
          g.stroke();
          g.beginPath();
          g.arc(x + step / 2, y, step * 0.035, 0, Math.PI * 2);
          g.fill();
        }
      }
      for (let i = 0; i < 70; i++) { // foltok a falon
        const x = rand(i) * W, y = rand(i + 90) * H, r = (0.03 + rand(i + 7) * 0.08) * Math.max(W, H);
        glow(g, x, y, r, i % 2 ? '60,40,20' : '255,240,210', 0.08);
      }
    }

    function paintRoom() {
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(W * dpr));
      c.height = Math.max(1, Math.round(H * dpr));
      const g = c.getContext('2d');
      g.scale(dpr, dpr);
      wallPaper(g);

      const { x, y, s } = pane, f = s * 0.06, bottom = sill.y - y - s;
      // zsalugáterek a kijelző szélességéig
      const room = Math.min((sill.w - s - 2 * f) / 2, s * 0.42);
      if (room > s * 0.12) {
        shutter(g, x - f - room, y - f * 0.4, room * 0.97, s + f * 0.4 + bottom, -1);
        shutter(g, x + s + f + room * 0.03, y - f * 0.4, room * 0.97, s + f * 0.4 + bottom, 1);
      }
      // tok és szárnyak
      shadowed(g, f * 0.9, () => { g.beginPath(); g.rect(x - f, y - f, s + 2 * f, s + 2 * f); });
      moulding(g, x, y, s, s, f);
      g.clearRect(x, y, s, s);
      sashes(g, x, y, s);
      // timpanonos szemöldökdísz fogsorral
      const over = f * 1.5, top = y - f;
      shadowed(g, f * 0.5, () => { g.beginPath(); g.rect(x - over, top - f * 0.55, s + 2 * over, f * 0.55); });
      plank(g, x - over * 0.8, top - f * 0.55, s + 1.6 * over, f * 0.55, -0.05);
      for (let tx = x - f * 0.7; tx < x + s + f * 0.6; tx += f * 0.55) plank(g, tx, top - f * 0.55, f * 0.3, f * 0.26, 0.1);
      plank(g, x - over, top - f * 0.85, s + 2 * over, f * 0.32, 0.12);
      plank(g, x - over * 1.15, top - f * 1.05, s + 2.3 * over, f * 0.22, 0.18);

      paintSill(g);
      glow(g, W / 2, H * 0.4, Math.max(W, H) * 0.55, '255,214,150', 0.07);
      return c;
    }

    // Vastag fapárkány, homlokába süllyesztett, rézkeretes fülkékkel a lapblokkoknak
    function paintSill(g) {
      const { x, y, w, h: tall, ledge } = sill, u = ledge / 0.26, over = u * 0.14, body = tall + ledge * 0.4;
      shadowed(g, u * 0.35, () => { g.beginPath(); g.roundRect(x, y, w, body, u * 0.06); });
      plank(g, x, y, w, body, -0.08);
      // bemarásos díszkeret a homlokon
      g.lineWidth = Math.max(1, u * 0.03);
      for (const [d, color] of [[0.1, 'rgba(0,0,0,.55)'], [0.13, 'rgba(255,225,180,.3)']]) {
        g.strokeStyle = color;
        g.strokeRect(x + u * d, y + ledge * 0.55 + u * d, w - 2 * u * d, body - ledge * 0.55 - 2 * u * d);
      }
      // a felső, kiülő könyöklő és profilos éle
      plank(g, x - over, y - ledge * 0.6, w + 2 * over, ledge * 0.62, 0.16);
      plank(g, x - over, y, w + 2 * over, ledge * 0.36, 0.02);
      plank(g, x - over * 0.5, y + ledge * 0.36, w + over, ledge * 0.2, -0.2);
      g.fillStyle = 'rgba(0,0,0,.35)';
      g.fillRect(x, y + ledge * 0.56, w, u * 0.05);

      for (const slot of Object.values(slots)) {
        const m = Math.min(slot.w, slot.h) > u * 1.2 ? u * 0.11 : u * 0.085;
        const sx = slot.x - m * 0.7, sy = slot.y - m * 1.3, sw = slot.w + m * 1.4, sh = slot.h + m * 2.6;
        brass(g, sx - u * 0.035, sy - u * 0.035, sw + u * 0.07, sh + u * 0.07, u * 0.1);
        const hollow = g.createLinearGradient(0, sy, 0, sy + sh);
        hollow.addColorStop(0, '#0d0703');
        hollow.addColorStop(1, '#2b190c');
        g.fillStyle = hollow;
        g.beginPath();
        g.roundRect(sx, sy, sw, sh, u * 0.08);
        g.fill();
      }
      for (const sx of [x + u * 0.12, x + w - u * 0.12]) {
        for (const sy of [y + ledge * 0.55 + u * 0.13, y + body - u * 0.12]) screw(g, sx, sy, u * 0.05);
      }
    }

    /* ---------- kilátás ---------- */

    function disc(g, x, y, r, color) {
      g.fillStyle = color;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }

    function glow(g, x, y, r, rgb, alpha) {
      const light = g.createRadialGradient(x, y, 0, x, y, r);
      light.addColorStop(0, `rgba(${rgb},${alpha})`);
      light.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = light;
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }

    function cloud(g, x, y, r, color) {
      for (const [dx, dy, k] of [[0, 0, 1], [-1.1, 0.25, 0.7], [1.15, 0.2, 0.75], [0.45, -0.45, 0.72], [-0.5, -0.3, 0.66], [2, 0.45, 0.45], [-1.9, 0.5, 0.42]]) {
        const puff = g.createRadialGradient(x + dx * r, y + dy * r, 0, x + dx * r, y + dy * r, k * r);
        puff.addColorStop(0.25, color);
        puff.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
        disc(g, x + dx * r, y + dy * r, k * r, puff);
      }
    }

    function view(g, sky, t) {
      const { x, y, s } = pane;
      const wet = sky.kind === 'rain' || sky.kind === 'storm', snowy = sky.kind === 'snow';
      const gloom = clamp(sky.clouds / 100 * 0.6 + (wet ? 0.35 : 0) + (sky.kind === 'storm' ? 0.2 : 0) + (snowy ? 0.15 : 0));
      // napkelte/napnyugta közelében meleg ég
      const low = sky.day ? clamp(1 - Math.min(sky.sun, 1 - sky.sun) / 0.14) : 0;
      let topColor = sky.day ? mix('#2f7fd6', '#4d6fa8', low) : '#050b1f';
      let bottomColor = sky.day ? mix('#bfe3fb', '#ffb26b', low) : '#1a2a4d';
      topColor = mix(topColor, sky.day ? '#59616d' : '#0d1119', gloom);
      bottomColor = mix(bottomColor, sky.day ? '#a9b0b8' : '#222833', gloom);
      const air = g.createLinearGradient(0, y, 0, y + s);
      air.addColorStop(0, topColor);
      air.addColorStop(0.8, bottomColor);
      g.fillStyle = air;
      g.fillRect(x, y, s, s);

      // nap vagy hold a napszak szerinti íven
      const bx = x + s * (0.12 + 0.76 * sky.sun), by = y + s * (0.62 - Math.sin(Math.PI * clamp(sky.sun)) * 0.46);
      if (sky.day) {
        g.globalAlpha = 1 - gloom * 0.9;
        glow(g, bx, by, s * 0.24, '255,236,160', 0.75);
        disc(g, bx, by, s * 0.055, low > 0.4 ? '#ffc56e' : '#fff3b0');
      } else {
        for (let i = 0; i < 90; i++) {
          g.globalAlpha = (1 - gloom) * (0.45 + 0.55 * Math.abs(Math.sin(t * 0.8 + i)));
          g.fillStyle = '#fff';
          g.fillRect(x + rand(i) * s, y + rand(i + 200) * s * 0.6, s * 0.004, s * 0.004);
        }
        g.globalAlpha = 1 - gloom * 0.85;
        glow(g, bx, by, s * 0.14, '200,215,255', 0.45);
        disc(g, bx, by, s * 0.045, '#e9eefc');
        disc(g, bx + s * 0.018, by - s * 0.008, s * 0.038, mix(topColor, bottomColor, 0.3));
      }
      g.globalAlpha = 1;

      // felhők: mennyiség a borultság szerint, sebesség a szél szerint
      const count = Math.round(sky.clouds / 100 * 11);
      const tone = sky.day ? Math.round(lerp(255, 105, gloom)) : Math.round(lerp(70, 36, gloom));
      for (let i = 0; i < count; i++) {
        const r = s * (0.06 + 0.05 * rand(i + 3));
        const travel = s + 8 * r;
        const cx = x - 4 * r + (rand(i) * travel + t * (s * 0.004 + sky.wind * s * 0.0004) * (0.6 + rand(i + 9))) % travel;
        cloud(g, cx, y + s * (0.08 + 0.3 * rand(i + 7)), r, `rgba(${tone},${tone + 3},${tone + 10},${sky.day ? 0.82 : 0.6})`);
      }

      // villám
      if (sky.kind === 'storm' && t % 5.3 < 0.22) {
        g.fillStyle = `rgba(230,235,255,${t % 0.11 < 0.06 ? 0.55 : 0.2})`;
        g.fillRect(x, y, s, s);
        g.strokeStyle = '#fff';
        g.lineWidth = s * 0.006;
        g.beginPath();
        let lx = x + s * (0.2 + 0.6 * rand(Math.floor(t / 5.3)));
        g.moveTo(lx, y + s * 0.15);
        for (let i = 1; i <= 7; i++) {
          lx += (rand(i + Math.floor(t / 5.3) * 8) - 0.5) * s * 0.09;
          g.lineTo(lx, y + s * (0.15 + i * 0.075));
        }
        g.stroke();
      }

      // táj: dombok, házak, fák
      const dim = sky.day ? gloom * 0.35 : 0.72;
      const hill = (base, amp, color, phase) => {
        g.fillStyle = mix(snowy ? mix(color, '#eef3f8', 0.8) : color, '#050a14', dim);
        g.beginPath();
        g.moveTo(x, y + s);
        for (let i = 0; i <= 24; i++) g.lineTo(x + s * i / 24, y + s * (base + Math.sin(i * 0.42 + phase) * amp));
        g.lineTo(x + s, y + s);
        g.fill();
      };
      hill(0.66, 0.045, '#5d8a6c', 1);
      hill(0.74, 0.035, '#4f8a4a', 3.6);
      for (const [hx, hy, k] of [[0.18, 0.745, 1], [0.34, 0.77, 0.75], [0.72, 0.76, 1.15]]) {
        const px = x + s * hx, py = y + s * hy, w = s * 0.085 * k;
        g.fillStyle = mix('#d9c6a5', '#0b1020', dim);
        g.fillRect(px, py - w * 0.65, w, w * 0.65);
        g.fillStyle = mix(snowy ? '#eef3f8' : '#a3462f', '#0b1020', dim * 0.9);
        g.beginPath();
        g.moveTo(px - w * 0.12, py - w * 0.65);
        g.lineTo(px + w / 2, py - w * 1.15);
        g.lineTo(px + w * 1.12, py - w * 0.65);
        g.fill();
        g.fillStyle = sky.day && gloom < 0.6 ? mix('#4c6b85', '#0b1020', dim) : '#ffd36a';
        g.fillRect(px + w * 0.18, py - w * 0.47, w * 0.22, w * 0.22);
        g.fillRect(px + w * 0.6, py - w * 0.47, w * 0.22, w * 0.22);
      }
      for (const [tx, ty, k] of [[0.08, 0.8, 1.2], [0.56, 0.79, 0.85], [0.62, 0.81, 1.05], [0.9, 0.8, 1.3]]) {
        const sway = Math.sin(t * (1 + sky.wind / 25) + tx * 9) * s * 0.00045 * sky.wind;
        const px = x + s * tx, py = y + s * ty, tall = s * 0.11 * k;
        g.strokeStyle = mix('#5a3d25', '#050a14', dim);
        g.lineWidth = s * 0.012 * k;
        g.beginPath();
        g.moveTo(px, py);
        g.quadraticCurveTo(px, py - tall * 0.5, px + sway, py - tall * 0.8);
        g.stroke();
        const leaf = mix(snowy ? '#dfe8ef' : '#2f6b36', '#050a14', dim);
        for (const [dx, dy, r] of [[0, -1, 0.36], [-0.25, -0.75, 0.28], [0.25, -0.75, 0.28]]) {
          disc(g, px + dx * tall + sway, py + dy * tall, r * tall, leaf);
        }
      }
      hill(0.86, 0.015, '#3f7a3a', 0.4);

      // csapadék
      const amount = sky.strength;
      if (wet) {
        g.strokeStyle = 'rgba(200,220,245,.55)';
        g.lineWidth = Math.max(1, s * 0.0022);
        g.beginPath();
        const slant = sky.wind * 0.006;
        for (let i = 0, n = Math.round(330 * amount); i < n; i++) {
          const fall = (rand(i + 50) * 1.1 + t * (1.1 + rand(i) * 0.5)) % 1.1;
          const px = x + ((rand(i) * 1.3 - 0.3 + fall * slant) % 1.2) * s, py = y + (fall - 0.05) * s;
          g.moveTo(px, py);
          g.lineTo(px + slant * s * 0.035, py + s * 0.035);
        }
        g.stroke();
        // cseppek az üvegen
        for (let i = 0, n = Math.round(45 * amount); i < n; i++) {
          const slide = rand(i + 5) > 0.75 ? (t * 0.05 * (0.5 + rand(i))) % 1 : 0;
          const px = x + rand(i + 300) * s, py = y + ((rand(i + 400) + slide) % 1) * s, r = s * (0.003 + 0.006 * rand(i + 500));
          disc(g, px, py, r, 'rgba(210,228,250,.38)');
          disc(g, px - r * 0.3, py - r * 0.3, r * 0.3, 'rgba(255,255,255,.8)');
        }
      } else if (snowy) {
        for (let i = 0, n = Math.round(230 * amount); i < n; i++) {
          const fall = (rand(i + 50) + t * (0.05 + rand(i) * 0.07)) % 1;
          const drift = Math.sin(t * (0.6 + rand(i)) + i) * 0.02 + fall * sky.wind * 0.004;
          disc(g, x + ((rand(i) + drift + 1) % 1) * s, y + fall * s, s * (0.0025 + 0.005 * rand(i + 9)), 'rgba(255,255,255,.9)');
        }
        g.fillStyle = 'rgba(255,255,255,.85)'; // hó a keret alján
        g.beginPath();
        g.moveTo(x, y + s);
        for (let i = 0; i <= 20; i++) g.lineTo(x + s * i / 20, y + s * (0.975 - Math.abs(Math.sin(i * 1.7)) * 0.012));
        g.lineTo(x + s, y + s);
        g.fill();
      } else if (sky.kind === 'fog') {
        for (let i = 0; i < 9; i++) {
          const cx = x + ((rand(i) * s + t * s * 0.008 * (i % 2 ? 1 : -1)) % s + s) % s;
          glow(g, cx, y + s * (0.35 + 0.075 * i), s * 0.42, sky.day ? '215,220,226' : '70,80,100', 0.6);
        }
      }
    }

    /* ---------- az aktuális állapot ---------- */

    function conditions(stamp) {
      if (preview) {
        const step = Math.floor((stamp - preview) / PREVIEW_STEP);
        if (step < PREVIEW.length) {
          const p = PREVIEW[step], w = describe(p.code);
          return Object.assign({}, p, w, { label: `Bemutató: ${w.text}${p.day ? '' : ' (éjszaka)'}` });
        }
        preview = 0;
      }
      const data = weather.data();
      if (!data) { // még nincs adat: derűs ég a helyi óra szerint
        const d = new Date();
        const hour = d.getHours() + d.getMinutes() / 60, day = hour >= 6 && hour < 19;
        return Object.assign({ clouds: 25, wind: 6, day, sun: day ? (hour - 6) / 13 : ((hour + 5) % 24) / 11 }, describe(1), { text: '' });
      }
      // napkelte és napnyugta között (illetve fordítva) hol tartunk
      const { sunrise, sunset } = data, dayMs = 864e5;
      const day = stamp >= sunrise && stamp < sunset;
      const sun = day ? (stamp - sunrise) / (sunset - sunrise)
        : ((stamp - sunset + dayMs) % dayMs) / (dayMs - (sunset - sunrise));
      return Object.assign({ clouds: data.clouds, wind: data.wind, day, sun: clamp(sun), data }, describe(data.code));
    }

    function caption(g, sky) {
      const { x, y, s } = pane, size = Math.max(11, s * 0.042), place = weather.place();
      const lines = [];
      if (sky.label) lines.push([sky.label, 1.15]);
      else if (sky.data) {
        const d = sky.data;
        lines.push([place.name, 1.35], [sky.text, 1],
          [`hőérzet ${Math.round(d.feels)} °C · pára ${d.humidity}% · szél ${Math.round(d.wind)} km/h`, 0.75]);
      } else {
        lines.push([place ? `${place.name}: időjárás betöltése…` : 'Hol vagy?', 1],
          [place ? '' : 'Engedélyezd a helyet, vagy ⚙ → Város', 0.8]);
      }
      g.textAlign = 'left';
      g.textBaseline = 'top';
      g.shadowColor = 'rgba(0,0,0,.75)';
      g.shadowBlur = size * 0.35 * dpr;
      g.fillStyle = '#fff';
      let ty = y + s * 0.05;
      for (const [text, k] of lines) {
        g.font = `600 ${size * k}px system-ui, sans-serif`;
        g.fillText(text, x + s * 0.06, ty, s * 0.88);
        ty += size * k * 1.3;
      }
      g.textAlign = 'right';
      g.textBaseline = 'bottom';
      g.font = `${size * 0.45}px system-ui, sans-serif`;
      g.fillText('Időjárás: Open-Meteo.com', x + s - size * 0.3, y + size * 0.55 + s * 0.45);
      g.shadowColor = 'transparent';
    }

    function frame(ctx, now) {
      const stamp = performance.now();
      if (stamp - last < 30) return; // ~30 képkocka/mp bőven elég
      last = stamp;
      weather.tick();
      const sky = conditions(Date.now());

      ctx.save();
      ctx.beginPath();
      ctx.rect(pane.x, pane.y, pane.s, pane.s);
      ctx.clip();
      view(ctx, sky, stamp / 1000);
      ctx.restore();
      ctx.drawImage(room, 0, 0, W, H);
      caption(ctx, sky);

      const h24 = AniClock.time.settings.h24, hours = now.getHours();
      const known = sky.label !== undefined || sky.data !== undefined;
      const temperature = sky.data ? sky.data.temperature : sky.temperature;
      const blocks = {
        year: { value: String(now.getFullYear()), label: 'ÉV' },
        month: { value: pad(now.getMonth() + 1), label: 'HÓ' },
        day: { value: pad(now.getDate()), label: 'NAP' },
        hour: { value: h24 ? pad(hours) : String(hours % 12 || 12), label: h24 ? 'ÓRA' : hours < 12 ? 'AM' : 'PM' },
        minute: { value: pad(now.getMinutes()), label: 'PERC' },
        second: { value: pad(now.getSeconds()), label: 'MP' },
        temp: { value: known ? `${Math.round(temperature)}°` : '--', label: 'HŐMÉRSÉKLET °C' },
        icon: { value: `${known ? iconName(sky) : 'none'}|${sky.day ? 'd' : 'n'}`, label: 'IDŐJÁRÁS', paint: paintIcon }
      };
      for (const id in blocks) cards[id].draw(ctx, blocks[id], slots[id], stamp);
    }

    return {
      resize, frame,
      demo: () => { if (!preview) preview = Date.now(); },
      busy: () => preview !== 0
    };
  }

  AniClock.register({ id: 'weather-clock', name: 'Időjárás óra', location: true, create });
})();
