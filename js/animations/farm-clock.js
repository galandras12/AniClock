/* „Mezőgazdasági óra” felülnézetben: fent a gabonamező az órát, lent a szántás a percet mutatja. */
(function () {
  'use strict';

  const { pad, lerp, clamp, ease, hourText } = AniClock.digits;

  const HARVEST = 9, PLOW = 8; // az átvonulás ideje (s)
  const PAINTS = [ // a kombájn véletlen színei: karosszéria
    '#2f8f3a', '#d0342c', '#f2b705', '#1f6fd1', '#e86a12', '#7b3fb3', '#0f9d9a', '#d6457f', '#e8e4da'
  ];

  const rand = i => { const n = Math.sin(i * 127.1 + 311.7) * 43758.5453; return n - Math.floor(n); };

  // Egyvonalas számjegyek 1 × 1,8-as rácson
  function digitPath(g, c) {
    const M = (x, y) => g.moveTo(x, y), L = (x, y) => g.lineTo(x, y);
    const C = (a, b, c2, d, x, y) => g.bezierCurveTo(a, b, c2, d, x, y);
    switch (c) {
      case '0': M(0.5, 0); C(1.17, 0, 1.17, 1.8, 0.5, 1.8); C(-0.17, 1.8, -0.17, 0, 0.5, 0); break;
      case '1': M(0.16, 0.38); L(0.62, 0); L(0.62, 1.8); break;
      case '2': M(0.06, 0.45); C(0.06, -0.15, 0.96, -0.15, 0.96, 0.46); C(0.96, 0.85, 0.5, 1.15, 0.04, 1.8); L(1, 1.8); break;
      case '3': M(0.07, 0.25); C(0.35, -0.17, 0.95, -0.02, 0.93, 0.45); C(0.93, 0.75, 0.7, 0.87, 0.38, 0.87);
        C(0.75, 0.87, 1, 1.02, 1, 1.32); C(1, 1.85, 0.3, 1.98, 0.03, 1.55); break;
      case '4': M(0.76, 1.8); L(0.76, 0); L(0, 1.23); L(1.04, 1.23); break;
      case '5': M(0.9, 0); L(0.16, 0); L(0.09, 0.83); C(0.4, 0.58, 1, 0.68, 1, 1.24); C(1, 1.86, 0.32, 1.96, 0.04, 1.6); break;
      case '6': M(0.83, 0.02); C(0.3, 0.3, 0.03, 0.8, 0.03, 1.25); C(0.03, 1.98, 0.97, 1.98, 0.97, 1.28);
        C(0.97, 0.66, 0.2, 0.65, 0.05, 1.1); break;
      case '7': M(0.03, 0); L(1, 0); L(0.36, 1.8); break;
      case '8': M(0.5, 0.86); C(-0.07, 0.86, -0.05, 0, 0.5, 0); C(1.05, 0, 1.07, 0.86, 0.5, 0.86);
        C(-0.14, 0.86, -0.14, 1.8, 0.5, 1.8); C(1.14, 1.8, 1.14, 0.86, 0.5, 0.86); break;
      case '9': M(0.95, 0.7); C(0.8, 1.15, 0.03, 1.14, 0.03, 0.52); C(0.03, -0.18, 0.97, -0.18, 0.97, 0.55);
        C(0.97, 1.0, 0.7, 1.5, 0.17, 1.78); break;
    }
  }

  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }

  // Illesztés nélkül ismételhető textúra: a szélen kilógó rajz a túloldalon is megjelenik
  function tile(size, scale, background, count, draw) {
    const c = canvas(size * scale, size * scale), g = c.getContext('2d');
    g.scale(scale, scale);
    g.fillStyle = background;
    g.fillRect(0, 0, size, size);
    for (let i = 0; i < count; i++) {
      const x = rand(i) * size, y = rand(i + 7000) * size;
      for (const dx of [-size, 0, size]) {
        for (const dy of [-size, 0, size]) {
          if (x + dx > -30 && x + dx < size + 30 && y + dy > -30 && y + dy < size + 30) draw(g, x + dx, y + dy, i);
        }
      }
    }
    return c;
  }

  function blob(g, x, y, rx, ry, angle, color) {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
    g.fill();
  }

  function line(g, x1, y1, x2, y2, width, color) {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.stroke();
  }

  function rect(g, x, y, w, h, r, color) {
    g.fillStyle = color;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
  }

  /* ---------- textúrák: learatott tarló, álló kalászok, szántás ---------- */

  // Learatott tábla: soros tarló és rajta keresztül-kasul fekvő, elborult szalmaszálak
  function strawTexture(u, scale) {
    const size = Math.round(u * 40), area = size * size / (u * u);
    const c = tile(size, scale, '#6f5730', Math.round(area * 3), (g, x, y, i) => {
      const row = Math.round(y / (u * 1.2)) * u * 1.2; // tarlósorok
      blob(g, x + u * 0.2, row + u * 0.22, u * 0.2, u * 0.13, 0, 'rgba(30,18,4,.55)');
      blob(g, x, row, u * 0.14, u * 0.14, 0, i % 2 ? '#a88c52' : '#8f7442');
      blob(g, x, row, u * 0.06, u * 0.06, 0, '#4a3818');
    });
    const g = c.getContext('2d');
    g.scale(scale, scale);
    const straw = ['#b89c62', '#cdb47a', '#a38449', '#dcc690', '#93773f'];
    for (let i = 0, n = Math.round(area * 1.1); i < n; i++) {
      const x = rand(i + 31) * size, y = rand(i + 4100) * size, len = u * (2.2 + rand(i + 2) * 4);
      const angle = (rand(i + 5) < 0.75 ? 0.25 : 1.7) + (rand(i + 9) - 0.5) * 1.1; // a rendek iránya
      const ex = Math.cos(angle) * len / 2, ey = Math.sin(angle) * len / 2, bend = (rand(i + 13) - 0.5) * u * 1.4;
      const color = straw[i % straw.length];
      for (const dx of [-size, 0, size]) {
        for (const dy of [-size, 0, size]) {
          const px = x + dx, py = y + dy;
          if (px < -len || px > size + len || py < -len || py > size + len) continue;
          const stalk = (ox, oy, width, tone) => {
            g.strokeStyle = tone;
            g.lineWidth = width;
            g.lineCap = 'round';
            g.beginPath();
            g.moveTo(px - ex + ox, py - ey + oy);
            g.quadraticCurveTo(px + bend + ox, py - bend + oy, px + ex + ox, py + ey + oy);
            g.stroke();
          };
          stalk(u * 0.18, u * 0.28, u * 0.19, 'rgba(35,22,5,.45)');
          stalk(0, 0, u * 0.17, color);
          stalk(-u * 0.03, -u * 0.04, u * 0.05, 'rgba(255,240,200,.45)');
        }
      }
    }
    return c;
  }

  // Néhány előre megrajzolt kalász felülnézetből (toklászokkal)
  function earSprites(u, scale) {
    const tones = [['#f6cf57', '#c99422'], ['#ffd968', '#d5a02c'], ['#edbf43', '#b8841c'], ['#ffe384', '#dcae3c']];
    return tones.map(([light, dark], i) => {
      const size = u * 5, c = canvas(size * scale, size * scale), g = c.getContext('2d');
      g.scale(scale, scale);
      g.translate(size / 2, size / 2);
      g.rotate(-1.25 + i * 0.22);
      for (let k = -3; k <= 3; k++) line(g, u * 0.2, k * u * 0.08, u * 2.1, k * u * 0.33, u * 0.05, '#ffe9a6');
      for (let k = 0; k < 5; k++) {
        const t = -u * 1.05 + k * u * 0.42;
        for (const side of [-1, 1]) {
          blob(g, t + u * 0.07, side * u * 0.2 + u * 0.09, u * 0.33, u * 0.17, side * 0.5, 'rgba(70,40,0,.45)');
          blob(g, t, side * u * 0.19, u * 0.33, u * 0.17, side * 0.5, dark);
          blob(g, t - u * 0.03, side * u * 0.16, u * 0.22, u * 0.09, side * 0.5, light);
        }
      }
      blob(g, u * 1.05, 0, u * 0.3, u * 0.14, 0, light);
      return c;
    });
  }

  function soilTexture(u, scale, deep) {
    const pitch = u * 2.1;
    const size = Math.round(pitch * 12);
    const base = deep ? '#2a170c' : '#7a5133';
    const tones = deep ? ['#1d0f07', '#35200f', '#422a18'] : ['#8d6040', '#6a4429', '#9b6d49', '#5c3a22'];
    const c = tile(size, scale, base, Math.round(size * size / (u * u) * 2.6), (g, x, y, i) => {
      const r = u * (0.12 + rand(i + 5) * rand(i + 9) * 0.45);
      blob(g, x + r * 0.35, y + r * 0.45, r, r * 0.75, rand(i) * 3, 'rgba(0,0,0,.35)');
      blob(g, x, y, r, r * 0.75, rand(i) * 3, tones[i % tones.length]);
    });
    // barázdák
    const g = c.getContext('2d');
    for (let y = 0; y < size; y += pitch) {
      const shade = g.createLinearGradient(0, y, 0, y + pitch);
      shade.addColorStop(0, 'rgba(255,215,170,.16)');
      shade.addColorStop(0.35, 'rgba(0,0,0,0)');
      shade.addColorStop(0.7, 'rgba(0,0,0,.45)');
      shade.addColorStop(0.85, 'rgba(0,0,0,.2)');
      shade.addColorStop(1, 'rgba(255,215,170,.16)');
      g.fillStyle = shade;
      g.fillRect(0, y, size, pitch);
    }
    return c;
  }

  function create() {
    let W = 0, H = 0, scale = 1, u = 8;
    let road = 0, fieldH = 0, dh = 100, unit = 55; // útszélesség, mezőmagasság, számjegymagasság
    let tex = null, soil = null, soilDeep = null, straw = null;
    let body = null, rigs = null;      // a gépek előre megrajzolt teste
    let traffic = null, nextTraffic = performance.now() + 5000; // a földúton áthaladó jármű
    let shown = null;                 // { hour, minute }
    const passes = { hour: null, minute: null };
    const fields = { hour: new Map(), minute: new Map() };
    let paint = '', parts = [], last = 0;
    let still = false; // a nyugvó szántás már ki van rajzolva, nem kell újra

    function resize(width, height, ctx) {
      W = width; H = height;
      scale = ctx.getTransform().a;
      still = false;
      road = Math.max(30, H * 0.085);
      fieldH = Math.ceil((H - road) / 2);
      dh = Math.max(40, Math.min(fieldH * 0.76, W * 0.88 / 1.52));
      unit = dh / 1.8;
      u = Math.max(4.5, Math.min(13, Math.min(W, H) / 95));
      straw = canvas(W * scale, fieldH * scale);
      const sg = straw.getContext('2d');
      sg.scale(scale, scale);
      fill(sg, strawTexture(u, scale));
      tex = { ears: earSprites(u, scale) };
      body = rigs = null;
      soil = soilTexture(u, scale, false);
      soilDeep = soilTexture(u, scale, true);
      fields.hour.clear();
      fields.minute.clear();
    }

    /* ---------- a két mező a beleírt számmal ---------- */

    function fill(g, texture) {
      const p = g.createPattern(texture, 'repeat');
      g.save();
      g.scale(1 / scale, 1 / scale);
      g.fillStyle = p;
      g.fillRect(0, 0, W * scale, fieldH * scale);
      g.restore();
    }

    function span(text) {
      const n = text.replace(/ /g, '').length;
      return n + (n - 1) * 0.5;
    }

    // A számjegyek alakja maszkként (fekete, átlátszó háttéren)
    function mask(text, weight) {
      const c = canvas(W * scale, fieldH * scale), g = c.getContext('2d');
      g.scale(scale, scale);
      const total = span(text);
      [...text.replace(/ /g, '')].forEach((ch, i) => {
        g.save();
        g.translate(W / 2 + (i * 1.5 - total / 2) * unit, (fieldH - dh) / 2);
        g.scale(unit, unit);
        g.beginPath();
        digitPath(g, ch);
        g.lineWidth = weight;
        g.lineCap = g.lineJoin = 'round';
        g.stroke();
        g.restore();
      });
      return c;
    }

    // A maszkon belüli belső árnyék (dx, dy irányból eső fény)
    function rim(shape, dx, dy, color, blur) {
      const c = canvas(shape.width, shape.height), g = c.getContext('2d');
      g.drawImage(shape, 0, 0);
      g.globalCompositeOperation = 'destination-out';
      g.drawImage(shape, dx * scale, dy * scale);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = color;
      g.fillRect(0, 0, c.width, c.height);
      const soft = canvas(c.width, c.height), s = soft.getContext('2d');
      s.shadowColor = color;
      s.shadowBlur = blur * scale;
      s.drawImage(c, 0, 0);
      s.globalCompositeOperation = 'destination-in';
      s.drawImage(shape, 0, 0);
      return soft;
    }

    // Óra: átlátszó réteg, benne csak a számot kiadó álló gabona (árnyék, szárak, kalászok)
    function standing(text) {
      const c = canvas(W * scale, fieldH * scale), g = c.getContext('2d');
      const shape = mask(text, 0.31);
      const data = shape.getContext('2d').getImageData(0, 0, shape.width, shape.height).data;
      const d = u * 1.7; // az álló gabona magassága a vetett árnyékban
      g.shadowColor = 'rgba(25,14,0,.85)';
      g.shadowBlur = u * 1.2 * scale;
      g.shadowOffsetX = g.shadowOffsetY = d * scale;
      g.drawImage(shape, 0, 0);
      g.shadowColor = 'transparent';
      g.globalCompositeOperation = 'source-in';
      g.drawImage(shape, d * scale, d * scale); // csak az árnyék maradjon sötét
      g.globalCompositeOperation = 'source-over';
      g.scale(scale, scale);
      // a kalászok helyei: egy rács pontjai, amelyek a maszkba esnek, kissé szétszórva
      const step = u * 0.9, spots = [];
      for (let y = 0; y < fieldH; y += step) {
        for (let x = 0; x < W; x += step) {
          const i = spots.length, px = x + (rand(i + x) - 0.5) * step, py = y + (rand(i + y + 50) - 0.5) * step;
          const at = (Math.round(py * scale) * shape.width + Math.round(px * scale)) * 4 + 3;
          if (px >= 0 && px < W && py >= 0 && py < fieldH && data[at] > 128) spots.push([px, py]);
        }
      }
      for (const [x, y] of spots) line(g, x, y, x + d * 0.6, y + d * 0.75, u * 0.2, '#8a6a20'); // szárak
      for (const [x, y] of spots) blob(g, x, y, u * 0.75, u * 0.75, 0, '#8c6516');
      spots.forEach(([x, y], i) => {
        const size = u * 5 * (0.62 + rand(i + 8) * 0.3);
        g.drawImage(tex.ears[i % tex.ears.length], x - size / 2, y - size / 2, size, size);
      });
      const half = (span(text) / 2 + 0.3) * unit + u * 4;
      c.x0 = Math.max(0, W / 2 - half);
      c.x1 = Math.min(W, W / 2 + half);
      return c;
    }

    // Perc: a szántás a beleírt mélyedéssel
    function ploughed(text) {
      const c = canvas(W * scale, fieldH * scale), g = c.getContext('2d');
      g.scale(scale, scale);
      fill(g, soil);
      const shape = mask(text, 0.28);
      const inside = canvas(c.width, c.height), i = inside.getContext('2d');
      i.scale(scale, scale);
      fill(i, soilDeep);
      i.setTransform(1, 0, 0, 1, 0, 0);
      i.globalCompositeOperation = 'destination-in';
      i.drawImage(shape, 0, 0);

      g.setTransform(1, 0, 0, 1, 0, 0);
      const d = u * 0.9, lip = mask(text, 0.36), l = lip.getContext('2d'); // felgyűrt földperem
      l.globalCompositeOperation = 'source-in';
      l.fillStyle = 'rgba(190,140,95,.55)';
      l.fillRect(0, 0, lip.width, lip.height);
      g.drawImage(lip, 0, 0);
      g.drawImage(inside, 0, 0);
      g.drawImage(rim(shape, d, d, 'rgba(20,10,0,.8)', d), 0, 0);
      g.drawImage(rim(shape, -d * 0.45, -d * 0.45, 'rgba(230,180,130,.5)', d * 0.4), 0, 0);
      return c;
    }

    function field(kind, text) {
      const cache = fields[kind];
      if (cache.has(text)) return cache.get(text);
      const c = kind === 'hour' ? standing(text) : ploughed(text);
      if (cache.size > 2) cache.delete(cache.keys().next().value);
      cache.set(text, c);
      return c;
    }

    /* ---------- kombájn, traktor, eke (felülnézet, jobbra haladnak) ---------- */

    // Domború lemezidom: oldalirányú fény-árnyék és vékony kontúr
    function panel(g, x, y, w, h, r, color) {
      rect(g, x, y, w, h, r, color);
      const light = g.createLinearGradient(0, y, 0, y + h);
      light.addColorStop(0, 'rgba(255,255,255,.12)');
      light.addColorStop(0.22, 'rgba(255,255,255,.42)');
      light.addColorStop(0.45, 'rgba(255,255,255,.04)');
      light.addColorStop(0.8, 'rgba(0,0,0,.2)');
      light.addColorStop(1, 'rgba(0,0,0,.5)');
      rect(g, x, y, w, h, r, light);
      g.strokeStyle = 'rgba(0,0,0,.45)';
      g.lineWidth = 1;
      g.stroke();
    }

    // Henger alakú cső vagy tengely
    function pipe(g, x1, y1, x2, y2, width, color) {
      line(g, x1, y1, x2, y2, width, '#111214');
      line(g, x1, y1, x2, y2, width * 0.82, color);
      const n = Math.hypot(x2 - x1, y2 - y1) || 1;
      let ox = -(y2 - y1) / n * width * 0.18, oy = (x2 - x1) / n * width * 0.18;
      if (ox + oy > 0) { ox = -ox; oy = -oy; }
      line(g, x1 + ox, y1 + oy, x2 + ox, y2 + oy, width * 0.2, 'rgba(255,255,255,.45)');
    }

    function grille(g, x, y, w, h, slats) {
      rect(g, x, y, w, h, Math.min(w, h) * 0.12, '#141518');
      for (let i = 1; i < slats; i++) {
        const px = x + w * i / slats;
        line(g, px, y + h * 0.1, px, y + h * 0.9, Math.max(1, w / slats * 0.35), '#5b5f66');
      }
    }

    // A gép álló részeit egyszer rajzoljuk meg, a vetett árnyékával együtt
    function sprite(b, left, right, draw) {
      const pad = b * 0.08, w = (right - left) * b + 2 * pad, h = b * 1.1 + 2 * pad;
      const flat = canvas(w * scale, h * scale), f = flat.getContext('2d');
      f.scale(scale, scale);
      f.translate(pad - left * b, h / 2);
      draw(f);
      const c = canvas(flat.width, flat.height), g = c.getContext('2d');
      g.shadowColor = 'rgba(15,8,0,.6)';
      g.shadowBlur = b * 0.03 * scale;
      g.shadowOffsetX = g.shadowOffsetY = b * 0.035 * scale;
      g.drawImage(flat, 0, 0);
      return { image: c, x: left * b - pad, y: -h / 2, w, h };
    }

    const place = (g, s) => g.drawImage(s.image, s.x, s.y, s.w, s.h);

    function wheel(g, x, y, w, h, roll) {
      rect(g, x - w / 2 + h * 0.18, y - h / 2 + h * 0.22, w, h, h * 0.3, 'rgba(15,8,0,.45)');
      rect(g, x - w / 2, y - h / 2, w, h, h * 0.3, '#1b1c1f');
      g.save();
      g.beginPath();
      g.roundRect(x - w / 2, y - h / 2, w, h, h * 0.3);
      g.clip();
      for (let k = -2; k < 9; k++) { // nyílmintás bütykök
        const px = x - w / 2 + ((k * w / 7 + roll) % (w * 9 / 7));
        line(g, px, y - h * 0.48, px + h * 0.3, y - h * 0.04, h * 0.11, '#3d3f45');
        line(g, px + h * 0.3, y + h * 0.04, px, y + h * 0.48, h * 0.11, '#3d3f45');
      }
      const round = g.createLinearGradient(0, y - h / 2, 0, y + h / 2);
      round.addColorStop(0, 'rgba(0,0,0,.6)');
      round.addColorStop(0.35, 'rgba(255,255,255,.14)');
      round.addColorStop(1, 'rgba(0,0,0,.65)');
      g.fillStyle = round;
      g.fillRect(x - w / 2, y - h / 2, w, h);
      const ends = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
      ends.addColorStop(0, 'rgba(0,0,0,.65)');
      ends.addColorStop(0.2, 'rgba(0,0,0,0)');
      ends.addColorStop(0.8, 'rgba(0,0,0,0)');
      ends.addColorStop(1, 'rgba(0,0,0,.65)');
      g.fillStyle = ends;
      g.fillRect(x - w / 2, y - h / 2, w, h);
      g.restore();
    }

    function beacon(g, x, y, r, t) {
      const on = (t * 2.5) % 1 < 0.5;
      if (on) blob(g, x, y, r * 2.6, r * 2.6, 0, 'rgba(255,160,0,.3)');
      blob(g, x, y, r, r, 0, on ? '#ffb000' : '#8a4f00');
      blob(g, x - r * 0.3, y - r * 0.3, r * 0.35, r * 0.35, 0, 'rgba(255,255,255,.7)');
    }

    // A kombájn teste: vágóasztal, törzs, fülke, magtartály, ürítőcső, motortér
    function combineBody(b, color) {
      const L = b * 0.9;
      return sprite(b, -1.02, 0.14, g => {
        // vágóasztal: hátfal, teknő a behordó csigával, kaszapad ujjakkal
        panel(g, -b * 0.19, -b * 0.51, b * 0.07, b * 1.02, b * 0.02, color);
        rect(g, -b * 0.125, -b * 0.49, b * 0.18, b * 0.98, b * 0.01, '#33353a');
        pipe(g, -b * 0.07, -b * 0.48, -b * 0.07, b * 0.48, b * 0.055, '#8d9299');
        for (let y = -0.46; y < 0.46; y += 0.045) { // csigalevelek, a közép felé terelnek
          line(g, -b * 0.095, b * (y + (y < 0 ? 0 : 0.025)), -b * 0.045, b * (y + (y < 0 ? 0.025 : 0)), b * 0.008, '#c9ced4');
        }
        for (let y = -0.48; y <= 0.481; y += 0.03) { // kaszaujjak
          g.fillStyle = '#cfd3d8';
          g.beginPath();
          g.moveTo(b * 0.05, b * (y - 0.009));
          g.lineTo(b * 0.085, b * y);
          g.lineTo(b * 0.05, b * (y + 0.009));
          g.fill();
        }
        for (const side of [-1, 1]) { // oldallemez és terelőorr
          g.fillStyle = color;
          g.beginPath();
          g.moveTo(-b * 0.19, side * b * 0.52);
          g.lineTo(b * 0.04, side * b * 0.53);
          g.quadraticCurveTo(b * 0.11, side * b * 0.51, b * 0.14, side * b * 0.485);
          g.lineTo(b * 0.02, side * b * 0.48);
          g.lineTo(-b * 0.19, side * b * 0.48);
          g.fill();
          line(g, -b * 0.18, side * b * 0.505, b * 0.08, side * b * 0.505, b * 0.008, 'rgba(255,255,255,.5)');
        }
        // ferdefelhordó és törzs
        panel(g, -L * 0.34, -b * 0.085, L * 0.18, b * 0.17, b * 0.015, '#43464d');
        panel(g, -L * 0.94, -b * 0.2, L * 0.66, b * 0.4, b * 0.06, color);
        for (const side of [-1, 1]) { // oldalburkolatok, díszcsík, sárvédő
          panel(g, -L * 0.9, side * b * 0.19 - b * 0.035, L * 0.36, b * 0.07, b * 0.02, color);
          line(g, -L * 0.88, side * b * 0.215, -L * 0.56, side * b * 0.215, b * 0.008, '#f4f4f0');
          panel(g, -L * 0.48, side * b * 0.215 - b * 0.03, L * 0.2, b * 0.06, b * 0.02, '#2a2c31');
        }
        // létra és korlát a fülkénél
        for (let i = 0; i < 4; i++) line(g, -L * (0.45 - i * 0.022), -b * 0.3, -L * (0.45 - i * 0.022), -b * 0.22, b * 0.009, '#b9bec4');
        line(g, -L * 0.47, -b * 0.3, -L * 0.34, -b * 0.3, b * 0.007, '#b9bec4');
        // fülke: ferde szélvédő, tető, tükrök
        g.fillStyle = '#16222e';
        g.beginPath();
        g.moveTo(-L * 0.42, -b * 0.135);
        g.lineTo(-L * 0.27, -b * 0.125);
        g.quadraticCurveTo(-L * 0.19, 0, -L * 0.27, b * 0.125);
        g.lineTo(-L * 0.42, b * 0.135);
        g.fill();
        const glass = g.createLinearGradient(-L * 0.3, -b * 0.12, -L * 0.2, b * 0.1);
        glass.addColorStop(0, '#cfe8f7');
        glass.addColorStop(0.4, '#5f8db0');
        glass.addColorStop(1, '#22394e');
        g.fillStyle = glass;
        g.beginPath();
        g.moveTo(-L * 0.29, -b * 0.11);
        g.quadraticCurveTo(-L * 0.215, 0, -L * 0.29, b * 0.11);
        g.quadraticCurveTo(-L * 0.265, 0, -L * 0.29, -b * 0.11);
        g.fill();
        panel(g, -L * 0.43, -b * 0.13, L * 0.14, b * 0.26, b * 0.045, '#e9e9e4');
        rect(g, -L * 0.39, -b * 0.07, L * 0.06, b * 0.14, b * 0.02, 'rgba(0,0,0,.12)');
        for (const side of [-1, 1]) {
          pipe(g, -L * 0.27, side * b * 0.12, -L * 0.22, side * b * 0.19, b * 0.01, '#33353a');
          panel(g, -L * 0.235, side * b * 0.2 - b * 0.014, L * 0.025, b * 0.028, b * 0.006, '#222428');
          blob(g, -L * 0.3, side * b * 0.1, b * 0.012, b * 0.008, 0, '#fff6c0');
        }
        // magtartály felnyitott oldalfalakkal és a gabonakúppal
        panel(g, -L * 0.68, -b * 0.165, L * 0.24, b * 0.33, b * 0.02, '#3a3d43');
        rect(g, -L * 0.66, -b * 0.14, L * 0.2, b * 0.28, b * 0.015, '#8a6a20');
        const heap = g.createRadialGradient(-L * 0.57, -b * 0.03, 0, -L * 0.56, 0, b * 0.15);
        heap.addColorStop(0, '#ffe08a');
        heap.addColorStop(1, 'rgba(190,140,40,0)');
        g.fillStyle = heap;
        g.fillRect(-L * 0.66, -b * 0.14, L * 0.2, b * 0.28);
        for (let i = 0; i < 260; i++) {
          blob(g, -L * 0.655 + rand(i) * L * 0.19, -b * 0.135 + rand(i + 40) * b * 0.27, b * 0.0055, b * 0.0035, rand(i + 7) * 3,
            i % 3 ? '#e9bd4a' : '#fbe29a');
        }
        // motortér: forgó porszita helye, hűtőrácsok, kipufogó
        grille(g, -L * 0.91, -b * 0.15, L * 0.19, b * 0.14, 12);
        grille(g, -L * 0.91, b * 0.02, L * 0.11, b * 0.13, 7);
        blob(g, -L * 0.74, b * 0.085, b * 0.055, b * 0.055, 0, '#26282c');
        blob(g, -L * 0.74, b * 0.085, b * 0.04, b * 0.04, 0, '#767b83');
        for (let i = 0; i < 6; i++) {
          const a = i * Math.PI / 3;
          line(g, -L * 0.74, b * 0.085, -L * 0.74 + Math.cos(a) * b * 0.04, b * 0.085 + Math.sin(a) * b * 0.04, b * 0.005, '#3a3d43');
        }
        pipe(g, -L * 0.83, -b * 0.005, -L * 0.75, -b * 0.005, b * 0.035, '#4a4d52');
        // ürítőcső könyökkel, hátrahajtva
        pipe(g, -L * 0.6, -b * 0.19, -L * 0.98, -b * 0.3, b * 0.055, color);
        blob(g, -L * 0.6, -b * 0.19, b * 0.04, b * 0.04, 0, '#2a2c31');
        panel(g, -L * 1.02, -b * 0.335, L * 0.06, b * 0.06, b * 0.015, '#2a2c31');
        // szalmaszóró és hátsó lámpák
        panel(g, -L * 1.0, -b * 0.12, L * 0.07, b * 0.24, b * 0.02, '#33353a');
        for (const side of [-1, 1]) blob(g, -L * 0.935, side * b * 0.17, b * 0.012, b * 0.018, 0, '#e0302a');
      });
    }

    // x: a vágóasztal helye; b: a munkaszélesség
    function combine(g, x, cy, b, body, t) {
      const L = b * 0.9;
      g.save();
      g.translate(x, cy);
      for (const side of [-1, 1]) {
        wheel(g, -L * 0.38, side * b * 0.285, b * 0.27, b * 0.135, t * b * 0.3);
        wheel(g, -L * 0.83, side * b * 0.245, b * 0.16, b * 0.085, t * b * 0.3);
      }
      place(g, body);
      // motolla: tárcsák, forgó lécek, rugós ujjak
      for (const y of [-0.47, 0, 0.47]) {
        blob(g, 0, b * y, b * 0.07, b * 0.012, 0, 'rgba(60,62,68,.9)');
        blob(g, 0, b * y, b * 0.014, b * 0.014, 0, '#d9dde2');
      }
      for (let k = 0; k < 5; k++) {
        const a = (t * 1.3 + k / 5) * Math.PI * 2, px = Math.cos(a) * b * 0.065, high = Math.sin(a);
        g.globalAlpha = high > 0 ? 1 : 0.55; // az alsó lécek árnyékban
        pipe(g, px, -b * 0.47, px, b * 0.47, b * (0.011 + 0.004 * Math.max(0, high)), '#d5392b');
        for (let y = -0.45; y <= 0.451; y += 0.05) line(g, px, b * y, px + b * 0.022, b * (y + 0.006), b * 0.004, '#c3c8ce');
        g.globalAlpha = 1;
      }
      beacon(g, -L * 0.37, -b * 0.095, b * 0.014, t);
      beacon(g, -L * 0.37, b * 0.095, b * 0.014, t + 0.2);
      g.restore();
    }

    // Traktor karosszéria; az origó a traktor közepe
    function tractorBody(b) {
      const green = '#2f7d32';
      return sprite(b, -0.3, 0.46, g => {
        // hárompont-függesztés, hátsó híd, első tengely
        pipe(g, -b * 0.28, -b * 0.06, -b * 0.13, -b * 0.045, b * 0.022, '#2b2d31');
        pipe(g, -b * 0.28, b * 0.06, -b * 0.13, b * 0.045, b * 0.022, '#2b2d31');
        pipe(g, -b * 0.26, 0, -b * 0.13, 0, b * 0.018, '#8d9299');
        pipe(g, -b * 0.08, -b * 0.17, -b * 0.08, b * 0.17, b * 0.05, '#34373c');
        pipe(g, b * 0.26, -b * 0.13, b * 0.26, b * 0.13, b * 0.035, '#34373c');
        panel(g, -b * 0.15, -b * 0.095, b * 0.24, b * 0.19, b * 0.025, '#3a3d43');
        // motorháztető elkeskenyedő orral
        panel(g, b * 0.04, -b * 0.088, b * 0.2, b * 0.176, b * 0.03, green);
        panel(g, b * 0.2, -b * 0.072, b * 0.16, b * 0.144, b * 0.055, green);
        for (const side of [-1, 1]) {
          grille(g, b * 0.08, side * b * 0.062 - b * 0.016, b * 0.1, b * 0.032, 8);
          line(g, b * 0.05, side * b * 0.086, b * 0.31, side * b * 0.07, b * 0.007, '#f4d03f');
          panel(g, b * 0.335, side * b * 0.042 - b * 0.02, b * 0.022, b * 0.04, b * 0.008, '#f5f0c8');
        }
        line(g, b * 0.06, 0, b * 0.33, 0, b * 0.006, 'rgba(0,0,0,.35)');
        blob(g, b * 0.21, 0, b * 0.014, b * 0.014, 0, '#1b1c1f'); // tanksapka
        for (let i = 0; i < 3; i++) panel(g, b * (0.365 + i * 0.022), -b * 0.065, b * 0.019, b * 0.13, b * 0.005, '#2a2c31'); // pótsúlyok
        // sárvédők, fellépő
        for (const side of [-1, 1]) {
          panel(g, -b * 0.18, side * b * 0.135 - b * 0.032, b * 0.2, b * 0.064, b * 0.028, green);
          blob(g, -b * 0.165, side * b * 0.135, b * 0.008, b * 0.014, 0, '#e0302a');
          rect(g, b * 0.03, side * b * 0.135 - b * 0.02, b * 0.06, b * 0.04, b * 0.006, '#2a2c31');
        }
        // kipufogó
        pipe(g, b * 0.075, -b * 0.075, b * 0.105, -b * 0.075, b * 0.03, '#55585e');
        blob(g, b * 0.09, -b * 0.075, b * 0.019, b * 0.019, 0, '#6d7178');
        blob(g, b * 0.09, -b * 0.075, b * 0.011, b * 0.011, 0, '#0c0c0d');
        // fülke: üvegkeret, tető, munkalámpák, tükrök
        panel(g, -b * 0.155, -b * 0.112, b * 0.205, b * 0.224, b * 0.035, '#1f3447');
        line(g, b * 0.036, -b * 0.09, b * 0.036, b * 0.09, b * 0.012, 'rgba(190,225,245,.75)');
        panel(g, -b * 0.14, -b * 0.098, b * 0.16, b * 0.196, b * 0.04, '#eceae2');
        rect(g, -b * 0.11, -b * 0.06, b * 0.09, b * 0.12, b * 0.02, 'rgba(0,0,0,.1)');
        for (const side of [-1, 1]) {
          for (const lx of [-0.132, 0.008]) blob(g, b * lx, side * b * 0.083, b * 0.009, b * 0.013, 0, '#fff6c0');
          pipe(g, b * 0.04, side * b * 0.108, b * 0.07, side * b * 0.17, b * 0.009, '#2a2c31');
          panel(g, b * 0.06, side * b * 0.178 - b * 0.012, b * 0.022, b * 0.024, b * 0.006, '#1b1c1f');
        }
      });
    }

    // Ágyeke: ferde gerenda ívelt kormánylemezekkel, csoroszlyákkal és mélységhatároló kerékkel
    function ploughBody(b) {
      return sprite(b, -0.56, 0.3, g => {
        pipe(g, b * 0.2, -b * 0.06, b * 0.2, b * 0.06, b * 0.03, '#2b2d31'); // vonófej
        pipe(g, b * 0.2, 0, b * 0.09, -b * 0.3, b * 0.04, '#b8331f');
        pipe(g, b * 0.2, -b * 0.5, -b * 0.38, b * 0.5, b * 0.06, '#c0392b');
        pipe(g, b * 0.2, 0, -b * 0.09, 0, b * 0.04, '#b8331f');
        for (let i = 0; i < 6; i++) {
          const k = (i + 0.35) / 6, px = lerp(b * 0.2, -b * 0.38, k), py = lerp(-b * 0.5, b * 0.5, k);
          const steel = g.createLinearGradient(px, py - b * 0.05, px - b * 0.1, py + b * 0.09);
          steel.addColorStop(0, '#f2f4f6');
          steel.addColorStop(0.35, '#8d939b');
          steel.addColorStop(0.6, '#d5d9de');
          steel.addColorStop(1, '#4d5258');
          g.fillStyle = steel; // kormánylemez
          g.beginPath();
          g.moveTo(px + b * 0.055, py - b * 0.02);
          g.quadraticCurveTo(px - b * 0.005, py + b * 0.015, px - b * 0.1, py + b * 0.095);
          g.quadraticCurveTo(px - b * 0.115, py + b * 0.06, px - b * 0.085, py + b * 0.03);
          g.quadraticCurveTo(px - b * 0.04, py - b * 0.035, px + b * 0.055, py - b * 0.02);
          g.fill();
          g.strokeStyle = '#3a3e44';
          g.lineWidth = 1;
          g.stroke();
          pipe(g, px, py, px - b * 0.045, py + b * 0.015, b * 0.022, '#7d2418'); // gerendely
          blob(g, px + b * 0.075, py - b * 0.03, b * 0.03, b * 0.006, -0.1, '#c9ced4'); // tárcsás csoroszlya
          blob(g, px, py, b * 0.008, b * 0.008, 0, '#e8ebee');
        }
        wheel(g, -b * 0.47, b * 0.47, b * 0.11, b * 0.05, 0);
        pipe(g, -b * 0.38, b * 0.5, -b * 0.47, b * 0.47, b * 0.022, '#2b2d31');
      });
    }

    // x: az eke közepe; a traktor előtte húzza
    function tractor(g, x, cy, b, t) {
      if (!rigs || rigs.b !== b) rigs = { b, plough: ploughBody(b), tractor: tractorBody(b) };
      g.save();
      g.translate(x, cy);
      place(g, rigs.plough);
      pipe(g, b * 0.2, 0, b * 0.34, 0, b * 0.028, '#2b2d31'); // vonórúd
      g.translate(b * 0.6, 0);
      for (const side of [-1, 1]) {
        wheel(g, -b * 0.08, side * b * 0.205, b * 0.3, b * 0.135, t * b * 0.34);
        wheel(g, b * 0.26, side * b * 0.15, b * 0.165, b * 0.08, t * b * 0.34);
      }
      place(g, rigs.tractor);
      beacon(g, -b * 0.125, -b * 0.085, b * 0.015, t);
      beacon(g, -b * 0.125, b * 0.085, b * 0.015, t + 0.2);
      g.restore();
    }

    /* ---------- por, pelyva, füst ---------- */

    function emit(x, y, spread, color, size) {
      if (parts.length > 260) return;
      parts.push({
        x, y: y + (Math.random() - 0.5) * spread, vx: -(20 + Math.random() * 90), vy: (Math.random() - 0.5) * 60,
        r: size * (0.5 + Math.random()), life: 1, color
      });
    }

    function particles(g, dt) {
      parts = parts.filter(p => (p.life -= dt * 0.8) > 0);
      for (const p of parts) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        g.globalAlpha = p.life * 0.55;
        blob(g, p.x, p.y, p.r * (2 - p.life), p.r * (2 - p.life), 0, p.color);
      }
      g.globalAlpha = 1;
    }

    /* ---------- kirajzolás ---------- */

    // A számokat adó álló gabona: vízszintes csíkokban rajzolva, a csíkok a széltől oldalra hajolnak
    function sway(ctx, layer, t, from, to) {
      const a = Math.max(from, layer.x0), z = Math.min(to, layer.x1);
      if (z - a < 0.5) return;
      const strip = Math.max(4, u * 0.6);
      for (let y = 0; y < fieldH; y += strip) {
        const h = Math.min(strip, fieldH - y);
        const dx = (Math.sin(t * 1.9 + y / (u * 6)) * 0.65 + Math.sin(t * 3.3 - y / (u * 2.6)) * 0.35) * u * 0.45;
        ctx.drawImage(layer, a * scale, y * scale, (z - a) * scale, h * scale, a + dx, y, z - a, h + 0.6);
      }
    }

    /* ---------- forgalom a földúton ---------- */

    const CARS = ['#c0392b', '#2457a6', '#3d6b35', '#d9d4c7', '#5a5f66', '#c8891a'];

    function sendTraffic(ms) {
      const truck = Math.random() < 0.5;
      traffic = {
        truck, dir: Math.random() < 0.5 ? 1 : -1, start: ms, duration: truck ? 11000 : 6500,
        color: truck ? ['#2f7d32', '#1f5fae', '#b8331f'][Math.floor(Math.random() * 3)] : CARS[Math.floor(Math.random() * CARS.length)]
      };
    }

    function shade(g, x, y, w, h) { rect(g, x + h * 0.12, y + h * 0.14, w, h, h * 0.2, 'rgba(30,18,5,.4)'); }

    // Traktor szénabálákkal megrakott pótkocsival; v: a jármű szélessége, orra az x = 0 pontban
    function hauler(g, v, color, roll) {
      shade(g, -v * 4.3, -v * 0.42, v * 2.5, v * 0.84);
      for (const x of [-v * 3.65, -v * 3.15]) {
        for (const side of [-1, 1]) wheel(g, x, side * v * 0.4, v * 0.46, v * 0.2, roll);
      }
      pipe(g, -v * 1.85, 0, -v * 1.35, 0, v * 0.08, '#2b2d31');
      panel(g, -v * 4.3, -v * 0.4, v * 2.5, v * 0.8, v * 0.04, '#7a5a34');
      for (let i = 0; i < 4; i++) { // bálák két sorban
        for (let j = 0; j < 2; j++) {
          const bx = -v * 4.24 + i * v * 0.6, by = -v * 0.36 + j * v * 0.37;
          panel(g, bx, by, v * 0.56, v * 0.35, v * 0.07, '#d8b45a');
          for (let k = 1; k < 8; k++) {
            const y = by + v * 0.35 * k / 8;
            line(g, bx + v * 0.05, y, bx + v * 0.51, y + (rand(i * 9 + j + k) - 0.5) * v * 0.04, v * 0.008, '#f3dc94');
          }
        }
      }
      for (const x of [-v * 3.95, -v * 2.75, -v * 2.15]) line(g, x, -v * 0.41, x, v * 0.41, v * 0.035, '#2b2d31'); // hevederek
      shade(g, -v * 1.45, -v * 0.34, v * 1.45, v * 0.68);
      for (const side of [-1, 1]) {
        wheel(g, -v * 0.98, side * v * 0.39, v * 0.72, v * 0.24, roll);
        wheel(g, -v * 0.2, side * v * 0.31, v * 0.4, v * 0.16, roll);
      }
      panel(g, -v * 1.35, -v * 0.24, v * 0.8, v * 0.48, v * 0.08, '#3a3d43');
      panel(g, -v * 0.72, -v * 0.21, v * 0.72, v * 0.42, v * 0.14, color);
      grille(g, -v * 0.5, -v * 0.14, v * 0.26, v * 0.08, 6);
      grille(g, -v * 0.5, v * 0.06, v * 0.26, v * 0.08, 6);
      for (const side of [-1, 1]) panel(g, -v * 1.28, side * v * 0.27 - v * 0.08, v * 0.55, v * 0.16, v * 0.07, color);
      panel(g, -v * 1.22, -v * 0.27, v * 0.54, v * 0.54, v * 0.1, '#1f3447');
      panel(g, -v * 1.18, -v * 0.23, v * 0.42, v * 0.46, v * 0.1, '#eceae2');
      blob(g, -v * 0.66, -v * 0.17, v * 0.06, v * 0.06, 0, '#1b1c1f');
      beacon(g, -v * 0.96, 0, v * 0.05, roll / 40);
    }

    // Terepjáró tetőcsomagtartóval és pótkerékkel
    function offroader(g, v, color, roll) {
      shade(g, -v * 1.95, -v * 0.42, v * 1.95, v * 0.84);
      for (const side of [-1, 1]) {
        wheel(g, -v * 0.38, side * v * 0.39, v * 0.46, v * 0.2, roll);
        wheel(g, -v * 1.52, side * v * 0.39, v * 0.46, v * 0.2, roll);
      }
      panel(g, -v * 1.92, -v * 0.38, v * 1.86, v * 0.76, v * 0.14, color);
      for (const x of [-v * 0.38, -v * 1.52]) { // sárvédőívek
        for (const side of [-1, 1]) rect(g, x - v * 0.27, side * v * 0.37 - v * 0.05, v * 0.54, v * 0.1, v * 0.05, '#222428');
      }
      panel(g, -v * 0.62, -v * 0.3, v * 0.5, v * 0.6, v * 0.1, color); // motorháztető
      g.fillStyle = '#7fa9c4'; // szélvédő
      g.beginPath();
      g.moveTo(-v * 0.66, -v * 0.32);
      g.lineTo(-v * 0.56, -v * 0.26);
      g.lineTo(-v * 0.56, v * 0.26);
      g.lineTo(-v * 0.66, v * 0.32);
      g.fill();
      panel(g, -v * 1.62, -v * 0.32, v * 0.98, v * 0.64, v * 0.08, color); // tető
      for (const side of [-1, 1]) line(g, -v * 1.55, side * v * 0.24, -v * 0.78, side * v * 0.24, v * 0.035, '#2b2d31');
      for (let i = 0; i < 4; i++) line(g, -v * (1.46 - i * 0.2), -v * 0.24, -v * (1.46 - i * 0.2), v * 0.24, v * 0.028, '#2b2d31');
      panel(g, -v * 1.38, -v * 0.17, v * 0.4, v * 0.34, v * 0.05, '#8a6a3c'); // poggyász
      panel(g, -v * 2.05, -v * 0.19, v * 0.15, v * 0.38, v * 0.07, '#1b1c1f'); // pótkerék
      for (const side of [-1, 1]) {
        panel(g, -v * 0.11, side * v * 0.25 - v * 0.07, v * 0.08, v * 0.14, v * 0.03, '#fff3b0');
        rect(g, -v * 1.93, side * v * 0.3 - v * 0.05, v * 0.05, v * 0.1, v * 0.02, '#e0302a');
        panel(g, -v * 0.68, side * v * 0.44 - v * 0.04, v * 0.1, v * 0.08, v * 0.03, '#222428'); // tükör
      }
    }

    function drawTraffic(g, ms) {
      if (!traffic) {
        if (ms < nextTraffic) return;
        sendTraffic(ms);
      }
      const v = road * 0.88, length = v * (traffic.truck ? 4.4 : 2.1);
      const p = (ms - traffic.start) / traffic.duration;
      if (p >= 1) {
        traffic = null;
        nextTraffic = ms + 15000 + Math.random() * 30000;
        return;
      }
      const travelled = p * (W + length); // az orr által megtett út
      const nose = traffic.dir > 0 ? travelled : W - travelled;
      const cy = fieldH + (H - 2 * fieldH) / 2;
      g.save();
      g.translate(nose, cy);
      g.scale(traffic.dir, 1);
      (traffic.truck ? hauler : offroader)(g, v, traffic.color, travelled);
      g.restore();
      if (Math.random() < 0.7) { // porfelhő a jármű mögött
        const before = parts.length;
        emit(nose - traffic.dir * length, cy, v * 0.5, '#d3bb90', v * 0.09);
        if (parts.length > before) parts[before].vx *= traffic.dir;
      }
    }

    function dirtRoad(ctx, now, ms) {
      const y = fieldH, h = H - 2 * fieldH;
      ctx.fillStyle = '#b39366';
      ctx.fillRect(0, y - 1, W, h + 2);
      for (const k of [0.27, 0.73]) {
        ctx.fillStyle = 'rgba(95,68,40,.45)';
        ctx.fillRect(0, y + h * k - h * 0.1, W, h * 0.2);
      }
      for (let i = 0, n = Math.round(W / 9); i < n; i++) {
        blob(ctx, rand(i + 20) * W, y + rand(i + 90) * h, 1 + rand(i) * 2.5, 1 + rand(i) * 1.5, 0, i % 2 ? '#d3bb90' : '#7c6041');
      }
      for (const edge of [y, y + h]) { // fűszegély
        for (let i = 0, n = Math.round(W / 6); i < n; i++) {
          const x = i * 6 + rand(i + edge) * 5;
          blob(ctx, x, edge + (rand(i + 3) - 0.5) * 4, 3 + rand(i + 8) * 3, 2 + rand(i + 5) * 2, 0, i % 3 ? '#5f7d2c' : '#7a9a38');
        }
      }
      drawTraffic(ctx, ms); // a dátum mögött halad el
      const size = Math.max(11, Math.min(h * 0.38, W * 0.038));
      const half = AniClock.time.settings.h24 ? '' : now.getHours() < 12 ? 'de. ' : 'du. ';
      const date = now.toLocaleDateString('hu-HU', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });
      ctx.font = `700 ${size}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0,0,0,.8)';
      ctx.shadowBlur = size * 0.4 * scale;
      ctx.fillStyle = '#fff6dc';
      ctx.fillText(`${date}  ·  ${half}${hourText(now).trim()}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`, W / 2, y + h / 2, W - 12);
      ctx.shadowColor = 'transparent';
    }

    function start(kind, from, to, ms) {
      passes[kind] = { from, to, start: ms };
      if (kind === 'hour') {
        const others = PAINTS.filter(c => c !== paint);
        paint = others[Math.floor(Math.random() * others.length)];
      }
    }

    function frame(ctx, now) {
      const ms = performance.now();
      if (ms - last < 30) return;
      const dt = Math.min(0.1, (ms - last) / 1000);
      last = ms;
      const actual = { hour: hourText(now), minute: pad(now.getMinutes()) };
      if (!shown) shown = Object.assign({}, actual);
      for (const kind of ['hour', 'minute']) {
        const pass = passes[kind];
        if (pass && (ms - pass.start) / 1000 >= (kind === 'hour' ? HARVEST : PLOW)) {
          shown[kind] = pass.to;
          passes[kind] = null;
        }
        if (!passes[kind] && actual[kind] !== shown[kind]) start(kind, shown[kind], actual[kind], ms);
      }

      const b = dh * 1.14; // a gépek munkaszélessége

      // óra: a tarló mozdulatlan, csak az álló gabona ring
      ctx.drawImage(straw, 0, 0, W, fieldH);
      const hours = passes.hour;
      if (hours) {
        const t = (ms - hours.start) / 1000, p = clamp(t / HARVEST);
        hours.x = lerp(-0.2 * b, W + b * 1.05, ease(p) * 0.4 + p * 0.6);
        const edge = clamp((hours.x - b * 0.05) / W) * W; // a gép mögött már az új szám áll
        sway(ctx, field('hour', hours.to), ms / 1000, 0, edge);
        sway(ctx, field('hour', hours.from), ms / 1000, edge, W);
      } else sway(ctx, field('hour', shown.hour), ms / 1000, 0, W);

      // perc: a szántás csak akkor rajzolódik újra, ha változik
      const top = H - fieldH, minutes = passes.minute;
      if (minutes) {
        still = false;
        const t = (ms - minutes.start) / 1000, p = clamp(t / PLOW);
        minutes.x = lerp(-0.9 * b, W + b * 0.6, ease(p) * 0.4 + p * 0.6);
        ctx.drawImage(field('minute', minutes.from), 0, top, W, fieldH);
        // a ferde eke mögött ferde határral jelenik meg az új szám
        const lean = 0.58 / 1.14 * fieldH / 2 * 1.14, mid = minutes.x - b * 0.12;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(-b, top);
        ctx.lineTo(mid + lean, top);
        ctx.lineTo(mid - lean, H);
        ctx.lineTo(-b, H);
        ctx.clip();
        ctx.drawImage(field('minute', minutes.to), 0, top, W, fieldH);
        ctx.restore();
      } else if (!still || parts.length || traffic) {
        ctx.drawImage(field('minute', shown.minute), 0, top, W, fieldH);
        still = !parts.length && !traffic;
      }
      dirtRoad(ctx, now, ms);

      if (passes.hour) {
        const x = passes.hour.x, cy = fieldH / 2, t = (ms - passes.hour.start) / 1000;
        if (!body || body.key !== paint + b) body = Object.assign(combineBody(b, paint), { key: paint + b });
        emit(x - b * 0.93, cy, b * 0.2, '#e8c877', u * 0.5);
        emit(x - b * 0.93, cy, b * 0.3, '#c8a15a', u * 0.8);
        particles(ctx, 0);
        combine(ctx, x, cy, b, body, t);
      }
      if (passes.minute) {
        const x = passes.minute.x, cy = H - fieldH / 2, t = (ms - passes.minute.start) / 1000;
        for (let i = 0; i < 2; i++) emit(x - b * 0.3, cy + b * 0.2, b * 0.7, '#a57a52', u * 0.6);
        if (Math.random() < 0.5) emit(x + b * 0.69, cy - b * 0.075, 2, '#6f6a66', u * 0.5);
        tractor(ctx, x, cy, b * 0.95, t);
      }
      particles(ctx, dt);
    }

    return {
      resize, frame,
      demo(now) {
        if (passes.hour || passes.minute) return;
        if (!traffic) nextTraffic = 0; // a bemutatóban az úton is elhalad valami
        const ms = performance.now(), before = new Date(now.getTime() - 3660000);
        start('hour', hourText(before), hourText(now), ms);
        start('minute', pad(before.getMinutes()), pad(now.getMinutes()), ms);
        shown = { hour: passes.hour.from, minute: passes.minute.from };
      },
      busy: () => passes.hour !== null || passes.minute !== null
    };
  }

  AniClock.register({ id: 'farm-clock', name: 'Mezőgazdasági óra', maxDpr: 1.25, create });
})();
