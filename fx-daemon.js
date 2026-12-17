// RUNIC.SYS_NY — Module 4: CRYO_BLIZZARD (Frost Containment Breakout, Jaw Snap & Ice Crystal Implosion)
window.RunicDaemon = (() => {
  const FROST_RUNES = '❄✦✧01√∑∫ΔΩ≈≠∞∂∇⊕⊗ᛇᚦᚱ';

  const UPPER_SKULL_MASK = [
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
    '000113131313131311000'
  ];

  const LOWER_JAW_MASK = [
    '000011333333333110000',
    '000011131313131110000',
    '000001111111111100000',
    '000000111111111000000',
    '000000011111110000000',
    '000000001111100000000',
    '000000000111000000000',
    '000000000010000000000'
  ];

  const PARTICLE_FONT = '700 12px "JetBrains Mono", monospace';
  const SKULL_FONT = '700 14px "JetBrains Mono", monospace';
  const BANNER_FONT = '700 12px "JetBrains Mono", monospace';

  const randChar = (pool) => pool[Math.floor(Math.random() * pool.length)];

  function collectTextNodes(root) {
    const list = [];
    if (!root) return list;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || node.nodeValue.trim().length === 0) return NodeFilter.FILTER_REJECT;
        const p = node.parentElement;
        if (!p) return NodeFilter.FILTER_REJECT;
        const tag = p.tagName;
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'CANVAS' || tag === 'SVG') {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    const range = document.createRange();
    let current;
    while ((current = walker.nextNode())) {
      range.selectNodeContents(current);
      list.push({ node: current, orig: current.nodeValue, rect: range.getBoundingClientRect() });
    }
    range.detach();
    return list;
  }

  function collectFormFields(root) {
    const list = [];
    if (!root) return list;
    const fields = root.querySelectorAll('input, textarea');
    for (let i = 0; i < fields.length; i++) {
      const el = fields[i];
      const type = (el.getAttribute('type') || 'text').toLowerCase();
      if (type === 'hidden' || type === 'checkbox' || type === 'radio' || type === 'range' || type === 'file') continue;
      const val = el.value || '';
      const ph = el.getAttribute('placeholder') || '';
      if (!val.trim() && !ph.trim()) continue;
      list.push({ el, origVal: val, origPh: ph, rect: el.getBoundingClientRect() });
    }
    return list;
  }

  function playBreach(oldView, ovCtx, ovW, ovH, onComplete) {
    const cards = oldView ? Array.from(oldView.querySelectorAll('.bento-card')) : [];
    const innerMedia = oldView ? Array.from(oldView.querySelectorAll('canvas, img, svg')) : [];
    const mascotBox = document.getElementById('glitchMascotBox');
    const mascotRect = mascotBox ? mascotBox.getBoundingClientRect() : null;

    const targetCX = ovW * 0.5;
    const targetCY = ovH * 0.48;
    const startCX = (mascotRect && mascotRect.width > 0) ? (mascotRect.left + mascotRect.width * 0.5) : targetCX;
    const startCY = (mascotRect && mascotRect.height > 0) ? (mascotRect.top + mascotRect.height * 0.5) : targetCY;

    const vortexParticles = [];
    const frostCrystals = [];
    const ringShards = [];

    for (let i = 0; i < 20; i++) {
      const ang = (i / 20) * Math.PI * 2;
      const spd = 2.6 + Math.random() * 4.6;
      ringShards.push({
        x: startCX + Math.cos(ang) * 76,
        y: startCY + Math.sin(ang) * 76,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        len: 10 + Math.random() * 14,
        angle: ang + Math.PI * 0.5,
        vRot: (Math.random() - 0.5) * 0.18
      });
    }

    for (let i = 0; i < cards.length; i++) {
      const card = cards[i];
      card.style.transition = 'none';
      card.style.willChange = 'opacity, border-color, box-shadow';
      card.style.setProperty('--tilt-x', '0deg');
      card.style.setProperty('--tilt-y', '0deg');
      card.style.transform = 'none';
    }

    const textEntries = collectTextNodes(oldView);
    const formEntries = collectFormFields(oldView);

    function emitFromRect(r, textStr, maxSamples = 9) {
      if (r.width === 0 || r.height === 0) return;
      const chars = textStr.trim();
      if (!chars) return;
      const step = Math.max(1, Math.floor(chars.length / maxSamples));
      for (let i = 0; i < chars.length; i += step) {
        const ch = chars[i];
        if (ch === ' ' || ch === '\n') continue;
        const px = r.left + (i / Math.max(1, chars.length)) * r.width;
        const py = r.top + r.height * 0.5;
        const dx = px - targetCX;
        const dy = py - (targetCY + 36);
        const paletteRoll = Math.random();
        vortexParticles.push({
          angle: Math.atan2(dy, dx),
          startRadius: Math.hypot(dx, dy),
          angularSpeed: (Math.random() > 0.5 ? 1 : -1) * (1.9 + Math.random() * 2.3),
          ch: Math.random() > 0.45 ? (Math.random() > 0.5 ? '❄' : '✦') : ch,
          colorMode: paletteRoll < 0.45 ? 'sky' : paletteRoll < 0.8 ? 'cyan' : 'white',
          delay: 0.08 + Math.random() * 0.22
        });
      }
    }

    for (let i = 0; i < textEntries.length; i++) emitFromRect(textEntries[i].rect, textEntries[i].orig, 8);
    for (let i = 0; i < formEntries.length; i++) emitFromRect(formEntries[i].rect, formEntries[i].origVal || formEntries[i].origPh, 12);

    const cardFrostData = cards.map((card) => {
      const r = card.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        for (let k = 0; k < 24; k++) {
          const onTB = Math.random() > 0.5;
          frostCrystals.push({
            x: onTB ? r.left + Math.random() * r.width : (Math.random() > 0.5 ? r.left : r.right),
            y: onTB ? (Math.random() > 0.5 ? r.top : r.bottom) : r.top + Math.random() * r.height,
            vx: (Math.random() - 0.5) * 1.8,
            vy: (Math.random() - 0.35) * 2.0,
            size: 1.6 + Math.random() * 2.4,
            glyph: Math.random() > 0.45 ? (Math.random() > 0.5 ? '❄' : '✦') : null,
            colorMode: Math.random() > 0.4 ? 'sky' : 'white',
            delay: 0.06 + Math.random() * 0.4
          });
        }
      }
      return { card, rect: r };
    });

    const COLS = 21, ROWS = 23;
    const skullGrid = Array.from({ length: ROWS }, () =>
      Array.from({ length: COLS }, () => randChar(FROST_RUNES))
    );

    const DURATION = 2400;
    const start = performance.now();
    let frame = 0;

    function step(now) {
      frame++;
      const t = Math.min(1, (now - start) / DURATION);
      ovCtx.clearRect(0, 0, ovW, ovH);

      for (let i = 0; i < innerMedia.length; i++) {
        innerMedia[i].style.visibility = 'hidden';
      }

      const breakoutT = Math.min(1, t / 0.24);
      const breakoutEase = 1 - Math.pow(1 - breakoutT, 3);
      const curCX = startCX + (targetCX - startCX) * breakoutEase;
      const curCY = startCY + (targetCY - startCY) * breakoutEase;

      if (t < 0.45) {
        const ringAlpha = Math.max(0, 1 - t / 0.45);
        ovCtx.strokeStyle = `rgba(56, 189, 248, ${ringAlpha.toFixed(2)})`;
        ovCtx.lineWidth = 2;
        for (let i = 0; i < ringShards.length; i++) {
          const rs = ringShards[i];
          rs.x += rs.vx;
          rs.y += rs.vy;
          rs.angle += rs.vRot;
          const dx = Math.cos(rs.angle) * rs.len * 0.5;
          const dy = Math.sin(rs.angle) * rs.len * 0.5;
          ovCtx.beginPath();
          ovCtx.moveTo(rs.x - dx, rs.y - dy);
          ovCtx.lineTo(rs.x + dx, rs.y + dy);
          ovCtx.stroke();
        }
      }

      const consumeRatio = Math.max(0, Math.min(1, (t - 0.10) / 0.56));
      for (let i = 0; i < textEntries.length; i++) {
        const te = textEntries[i];
        const keepLen = Math.max(0, Math.floor(te.orig.length * (1 - consumeRatio)));
        if (keepLen === 0) te.node.nodeValue = '';
        else {
          let s = te.orig.slice(0, keepLen);
          if (keepLen < te.orig.length && te.orig[keepLen] !== ' ') s += randChar(FROST_RUNES);
          te.node.nodeValue = s;
        }
      }

      for (let i = 0; i < formEntries.length; i++) {
        const fe = formEntries[i];
        const src = fe.origVal || fe.origPh;
        const keepLen = Math.max(0, Math.floor(src.length * (1 - consumeRatio)));
        let s = src.slice(0, keepLen);
        if (keepLen > 0 && keepLen < src.length) s += randChar(FROST_RUNES);
        if (fe.origVal) fe.el.value = s;
        else fe.el.setAttribute('placeholder', s);
      }

      const freezeProgress = Math.max(0, Math.min(1, (t - 0.12) / 0.66));
      for (let i = 0; i < cardFrostData.length; i++) {
        const { card, rect } = cardFrostData[i];
        const cardOpacity = Math.max(0, 1 - Math.pow(freezeProgress, 1.25));
        card.style.opacity = cardOpacity.toFixed(2);
        card.style.borderColor = `rgba(165, 243, 252, ${(0.95 * cardOpacity).toFixed(2)})`;
        card.style.boxShadow = `0 0 ${(26 * cardOpacity).toFixed(0)}px rgba(56, 189, 248, ${(0.55 * cardOpacity).toFixed(2)}), inset 0 0 ${(18 * cardOpacity).toFixed(0)}px rgba(255, 255, 255, ${(0.25 * cardOpacity).toFixed(2)})`;

        if (rect.width > 0 && rect.height > 0 && freezeProgress > 0 && freezeProgress < 0.98) {
          const frostY = rect.top + rect.height * freezeProgress;
          ovCtx.strokeStyle = `rgba(165, 243, 252, ${(cardOpacity * 0.9).toFixed(2)})`;
          ovCtx.lineWidth = 2;
          ovCtx.beginPath();
          ovCtx.moveTo(rect.left, frostY);
          ovCtx.lineTo(rect.right, frostY);
          ovCtx.stroke();
        }
      }

      ovCtx.font = PARTICLE_FONT;
      ovCtx.textAlign = 'center';
      ovCtx.textBaseline = 'middle';

      for (let i = 0; i < frostCrystals.length; i++) {
        const em = frostCrystals[i];
        if (t < em.delay) continue;
        const lt = (t - em.delay) / (1 - em.delay);
        em.x += em.vx + Math.sin(frame * 0.12 + i) * 0.6;
        em.y += em.vy;
        const a = Math.max(0, 1 - lt);
        ovCtx.fillStyle = em.colorMode === 'sky'
          ? `rgba(56, 189, 248, ${a.toFixed(2)})`
          : `rgba(255, 255, 255, ${a.toFixed(2)})`;
        if (em.glyph) {
          ovCtx.fillText(em.glyph, em.x, em.y);
        } else {
          ovCtx.beginPath();
          ovCtx.arc(em.x, em.y, em.size, 0, Math.PI * 2);
          ovCtx.fill();
        }
      }

      const mouthX = curCX;
      const mouthY = curCY + 36;

      for (let i = 0; i < vortexParticles.length; i++) {
        const p = vortexParticles[i];
        if (t < p.delay) continue;
        const localT = (t - p.delay) / (0.76 - p.delay);
        if (localT > 1) continue;
        const ease = localT < 0.5 ? 2 * localT * localT : 1 - Math.pow(-2 * localT + 2, 2) / 2;
        const curRadius = p.startRadius * Math.pow(1 - ease, 1.35);
        const curAngle = p.angle + p.angularSpeed * ease * 1.6;
        const px = mouthX + Math.cos(curAngle) * curRadius;
        const py = mouthY + Math.sin(curAngle) * curRadius;

        if (frame % 6 === 0 && Math.random() > 0.6) p.ch = randChar(FROST_RUNES);
        const pAlpha = Math.max(0, localT < 0.12 ? localT / 0.12 : (1 - localT) * 0.95);
        if (p.colorMode === 'sky') {
          ovCtx.fillStyle = `rgba(56, 189, 248, ${pAlpha.toFixed(2)})`;
        } else if (p.colorMode === 'cyan') {
          ovCtx.fillStyle = `rgba(165, 243, 252, ${pAlpha.toFixed(2)})`;
        } else {
          ovCtx.fillStyle = `rgba(255, 255, 255, ${pAlpha.toFixed(2)})`;
        }
        ovCtx.fillText(p.ch, px, py);
      }

      if (frame % 3 === 0) {
        for (let k = 0; k < 24; k++) {
          skullGrid[Math.floor(Math.random() * ROWS)][Math.floor(Math.random() * COLS)] = randChar(FROST_RUNES);
        }
      }

      const implosionStart = 0.80;
      const isImploding = t >= implosionStart;
      const impT = isImploding ? (t - implosionStart) / (1 - implosionStart) : 0;

      const baseScale = 0.52 + breakoutEase * 0.63;
      const scaleX = isImploding ? baseScale * (1 + impT * 0.65) : baseScale;
      const scaleY = isImploding ? Math.max(0.03, baseScale * (1 - Math.pow(impT, 1.4))) : baseScale;
      const demonAlpha = isImploding ? Math.max(0, 1 - Math.pow(impT, 1.8)) : 1;

      let jawOffsetY = 0;
      if (t >= 0.16 && t < 0.68) {
        jawOffsetY = 8 + Math.abs(Math.sin(t * 28)) * 12;
      } else if (t >= 0.68 && t < 0.76) {
        const snapT = (t - 0.68) / 0.08;
        jawOffsetY = (1 - snapT) * 10;
      }

      if (t >= 0.72 && t <= 0.90) {
        const waveT = (t - 0.72) / 0.18;
        ovCtx.beginPath();
        ovCtx.arc(curCX, curCY + 24, 24 + waveT * 260, 0, Math.PI * 2);
        ovCtx.strokeStyle = `rgba(165, 243, 252, ${((1 - waveT) * 0.82).toFixed(2)})`;
        ovCtx.lineWidth = 2.5 * (1 - waveT);
        ovCtx.stroke();
      }

      const cellW = 16.5, cellH = 17.5;
      const jitterX = (t > 0.22 && !isImploding && Math.random() > 0.78) ? (Math.random() - 0.5) * 9 : 0;

      ovCtx.save();
      ovCtx.translate(curCX + jitterX, curCY - 12);
      ovCtx.scale(scaleX, scaleY);
      ovCtx.font = SKULL_FONT;

      for (let r = 0; r < UPPER_SKULL_MASK.length; r++) {
        const sliceShift = isImploding ? (r % 2 === 0 ? 1 : -1) * impT * 95 : 0;
        for (let c = 0; c < COLS; c++) {
          const cellType = UPPER_SKULL_MASK[r][c];
          if (cellType === '0') continue;
          const gx = (c - (COLS - 1) * 0.5) * cellW + sliceShift;
          const gy = (r - (ROWS - 1) * 0.5) * cellH;
          if (cellType === '1') {
            const wave = 0.76 + Math.sin(frame * 0.12 + r * 0.35 + c * 0.25) * 0.24;
            ovCtx.fillStyle = (r + c) % 3 === 0
              ? `rgba(255, 255, 255, ${(demonAlpha * wave).toFixed(2)})`
              : `rgba(56, 189, 248, ${(demonAlpha * wave).toFixed(2)})`;
            ovCtx.fillText(skullGrid[r][c], gx, gy);
          } else if (cellType === '2') {
            const isEye = Math.hypot(c - 5.5, r - 8.8) < 1.4 || Math.hypot(c - 14.5, r - 8.8) < 1.4;
            if (isEye) {
              ovCtx.fillStyle = `rgba(255, 255, 255, ${demonAlpha.toFixed(2)})`;
              ovCtx.fillText('❄', gx, gy);
            } else {
              ovCtx.fillStyle = `rgba(8, 28, 48, ${(demonAlpha * 0.9).toFixed(2)})`;
              ovCtx.fillText('0', gx, gy);
            }
          } else if (cellType === '3') {
            ovCtx.fillStyle = `rgba(165, 243, 252, ${demonAlpha.toFixed(2)})`;
            ovCtx.fillText('✦', gx, gy);
          }
        }
      }

      for (let jr = 0; jr < LOWER_JAW_MASK.length; jr++) {
        const r = 15 + jr;
        const sliceShift = isImploding ? (r % 2 === 0 ? 1 : -1) * impT * 95 : 0;
        for (let c = 0; c < COLS; c++) {
          const cellType = LOWER_JAW_MASK[jr][c];
          if (cellType === '0') continue;
          const gx = (c - (COLS - 1) * 0.5) * cellW + sliceShift;
          const gy = (r - (ROWS - 1) * 0.5) * cellH + jawOffsetY;
          if (cellType === '1') {
            const wave = 0.76 + Math.sin(frame * 0.12 + r * 0.35 + c * 0.25) * 0.24;
            ovCtx.fillStyle = (r + c) % 3 === 0
              ? `rgba(255, 255, 255, ${(demonAlpha * wave).toFixed(2)})`
              : `rgba(56, 189, 248, ${(demonAlpha * wave).toFixed(2)})`;
            ovCtx.fillText(skullGrid[r][c], gx, gy);
          } else if (cellType === '3') {
            ovCtx.fillStyle = `rgba(165, 243, 252, ${demonAlpha.toFixed(2)})`;
            ovCtx.fillText(r === 15 ? '0' : '✦', gx, gy);
          }
        }
      }

      if (!isImploding) {
        const bannerY = (ROWS * cellH) * 0.5 + 26 + jawOffsetY * 0.5;
        ovCtx.fillStyle = 'rgba(6, 18, 34, 0.92)';
        ovCtx.fillRect(-235, bannerY - 16, 470, 32);
        ovCtx.strokeStyle = 'rgba(56, 189, 248, 0.92)';
        ovCtx.lineWidth = 1.3;
        ovCtx.strokeRect(-235, bannerY - 16, 470, 32);
        ovCtx.font = BANNER_FONT;
        ovCtx.fillStyle = 'rgba(224, 242, 254, 1)';
        ovCtx.fillText(
          t >= 0.72 ? '[❄] FROST_SNAP // PAYLOAD_CRYSTALLIZED' : '[❄] CRYO_BLIZZARD // GLITCH-7_SNOWSTORM',
          0,
          bannerY + 1
        );
      }
      ovCtx.restore();

      if (isImploding) {
        const lineW = (1 - impT) * 520;
        const lineAlpha = Math.sin(impT * Math.PI);
        ovCtx.fillStyle = `rgba(165, 243, 252, ${lineAlpha.toFixed(2)})`;
        ovCtx.fillRect(curCX - lineW * 0.5, curCY - 1.5, lineW, 3);
      }

      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        for (let i = 0; i < innerMedia.length; i++) {
          innerMedia[i].style.opacity = '';
          innerMedia[i].style.visibility = '';
        }
        for (let i = 0; i < textEntries.length; i++) textEntries[i].node.nodeValue = textEntries[i].orig;
        for (let i = 0; i < formEntries.length; i++) {
          const fe = formEntries[i];
          if (fe.origVal) fe.el.value = fe.origVal;
          if (fe.origPh) fe.el.setAttribute('placeholder', fe.origPh);
        }
        for (let i = 0; i < cardFrostData.length; i++) {
          const c = cardFrostData[i].card;
          c.style.transition = '';
          c.style.willChange = '';
          c.style.opacity = '';
          c.style.transform = '';
          c.style.borderColor = '';
          c.style.boxShadow = '';
        }
        onComplete();
      }
    }

    requestAnimationFrame(step);
  }

  return { playBreach };
})();
