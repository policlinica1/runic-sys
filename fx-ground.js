// RUNIC.SYS — Module 1 (Optimized): Background Canvas (#fxCanvas), 7-Element Spells, Elemental Clicks & Header FX
window.RunicFX = (() => {
  const RUNES = 'ᔑʖᓵ↸ᒷ⎓⊣⍑╎⋮ꖌꖎᒲリ𝙹!¡ᑑ∷ᓭℸ ̣⚍⍊∴̇/||⨅';
  const GLITCH_CHARS = '01▓▒░ΔΩ∑∫√≠≈';
  const SPELL_ELEMENTS = ['gradient', 'glitched', 'frost', 'fire', 'arcane', 'nature', 'cosmic'];
  const ERR_SAMPLES = ['[!] ERR_0xFA4', '[!] WARN_0x9C1', '[!] SYS_FAULT', '[!] DESYNC_99%'];

  const ELEMENT_PALETTES = {
    gradient: { wave: 'rgba(232, 121, 249, ', spark: 'rgba(56, 189, 248, ', glyph: '✦' },
    glitched: { wave: 'rgba(244, 63, 94, ', spark: 'rgba(255, 255, 255, ', glyph: '0' },
    frost:    { wave: 'rgba(125, 211, 252, ', spark: 'rgba(186, 230, 253, ', glyph: '❄' },
    fire:     { wave: 'rgba(249, 115, 22, ', spark: 'rgba(251, 191, 36, ', glyph: '🔥' },
    arcane:   { wave: 'rgba(168, 85, 247, ', spark: 'rgba(216, 180, 254, ', glyph: '✧' },
    nature:   { wave: 'rgba(52, 211, 153, ', spark: 'rgba(163, 230, 53, ', glyph: '✽' },
    cosmic:   { wave: 'rgba(129, 140, 248, ', spark: 'rgba(253, 224, 71, ', glyph: '★' }
  };

  let corruptTimers = [];
  let shockwaves = [];
  let spellSparks = [];
  let mouseX = -9999;
  let mouseY = -9999;
  let isTransitioning = false;
  let resizeTimer = null;

  const randChar = (pool) => pool[Math.floor(Math.random() * pool.length)];

  let bgCanvas = document.getElementById('fxCanvas');
  if (!bgCanvas) {
    bgCanvas = document.createElement('canvas');
    bgCanvas.id = 'fxCanvas';
    document.body.prepend(bgCanvas);
  }
  Object.assign(bgCanvas.style, {
    position: 'fixed', inset: '0', width: '100vw', height: '100vh',
    pointerEvents: 'none', zIndex: '1', willChange: 'transform'
  });

  const bgCtx = bgCanvas.getContext('2d', { alpha: true, desynchronized: true });
  let canvasW = window.innerWidth;
  let canvasH = window.innerHeight;

  const applyCanvasSize = () => {
    canvasW = window.innerWidth;
    canvasH = window.innerHeight;
    bgCanvas.width = canvasW;
    bgCanvas.height = canvasH;
  };
  applyCanvasSize();

  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(applyCanvasSize, 120);
  }, { passive: true });

  const streams = [];
  // На сенсорных устройствах уменьшаем плотность фоновой матрицы:
  // это снижает количество операций Canvas на мобильных GPU.
  const isTouchDevice = window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 760;
  const SPELL_COUNT = isTouchDevice ? 28 : 48;
  const FRAME_INTERVAL = isTouchDevice ? 1000 / 40 : 0;
  let lastRenderTime = 0;

  function createSpellStream(index, randomX = true) {
    const len = 10 + Math.floor(Math.random() * 6);
    const baseText = Array.from({ length: len }, () => (Math.random() > 0.16 ? randChar(RUNES) : ' ')).join('');
    const element = SPELL_ELEMENTS[Math.floor(Math.random() * SPELL_ELEMENTS.length)];
    const dir = index % 2 === 0 ? 1 : -1;
    const spanPx = len * 11.5;
    const scramble = Array.from({ length: 5 }, () => randChar(GLITCH_CHARS)).join('');

    return {
      x: randomX
        ? Math.random() * (canvasW + spanPx) - spanPx
        : (dir > 0 ? -spanPx - Math.random() * 140 : canvasW + Math.random() * 140),
      y: 28 + ((index * 39) % Math.max(120, canvasH - 44)),
      speed: (0.36 + Math.random() * 0.52) * dir,
      element,
      phase: Math.random() * Math.PI * 2,
      baseText,
      currentText: baseText,
      errorText: `${ERR_SAMPLES[index % ERR_SAMPLES.length]} ${scramble}`,
      corruptProgress: 0,
      targetCorrupt: 0
    };
  }

  for (let i = 0; i < SPELL_COUNT; i++) streams.push(createSpellStream(i, true));

  function spawnSpark(x, y, element, burst = false) {
    if (spellSparks.length > 110) return;
    const pal = ELEMENT_PALETTES[element] || ELEMENT_PALETTES.arcane;
    const ang = Math.random() * Math.PI * 2;
    const spd = burst ? (1.6 + Math.random() * 3.6) : (0.4 + Math.random() * 1.1);
    let vx = Math.cos(ang) * spd;
    let vy = Math.sin(ang) * spd;

    if (!burst) {
      if (element === 'fire') vy = -(0.8 + Math.random() * 1.4);
      if (element === 'frost') vy = 0.5 + Math.random() * 1.0;
    }

    spellSparks.push({
      x, y, vx, vy,
      alpha: 0.95,
      size: burst ? (2 + Math.random() * 2.2) : (1.5 + Math.random() * 1.8),
      color: Math.random() > 0.45 ? pal.wave : pal.spark,
      glyph: ((burst && Math.random() > 0.58) || element === 'frost' || element === 'cosmic') ? pal.glyph : null
    });
  }

  function triggerElementalBurst(x, y, forcedElement = null) {
    const el = forcedElement || SPELL_ELEMENTS[Math.floor(Math.random() * SPELL_ELEMENTS.length)];
    const pal = ELEMENT_PALETTES[el] || ELEMENT_PALETTES.arcane;

    if (shockwaves.length > 10) shockwaves.splice(0, 2);
    shockwaves.push({ x, y, radius: 10, maxRadius: 320, alpha: 1, color: pal.wave + '0.8)', width: 2 });
    shockwaves.push({ x, y, radius: 4, maxRadius: 195, alpha: 0.72, color: pal.spark + '0.62)', width: 1.2 });

    const count = el === 'glitched' ? 20 : 15;
    for (let i = 0; i < count; i++) spawnSpark(x, y, el, true);

    for (let i = 0; i < streams.length; i++) {
      const s = streams[i];
      if (Math.hypot(s.x - x, s.y - y) < 230) {
        s.element = el;
      }
    }
  }

  function setCorrupt(active) {
    for (let i = 0; i < corruptTimers.length; i++) clearTimeout(corruptTimers[i]);
    corruptTimers.length = 0;
    const val = active ? 1 : 0;
    for (let i = 0; i < streams.length; i++) {
      const s = streams[i];
      const tid = setTimeout(() => { s.targetCorrupt = val; }, i * 4);
      corruptTimers.push(tid);
    }
  }

  function bindCardPhysics() {
    document.querySelectorAll('.bento-card').forEach((card) => {
      if (card.dataset.tiltBound) return;
      card.dataset.tiltBound = '1';
      let rafPending = false;
      let lastE = null;

      card.addEventListener('mousemove', (e) => {
        if (isTransitioning) return;
        lastE = e;
        if (rafPending) return;
        rafPending = true;
        requestAnimationFrame(() => {
          rafPending = false;
          if (!lastE || isTransitioning) return;
          const rect = card.getBoundingClientRect();
          const x = lastE.clientX - rect.left;
          const y = lastE.clientY - rect.top;
          card.style.setProperty('--mouse-x', `${x.toFixed(1)}px`);
          card.style.setProperty('--mouse-y', `${y.toFixed(1)}px`);
          const normX = (x / rect.width - 0.5) * 2;
          const normY = (y / rect.height - 0.5) * 2;

          // Сверхмягкий микро-наклон для длинного каталога модов/шейдеров/сборок
          const isCatalogCard = Boolean(card.querySelector('#modsList'));
          const maxAngle = isCatalogCard ? 0.35 : (rect.height > 420 ? 1.1 : 3.2);

          card.style.setProperty('--tilt-x', `${(-normY * maxAngle).toFixed(2)}deg`);
          card.style.setProperty('--tilt-y', `${(normX * maxAngle).toFixed(2)}deg`);
        });
      }, { passive: true });

      card.addEventListener('mouseleave', () => {
        lastE = null;
        card.style.setProperty('--tilt-x', '0deg');
        card.style.setProperty('--tilt-y', '0deg');
      }, { passive: true });
    });
  }

  function getElementCharStyle(element, charIdx, totalChars, time, alpha) {
    switch (element) {
      case 'gradient': {
        const hue = (190 + (totalChars > 1 ? charIdx / (totalChars - 1) : 0) * 130 + time * 40) % 360;
        return { fill: `hsla(${hue.toFixed(0)}, 92%, 66%, ${alpha.toFixed(2)})`, dx: 0, dy: Math.sin(time * 3 + charIdx * 0.6) * 1.4 };
      }
      case 'glitched': {
        const g = Math.random() > 0.93;
        return { fill: g ? `rgba(255,255,255,${Math.min(1, alpha + 0.25).toFixed(2)})` : `rgba(244,63,94,${alpha.toFixed(2)})`, dx: g ? (Math.random() - 0.5) * 5 : 0, dy: g ? (Math.random() - 0.5) * 2.5 : 0 };
      }
      case 'frost':
        return { fill: `rgba(125,211,252,${alpha.toFixed(2)})`, dx: 0, dy: Math.cos(time * 2 + charIdx * 0.5) * 1.1 };
      case 'fire': {
        const flick = 0.85 + Math.sin(time * 10 + charIdx) * 0.15;
        return { fill: charIdx % 3 === 0 ? `rgba(251,191,36,${(alpha * flick).toFixed(2)})` : `rgba(249,115,22,${(alpha * flick).toFixed(2)})`, dx: Math.sin(time * 8 + charIdx) * 0.7, dy: -Math.abs(Math.sin(time * 6 + charIdx * 0.7)) * 2.0 };
      }
      case 'nature':
        return { fill: charIdx % 2 === 0 ? `rgba(52,211,153,${alpha.toFixed(2)})` : `rgba(163,230,53,${alpha.toFixed(2)})`, dx: Math.sin(time * 2.5 + charIdx * 0.5) * 1.3, dy: Math.cos(time * 2.5 + charIdx * 0.5) * 1.3 };
      case 'cosmic': {
        const tw = 0.7 + 0.3 * Math.sin(time * 5 + charIdx * 1.3);
        return { fill: charIdx % 4 === 0 ? `rgba(253,224,71,${(alpha * tw).toFixed(2)})` : `rgba(129,140,248,${(alpha * tw).toFixed(2)})`, dx: 0, dy: 0 };
      }
      default:
        return { fill: `rgba(192,132,252,${alpha.toFixed(2)})`, dx: 0, dy: Math.sin(time * 3.5 + charIdx * 0.55) * 1.6 };
    }
  }

  window.addEventListener('mousemove', (e) => { mouseX = e.clientX; mouseY = e.clientY; }, { passive: true });
  window.addEventListener('mouseleave', () => { mouseX = -9999; mouseY = -9999; }, { passive: true });

  window.addEventListener('click', (e) => {
    if (!e.target.closest('button, input, select, a, .mod-card, .bento-card, .navbar')) {
      triggerElementalBurst(e.clientX, e.clientY);
    }
  });

  const brandEl = document.querySelector('.brand');
  if (brandEl) {
    brandEl.addEventListener('click', () => {
      const r = brandEl.getBoundingClientRect();
      triggerElementalBurst(r.left + r.width / 2, r.top + r.height / 2, 'glitched');
      brandEl.style.filter = 'drop-shadow(-3px 0 #ec4899) drop-shadow(3px 0 #06b6d4)';
      setTimeout(() => { brandEl.style.filter = ''; }, 320);
    });
  }

  const statusPill = document.getElementById('sysStatus') || document.querySelector('.sys-status');
  if (statusPill) {
    statusPill.addEventListener('click', () => {
      const r = statusPill.getBoundingClientRect();
      triggerElementalBurst(r.left + r.width / 2, r.top + r.height / 2, 'arcane');
    });
  }

  let bgFrame = 0;
  const MAIN_FONT = '600 13.5px "JetBrains Mono", monospace';
  const SPARK_FONT = '11px "JetBrains Mono", monospace';

  function renderBackground(now) {
    if (document.hidden) {
      requestAnimationFrame(renderBackground);
      return;
    }
    if (FRAME_INTERVAL && now - lastRenderTime < FRAME_INTERVAL) {
      requestAnimationFrame(renderBackground);
      return;
    }
    lastRenderTime = now;
    bgFrame++;
    const time = now * 0.001;
    bgCtx.clearRect(0, 0, canvasW, canvasH);
    bgCtx.font = MAIN_FONT;
    bgCtx.textBaseline = 'middle';

    const CHAR_STEP = 11.5;
    const INTERACT_RADIUS = 125;

    for (let i = 0; i < streams.length; i++) {
      const s = streams[i];
      s.x += s.speed;
      const textLen = s.currentText.length;
      const totalWidth = textLen * CHAR_STEP;

      if ((s.speed > 0 && s.x > canvasW + 40) || (s.speed < 0 && s.x + totalWidth < -40)) {
        const next = createSpellStream(i, false);
        next.corruptProgress = s.corruptProgress;
        next.targetCorrupt = s.targetCorrupt;
        streams[i] = next;
        continue;
      }

      const diff = s.targetCorrupt - s.corruptProgress;
      if (Math.abs(diff) > 0.0005) {
        s.corruptProgress += diff * (s.targetCorrupt === 0 ? 0.15 : 0.12);
        if (Math.abs(s.targetCorrupt - s.corruptProgress) <= 0.012) s.corruptProgress = s.targetCorrupt;
        if (s.corruptProgress <= 0.001) {
          s.corruptProgress = 0;
          s.currentText = s.baseText;
        } else {
          const len = Math.max(s.baseText.length, s.errorText.length);
          const splitIdx = Math.floor(len * s.corruptProgress);
          let built = '';
          for (let c = 0; c < len; c++) {
            if (c < splitIdx - 1) built += s.errorText[c] || ' ';
            else if (c <= splitIdx + 1 && s.corruptProgress > 0.02 && s.corruptProgress < 0.98) built += randChar(GLITCH_CHARS);
            else built += s.baseText[c] || ' ';
          }
          s.currentText = built;
        }
      } else if (s.targetCorrupt === 0 && (s.corruptProgress !== 0 || s.currentText !== s.baseText)) {
        s.corruptProgress = 0;
        s.currentText = s.baseText;
      }

      const nearCursorBox = Math.abs(mouseY - s.y) < INTERACT_RADIUS &&
        Math.abs(mouseX - (s.x + totalWidth * 0.5)) < (totalWidth * 0.5 + INTERACT_RADIUS);

      for (let c = 0; c < textLen; c++) {
        const ch = s.currentText[c];
        if (ch === ' ') continue;
        const charX = s.x + c * CHAR_STEP;
        if (charX < -20 || charX > canvasW + 20) continue;

        let proximity = 0, pushX = 0, pushY = 0;
        if (nearCursorBox) {
          const dx = charX - mouseX;
          const dy = s.y - mouseY;
          const dist = Math.hypot(dx, dy);
          if (dist < INTERACT_RADIUS) {
            proximity = 1 - dist / INTERACT_RADIUS;
            const norm = dist > 0.1 ? 1 / dist : 0;
            pushX = dx * norm * proximity * 7;
            pushY = dy * norm * proximity * 7;
          }
        }

        if (s.corruptProgress > 0.03) {
          bgCtx.fillStyle = `rgba(239, 68, 68, ${(0.24 + s.corruptProgress * 0.38).toFixed(2)})`;
          bgCtx.fillText(ch, charX + pushX, s.y + pushY);
        } else {
          const alpha = 0.30 + proximity * 0.46;
          const st = getElementCharStyle(s.element, c, textLen, time + s.phase, alpha);
          bgCtx.fillStyle = st.fill;
          bgCtx.fillText(ch, charX + st.dx + pushX, s.y + st.dy + pushY);

          if (proximity > 0.5 && bgFrame % 6 === 0 && Math.random() > 0.82) {
            spawnSpark(charX, s.y, s.element, false);
          }
        }
      }
    }

    if (spellSparks.length > 0) {
      bgCtx.font = SPARK_FONT;
      for (let i = spellSparks.length - 1; i >= 0; i--) {
        const sp = spellSparks[i];
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.alpha -= 0.025;
        if (sp.alpha <= 0) { spellSparks.splice(i, 1); continue; }
        bgCtx.fillStyle = `${sp.color}${sp.alpha.toFixed(2)})`;
        if (sp.glyph) {
          bgCtx.fillText(sp.glyph, sp.x, sp.y);
        } else {
          bgCtx.beginPath();
          bgCtx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
          bgCtx.fill();
        }
      }
    }

    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const w = shockwaves[i];
      w.radius += 8.5;
      w.alpha -= 0.024;
      if (w.alpha <= 0 || w.radius > w.maxRadius) { shockwaves.splice(i, 1); continue; }
      bgCtx.beginPath();
      bgCtx.arc(w.x, w.y, w.radius, 0, Math.PI * 2);
      bgCtx.strokeStyle = w.color.replace(/[\d.]+\)$/, `${(w.alpha * 0.65).toFixed(2)})`);
      bgCtx.lineWidth = w.width || 1.5;
      bgCtx.stroke();
    }

    requestAnimationFrame(renderBackground);
  }

  bindCardPhysics();
  requestAnimationFrame(renderBackground);

  return {
    setCorrupt,
    triggerElementalBurst,
    bindCardPhysics,
    setTransitioning: (val) => { isTransitioning = Boolean(val); },
    getTransitioning: () => isTransitioning
  };
})();
