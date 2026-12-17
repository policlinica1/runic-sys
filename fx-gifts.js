/**
 * RUNIC.SYS_NY // FROST_PROTOCOL 2027 (fx-gifts.js)
 * - Настоящая 21x23 матрица черепа GLITCH-7 1-в-1 из ai-lab.js (бело-серый череп, неоново-голубые глазницы, красная шапка Санты, символы 01√∑Δ*)
 * - 50-секундное новогоднее шоу (00:00 1 января с защитой localStorage + 5 кликов по #sysStatus + кнопка ✕ Пропустить)
 * - Скрытие контейнера подарков и подписи FROST_MATRIX на время салюта и сдувание влево при переключении .nav-link (capture: true)
 * - Открытая сцена подарков высотой 155px в #tab-hub (16–31 декабря, сегодня 17 декабря = 2 подарка, ?ny_day=ЧИСЛО)
 * - Уникальные матричные формы артефактов, инъекция зимних модов без спама и стол 31 декабря с кружками, паром ~ и бенгальскими огнями *
 */
(() => {
  'use strict';

  const WRAPPER_ID = 'ny2027GiftsWrapper';
  const CANVAS_ID = 'ny2027GiftsCanvas';
  const SALUTE_CANVAS_ID = 'ny2027SaluteOverlay';
  const SKIP_BTN_ID = 'ny2027SaluteSkipBtn';
  const STORAGE_KEY = 'runic_ny_2027';
  const LEGACY_KEY = 'runic_ny_2027_enabled';
  const SALUTE_DONE_KEY = 'runic_ny_2027_salute_played_2027';
  const MODRINTH_API = 'https://api.modrinth.com/v2';

  const RUNE_CHARS = '01√∑∫ΔΩ≈≠∞∂∇⊕⊗░▒▓ᔑʖᓵ↸ᒷ⎓⊣';
  const MATRIX_CHARS = ['0', '1', '√', '∑', 'Δ', '*', '✦'];
  const SALUTE_GLYPHS = ['0', '1', '√', '∑', 'Δ', '✦', '❄'];

  // Точная 21x23 матрица черепа GLITCH-7 из ai-lab.js
  const SKULL_MASK = [
    '011000000000000000110',
    '011100000000000001110',
    '001110000000000011100',
    '000111001111100111000',
    '000011111111111110000',
    '000111111111111111000',
    '001111111111111111100',
    '011111111111111111110',
    '011122221111122221110',
    '011122221111122221110',
    '011112211111112211110',
    '001111111101111111100',
    '001111111000111111100',
    '000111111111111111000',
    '000113131313131311000',
    '000011333333333110000',
    '000011131313131110000',
    '000001111111111100000',
    '000000111111111000000',
    '000000011111110000000',
    '000000001111100000000',
    '000000000111000000000',
    '000000000010000000000'
  ];

  // Красная матричная шапка Санты (21 колонка, выровнена по черепу GLITCH-7)
  const SANTA_HAT_MASK = [
    '000000000011000000000',
    '000000000111100000000',
    '000000001111110000000',
    '000000011111111000220',
    '000000111111111102222',
    '000002222222222220220',
    '000022222222222222000'
  ];

  const GIFT_PALETTES = [
    { main: '#38bdf8', accent: '#f43f5e', glow: 'rgba(56, 189, 248, 0.7)' },
    { main: '#818cf8', accent: '#fbbf24', glow: 'rgba(129, 140, 248, 0.7)' },
    { main: '#34d399', accent: '#f43f5e', glow: 'rgba(52, 211, 153, 0.7)' },
    { main: '#67e8f9', accent: '#a855f7', glow: 'rgba(103, 232, 249, 0.7)' },
    { main: '#a78bfa', accent: '#38bdf8', glow: 'rgba(167, 139, 250, 0.7)' }
  ];

  const SHAPES = {
    box: [
      '  *   *  ',
      ' *+***+* ',
      '+++++++++',
      '010+10+10',
      '+++++++++',
      '101+01+01',
      '010+10+10'
    ],
    crystal: [
      '    *    ',
      '   010   ',
      '  01+10  ',
      ' 01+++10 ',
      '  01+10  ',
      '   010   ',
      '    *    '
    ],
    scroll: [
      ' +======+',
      ' |01√101|',
      ' |1∑0*10|',
      ' |01Δ101|',
      ' |101√01|',
      ' +======+',
      '   *  *  '
    ],
    snowman: [
      '   +++   ',
      '   0*0   ',
      '  *010*  ',
      '  01+10  ',
      ' 010+010 ',
      ' 101+101 ',
      '  01010  '
    ]
  };

  const ARTIFACT_CATALOG = [
    { name: 'CRYO_BOX // СНЕГОПАД', shape: 'box', query: 'Snow! Real Magic!', cat: 'worldgen' },
    { name: 'ICE_SHARD // СЕЗОНЫ', shape: 'crystal', query: 'Serene Seasons', cat: 'worldgen' },
    { name: 'RUNE_SCROLL // ПОЛЯРНОЕ СИЯНИЕ', shape: 'scroll', query: 'Particle Rain', cat: 'utility' },
    { name: 'FROST_GOLEM // ЗИМНИЙ ДУХ', shape: 'snowman', query: 'Snowy Spirit', cat: 'adventure' },
    { name: 'CRYO_BOX // ХРУСТ СНЕГА', shape: 'box', query: 'Presence Footsteps', cat: 'utility' },
    { name: 'ICE_SHARD // ВЕЧНАЯ МЕРЗЛОТА', shape: 'crystal', query: 'Primal Winter', cat: 'worldgen' },
    { name: 'RUNE_SCROLL // ТЁПЛЫЙ ОЧАГ', shape: 'scroll', query: "Farmer's Delight", cat: 'adventure' },
    { name: 'FROST_GOLEM // ЛЕДЯНОЙ УЮТ', shape: 'snowman', query: 'Handcrafted', cat: 'utility' },
    { name: 'CRYO_BOX // ФОНАРИ И ГИРЛЯНДЫ', shape: 'box', query: 'Supplementaries', cat: 'utility' },
    { name: 'ICE_SHARD // СЕВЕРНЫЙ ВЕТЕР', shape: 'crystal', query: 'Sound Physics Remastered', cat: 'utility' },
    { name: 'RUNE_SCROLL // ЗВЁЗДНЫЙ ИНЕЙ', shape: 'scroll', query: 'Visuality', cat: 'utility' },
    { name: 'FROST_GOLEM // СНЕЖНЫЙ СТРАЖ', shape: 'snowman', query: 'Terralith', cat: 'worldgen' },
    { name: 'CRYO_BOX // ПОДАРОК СИНГУЛЯРНОСТИ', shape: 'box', query: 'Artifacts', cat: 'adventure' },
    { name: 'ICE_SHARD // КРИСТАЛЛ 2027', shape: 'crystal', query: 'Relics', cat: 'adventure' },
    { name: 'RUNE_SCROLL // ГРИМУАР МОРОЗА', shape: 'scroll', query: "Iron's Spells 'n Spellbooks", cat: 'magic' },
    { name: 'FROST_GOLEM // ЯДРО НОВОГО ГОДА', shape: 'snowman', query: 'Create', cat: 'technology' }
  ];

  // Праздничный стол 31 декабря: кружки [U], пар ~, бенгальские огни *
  const FEAST_SPRITE = [
    '   ~        ✦        ~   ',
    '  [U]   *   |   *   [U]  ',
    '   |   *** [■] ***   |   ',
    ' 01010101010101010101010 ',
    '=========================',
    '   ||               ||   ',
    '   ||               ||   '
  ];

  const GREETING_PART_1 = 'С НОВЫМ 2027 ГОДОМ, СБОРЩИКИ // RUNIC.SYS_ONLINE';
  const GREETING_PART_2 = 'Пусть краш-логи будут пустыми, моды не конфликтуют, а FPS — бесконечным!';

  let wrapper = null;
  let canvas = null;
  let ctx = null;
  let rafId = null;
  let gifts = [];
  let windSparks = [];
  let burstParticles = [];
  let hoverGift = null;
  let frame = 0;
  let statusClicks = [];
  let injectLock = false;
  let saluteActive = false;
  let saluteRafId = null;
  let hiddenUiNodes = [];

  function isNyActive() {
    if (window.RunicNewYear && typeof window.RunicNewYear.isEnabled === 'function') {
      return window.RunicNewYear.isEnabled();
    }
    if (
      document.body?.classList.contains('cryo-frost') ||
      document.documentElement?.classList.contains('cryo-frost')
    ) {
      return true;
    }
    try {
      const v1 = localStorage.getItem(STORAGE_KEY);
      const v0 = localStorage.getItem(LEGACY_KEY);
      if (v1 === '0' || v0 === '0') return false;
    } catch (_) {}
    return true;
  }

  function getActiveDecemberDay() {
    try {
      const params = new URLSearchParams(window.location.search);
      const raw = params.get('ny_day');
      if (raw !== null && raw.trim() !== '') {
        const parsed = parseInt(raw, 10);
        if (!Number.isNaN(parsed)) {
          return Math.max(16, Math.min(31, parsed));
        }
      }
    } catch (_) {}

    const now = new Date();
    if (now.getMonth() === 11) {
      return Math.max(16, Math.min(31, now.getDate()));
    }
    if (now.getMonth() === 0 && now.getDate() <= 7) {
      return 31;
    }
    return 17;
  }

  function notifySingle(msg) {
    const box = document.getElementById('toastContainer');
    if (!box) return;
    box.querySelectorAll('.toast-ny-gift').forEach((el) => el.remove());
    const t = document.createElement('div');
    t.className = 'toast toast-ok toast-ny-gift';
    t.textContent = msg;
    box.appendChild(t);
    setTimeout(() => t.remove(), 3200);
  }

  function spawnMiniBurst(cx, cy, palette) {
    const colors = [palette.main, palette.accent, '#e0f2fe', '#fef08a'];
    for (let i = 0; i < 22; i++) {
      const angle = (Math.PI * 2 * i) / 22 + (Math.random() - 0.5) * 0.25;
      const speed = 1.0 + Math.random() * 2.3;
      burstParticles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.4,
        life: 1,
        decay: 0.022 + Math.random() * 0.015,
        color: colors[i % colors.length],
        glyph: SALUTE_GLYPHS[(i + frame) % SALUTE_GLYPHS.length]
      });
    }
  }

  async function injectGiftArtifact(gift) {
    if (injectLock) return;
    injectLock = true;
    try {
      const version = document.getElementById('versionSelect')?.value || '1.21.1';
      const loader = document.getElementById('loaderSelect')?.value || 'neoforge';
      const facets = JSON.stringify([
        ['project_type:mod'],
        [`versions:${version}`],
        [`categories:${loader}`]
      ]);
      const url = `${MODRINTH_API}/search?query=${encodeURIComponent(gift.artifact.query)}&limit=3&facets=${encodeURIComponent(facets)}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('Modrinth API error');
      const data = await res.json();
      const hits = data.hits || [];
      const hit = hits[0];

      if (!hit) {
        notifySingle(`❄ ${gift.artifact.name}: модуль недоступен для ${version} (${loader.toUpperCase()})`);
        return;
      }

      const already =
        typeof window.RunicHasMod === 'function' && window.RunicHasMod(hit.project_id);
      if (already) {
        notifySingle(`❄ ${gift.artifact.name}: «${hit.title}» уже в твоей сборке`);
        return;
      }

      if (typeof window.RunicInjectMod === 'function') {
        const cat = (hit.categories && hit.categories[0]) || gift.artifact.cat || 'utility';
        await window.RunicInjectMod(hit.project_id, hit.title, cat, 'mod');
        notifySingle(`🎁 ${gift.artifact.name} → добавлен мод «${hit.title}»`);
      }
    } catch (_) {
      notifySingle(`❄ ${gift.artifact.name}: активирован крио-импульс`);
    } finally {
      injectLock = false;
    }
  }

  function buildScene(width, height) {
    const day = getActiveDecemberDay();
    const isFeastDay = day >= 31;
    // Отсчёт с 16 по 31 декабря -> 16 дек = 1 подарок, 17 дек = 2 подарка, ..., 31 дек = 16 подарков
    const giftCount = Math.min(16, Math.max(1, day - 15));

    gifts = [];
    const marginX = 36;
    const rightLimit = isFeastDay ? Math.max(165, width - 175) : Math.max(130, width - marginX);
    const usableW = Math.max(80, rightLimit - marginX);

    for (let i = 0; i < giftCount; i++) {
      const t = giftCount === 1 ? 0.25 : i / (giftCount - 1);
      const jitter = giftCount > 2 ? Math.sin(i * 2.3) * 5 : 0;
      const cx = marginX + t * usableW + jitter;
      const rowWave = (i % 2) * 8;
      const cy = height - 34 - rowWave;
      const artifact = ARTIFACT_CATALOG[i % ARTIFACT_CATALOG.length];
      const palette = GIFT_PALETTES[i % GIFT_PALETTES.length];

      gifts.push({
        index: i,
        day: 16 + i,
        cx,
        cy,
        artifact,
        palette,
        phase: i * 0.85,
        lift: 0
      });
    }

    windSparks = Array.from({ length: 24 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: -(0.75 + Math.random() * 1.15),
      vy: 0.25 + Math.random() * 0.45,
      glyph: Math.random() > 0.45 ? '*' : '·',
      alpha: 0.22 + Math.random() * 0.42
    }));
  }

  function drawMatrixArtifact(g, isHovered) {
    const targetLift = isHovered ? -6 : 0;
    g.lift += (targetLift - g.lift) * 0.2;

    const bob = Math.sin(frame * 0.06 + g.phase) * 1.2;
    const baseX = g.cx;
    const baseY = g.cy + g.lift + bob - 24;
    const sprite = SHAPES[g.artifact.shape] || SHAPES.box;
    const stepX = 6.0;
    const stepY = 7.2;

    ctx.save();
    ctx.font = '600 9.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let r = 0; r < sprite.length; r++) {
      const row = sprite[r];
      for (let col = 0; col < row.length; col++) {
        const cell = row[col];
        if (cell === ' ') continue;

        const px = baseX + (col - 4) * stepX;
        const py = baseY + r * stepY;

        if (cell === '*' || cell === '+' || cell === '=' || cell === '|') {
          ctx.fillStyle = g.palette.accent;
          ctx.shadowColor = g.palette.accent;
          ctx.shadowBlur = isHovered ? 11 : 6;
          const glyph = cell === '*' ? '✦' : cell === '+' ? '█' : cell;
          ctx.fillText(glyph, px, py);
        } else {
          const ch =
            MATRIX_CHARS[(r + col + Math.floor(frame / 14) + g.index) % MATRIX_CHARS.length];
          ctx.fillStyle = g.palette.main;
          ctx.shadowColor = g.palette.glow;
          ctx.shadowBlur = isHovered ? 10 : 4;
          ctx.fillText(ch, px, py);
        }
      }
    }

    if (isHovered) {
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 9;
      ctx.fillStyle = '#e0f2fe';
      ctx.font = '700 9.5px "JetBrains Mono", monospace';
      ctx.fillText(g.artifact.name, baseX, baseY - 11);
    }

    ctx.restore();
  }

  function drawMatrixFeastTable(width, height) {
    const tableCX = Math.max(width - 88, width * 0.82);
    const tableTopY = height - 58;
    const stepX = 6.2;
    const stepY = 7.6;

    ctx.save();
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let r = 0; r < FEAST_SPRITE.length; r++) {
      const row = FEAST_SPRITE[r];
      for (let col = 0; col < row.length; col++) {
        const ch = row[col];
        if (ch === ' ') continue;
        const px = tableCX + (col - 12) * stepX;
        const py = tableTopY + r * stepY;

        if (ch === '~') {
          const steamWave = Math.sin(frame * 0.14 + col) * 2.2;
          ctx.fillStyle = 'rgba(224, 242, 254, 0.72)';
          ctx.shadowColor = '#38bdf8';
          ctx.shadowBlur = 6;
          ctx.fillText('~', px + steamWave, py - (frame % 18) * 0.15);
        } else if (ch === '*' || ch === '✦' || ch === '|') {
          const flicker = 0.65 + Math.sin(frame * 0.25 + col + r) * 0.35;
          ctx.fillStyle = `rgba(253, 224, 71, ${flicker.toFixed(2)})`;
          ctx.shadowColor = '#facc15';
          ctx.shadowBlur = 10;
          ctx.fillText(ch, px, py);
        } else if (ch === '[' || ch === ']' || ch === 'U') {
          ctx.fillStyle = '#67e8f9';
          ctx.shadowColor = '#38bdf8';
          ctx.shadowBlur = 7;
          ctx.fillText(ch, px, py);
        } else if (ch === '■') {
          ctx.fillStyle = '#f43f5e';
          ctx.shadowColor = '#f43f5e';
          ctx.shadowBlur = 8;
          ctx.fillText('■', px, py);
        } else if (ch === '=') {
          ctx.fillStyle = '#38bdf8';
          ctx.shadowColor = '#38bdf8';
          ctx.shadowBlur = 6;
          ctx.fillText('═', px, py);
        } else {
          const glyph = MATRIX_CHARS[(r + col + Math.floor(frame / 12)) % MATRIX_CHARS.length];
          ctx.fillStyle = '#a78bfa';
          ctx.shadowColor = '#818cf8';
          ctx.shadowBlur = 5;
          ctx.fillText(glyph, px, py);
        }
      }
    }

    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(186, 230, 253, 0.85)';
    ctx.font = '600 9.5px "JetBrains Mono", monospace';
    ctx.fillText('31.12 // NY_FEAST', tableCX, tableTopY - 10);
    ctx.restore();
  }

  function render() {
    rafId = requestAnimationFrame(render);
    if (!wrapper || !canvas || !ctx) return;

    if (saluteActive || !isNyActive()) {
      wrapper.style.display = 'none';
      return;
    }
    wrapper.style.display = 'block';

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(10, Math.floor(rect.width));
    const height = 155;

    if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildScene(width, height);
    }

    ctx.clearRect(0, 0, width, height);

    frame++;
    const day = getActiveDecemberDay();

    // Прозрачная матричная позёмка (без белой полосы снега снизу)
    ctx.save();
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const sp of windSparks) {
      sp.x += sp.vx;
      sp.y += sp.vy + Math.sin(frame * 0.05 + sp.x * 0.02) * 0.25;
      if (sp.x < -8) sp.x = width + 8;
      if (sp.y > height + 6) {
        sp.y = -4;
        sp.x = Math.random() * width;
      }
      ctx.fillStyle = `rgba(125, 211, 252, ${sp.alpha})`;
      ctx.fillText(sp.glyph, sp.x, sp.y);
    }
    ctx.restore();

    if (day >= 31) {
      drawMatrixFeastTable(width, height);
    }

    for (let i = 0; i < gifts.length; i++) {
      const g = gifts[i];
      drawMatrixArtifact(g, hoverGift === g);
    }

    if (burstParticles.length > 0) {
      ctx.save();
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = burstParticles.length - 1; i >= 0; i--) {
        const p = burstParticles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.03;
        p.life -= p.decay;
        if (p.life <= 0) {
          burstParticles.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 9;
        ctx.fillText(p.glyph, p.x, p.y);
      }
      ctx.restore();
    }

    ctx.save();
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(125, 211, 252, 0.76)';
    const label =
      day >= 31
        ? `FROST_MATRIX // DEC_${day} • NY_2027_FEAST`
        : `FROST_MATRIX // DEC_${day} • ARTIFACTS[${gifts.length}/16]`;
    ctx.fillText(label, 6, 13);
    ctx.restore();
  }

  function applyWindBlowout(visible) {
    if (!wrapper) return;
    wrapper.style.transition = 'opacity 0.35s ease, transform 0.35s ease';
    if (visible && !saluteActive) {
      wrapper.style.opacity = '1';
      wrapper.style.transform = 'translateX(0)';
      wrapper.style.pointerEvents = 'auto';
    } else {
      wrapper.style.opacity = '0';
      wrapper.style.transform = 'translateX(-60px)';
      wrapper.style.pointerEvents = 'none';
    }
  }

  function mountCanvas() {
    const tabHub = document.getElementById('tab-hub');
    if (!tabHub) return;

    const workspace = tabHub.querySelector('.workspace-grid');
    if (!workspace) return;

    const firstCard = workspace.querySelector('.bento-card');
    if (!firstCard) return;

    let leftCol = workspace.querySelector('.ny-hub-left-col');
    if (!leftCol) {
      leftCol = document.createElement('div');
      leftCol.className = 'ny-hub-left-col';
      leftCol.style.cssText = 'display: flex; flex-direction: column; min-width: 0;';
      workspace.insertBefore(leftCol, firstCard);
      leftCol.appendChild(firstCard);
    }

    wrapper = document.getElementById(WRAPPER_ID);
    if (!wrapper) {
      wrapper = document.createElement('div');
      wrapper.id = WRAPPER_ID;
      wrapper.style.cssText = [
        'width: 100%',
        'margin-top: 12px',
        'background: transparent',
        'border: none',
        'transition: opacity 0.35s ease, transform 0.35s ease',
        'opacity: 1',
        'transform: translateX(0)'
      ].join('; ') + ';';
      leftCol.appendChild(wrapper);
    }

    canvas = document.getElementById(CANVAS_ID);
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.id = CANVAS_ID;
      canvas.setAttribute('aria-label', 'Матричные новогодние подарки RUNIC.SYS');
      wrapper.appendChild(canvas);
    }

    canvas.style.cssText = [
      'width: 100%',
      'height: 155px',
      'display: block',
      'background: transparent',
      'border: none',
      'outline: none',
      'box-shadow: none'
    ].join('; ') + ';';

    ctx = canvas.getContext('2d');

    const rect = canvas.getBoundingClientRect();
    buildScene(Math.max(260, Math.floor(rect.width || 480)), 155);

    canvas.addEventListener('pointermove', (e) => {
      const r = canvas.getBoundingClientRect();
      const mx = e.clientX - r.left;
      const my = e.clientY - r.top;
      hoverGift = null;
      for (let i = gifts.length - 1; i >= 0; i--) {
        const g = gifts[i];
        if (Math.abs(mx - g.cx) <= 27 && Math.abs(my - g.cy) <= 26) {
          hoverGift = g;
          break;
        }
      }
      canvas.style.cursor = hoverGift ? 'pointer' : 'default';
    });

    canvas.addEventListener('pointerleave', () => {
      hoverGift = null;
      canvas.style.cursor = 'default';
    });

    canvas.addEventListener('click', (e) => {
      const r = canvas.getBoundingClientRect();
      const mx = e.clientX - r.left;
      const my = e.clientY - r.top;

      if (hoverGift) {
        const clickedGift = hoverGift;
        spawnMiniBurst(clickedGift.cx, clickedGift.cy - 18, clickedGift.palette);
        injectGiftArtifact(clickedGift);
      } else {
        spawnMiniBurst(mx, my, GIFT_PALETTES[0]);
      }
    });

    const isInitiallyHub = tabHub.classList.contains('active');
    applyWindBlowout(isInitiallyHub);

    if (!rafId) {
      rafId = requestAnimationFrame(render);
    }
  }

  /* ================== 50-СЕКУНДНОЕ НОВОГОДНЕЕ ШОУ GLITCH-7 ================== */
  function hideInterfaceForSalute(hide) {
    if (hide) {
      hiddenUiNodes = [];
      const selectors = [
        '.navbar',
        '.hero',
        '.bento-card',
        '.ny2027-hub-diorama',
        '.ny2027-studio-bar',
        `#${WRAPPER_ID}`,
        'footer'
      ];
      document.querySelectorAll(selectors.join(',')).forEach((el) => {
        hiddenUiNodes.push({
          el,
          opacity: el.style.opacity,
          visibility: el.style.visibility,
          pointerEvents: el.style.pointerEvents,
          transition: el.style.transition
        });
        el.style.transition = 'opacity 0.6s ease, visibility 0.6s ease';
        el.style.opacity = '0';
        el.style.visibility = 'hidden';
        el.style.pointerEvents = 'none';
      });
    } else {
      hiddenUiNodes.forEach((item) => {
        item.el.style.transition = 'opacity 0.7s ease, visibility 0.7s ease';
        item.el.style.opacity = item.opacity || '';
        item.el.style.visibility = item.visibility || '';
        item.el.style.pointerEvents = item.pointerEvents || '';
      });
      hiddenUiNodes = [];

      const tabHub = document.getElementById('tab-hub');
      const isHub = tabHub?.classList.contains('active');
      applyWindBlowout(Boolean(isHub));
    }
  }

  function launchOrchestratedSalute() {
    if (saluteActive) return;
    saluteActive = true;

    document.getElementById(SALUTE_CANVAS_ID)?.remove();
    document.getElementById(SKIP_BTN_ID)?.remove();

    const overlay = document.createElement('canvas');
    overlay.id = SALUTE_CANVAS_ID;
    overlay.style.cssText =
      'position: fixed; inset: 0; width: 100vw; height: 100vh; z-index: 9999; pointer-events: none;';
    document.body.appendChild(overlay);

    const skipBtn = document.createElement('button');
    skipBtn.id = SKIP_BTN_ID;
    skipBtn.type = 'button';
    skipBtn.textContent = '✕ Пропустить';
    skipBtn.style.cssText = [
      'position: fixed',
      'top: 18px',
      'right: 22px',
      'z-index: 10000',
      'pointer-events: auto',
      'padding: 8px 14px',
      'border-radius: 10px',
      'border: 1px solid rgba(125, 211, 252, 0.45)',
      'background: rgba(6, 14, 28, 0.84)',
      'color: #e0f2fe',
      'font-family: "JetBrains Mono", monospace',
      'font-size: 12px',
      'font-weight: 700',
      'cursor: pointer',
      'box-shadow: 0 0 16px rgba(56, 189, 248, 0.25)',
      'transition: all 0.2s ease'
    ].join('; ') + ';';
    document.body.appendChild(skipBtn);

    const sctx = overlay.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    function resizeOverlay() {
      overlay.width = Math.floor(window.innerWidth * dpr);
      overlay.height = Math.floor(window.innerHeight * dpr);
      sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resizeOverlay();
    window.addEventListener('resize', resizeOverlay);

    hideInterfaceForSalute(true);

    const startTime = performance.now();
    const TOTAL_MS = 50000;
    const MAX_EXPLOSIONS = 320;
    const rockets = [];
    const explosions = [];
    const pulseWaves = [];

    const COLS = 21;
    const ROWS = 23;
    const HAT_ROWS = SANTA_HAT_MASK.length;

    const skullGrid = Array.from({ length: ROWS }, () =>
      Array.from({ length: COLS }, () => RUNE_CHARS[Math.floor(Math.random() * RUNE_CHARS.length)])
    );
    const hatGrid = Array.from({ length: HAT_ROWS }, () =>
      Array.from({ length: COLS }, () => SALUTE_GLYPHS[Math.floor(Math.random() * SALUTE_GLYPHS.length)])
    );

    function finishSalute() {
      if (saluteRafId) {
        cancelAnimationFrame(saluteRafId);
        saluteRafId = null;
      }
      window.removeEventListener('resize', resizeOverlay);
      overlay.remove();
      skipBtn.remove();
      hideInterfaceForSalute(false);
      saluteActive = false;
    }

    skipBtn.addEventListener('click', finishSalute);

    function spawnRocket(launchX, launchY, highPower) {
      const palette = ['#38bdf8', '#f43f5e', '#facc15', '#34d399', '#a855f7', '#67e8f9'];
      const color = palette[Math.floor(Math.random() * palette.length)];
      const targetY = window.innerHeight * (0.12 + Math.random() * 0.32);
      rockets.push({
        x: launchX,
        y: launchY,
        vx: (Math.random() - 0.5) * 2.2,
        vy: -(7.8 + Math.random() * 3.4),
        targetY,
        color,
        highPower: Boolean(highPower),
        trail: []
      });
    }

    function explodeRocket(r) {
      const count = r.highPower ? 36 : 32;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.16;
        const speed = (r.highPower ? 2.1 : 1.5) + Math.random() * (r.highPower ? 5.2 : 3.8);
        explosions.push({
          x: r.x,
          y: r.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          alpha: 1,
          decay: 0.014 + Math.random() * 0.008,
          color: i % 4 === 0 ? '#fef08a' : r.color,
          glyph: SALUTE_GLYPHS[(i + Math.floor(Math.random() * 7)) % SALUTE_GLYPHS.length]
        });
      }
      if (explosions.length > MAX_EXPLOSIONS) {
        explosions.splice(0, explosions.length - MAX_EXPLOSIONS);
      }
    }

    function triggerRuneLaunchPulse(originX, originY, highPower) {
      pulseWaves.push({
        x: originX,
        y: originY,
        radius: 10,
        maxRadius: highPower ? 185 : 130,
        alpha: 0.95
      });

      const burstCount = highPower ? 3 : 2;
      for (let b = 0; b < burstCount; b++) {
        const spreadX = originX + (Math.random() - 0.5) * (highPower ? 420 : 240);
        const clampedX = Math.max(70, Math.min(window.innerWidth - 70, spreadX));
        spawnRocket(clampedX, originY, highPower);
      }
    }

    // Отрисовка точного черепа GLITCH-7 из ai-lab.js + красной шапки Санты
    function drawExactGlitch7(cx, cy, scale, alpha, tick, pulseBoost) {
      const cellW = 11 * scale;
      const cellH = 12 * scale;
      const startX = cx - (COLS * cellW) / 2;
      const startY = cy - (ROWS * cellH) / 2;

      sctx.save();
      sctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      sctx.font = `600 ${Math.round(10.5 * scale)}px "JetBrains Mono", monospace`;
      sctx.textAlign = 'center';
      sctx.textBaseline = 'middle';

      // Красная шапка Санты с белой опушкой и помпоном
      for (let hr = 0; hr < HAT_ROWS; hr++) {
        for (let hc = 0; hc < COLS; hc++) {
          const hType = SANTA_HAT_MASK[hr][hc];
          if (hType === '0') continue;
          const px = startX + hc * cellW + cellW / 2;
          const py = startY - (HAT_ROWS - hr) * cellH * 0.92 + cellH / 2;
          const ch = hatGrid[hr][hc];

          if (hType === '1') {
            sctx.fillStyle = '#f43f5e';
            sctx.shadowColor = '#ef4444';
            sctx.shadowBlur = 10;
            sctx.fillText(ch, px, py);
          } else if (hType === '2') {
            sctx.fillStyle = '#f8fafc';
            sctx.shadowColor = '#38bdf8';
            sctx.shadowBlur = 10;
            sctx.fillText(hr === HAT_ROWS - 1 ? '█' : '✦', px, py);
          }
        }
      }
      sctx.shadowBlur = 0;

      // Точная 21x23 матрица черепа GLITCH-7 (1-в-1 цвета и структура из ai-lab.js)
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const type = SKULL_MASK[r][c];
          if (type === '0') continue;

          const ch = skullGrid[r][c];
          const px = startX + c * cellW + cellW / 2;
          const py = startY + r * cellH + cellH / 2;

          if (type === '1') {
            const pulse = 0.75 + Math.sin(tick * 0.09 + r * 0.4 + c * 0.3) * 0.25;
            sctx.fillStyle = `rgba(226, 232, 240, ${pulse.toFixed(2)})`;
            sctx.fillText(ch, px, py);
          } else if (type === '2') {
            const eyeCenterC = c < 10 ? 5.5 : 14.5;
            const eyeCenterR = 8.6;
            const dist = Math.hypot(c - eyeCenterC, r - eyeCenterR);
            const pupilRadius = 1.45 + pulseBoost * 0.4;
            if (dist < pupilRadius) {
              sctx.fillStyle = '#ffffff';
              sctx.shadowColor = '#38bdf8';
              sctx.shadowBlur = 12 + pulseBoost * 8;
              sctx.fillText('█', px, py);
              sctx.shadowBlur = 0;
            } else {
              sctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
              sctx.fillText('0', px, py);
            }
          } else if (type === '3') {
            sctx.fillStyle = pulseBoost > 0.2 ? '#38bdf8' : '#94a3b8';
            if (pulseBoost > 0.2) {
              sctx.shadowColor = '#38bdf8';
              sctx.shadowBlur = 8;
            }
            sctx.fillText(r === 15 ? '0' : '√', px, py);
            sctx.shadowBlur = 0;
          }
        }
      }

      sctx.restore();
    }

    function drawHologramGreeting(cx, cy, line1, line2, alpha) {
      if (alpha <= 0.01) return;
      const boxW = Math.min(580, window.innerWidth * 0.88);
      const boxH = 138;
      const bx = cx - boxW / 2;
      const by = cy - boxH / 2;

      sctx.save();
      sctx.globalAlpha = Math.max(0, Math.min(1, alpha));

      sctx.fillStyle = 'rgba(4, 10, 22, 0.88)';
      sctx.strokeStyle = '#38bdf8';
      sctx.lineWidth = 1.5;
      sctx.shadowColor = '#38bdf8';
      sctx.shadowBlur = 18;
      sctx.fillRect(bx, by, boxW, boxH);
      sctx.strokeRect(bx, by, boxW, boxH);

      sctx.shadowBlur = 0;
      sctx.fillStyle = '#7dd3fc';
      sctx.font = '700 10.5px "JetBrains Mono", monospace';
      sctx.textAlign = 'left';
      sctx.fillText('0101 // BROADCAST_PROTOCOL_2027 [ALL_USERS]', bx + 16, by + 20);

      // Строка 1 (заголовок поздравления)
      sctx.fillStyle = '#38bdf8';
      sctx.font = '700 13.5px "JetBrains Mono", monospace';
      sctx.fillText(line1, bx + 16, by + 48);

      // Строка 2 (пожелание с переносом слов)
      sctx.fillStyle = '#f0f9ff';
      sctx.font = '600 13px "JetBrains Mono", monospace';
      const words = line2.split(' ');
      let current = '';
      let ly = by + 78;
      const maxW = boxW - 32;

      for (let i = 0; i < words.length; i++) {
        const test = current ? current + ' ' + words[i] : words[i];
        if (sctx.measureText(test).width > maxW) {
          sctx.fillText(current, bx + 16, ly);
          current = words[i];
          ly += 22;
        } else {
          current = test;
        }
      }
      if (current) {
        sctx.fillText(current, bx + 16, ly);
      }

      sctx.restore();
    }

    let saluteTick = 0;
    let lastWaveSalvo = 0;
    let pulseFlare = 0;

    function animateSalute(now) {
      const elapsed = now - startTime;
      saluteTick++;
      if (pulseFlare > 0) pulseFlare = Math.max(0, pulseFlare - 0.04);

      if (elapsed >= TOTAL_MS) {
        finishSalute();
        return;
      }

      const W = window.innerWidth;
      const H = window.innerHeight;
      sctx.clearRect(0, 0, W, H);

      if (saluteTick % 4 === 0) {
        for (let k = 0; k < 16; k++) {
          const rr = Math.floor(Math.random() * ROWS);
          const cc = Math.floor(Math.random() * COLS);
          skullGrid[rr][cc] = RUNE_CHARS[Math.floor(Math.random() * RUNE_CHARS.length)];
        }
      }

      let skullX = W * 0.5;
      let skullY = H * 0.46;
      let skullScale = 1.25;
      let skullAlpha = 1;
      let boxAlpha = 0;
      let text1 = '';
      let text2 = '';

      if (elapsed < 3000) {
        // Этап 1 (0–3 сек): Скрытие интерфейса и выход GLITCH-7 в центр
        const p = elapsed / 3000;
        const ease = 1 - Math.pow(1 - p, 3);
        skullScale = 0.7 + ease * 0.55;
        skullAlpha = Math.min(1, p * 1.6);
      } else if (elapsed < 15000) {
        // Этап 2 (3–15 сек): Спокойная посимвольная печать поздравления в два этапа с паузами на чтение
        const isWide = W >= 960;
        const moveP = Math.min(1, (elapsed - 3000) / 800);
        const targetX = isWide ? W * 0.26 : W * 0.5;
        const targetY = isWide ? H * 0.5 : H * 0.3;
        skullX = W * 0.5 + (targetX - W * 0.5) * moveP;
        skullY = H * 0.46 + (targetY - H * 0.46) * moveP;
        skullScale = isWide ? 1.15 : 0.88;
        boxAlpha = Math.min(1, (elapsed - 3100) / 500);

        if (elapsed < 8500) {
          // Этап 2.1 (3.3–6.2 сек печать, 6.2–8.5 сек пауза на чтение)
          const count1 = Math.max(0, Math.floor((elapsed - 3300) / 55));
          const done1 = count1 >= GREETING_PART_1.length;
          text1 = GREETING_PART_1.slice(0, count1) + (!done1 && saluteTick % 16 < 8 ? ' █' : '');
        } else {
          // Этап 2.2 (8.5–12.5 сек печать второй части, 12.5–15 сек пауза на чтение)
          text1 = GREETING_PART_1;
          const count2 = Math.max(0, Math.floor((elapsed - 8500) / 52));
          const done2 = count2 >= GREETING_PART_2.length;
          text2 = GREETING_PART_2.slice(0, count2) + (!done2 && saluteTick % 16 < 8 ? ' █' : '');
        }
      } else if (elapsed < 46000) {
        // Этап 3 (15–46 сек): Спуск GLITCH-7 вниз по центру и 3 нарастающие волны бинарных фейерверков
        boxAlpha = Math.max(0, 1 - (elapsed - 15000) / 500);
        const moveDownP = Math.min(1, (elapsed - 15000) / 1000);
        skullX = W * 0.5;
        skullY = H * 0.48 + (H - 135 - H * 0.48) * moveDownP;
        skullScale = 0.92;

        // 3 нарастающие волны:
        // Волна 1: 15–26 сек (спокойный темп)
        // Волна 2: 26–38 сек (ускоренный темп)
        // Волна 3 (Финальный залп): 38–46 сек (сбалансированная плотность на 40–46 сек)
        let intervalMs = 1500;
        let highPower = false;

        if (elapsed < 26000) {
          intervalMs = 1450;
          highPower = false;
        } else if (elapsed < 38000) {
          intervalMs = 950;
          highPower = false;
        } else {
          intervalMs = 750;
          highPower = elapsed >= 40000;
        }

        if (elapsed > 15800 && now - lastWaveSalvo >= intervalMs) {
          lastWaveSalvo = now;
          pulseFlare = 1;
          triggerRuneLaunchPulse(skullX, skullY - 20, highPower);
        }
      } else {
        // Этап 4 (46–50 сек): Плавное затухание и возврат интерфейса
        const fadeOut = 1 - (elapsed - 46000) / 4000;
        skullX = W * 0.5;
        skullY = H - 135;
        skullScale = 0.92;
        skullAlpha = Math.max(0, fadeOut);
      }

      // Неоновые рунические импульсы снизу вверх от GLITCH-7
      for (let i = pulseWaves.length - 1; i >= 0; i--) {
        const pw = pulseWaves[i];
        pw.radius += 4.2;
        pw.alpha -= 0.032;
        if (pw.alpha <= 0 || pw.radius >= pw.maxRadius) {
          pulseWaves.splice(i, 1);
          continue;
        }
        sctx.save();
        sctx.beginPath();
        sctx.arc(pw.x, pw.y, pw.radius, Math.PI * 1.1, Math.PI * 1.9);
        sctx.strokeStyle = `rgba(56, 189, 248, ${pw.alpha.toFixed(2)})`;
        sctx.lineWidth = 2;
        sctx.shadowColor = '#38bdf8';
        sctx.shadowBlur = 12;
        sctx.stroke();
        sctx.restore();
      }

      // Взлетающие ракеты со шлейфом из 0 и 1 (без shadowBlur для высокого FPS)
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.trail.push({
          x: r.x,
          y: r.y,
          glyph: Math.random() > 0.5 ? '1' : '0'
        });
        if (r.trail.length > 16) r.trail.shift();

        r.x += r.vx;
        r.y += r.vy;
        r.vy *= 0.985;

        sctx.save();
        sctx.font = '700 11px "JetBrains Mono", monospace';
        sctx.textAlign = 'center';
        sctx.shadowBlur = 0;
        for (let t = 0; t < r.trail.length; t++) {
          const tr = r.trail[t];
          const ratio = (t + 1) / r.trail.length;
          sctx.globalAlpha = ratio * 0.9;
          sctx.fillStyle = r.color;
          sctx.fillText(tr.glyph, tr.x, tr.y);
        }
        sctx.restore();

        if (r.y <= r.targetY || r.vy > -1.8) {
          explodeRocket(r);
          rockets.splice(i, 1);
        }
      }

      // Взрывы светящимися символами (0, 1, √, ∑, Δ, ✦, ❄) без shadowBlur
      sctx.save();
      sctx.font = '700 13.5px "JetBrains Mono", monospace';
      sctx.textAlign = 'center';
      sctx.textBaseline = 'middle';
      sctx.shadowBlur = 0;
      for (let i = explosions.length - 1; i >= 0; i--) {
        const ex = explosions[i];
        ex.x += ex.vx;
        ex.y += ex.vy;
        ex.vx *= 0.972;
        ex.vy = ex.vy * 0.972 + 0.042;
        ex.alpha -= ex.decay;
        if (ex.alpha <= 0) {
          explosions.splice(i, 1);
          continue;
        }
        sctx.globalAlpha = Math.max(0, ex.alpha);
        sctx.fillStyle = ex.color;
        sctx.fillText(ex.glyph, ex.x, ex.y);
      }
      sctx.restore();

      // Отрисовка точного черепа GLITCH-7
      drawExactGlitch7(skullX, skullY, skullScale, skullAlpha, saluteTick, pulseFlare);

      // Отрисовка голографической рамки с поздравлением
      if (boxAlpha > 0.01) {
        const isWide = W >= 960;
        const boxCX = isWide ? W * 0.63 : W * 0.5;
        const boxCY = isWide ? H * 0.5 : H * 0.68;
        drawHologramGreeting(boxCX, boxCY, text1, text2, boxAlpha);
      }

      saluteRafId = requestAnimationFrame(animateSalute);
    }

    saluteRafId = requestAnimationFrame(animateSalute);
  }

  function checkMidnightNewYearTrigger() {
    if (!isNyActive()) return;
    try {
      if (localStorage.getItem(SALUTE_DONE_KEY) === '1') return;
    } catch (_) {}

    const now = new Date();
    if (
      now.getMonth() === 0 &&
      now.getDate() === 1 &&
      now.getHours() === 0 &&
      now.getMinutes() === 0
    ) {
      try {
        localStorage.setItem(SALUTE_DONE_KEY, '1');
      } catch (_) {}
      launchOrchestratedSalute();
    }
  }

  function bindGlobalCaptureEvents() {
    document.addEventListener(
      'click',
      (e) => {
        // 1) Сдувание всего блока подарков и подписи влево при переключении вкладок .nav-link в фазе capture
        const navBtn = e.target.closest('.nav-link');
        if (navBtn) {
          const targetTab = navBtn.getAttribute('data-tab');
          applyWindBlowout(targetTab === 'hub');
        }

        // 2) 5 быстрых кликов по бейджу FROST // READY (#sysStatus) для запуска 50-секундного салюта
        const statusBadge = e.target.closest('#sysStatus');
        if (statusBadge) {
          const now = Date.now();
          statusClicks = statusClicks.filter((ts) => now - ts < 1800);
          statusClicks.push(now);
          if (statusClicks.length >= 5) {
            statusClicks = [];
            launchOrchestratedSalute();
          }
        }
      },
      true
    );
  }

  function init() {
    mountCanvas();
    bindGlobalCaptureEvents();
    checkMidnightNewYearTrigger();
    setInterval(checkMidnightNewYearTrigger, 5000);
  }

  window.RunicGifts = {
    triggerSalute: launchOrchestratedSalute
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
