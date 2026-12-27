/* AniClock – közös mag: vászon, idő, menü, animációk nyilvántartása. */
(function () {
  'use strict';

  // Régebbi okostévé-böngészőkben nincs roundRect: sima téglalappal helyettesítjük
  const proto = window.CanvasRenderingContext2D.prototype;
  if (!proto.roundRect) proto.roundRect = function (x, y, w, h) { this.rect(x, y, w, h); };

  const animations = new Map();
  const STORE = 'aniclock.animation';

  /**
   * Egy animáció: { id, name, create() } → a példány metódusai:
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
    let current, width = 0, height = 0;

    for (const a of animations.values()) select.add(new Option(a.name, a.id));
    const soon = new Option('További animációk hamarosan…', '');
    soon.disabled = true;
    select.add(soon);

    function load(id) {
      const def = animations.get(id) || animations.values().next().value;
      select.value = def.id;
      current = def.create();
      current.resize(width, height, ctx);
    }

    function resize() {
      const dpr = window.devicePixelRatio || 1;
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (current) current.resize(width, height, ctx);
    }

    function loop() {
      current.frame(ctx, new Date());
      demoBtn.disabled = current.busy();
      requestAnimationFrame(loop);
    }

    // A menü tétlenség után elrejtőzik, bármilyen bevitelre visszajön.
    let idleTimer;
    function wake() {
      document.body.classList.remove('idle');
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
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
      try { localStorage.setItem(STORE, select.value); } catch (e) { /* privát mód */ }
      load(select.value);
      select.blur();
    });
    demoBtn.addEventListener('click', () => { current.demo(new Date()); demoBtn.blur(); });
    fsBtn.addEventListener('click', () => { toggleFullscreen(); fsBtn.blur(); });
    addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === 'f') toggleFullscreen();
      if (k === 'b') current.demo(new Date());
    });
    addEventListener('resize', resize);

    let saved = '';
    try { saved = localStorage.getItem(STORE) || ''; } catch (e) { /* privát mód */ }
    resize();
    load(saved);
    wake();
    keepAwake();
    requestAnimationFrame(loop);
  }

  window.AniClock = { version: '3.0', register, start };
})();
