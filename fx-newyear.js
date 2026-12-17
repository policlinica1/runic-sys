/**
 * RUNIC.SYS_NY // FROST_PROTOCOL 2027 (fx-newyear.js — Финальная версия для новогоднего деплоя)
 * - Палитра CRYO_FROST включена по умолчанию (если пользователь явно не отключил её в localStorage)
 * - Усиленная зимняя тема: морозный иней на рамках .bento-card и .mod-card, градиент северного сияния на .btn-primary и .progress-fill
 * - Переключатель ❄ NY_2027 в .nav-actions рядом с #sysStatus + синхронизация статуса FROST // READY
 * - Кнопка «🎁 Тайный Санта (Случайный гем)» и зимние пресеты через window.RunicInjectMod
 * - Интерактивный крио-снег и ледяные руны на холсте
 * - Синхронный трекинг параллакса шапки Санты на #daemonMatrixCanvas (GLITCH-7)
 * - Перехват новогодних запросов в RunicAI.ask с выдачей зимних модов
 * - Интерактивная матричная диорама в Хабе лаунчеров (#tab-hub): кибер-ёлка, костёр и GLITCH-7 с маршмеллоу
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'runic_ny_2027';
  const LEGACY_KEY = 'runic_ny_2027_enabled';
  const MODRINTH_API = 'https://api.modrinth.com/v2';

  const WINTER_PRESETS = [
    {
      id: 'winter_fairytale',
      icon: '❄',
      label: 'Зимняя сказка',
      desc: 'Снегопады, сезоны, атмосферные звуки и шейдеры северного сияния',
      items: [
        { query: 'Snow! Real Magic!', type: 'mod', cat: 'worldgen' },
        { query: 'Serene Seasons', type: 'mod', cat: 'worldgen' },
        { query: 'Particle Rain', type: 'mod', cat: 'utility' },
        { query: 'Presence Footsteps', type: 'mod', cat: 'utility' },
        { query: 'Complementary Shaders - Reimagined', type: 'shader', cat: 'fantasy' }
      ]
    },
    {
      id: 'xmas_cozy',
      icon: '🎄',
      label: 'Рождественский уют',
      desc: 'Праздничный декор, гирлянды, сладости и тёплое освещение',
      items: [
        { query: 'Snowy Spirit', type: 'mod', cat: 'adventure' },
        { query: 'Handcrafted', type: 'mod', cat: 'utility' },
        { query: "Farmer's Delight", type: 'mod', cat: 'adventure' },
        { query: 'Supplementaries', type: 'mod', cat: 'utility' },
        { query: 'BSL Shaders', type: 'shader', cat: 'realistic' }
      ]
    },
    {
      id: 'ice_hardcore',
      icon: '🏔',
      label: 'Ледяной хардкор',
      desc: 'Выживание в вечной мерзлоте, температура тела и суровые биомы',
      items: [
        { query: 'Tough As Nails', type: 'mod', cat: 'adventure' },
        { query: 'Cold Sweat', type: 'mod', cat: 'adventure' },
        { query: 'Primal Winter', type: 'mod', cat: 'worldgen' },
        { query: 'Terralith', type: 'mod', cat: 'worldgen' }
      ]
    }
  ];

  const SECRET_SANTA_SEEDS = [
    'winter', 'snow', 'ice', 'frost', 'arctic', 'aurora', 'lantern',
    'ambient', 'magic', 'dungeon', 'create', 'relics', 'artifacts',
    'biome', 'sound', 'visual', 'yung', 'better', 'immersive', 'starlight'
  ];

  const NY_AI_KEYS = ['новый год', 'новогодн', 'рождеств', 'зима', 'зимн', 'снег', 'метел', 'ёлка', 'праздничн', 'frost'];
  const NY_AI_PROMPT = 'Собери новогоднюю и зимнюю сборку Minecraft 2027: добавь реалистичный снег, зимние биомы и сезоны, праздничный декор, уютное освещение и шейдеры без потери FPS.';

  const NY_AI_MODS = [
    { id: 'serene-seasons', name: 'Serene Seasons', loaders: ['neoforge', 'forge', 'fabric'] },
    { id: 'snow-real-magic', name: 'Snow! Real Magic!', loaders: ['neoforge', 'forge', 'fabric'] },
    { id: 'farmers-delight', name: "Farmer's Delight", loaders: ['neoforge', 'forge', 'fabric'] },
    { id: 'particle-rain', name: 'Particle Rain', loaders: ['neoforge', 'forge', 'fabric'] },
    { id: 'snowy-spirit', name: 'Snowy Spirit', loaders: ['neoforge', 'forge', 'fabric'] }
  ];

  const state = {
    enabled: true,
    canvas: null,
    ctx: null,
    rafId: null,
    flakes: [],
    width: 0,
    height: 0,
    mouseX: -1000,
    mouseY: -1000,
    busy: false,
    hatRafId: null,
    dioramaRafId: null
  };

  function loadState() {
    try {
      const v1 = localStorage.getItem(STORAGE_KEY);
      const v0 = localStorage.getItem(LEGACY_KEY);
      // По умолчанию включено для новогоднего деплоя RUNIC.SYS_NY
      if (v1 === '0' || v0 === '0') {
        state.enabled = false;
      } else {
        state.enabled = true;
        localStorage.setItem(STORAGE_KEY, '1');
        localStorage.setItem(LEGACY_KEY, '1');
      }
    } catch {
      state.enabled = true;
    }
  }

  function saveState(val) {
    state.enabled = !!val;
    try {
      const flag = state.enabled ? '1' : '0';
      localStorage.setItem(STORAGE_KEY, flag);
      localStorage.setItem(LEGACY_KEY, flag);
    } catch {}
  }

  function notify(msg) {
    const box = document.getElementById('toastContainer');
    if (box) {
      const t = document.createElement('div');
      t.className = 'toast toast-ok';
      t.textContent = msg;
      box.appendChild(t);
      setTimeout(() => t.remove(), 3200);
    }
  }

  function injectStyles() {
    if (document.getElementById('runic-ny2027-styles')) return;
    const style = document.createElement('style');
    style.id = 'runic-ny2027-styles';
    style.textContent = `
      .nav-actions {
        display: inline-flex;
        align-items: center;
        gap: 8px;
      }
      .ny2027-toggle-btn {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 6px 12px;
        border-radius: 999px;
        border: 1px solid rgba(125, 211, 252, 0.35);
        background: rgba(12, 24, 42, 0.78);
        color: #bae6fd;
        font-family: 'JetBrains Mono', monospace;
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.05em;
        cursor: pointer;
        transition: all 0.25s ease;
        user-select: none;
      }
      .ny2027-toggle-btn:hover {
        border-color: #38bdf8;
        box-shadow: 0 0 14px rgba(56, 189, 248, 0.35);
        transform: translateY(-1px);
      }
      .ny2027-toggle-btn.active {
        background: linear-gradient(135deg, rgba(14, 116, 144, 0.92), rgba(30, 58, 138, 0.92));
        border-color: #7dd3fc;
        color: #ffffff;
        box-shadow: 0 0 18px rgba(56, 189, 248, 0.55), inset 0 0 8px rgba(186, 230, 253, 0.35);
      }
      .ny2027-toggle-btn.active .ny-flake {
        display: inline-block;
        animation: nySpinSlow 8s linear infinite;
      }
      @keyframes nySpinSlow {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }

      /* ================== УСИЛЕННАЯ ПАЛИТРА CRYO_FROST ================== */
      body.cryo-frost {
        --accent: #38bdf8;
        --cyan: #67e8f9;
        background-image:
          radial-gradient(circle at 14% 12%, rgba(56, 189, 248, 0.14) 0%, transparent 42%),
          radial-gradient(circle at 86% 18%, rgba(129, 140, 248, 0.14) 0%, transparent 45%),
          radial-gradient(circle at 50% 95%, rgba(165, 243, 252, 0.09) 0%, transparent 50%);
      }

      /* Морозный иней на рамках карточек и элементов каталога */
      body.cryo-frost .bento-card {
        border-color: rgba(165, 243, 252, 0.34);
        box-shadow:
          0 12px 34px rgba(2, 132, 199, 0.16),
          inset 0 1px 0 rgba(224, 242, 254, 0.32),
          inset 0 0 22px rgba(56, 189, 248, 0.07);
      }

      body.cryo-frost .mod-card {
        border-color: rgba(165, 243, 252, 0.24);
        background: linear-gradient(145deg, rgba(10, 22, 38, 0.72), rgba(7, 13, 24, 0.84));
        box-shadow: inset 0 1px 0 rgba(224, 242, 254, 0.18);
        transition: border-color 0.25s ease, box-shadow 0.25s ease, transform 0.25s ease;
      }
      body.cryo-frost .mod-card:hover {
        border-color: rgba(125, 211, 252, 0.58);
        box-shadow:
          0 6px 20px rgba(56, 189, 248, 0.18),
          inset 0 0 16px rgba(186, 230, 253, 0.12);
      }

      body.cryo-frost .metric-tile {
        border-color: rgba(165, 243, 252, 0.24);
        background: linear-gradient(160deg, rgba(12, 28, 48, 0.65), rgba(6, 12, 24, 0.82));
        box-shadow: inset 0 1px 0 rgba(224, 242, 254, 0.16);
      }

      /* Градиент северного сияния для кнопок .btn-primary */
      body.cryo-frost .btn-primary {
        background: linear-gradient(135deg, #0284c7 0%, #38bdf8 45%, #818cf8 100%) !important;
        border: 1px solid rgba(224, 242, 254, 0.55) !important;
        color: #ffffff !important;
        text-shadow: 0 1px 4px rgba(3, 105, 161, 0.65);
        box-shadow:
          0 4px 18px rgba(56, 189, 248, 0.35),
          inset 0 1px 0 rgba(255, 255, 255, 0.45) !important;
      }
      body.cryo-frost .btn-primary:hover:not(:disabled) {
        box-shadow:
          0 6px 24px rgba(56, 189, 248, 0.55),
          0 0 16px rgba(129, 140, 248, 0.45),
          inset 0 1px 0 rgba(255, 255, 255, 0.65) !important;
        filter: brightness(1.06);
      }

      /* Градиент северного сияния для прогресс-бара .progress-fill */
      body.cryo-frost .progress-fill {
        background: linear-gradient(90deg, #38bdf8 0%, #818cf8 55%, #e0f2fe 100%) !important;
        box-shadow: 0 0 14px rgba(56, 189, 248, 0.65), 0 0 8px rgba(129, 140, 248, 0.45) !important;
      }

      body.cryo-frost .gradient-text {
        background: linear-gradient(135deg, #e0f2fe 0%, #38bdf8 45%, #818cf8 100%);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
      }

      body.cryo-frost .hero-badge,
      body.cryo-frost .badge-ready {
        border-color: rgba(125, 211, 252, 0.4);
        color: #bae6fd;
        background: rgba(14, 116, 144, 0.24);
      }

      body.cryo-frost .sys-status {
        border-color: rgba(125, 211, 252, 0.45);
        color: #bae6fd;
        box-shadow: 0 0 12px rgba(56, 189, 248, 0.22);
      }

      /* Панель зимних инструментов в Студии */
      .ny2027-studio-bar {
        display: none;
        flex-wrap: wrap;
        align-items: center;
        gap: 7px;
        margin-top: 12px;
        padding: 10px 12px;
        border-radius: 12px;
        background: linear-gradient(135deg, rgba(8, 47, 73, 0.66), rgba(15, 23, 42, 0.82));
        border: 1px solid rgba(165, 243, 252, 0.36);
        box-shadow: inset 0 1px 0 rgba(224, 242, 254, 0.22);
      }
      body.cryo-frost .ny2027-studio-bar {
        display: flex;
      }
      .ny2027-bar-badge {
        font-family: 'JetBrains Mono', monospace;
        font-size: 10.5px;
        font-weight: 700;
        color: #7dd3fc;
        padding: 3px 8px;
        border-radius: 6px;
        background: rgba(56, 189, 248, 0.16);
        border: 1px solid rgba(56, 189, 248, 0.35);
      }
      .ny2027-santa-btn {
        background: linear-gradient(135deg, rgba(190, 18, 60, 0.82), rgba(14, 116, 144, 0.86)) !important;
        border-color: rgba(251, 113, 133, 0.62) !important;
        color: #fff !important;
      }
      .ny2027-santa-btn:hover:not(:disabled) {
        box-shadow: 0 0 16px rgba(244, 63, 94, 0.45), 0 0 16px rgba(56, 189, 248, 0.45);
      }

      /* Быстрый промпт в ИИ-Лаборатории */
      .ny2027-ai-chip {
        display: none !important;
        background: linear-gradient(135deg, rgba(14, 116, 144, 0.72), rgba(190, 18, 60, 0.52)) !important;
        border-color: rgba(125, 211, 252, 0.52) !important;
        color: #f0f9ff !important;
      }
      body.cryo-frost .ny2027-ai-chip {
        display: inline-flex !important;
      }

      /* Синхронизированная шапка Санты на GLITCH-7 */
      .ny2027-glitch-hat {
        position: absolute;
        top: -12px;
        left: 50%;
        width: 112px;
        height: 62px;
        margin-left: -52px;
        pointer-events: none;
        z-index: 25;
        display: none;
        will-change: transform;
        filter: drop-shadow(0 0 9px rgba(56, 189, 248, 0.55)) drop-shadow(0 0 7px rgba(244, 63, 94, 0.55));
      }
      body.cryo-frost .ny2027-glitch-hat {
        display: block;
      }

      /* Диорама в Хабе лаунчеров */
      .ny2027-hub-diorama {
        display: none;
        margin-top: 12px;
        padding: 12px;
        border-radius: 12px;
        background: rgba(4, 7, 15, 0.88);
        border: 1px solid rgba(165, 243, 252, 0.3);
        box-shadow: inset 0 0 24px rgba(2, 132, 199, 0.16);
      }
      body.cryo-frost .ny2027-hub-diorama {
        display: block;
      }
      .ny2027-diorama-head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 8px;
        gap: 6px;
      }
      #ny2027DioramaCanvas {
        width: 100%;
        height: 168px;
        display: block;
        border-radius: 9px;
        background: #02040a;
        border: 1px solid rgba(56, 189, 248, 0.24);
        cursor: pointer;
      }

      /* Слой крио-снега */
      #ny2027-snow-canvas {
        position: fixed;
        inset: 0;
        width: 100vw;
        height: 100vh;
        pointer-events: none;
        z-index: 9990;
        display: none;
      }
      body.cryo-frost #ny2027-snow-canvas {
        display: block;
      }
    `;
    document.head.appendChild(style);
  }

  /* ================== КРИО-СНЕГ И ЛЕДЯНЫЕ РУНЫ ================== */
  function initSnowCanvas() {
    if (state.canvas) return;
    const canvas = document.createElement('canvas');
    canvas.id = 'ny2027-snow-canvas';
    document.body.appendChild(canvas);
    state.canvas = canvas;
    state.ctx = canvas.getContext('2d');

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      state.width = window.innerWidth;
      state.height = window.innerHeight;
      canvas.width = Math.floor(state.width * dpr);
      canvas.height = Math.floor(state.height * dpr);
      state.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('mousemove', (e) => {
      state.mouseX = e.clientX;
      state.mouseY = e.clientY;
    }, { passive: true });

    const runes = ['❄', '✦', '✧', 'ᛇ', 'ᚦ', 'ᚱ', '❖'];
    const count = Math.min(85, Math.max(40, Math.floor(window.innerWidth / 22)));
    state.flakes = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * state.width,
      y: Math.random() * state.height,
      r: 1.4 + Math.random() * 2.8,
      vy: 0.45 + Math.random() * 1.15,
      vx: (Math.random() - 0.5) * 0.4,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.35 + Math.random() * 0.55,
      isRune: i % 9 === 0,
      glyph: runes[i % runes.length],
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.02
    }));
  }

  function renderSnowLoop() {
    if (!state.enabled || !state.ctx) {
      state.rafId = null;
      return;
    }
    const ctx = state.ctx;
    ctx.clearRect(0, 0, state.width, state.height);

    for (const f of state.flakes) {
      f.phase += 0.018;
      f.y += f.vy;
      f.x += f.vx + Math.sin(f.phase) * 0.35;
      f.rot += f.vrot;

      const dx = f.x - state.mouseX;
      const dy = f.y - state.mouseY;
      const distSq = dx * dx + dy * dy;
      if (distSq < 9000 && distSq > 1) {
        const force = (9000 - distSq) / 9000;
        f.x += (dx / Math.sqrt(distSq)) * force * 2.1;
      }

      if (f.y > state.height + 16) {
        f.y = -12;
        f.x = Math.random() * state.width;
      }
      if (f.x < -16) f.x = state.width + 12;
      if (f.x > state.width + 16) f.x = -12;

      ctx.save();
      ctx.globalAlpha = f.alpha;
      if (f.isRune) {
        ctx.translate(f.x, f.y);
        ctx.rotate(f.rot);
        ctx.font = '12px "JetBrains Mono", monospace';
        ctx.fillStyle = '#7dd3fc';
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 8;
        ctx.fillText(f.glyph, -5, 4);
      } else {
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = '#e0f2fe';
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 6;
        ctx.fill();
      }
      ctx.restore();
    }

    state.rafId = requestAnimationFrame(renderSnowLoop);
  }

  /* ================== СИНХРОННЫЙ ТРЕКИНГ ШАПКИ НА GLITCH-7 ================== */
  function createCyberHatSvg() {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 140 82');
    svg.setAttribute('class', 'ny2027-glitch-hat');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = `
      <defs>
        <linearGradient id="nyCyberRed" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#f43f5e"/>
          <stop offset="55%" stop-color="#be123c"/>
          <stop offset="100%" stop-color="#4c0519"/>
        </linearGradient>
        <linearGradient id="nyCyberFur" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#bae6fd"/>
          <stop offset="50%" stop-color="#f0f9ff"/>
          <stop offset="100%" stop-color="#7dd3fc"/>
        </linearGradient>
      </defs>
      <path d="M26,56 C32,24 62,10 96,20 C108,24 118,34 123,44 L106,49 C98,37 82,35 66,42 L94,55 Z"
            fill="url(#nyCyberRed)" stroke="#38bdf8" stroke-width="1.6"/>
      <path d="M40,47 L78,34 L94,41" fill="none" stroke="#67e8f9" stroke-width="1.5" stroke-dasharray="4 2"/>
      <circle cx="78" cy="34" r="2.2" fill="#38bdf8"/>
      <rect x="18" y="51" width="84" height="15" rx="7.5" fill="url(#nyCyberFur)" stroke="#38bdf8" stroke-width="1.5"/>
      <line x1="28" y1="58.5" x2="92" y2="58.5" stroke="#0284c7" stroke-width="1" stroke-dasharray="6 4"/>
      <circle cx="124" cy="46" r="8.5" fill="#e0f2fe" stroke="#38bdf8" stroke-width="1.8"/>
      <circle cx="124" cy="46" r="3.5" fill="#38bdf8"/>
    `;
    return svg;
  }

  function startGlitchHatTracking() {
    if (state.hatRafId) return;
    let smoothLookX = 0;
    let smoothLookY = 0;

    function tickHat() {
      if (!state.enabled) {
        state.hatRafId = null;
        return;
      }
      const canvas = document.getElementById('daemonMatrixCanvas');
      const hat = document.querySelector('.ny2027-glitch-hat');
      const tabActive = document.getElementById('tab-ailab')?.classList.contains('active');

      if (canvas && hat && tabActive && !document.hidden) {
        const rect = canvas.getBoundingClientRect();
        if (rect.width > 0 && state.mouseX > -500) {
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          const lookX = Math.max(-1, Math.min(1, (state.mouseX - cx) / 240));
          const lookY = Math.max(-1, Math.min(1, (state.mouseY - cy) / 240));
          smoothLookX += (lookX - smoothLookX) * 0.14;
          smoothLookY += (lookY - smoothLookY) * 0.14;
        }
        const paraX = smoothLookX * 4.5 * 0.95;
        const paraY = smoothLookY * 3.5 * 0.95;
        const tiltDeg = -8 + smoothLookX * 3.2;
        hat.style.transform = `translate3d(${paraX.toFixed(2)}px, ${paraY.toFixed(2)}px, 0) rotate(${tiltDeg.toFixed(2)}deg)`;
      }

      state.hatRafId = requestAnimationFrame(tickHat);
    }

    state.hatRafId = requestAnimationFrame(tickHat);
  }

  function mountGlitchCyberHat() {
    const canvas = document.getElementById('daemonMatrixCanvas');
    const host = canvas?.parentElement || document.getElementById('glitchMascotBox');
    if (!host) return;
    if (window.getComputedStyle(host).position === 'static') {
      host.style.position = 'relative';
    }
    if (!host.querySelector('.ny2027-glitch-hat')) {
      host.appendChild(createCyberHatSvg());
    }
    if (state.enabled) {
      startGlitchHatTracking();
    }
  }

  /* ================== ПЕРЕХВАТ НОВОГОДНИХ ЗАПРОСОВ В RunicAI ================== */
  function patchRunicAIForNewYear() {
    if (!window.RunicAI || window.RunicAI.__nyPatched) return;
    const origAsk = window.RunicAI.ask;
    window.RunicAI.__nyPatched = true;

    window.RunicAI.ask = async function (userPrompt) {
      const lower = String(userPrompt || '').toLowerCase();
      const isNewYearQuery = NY_AI_KEYS.some((k) => lower.includes(k));

      if (!isNewYearQuery) {
        return origAsk.apply(this, arguments);
      }

      const outBox = document.getElementById('aiLabOutput');
      const row = document.getElementById('aiInjectionsRow');
      const { version, loader } = getCurrentEnv();
      const installedItems = typeof window.RunicGetPackItems === 'function' ? window.RunicGetPackItems() : [];
      const installedIds = new Set(installedItems.map((i) => (i.id || '').toLowerCase()));
      const installedTitles = new Set(installedItems.map((i) => (i.title || '').toLowerCase()));

      if (row) row.innerHTML = '';

      const compatible = NY_AI_MODS.filter((m) => m.loaders.includes(loader));
      const missing = compatible.filter((m) => !installedIds.has(m.id) && !installedTitles.has(m.name.toLowerCase()));

      const replyText = missing.length
        ? `[FROST_PROTOCOL // 2027] Новогодний контур для ${loader.toUpperCase()} ${version}: активирую сезоны, физику снега, зимний декор и праздничную кухню. Вшивай модули кнопками ниже:`
        : `[FROST_PROTOCOL // 2027] Все ключевые новогодние модули для ${loader.toUpperCase()} ${version} уже установлены в твою сборку!`;

      if (outBox) {
        outBox.textContent = replyText;
      }

      for (const item of missing) {
        try {
          const facets = JSON.stringify([['project_type:mod'], [`versions:${version}`], [`categories:${loader}`]]);
          const res = await fetch(`${MODRINTH_API}/search?query=${encodeURIComponent(item.name)}&limit=1&facets=${encodeURIComponent(facets)}`);
          if (!res.ok) continue;
          const data = await res.json();
          const hit = data.hits && data.hits[0];
          if (!hit || !row) continue;

          const btn = document.createElement('button');
          btn.className = 'btn btn-glass btn-sm mono';
          btn.style.fontSize = '11px';
          btn.style.borderColor = 'rgba(56, 189, 248, 0.45)';
          btn.textContent = `❄ INJECT: ${hit.title}`;
          btn.onclick = async () => {
            if (typeof window.RunicInjectMod === 'function') {
              await window.RunicInjectMod(hit.project_id, hit.title, (hit.categories && hit.categories[0]) || 'worldgen');
            }
            btn.style.borderColor = '#10b981';
            btn.style.background = 'rgba(16,185,129,0.22)';
            btn.style.color = '#6ee7b7';
            btn.textContent = `✓ INJECTED: ${hit.title}`;
            btn.disabled = true;
            setTimeout(() => btn.remove(), 600);
          };
          row.appendChild(btn);
        } catch {}
      }
    };
  }

  /* ================== ДИОРАМА В ХАБЕ ЛАУНЧЕРОВ (#tab-hub) ================== */
  function mountHubDiorama() {
    if (document.getElementById('ny2027HubDiorama')) return;
    const hubRightCol = document.querySelector('#tab-hub .sticky-sidebar');
    if (!hubRightCol) return;

    const box = document.createElement('div');
    box.id = 'ny2027HubDiorama';
    box.className = 'ny2027-hub-diorama';
    box.innerHTML = `
      <div class="ny2027-diorama-head">
        <span class="mono" style="font-size:10px;color:#7dd3fc;letter-spacing:0.05em;">CAMPFIRE_2027 // GLITCH-7</span>
        <span id="ny2027MarshmallowStatus" class="mono" style="font-size:10px;color:#bae6fd;">[■] СЫРОЙ</span>
      </div>
      <canvas id="ny2027DioramaCanvas" width="320" height="168" title="Кликни: раздуть костёр, сменить гирлянду и подрумянить маршмеллоу!"></canvas>
      <div id="ny2027DioramaQuote" class="mono" style="margin-top:7px;font-size:10.5px;color:#94a3b8;min-height:15px;">> Кликни по поляне, чтобы подбросить искр в костёр...</div>
    `;
    hubRightCol.appendChild(box);

    const canvas = document.getElementById('ny2027DioramaCanvas');
    const statusEl = document.getElementById('ny2027MarshmallowStatus');
    const quoteEl = document.getElementById('ny2027DioramaQuote');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const GARLAND_MODES = [
      ['#38bdf8', '#f43f5e', '#34d399', '#fbbf24'],
      ['#38bdf8', '#818cf8', '#e0f2fe', '#67e8f9'],
      ['#f43f5e', '#fbbf24', '#fb923c', '#fde047']
    ];
    const QUOTES = [
      '> GLITCH-7: SHA-512 хеши греются у огня...',
      '> GLITCH-7: Идеальная прожарка 0xFFAA44!',
      '> GLITCH-7: Гирлянды переключены в крио-спектр.',
      '> GLITCH-7: С Новым 2027 годом, Архитектор!'
    ];

    let garlandMode = 0;
    let roastLevel = 0;
    let flareBurst = 0;
    let quoteIdx = 0;

    const sparks = Array.from({ length: 24 }, () => ({
      x: 158 + (Math.random() - 0.5) * 22,
      y: 126 - Math.random() * 48,
      vx: (Math.random() - 0.5) * 0.7,
      vy: -(0.5 + Math.random() * 1.1),
      life: Math.random()
    }));

    const snowDots = Array.from({ length: 28 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * 136,
      vy: 0.35 + Math.random() * 0.5
    }));

    canvas.addEventListener('click', () => {
      flareBurst = 28;
      garlandMode = (garlandMode + 1) % GARLAND_MODES.length;
      roastLevel = (roastLevel + 1) % 4;
      quoteIdx = (quoteIdx + 1) % QUOTES.length;

      const states = ['[■] СЫРОЙ', '[■] РУМЯНЫЙ', '[■] КАРАМЕЛЬ 2027', '[■] ХРУСТЯЩИЙ'];
      const colors = ['#f8fafc', '#fde68a', '#fb923c', '#d97706'];
      if (statusEl) {
        statusEl.textContent = states[roastLevel];
        statusEl.style.color = colors[roastLevel];
      }
      if (quoteEl) {
        quoteEl.textContent = QUOTES[quoteIdx];
        quoteEl.style.color = '#7dd3fc';
      }

      for (let i = 0; i < 14; i++) {
        sparks.push({
          x: 158 + (Math.random() - 0.5) * 18,
          y: 124,
          vx: (Math.random() - 0.5) * 2.2,
          vy: -(1.2 + Math.random() * 2.2),
          life: 1
        });
      }
    });

    const TREE_ROWS = [
      '      ★      ',
      '     010     ',
      '    1√0∑1    ',
      '   0Δ1*0Ω1   ',
      '  101√01∑01  ',
      ' 0*1Δ010*1√0 ',
      '101∑01*01Δ010',
      '     |#|     '
    ];

    const MINI_SKULL = [
      ' 0111110 ',
      '111111111',
      '122111221',
      '111101111',
      ' 1313131 ',
      '  11111  '
    ];

    let frame = 0;
    function renderDiorama() {
      const tabActive = document.getElementById('tab-hub')?.classList.contains('active');
      if (!state.enabled || !tabActive || document.hidden) {
        state.dioramaRafId = requestAnimationFrame(renderDiorama);
        return;
      }

      frame++;
      if (flareBurst > 0) flareBurst--;

      ctx.fillStyle = '#02040a';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      for (const sd of snowDots) {
        sd.y += sd.vy;
        if (sd.y > 142) {
          sd.y = 4;
          sd.x = Math.random() * canvas.width;
        }
        ctx.fillStyle = 'rgba(186, 230, 253, 0.35)';
        ctx.fillText('·', sd.x, sd.y);
      }

      ctx.fillStyle = 'rgba(125, 211, 252, 0.25)';
      ctx.fillText('~ ~ * ~ ~ ~ ~ * ~ ~ ~ ~ * ~ ~ ~ ~ * ~ ~ ~ ~', 160, 148);

      // 1) СЛЕВА: Матричная кибер-ёлка
      const palette = GARLAND_MODES[garlandMode];
      const treeCX = 64;
      const treeTopY = 30;
      for (let r = 0; r < TREE_ROWS.length; r++) {
        const line = TREE_ROWS[r];
        for (let c = 0; c < line.length; c++) {
          const ch = line[c];
          if (ch === ' ') continue;
          const px = treeCX + (c - 6) * 7.5;
          const py = treeTopY + r * 14;

          if (ch === '★') {
            const pulse = 0.75 + Math.sin(frame * 0.12) * 0.25;
            ctx.fillStyle = `rgba(253, 224, 71, ${pulse.toFixed(2)})`;
            ctx.shadowColor = '#facc15';
            ctx.shadowBlur = 10;
            ctx.fillText('★', px, py - 2);
            ctx.shadowBlur = 0;
          } else if (ch === '*') {
            const colorIdx = (r + c + Math.floor(frame / 16)) % palette.length;
            ctx.fillStyle = palette[colorIdx];
            ctx.shadowColor = palette[colorIdx];
            ctx.shadowBlur = 7;
            ctx.fillText('●', px, py);
            ctx.shadowBlur = 0;
          } else if (r === TREE_ROWS.length - 1) {
            ctx.fillStyle = '#b45309';
            ctx.fillText(ch, px, py);
          } else {
            ctx.fillStyle = (r + c) % 2 === 0 ? '#10b981' : '#34d399';
            ctx.fillText(ch, px, py);
          }
        }
      }

      // 2) ПО ЦЕНТРУ: Пиксельно-символьный костёр
      const fireX = 160;
      const fireBaseY = 136;

      const glowRadius = 38 + Math.sin(frame * 0.22) * 5 + flareBurst * 0.6;
      const grad = ctx.createRadialGradient(fireX, fireBaseY - 12, 3, fireX, fireBaseY - 12, glowRadius);
      grad.addColorStop(0, 'rgba(251, 146, 60, 0.32)');
      grad.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(fireX - 65, fireBaseY - 65, 130, 80);

      ctx.fillStyle = '#92400e';
      ctx.fillText('====XXXX====', fireX, fireBaseY);

      const flameRows = [
        { dy: -11, text: '▓▒▓▒▓', color: '#f97316' },
        { dy: -22, text: '░ΔΩΔ░', color: '#fb923c' },
        { dy: -33, text: '√10√', color: '#facc15' },
        { dy: -43 - Math.sin(frame * 0.25) * 3, text: flareBurst > 0 ? '✦▲✦' : '▲', color: '#fef08a' }
      ];
      for (const fl of flameRows) {
        const sway = Math.sin(frame * 0.18 + fl.dy) * (2.2 + flareBurst * 0.08);
        ctx.fillStyle = fl.color;
        ctx.shadowColor = '#f97316';
        ctx.shadowBlur = 8;
        ctx.fillText(fl.text, fireX + sway, fireBaseY + fl.dy);
        ctx.shadowBlur = 0;
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.x += sp.vx + Math.sin(frame * 0.1 + i) * 0.25;
        sp.y += sp.vy - (flareBurst > 0 ? 0.5 : 0);
        sp.life -= 0.015;
        if (sp.life <= 0 || sp.y < 14) {
          if (sparks.length > 24) {
            sparks.splice(i, 1);
            continue;
          }
          sp.x = fireX + (Math.random() - 0.5) * 20;
          sp.y = fireBaseY - 16;
          sp.life = 1;
        }
        ctx.fillStyle = `rgba(253, 224, 71, ${Math.max(0, sp.life).toFixed(2)})`;
        ctx.fillText('*', sp.x, sp.y);
      }

      // 3) СПРАВА: Мини-GLITCH-7 в шапке Санты у костра с маршмеллоу
      const gx = 256;
      const gy = 84 + Math.sin(frame * 0.08) * 1.5;

      ctx.fillStyle = '#f43f5e';
      ctx.fillText('  /▲\  ', gx, gy - 19);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillText('[=====]●', gx + 3, gy - 10);

      for (let r = 0; r < MINI_SKULL.length; r++) {
        const line = MINI_SKULL[r];
        for (let c = 0; c < line.length; c++) {
          const ch = line[c];
          if (ch === ' ') continue;
          const px = gx + (c - 4) * 6.8;
          const py = gy + r * 8.5;
          if (ch === '2') {
            ctx.fillStyle = '#38bdf8';
            ctx.fillText('█', px, py);
          } else if (ch === '3') {
            ctx.fillStyle = '#ef4444';
            ctx.fillText('√', px, py);
          } else {
            ctx.fillStyle = '#e2e8f0';
            ctx.fillText((r + c + Math.floor(frame / 12)) % 2 === 0 ? '1' : '0', px, py);
          }
        }
      }

      const stickTipX = fireX + 26;
      const stickTipY = fireBaseY - 26 + Math.sin(frame * 0.12) * 2;
      ctx.strokeStyle = '#a16207';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(gx - 24, gy + 32);
      ctx.lineTo(stickTipX, stickTipY);
      ctx.stroke();

      const marshColors = ['#ffffff', '#fde68a', '#fb923c', '#b45309'];
      ctx.fillStyle = marshColors[roastLevel];
      ctx.shadowColor = marshColors[roastLevel];
      ctx.shadowBlur = roastLevel > 0 ? 7 : 3;
      ctx.fillText('[■]', stickTipX - 4, stickTipY - 2);
      ctx.shadowBlur = 0;

      state.dioramaRafId = requestAnimationFrame(renderDiorama);
    }

    state.dioramaRafId = requestAnimationFrame(renderDiorama);
  }

  /* ================== АКТИВАЦИЯ / ДЕАКТИВАЦИЯ ПРОТОКОЛА ================== */
  function applyProtocolState(enabled, silent) {
    saveState(enabled);
    document.documentElement.classList.toggle('cryo-frost', enabled);
    document.body.classList.toggle('cryo-frost', enabled);

    const btn = document.getElementById('ny2027-toggle-btn');
    if (btn) {
      btn.classList.toggle('active', enabled);
      btn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
    }

    const statusPill = document.getElementById('sysStatus');
    if (statusPill) {
      statusPill.textContent = enabled ? 'FROST // READY' : 'SYS // READY';
    }

    if (enabled) {
      initSnowCanvas();
      mountGlitchCyberHat();
      mountHubDiorama();
      if (!state.rafId) {
        state.rafId = requestAnimationFrame(renderSnowLoop);
      }
      if (!silent) {
        notify('❄ FROST_PROTOCOL 2027 активирован');
      }
    } else {
      if (state.rafId) {
        cancelAnimationFrame(state.rafId);
        state.rafId = null;
      }
      if (state.ctx) {
        state.ctx.clearRect(0, 0, state.width, state.height);
      }
      if (!silent) {
        notify('⚡ Стандартный режим RUNIC.SYS восстановлен');
      }
    }
  }

  /* ================== ПОИСК И ИНЪЕКЦИЯ МОДОВ ================== */
  function getCurrentEnv() {
    const version = document.getElementById('versionSelect')?.value || '1.21.1';
    const loader = document.getElementById('loaderSelect')?.value || 'neoforge';
    return { version, loader };
  }

  async function searchModrinthProject(query, projectType, version, loader) {
    const facets = [[`project_type:${projectType}`], [`versions:${version}`]];
    if (projectType === 'mod') {
      facets.push([`categories:${loader}`]);
    }
    const url = `${MODRINTH_API}/search?query=${encodeURIComponent(query)}&limit=5&facets=${encodeURIComponent(JSON.stringify(facets))}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    return (data.hits && data.hits[0]) || null;
  }

  async function runSecretSanta(btn) {
    if (state.busy) return;
    state.busy = true;
    const origText = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '🎁 Подбор гема...';

    try {
      const { version, loader } = getCurrentEnv();
      const seed = SECRET_SANTA_SEEDS[Math.floor(Math.random() * SECRET_SANTA_SEEDS.length)];
      const poolTypes = ['mod', 'mod', 'shader', 'datapack'];
      const chosenType = poolTypes[Math.floor(Math.random() * poolTypes.length)];
      const offset = Math.floor(Math.random() * 12);

      const facets = [[`project_type:${chosenType}`], [`versions:${version}`]];
      if (chosenType === 'mod') facets.push([`categories:${loader}`]);

      const url = `${MODRINTH_API}/search?query=${encodeURIComponent(seed)}&limit=12&offset=${offset}&index=downloads&facets=${encodeURIComponent(JSON.stringify(facets))}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('Modrinth API error');
      const data = await res.json();
      const hits = (data.hits || []).filter((h) => {
        const already = typeof window.RunicHasMod === 'function' && window.RunicHasMod(h.project_id);
        return !already && h.downloads > 2000;
      });
      const pick = hits[Math.floor(Math.random() * hits.length)] || (data.hits && data.hits[0]);

      if (!pick) {
        notify(`[!] Санта не нашёл новый ${chosenType} под ${version} (${loader})`);
        return;
      }

      if (typeof window.RunicInjectMod === 'function') {
        const cat = (pick.categories && pick.categories[0]) || 'utility';
        await window.RunicInjectMod(pick.project_id, pick.title, cat, chosenType);
        notify(`🎁 Тайный Санта принес: ${pick.title}`);
      }
    } catch {
      notify('[!] Ошибка связи с мастерской Санты (Modrinth API)');
    } finally {
      btn.disabled = false;
      btn.innerHTML = origText;
      state.busy = false;
    }
  }

  async function applyWinterPreset(preset, btn) {
    if (state.busy) return;
    state.busy = true;
    const origText = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = `${preset.icon} Сборка...`;

    try {
      const { version, loader } = getCurrentEnv();
      let added = 0;

      for (const entry of preset.items) {
        const hit = await searchModrinthProject(entry.query, entry.type, version, loader);
        if (hit && typeof window.RunicInjectMod === 'function') {
          const already = typeof window.RunicHasMod === 'function' && window.RunicHasMod(hit.project_id);
          if (!already) {
            await window.RunicInjectMod(hit.project_id, hit.title, entry.cat, entry.type);
            added++;
          }
        }
      }

      if (added > 0) {
        notify(`${preset.icon} Пресет «${preset.label}»: добавлено ${added} эл.`);
      } else {
        notify(`${preset.icon} Все доступные моды пресета «${preset.label}» уже в сборке или недоступны для ${version}`);
      }
    } finally {
      btn.disabled = false;
      btn.innerHTML = origText;
      state.busy = false;
    }
  }

  /* ================== МОНТИРОВАНИЕ UI ================== */
  function mountHeaderToggle() {
    if (document.getElementById('ny2027-toggle-btn')) return;
    const navActions = document.querySelector('.nav-actions') || document.querySelector('.navbar');
    if (!navActions) return;

    const btn = document.createElement('button');
    btn.id = 'ny2027-toggle-btn';
    btn.type = 'button';
    btn.className = 'ny2027-toggle-btn' + (state.enabled ? ' active' : '');
    btn.title = 'Переключить новогодний протокол FROST_PROTOCOL 2027';
    btn.innerHTML = '<span class="ny-flake">❄</span><span>NY_2027</span>';
    btn.addEventListener('click', () => applyProtocolState(!state.enabled, false));

    navActions.appendChild(btn);
  }

  function mountStudioBar() {
    if (document.getElementById('ny2027-studio-bar')) return;
    const clearBtn = document.getElementById('clearPackBtn');
    const anchor = document.getElementById('scenarioDeckBox') || clearBtn?.parentElement;
    if (!anchor) return;

    const bar = document.createElement('div');
    bar.id = 'ny2027-studio-bar';
    bar.className = 'ny2027-studio-bar';

    const badge = document.createElement('span');
    badge.className = 'ny2027-bar-badge';
    badge.textContent = 'FROST_PROTOCOL // 2027';
    bar.appendChild(badge);

    const santaBtn = document.createElement('button');
    santaBtn.type = 'button';
    santaBtn.className = 'btn btn-sm ny2027-santa-btn';
    santaBtn.innerHTML = '🎁 Тайный Санта (Случайный гем)';
    santaBtn.title = 'Добавить случайный качественный мод, шейдер или датапак с Modrinth';
    santaBtn.addEventListener('click', () => runSecretSanta(santaBtn));
    bar.appendChild(santaBtn);

    for (const preset of WINTER_PRESETS) {
      const pBtn = document.createElement('button');
      pBtn.type = 'button';
      pBtn.className = 'btn btn-glass btn-sm';
      pBtn.innerHTML = `${preset.icon} ${preset.label}`;
      pBtn.title = preset.desc;
      pBtn.addEventListener('click', () => applyWinterPreset(preset, pBtn));
      bar.appendChild(pBtn);
    }

    anchor.insertAdjacentElement('afterend', bar);
  }

  function mountAiNewYearPrompt() {
    if (document.getElementById('ny2027-ai-prompt-btn')) return;
    const aiTab = document.getElementById('tab-ailab');
    const presetRow = aiTab?.querySelector('.btn-row');
    if (!presetRow) return;

    const nyBtn = document.createElement('button');
    nyBtn.id = 'ny2027-ai-prompt-btn';
    nyBtn.type = 'button';
    nyBtn.className = 'btn btn-glass btn-sm ny2027-ai-chip';
    nyBtn.innerHTML = '🎄 Новогодняя сборка 2027';
    nyBtn.title = 'Заполнить запрос для генерации зимней/новогодней сборки в GLITCH-7';
    nyBtn.addEventListener('click', () => {
      const input = document.getElementById('aiPromptInput');
      if (input) {
        input.value = NY_AI_PROMPT;
        input.focus();
      }
      if (window.RunicAI && typeof window.RunicAI.ask === 'function') {
        window.RunicAI.ask(NY_AI_PROMPT);
      }
    });

    presetRow.appendChild(nyBtn);
  }

  function init() {
    loadState();
    injectStyles();
    mountHeaderToggle();
    mountStudioBar();
    mountGlitchCyberHat();
    mountAiNewYearPrompt();
    mountHubDiorama();
    patchRunicAIForNewYear();
    applyProtocolState(state.enabled, true);
  }

  window.RunicNewYear = {
    isEnabled: () => state.enabled,
    setEnabled: (val) => applyProtocolState(!!val, false),
    presets: WINTER_PRESETS,
    prompt2027: NY_AI_PROMPT
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
