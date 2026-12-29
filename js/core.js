/* AniClock – közös mag: vászon, idő, menü, animációk nyilvántartása. */
(function () {
  'use strict';

  // Régebbi okostévé-böngészőkben nincs roundRect: sima téglalappal helyettesítjük
  const proto = window.CanvasRenderingContext2D.prototype;
  if (!proto.roundRect) proto.roundRect = function (x, y, w, h) { this.rect(x, y, w, h); };

  const animations = new Map();
  const STORE = 'aniclock.animation';
  const FACE = 'aniclock.face';
  const read = key => { try { return localStorage.getItem(key) || ''; } catch (e) { return ''; } };
  const write = (key, value) => { try { localStorage.setItem(key, value); } catch (e) { /* privát mód */ } };

  /**
   * Egy animáció: { id, name, faces?, create({ face }) } → a példány metódusai:
   *   resize(width, height, ctx)   képernyőméret-változás
   *   frame(ctx, now)              egy képkocka (now: Date)
   *   demo(now)                    bemutató indítása
   *   busy()                       fut-e éppen az átrendezés
   */
  function register(def) { animations.set(def.id, def); }

  function start() {
    const canvas = document.getElementById('stage');
    const ctx = canvas.getContext('2d');
    const select = document.getElementById('animation');
    const demoBtn = document.getElementById('demo');
    const fsBtn = document.getElementById('fullscreen');
    const menu = document.getElementById('menu');
    const $ = id => document.getElementById(id);
    const panel = $('settings'), faceRow = $('faceRow'), faceSelect = $('face');
    const time = AniClock.time;
    let current, active, width = 0, height = 0;

    for (const a of animations.values()) select.add(new Option(a.name, a.id));
    const soon = new Option('További animációk hamarosan…', '');
    soon.disabled = true;
    select.add(soon);

    let maxDpr = Infinity;

    function load(id) {
      const def = animations.get(id) || animations.values().next().value;
      select.value = def.id;
      faceRow.hidden = !def.faces;
      $('placeRows').hidden = !def.location;
      if (def.faces) {
        faceSelect.length = 0;
        for (const [value, label] of def.faces) faceSelect.add(new Option(label, value));
        faceSelect.value = def.faces.some(f => f[0] === read(FACE)) ? read(FACE) : def.faces[0][0];
      }
      if (current && current.destroy) current.destroy();
      active = def;
      current = def.create({ face: def.faces ? faceSelect.value : 'digital' });
      maxDpr = def.maxDpr || Infinity; // nagy felületű animáció kérhet kisebb felbontást
      resize();
    }

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (current) current.resize(width, height, ctx);
    }

    function loop() {
      current.frame(ctx, time.now());
      demoBtn.disabled = current.busy();
      requestAnimationFrame(loop);
    }

    // A menü tétlenség után elrejtőzik, bármilyen bevitelre visszajön.
    let idleTimer;
    function wake(e) {
      // „csendes” animációnál a menü csak a felső szélhez érve jön elő, különben zavarná a keresést
      if (active && active.quiet && e && /^pointer/.test(e.type) && e.clientY > 90) return;
      document.body.classList.remove('idle');
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        if (!panel.hidden) return wake();
        if (menu.contains(document.activeElement) && document.activeElement.matches(':focus-visible, select')) return wake();
        document.body.classList.add('idle');
      }, 5000);
    }
    ['pointermove', 'pointerdown', 'keydown', 'focusin'].forEach(e => addEventListener(e, wake));

    function toggleFullscreen() {
      const root = document.documentElement;
      if (document.fullscreenElement) document.exitFullscreen();
      else if (root.requestFullscreen) root.requestFullscreen().catch(() => {});
    }
    // iPhone Safari nem támogatja az oldal teljes képernyős módját
    if (!document.documentElement.requestFullscreen) fsBtn.hidden = true;

    // Képernyő ébren tartása (ahol a böngésző támogatja)
    function keepAwake() {
      if (navigator.wakeLock && document.visibilityState === 'visible') {
        navigator.wakeLock.request('screen').catch(() => {});
      }
    }
    document.addEventListener('visibilitychange', keepAwake);

    select.addEventListener('change', () => {
      write(STORE, select.value);
      load(select.value);
      select.blur();
    });
    demoBtn.addEventListener('click', () => { current.demo(time.now()); demoBtn.blur(); });

    // Beállítások panel
    const gear = $('gear'), source = $('source'), zone = $('zone'), format = $('format');
    zone.add(new Option('Helyi idő (a készülék szerint)', ''));
    for (const z of time.zones()) zone.add(new Option(z.replace(/_/g, ' '), z));
    source.value = time.settings.source;
    zone.value = time.settings.zone;
    format.value = time.settings.h24 ? '24' : '12';
    time.onStatus(() => { $('status').textContent = time.status(); });
    const togglePanel = open => {
      panel.hidden = !open;
      gear.setAttribute('aria-expanded', open);
      wake();
    };
    gear.addEventListener('click', () => togglePanel(panel.hidden));
    $('stage').addEventListener('pointerdown', () => togglePanel(false));
    const apply = changes => { time.set(changes); load(select.value); };
    source.addEventListener('change', () => apply({ source: source.value }));
    zone.addEventListener('change', () => apply({ zone: zone.value }));
    format.addEventListener('change', () => apply({ h24: format.value === '24' }));
    faceSelect.addEventListener('change', () => { write(FACE, faceSelect.value); load(select.value); });
    time.sync();

    // Hely az időjárás órához
    const weather = AniClock.weather, city = $('city');
    weather.onStatus(() => { $('weatherStatus').textContent = weather.status(); });
    $('cityForm').addEventListener('submit', e => { e.preventDefault(); weather.search(city.value); city.blur(); });
    $('locate').addEventListener('click', () => weather.locate());
    fsBtn.addEventListener('click', () => { toggleFullscreen(); fsBtn.blur(); });
    addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key !== 'Escape' && e.target.closest && e.target.closest('input, select')) return; // gépelés közben nincs gyorsbillentyű
      const k = e.key.toLowerCase();
      if (k === 'f') toggleFullscreen();
      if (k === 'b') current.demo(time.now());
      if (k === 'escape') togglePanel(false);
    });
    addEventListener('resize', resize);

    resize();
    load(read(STORE));
    wake();
    keepAwake();
    requestAnimationFrame(loop);
  }

  window.AniClock = { version: '7.0', register, start };
})();
