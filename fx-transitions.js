// RUNIC.SYS_NY — Module 2: Blizzard Sweep + Aurora Borealis Wave & Ice Crystal Build
(() => {
  let transitionGuardTimer = null;
  let buildTimers = [];
  let buildIntervals = [];
  let activeBuildCleanup = null;
  let auroraRafId = null;
  let resizeTimer = null;

  const FROST_GLYPHS = ['❄', '✦', '✧', '0', '1'];
  const randFrost = () => FROST_GLYPHS[Math.floor(Math.random() * FROST_GLYPHS.length)];

  let fxOverlay = document.getElementById('runicTransitionCanvas');
  if (!fxOverlay) {
    fxOverlay = document.createElement('canvas');
    fxOverlay.id = 'runicTransitionCanvas';
    document.body.appendChild(fxOverlay);
  }
  Object.assign(fxOverlay.style, {
    position: 'fixed', inset: '0', width: '100vw', height: '100vh',
    pointerEvents: 'none', zIndex: '9999', willChange: 'transform', display: 'none'
  });

  const ovCtx = fxOverlay.getContext('2d', { alpha: true, desynchronized: true });
  let ovW = window.innerWidth;
  let ovH = window.innerHeight;

  const applyOverlaySize = () => {
    ovW = window.innerWidth;
    ovH = window.innerHeight;
    fxOverlay.width = ovW;
    fxOverlay.height = ovH;
  };
  applyOverlaySize();

  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(applyOverlaySize, 120);
  }, { passive: true });

  function showOverlay() {
    if (fxOverlay.width !== ovW || fxOverlay.height !== ovH) applyOverlaySize();
    fxOverlay.style.display = 'block';
  }

  function hideOverlay() {
    if (auroraRafId) {
      cancelAnimationFrame(auroraRafId);
      auroraRafId = null;
    }
    ovCtx.clearRect(0, 0, ovW, ovH);
    fxOverlay.style.display = 'none';
  }

  function clearBuildJobs() {
    if (auroraRafId) {
      cancelAnimationFrame(auroraRafId);
      auroraRafId = null;
    }
    for (let i = 0; i < buildTimers.length; i++) clearTimeout(buildTimers[i]);
    buildTimers.length = 0;
    for (let i = 0; i < buildIntervals.length; i++) clearInterval(buildIntervals[i]);
    buildIntervals.length = 0;
    if (typeof activeBuildCleanup === 'function') {
      activeBuildCleanup();
      activeBuildCleanup = null;
    }
  }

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
      list.push({
        node: current,
        parent: current.parentElement,
        orig: current.nodeValue,
        rect: range.getBoundingClientRect()
      });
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

  function playDaemonExit(oldView, onComplete) {
    showOverlay();
    if (window.RunicDaemon && typeof window.RunicDaemon.playBreach === 'function') {
      window.RunicDaemon.playBreach(oldView, ovCtx, ovW, ovH, () => {
        hideOverlay();
        onComplete();
      });
    } else {
      hideOverlay();
      onComplete();
    }
  }

  function playShardShatter(oldView, onComplete) {
    showOverlay();
    const cards = oldView ? Array.from(oldView.querySelectorAll('.bento-card')) : [];
    const snowFlakes = [];
    const iceShards = [];

    for (let i = 0; i < cards.length; i++) {
      const card = cards[i];
      card.style.transition = 'none';
      card.style.willChange = 'opacity, transform, border-color, box-shadow';
      card.style.setProperty('--tilt-x', '0deg');
      card.style.setProperty('--tilt-y', '0deg');
      card.style.transform = 'none';
    }
    if (cards.length) void cards[0].offsetWidth;

    const COLORS = ['rgba(56, 189, 248, ', 'rgba(165, 243, 252, ', 'rgba(224, 242, 254, ', 'rgba(129, 140, 248, '];
    const GLYPHS = ['❄', '✦', '✧', '❖', '•'];

    const cardRecords = cards.map((card) => {
      const r = card.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        const density = Math.min(42, Math.max(18, Math.floor((r.width * r.height) / 5500)));
        for (let k = 0; k < density; k++) {
          const px = r.left + Math.random() * r.width;
          const py = r.top + Math.random() * r.height;
          const isCrystal = Math.random() > 0.35;
          snowFlakes.push({
            x: px,
            y: py,
            vx: 3.5 + Math.random() * 6.5,
            vy: (Math.random() - 0.62) * 3.2,
            size: isCrystal ? (10 + Math.random() * 6) : (2 + Math.random() * 2.8),
            glyph: isCrystal ? GLYPHS[Math.floor(Math.random() * GLYPHS.length)] : null,
            rot: Math.random() * Math.PI * 2,
            vRot: (Math.random() - 0.5) * 0.14,
            phase: Math.random() * Math.PI * 2,
            colorBase: COLORS[Math.floor(Math.random() * COLORS.length)],
            delay: ((px - r.left) / Math.max(1, r.width)) * 0.25 + Math.random() * 0.18
          });
        }

        for (let c = 0; c < 10; c++) {
          iceShards.push({
            x: r.left + Math.random() * r.width,
            y: r.top + Math.random() * r.height,
            vx: 4.2 + Math.random() * 5.8,
            vy: -0.8 + (Math.random() - 0.5) * 2.6,
            radius: 3.5 + Math.random() * 4.5,
            angle: Math.random() * Math.PI,
            vRot: (Math.random() - 0.5) * 0.16,
            colorBase: COLORS[c % COLORS.length],
            delay: Math.random() * 0.25
          });
        }
      }
      return { card, rect: r };
    });

    for (let i = 0; i < 65; i++) {
      snowFlakes.push({
        x: -30 - Math.random() * ovW * 0.35,
        y: Math.random() * ovH,
        vx: 9 + Math.random() * 11,
        vy: (Math.random() - 0.5) * 2.8,
        size: Math.random() > 0.45 ? (11 + Math.random() * 6) : (2 + Math.random() * 2.5),
        glyph: Math.random() > 0.45 ? GLYPHS[i % GLYPHS.length] : null,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.15,
        phase: Math.random() * Math.PI * 2,
        colorBase: COLORS[i % COLORS.length],
        delay: Math.random() * 0.2
      });
    }

    const FROST_PHASE = 0.26;
    const DURATION = 940;
    const start = performance.now();
    let frame = 0;

    function step(now) {
      frame++;
      const t = Math.min(1, (now - start) / DURATION);
      ovCtx.clearRect(0, 0, ovW, ovH);

      if (t < FROST_PHASE) {
        const ft = t / FROST_PHASE;
        for (let i = 0; i < cardRecords.length; i++) {
          const { card, rect } = cardRecords[i];
          card.style.borderColor = `rgba(165, 243, 252, ${(0.35 + ft * 0.6).toFixed(2)})`;
          card.style.boxShadow = `0 0 ${(24 * ft).toFixed(0)}px rgba(56, 189, 248, ${(0.38 * ft).toFixed(2)}), inset 0 0 ${(22 * ft).toFixed(0)}px rgba(224, 242, 254, ${(0.22 * ft).toFixed(2)})`;

          if (rect.width > 0 && rect.height > 0) {
            const frostGrad = ovCtx.createLinearGradient(rect.left, rect.top, rect.left + rect.width * ft, rect.bottom);
            frostGrad.addColorStop(0, `rgba(224, 242, 254, ${(ft * 0.22).toFixed(2)})`);
            frostGrad.addColorStop(0.6, `rgba(56, 189, 248, ${(ft * 0.14).toFixed(2)})`);
            frostGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
            ovCtx.fillStyle = frostGrad;
            ovCtx.fillRect(rect.left, rect.top, rect.width, rect.height);
          }
        }
      } else {
        const st = (t - FROST_PHASE) / (1 - FROST_PHASE);
        const ease = st * st;

        for (let i = 0; i < cardRecords.length; i++) {
          const { card } = cardRecords[i];
          const op = Math.max(0, 1 - Math.pow(st, 1.15));
          const driftX = ease * 36;
          const driftY = -ease * 8;
          card.style.opacity = op.toFixed(2);
          card.style.transform = `translate3d(${driftX.toFixed(1)}px, ${driftY.toFixed(1)}px, 0) scale(${(1 - ease * 0.03).toFixed(3)})`;
        }
      }

      ovCtx.textAlign = 'center';
      ovCtx.textBaseline = 'middle';

      for (let i = 0; i < snowFlakes.length; i++) {
        const p = snowFlakes[i];
        if (t < p.delay) continue;
        const lt = (t - p.delay) / (1 - p.delay);
        p.x += p.vx * (0.65 + lt * 0.85);
        p.y += p.vy + Math.sin(frame * 0.16 + p.phase) * 1.35;
        p.rot += p.vRot;

        const alpha = lt < 0.15 ? (lt / 0.15) * 0.92 : Math.max(0, (1 - lt) * 0.95);
        ovCtx.fillStyle = `${p.colorBase}${alpha.toFixed(2)})`;

        if (p.glyph) {
          ovCtx.save();
          ovCtx.translate(p.x, p.y);
          ovCtx.rotate(p.rot);
          ovCtx.font = `600 ${Math.round(p.size)}px "JetBrains Mono", monospace`;
          ovCtx.fillText(p.glyph, 0, 0);
          ovCtx.restore();
        } else {
          ovCtx.beginPath();
          ovCtx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ovCtx.fill();
        }
      }

      for (let i = 0; i < iceShards.length; i++) {
        const s = iceShards[i];
        if (t < s.delay) continue;
        const lt = (t - s.delay) / (1 - s.delay);
        s.x += s.vx;
        s.y += s.vy + Math.cos(frame * 0.14 + i) * 0.9;
        s.angle += s.vRot;

        const alpha = Math.max(0, (1 - lt) * 0.9);
        ovCtx.save();
        ovCtx.translate(s.x, s.y);
        ovCtx.rotate(s.angle);
        ovCtx.beginPath();
        ovCtx.moveTo(0, -s.radius);
        ovCtx.lineTo(s.radius * 0.65, 0);
        ovCtx.lineTo(0, s.radius);
        ovCtx.lineTo(-s.radius * 0.65, 0);
        ovCtx.closePath();
        ovCtx.fillStyle = `${s.colorBase}${(alpha * 0.35).toFixed(2)})`;
        ovCtx.fill();
        ovCtx.strokeStyle = `${s.colorBase}${alpha.toFixed(2)})`;
        ovCtx.lineWidth = 1.2;
        ovCtx.stroke();
        ovCtx.restore();
      }

      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        hideOverlay();
        for (let i = 0; i < cards.length; i++) {
          cards[i].style.transform = '';
          cards[i].style.transition = '';
          cards[i].style.willChange = '';
          cards[i].style.opacity = '';
          cards[i].style.borderColor = '';
          cards[i].style.boxShadow = '';
        }
        if (oldView) oldView.style.opacity = '';
        onComplete();
      }
    }
    requestAnimationFrame(step);
  }

  function buildTerminalCaretString(orig, revealedCount) {
    if (revealedCount >= orig.length) return orig;
    let out = orig.slice(0, revealedCount);
    out += '❄';
    const tailLen = Math.min(3, orig.length - revealedCount - 1);
    for (let k = 0; k < tailLen; k++) {
      const ch = orig[revealedCount + 1 + k];
      out += (ch === ' ' || ch === '\n' || ch === '\t') ? ch : randFrost();
    }
    return out;
  }

  function typewriteWithCaretBundle(textItems, formItems, onDone, targetWaveMs = 460) {
    const unified = [];
    for (let i = 0; i < textItems.length; i++) {
      unified.push({ kind: 'text', data: textItems[i], top: textItems[i].rect ? textItems[i].rect.top : 0 });
    }
    for (let i = 0; i < formItems.length; i++) {
      unified.push({ kind: 'form', data: formItems[i], top: formItems[i].rect ? formItems[i].rect.top : 0 });
    }

    const totalCount = unified.length;
    if (totalCount === 0) { if (onDone) onDone(); return; }

    unified.sort((a, b) => a.top - b.top);

    const staggerMs = totalCount <= 1
      ? 0
      : Math.max(5, Math.min(75, targetWaveMs / (totalCount - 1)));

    const STEP_INTERVAL = 28;
    const TOTAL_STEPS = 9;

    for (let idx = 0; idx < totalCount; idx++) {
      const entry = unified[idx];
      const delay = Math.round(idx * staggerMs);

      if (entry.kind === 'text') {
        const { node, orig, parent } = entry.data;
        if (parent && !parent.dataset.heightLocked) {
          const h = parent.getBoundingClientRect().height;
          if (h > 0) {
            parent.dataset.heightLocked = '1';
            parent.dataset.prevMinH = parent.style.minHeight || '';
            parent.style.minHeight = `${Math.ceil(h)}px`;
          }
        }
        node.nodeValue = '';

        const tid = setTimeout(() => {
          node.nodeValue = buildTerminalCaretString(orig, 0);
          let step = 0;
          const iv = setInterval(() => {
            step++;
            const rev = Math.floor((step / TOTAL_STEPS) * orig.length);
            node.nodeValue = buildTerminalCaretString(orig, rev);
            if (step >= TOTAL_STEPS) {
              clearInterval(iv);
              node.nodeValue = orig;
              if (parent && parent.dataset.heightLocked) {
                parent.style.minHeight = parent.dataset.prevMinH;
                delete parent.dataset.heightLocked;
                delete parent.dataset.prevMinH;
              }
            }
          }, STEP_INTERVAL);
          buildIntervals.push(iv);
        }, delay);
        buildTimers.push(tid);
      } else {
        const fe = entry.data;
        if (fe.origVal) fe.el.value = '';
        if (fe.origPh) fe.el.setAttribute('placeholder', '');

        const tid = setTimeout(() => {
          if (fe.origVal) fe.el.value = buildTerminalCaretString(fe.origVal, 0);
          if (fe.origPh) fe.el.setAttribute('placeholder', buildTerminalCaretString(fe.origPh, 0));
          let step = 0;
          const iv = setInterval(() => {
            step++;
            if (fe.origVal) {
              fe.el.value = buildTerminalCaretString(fe.origVal, Math.floor((step / TOTAL_STEPS) * fe.origVal.length));
            }
            if (fe.origPh) {
              fe.el.setAttribute('placeholder', buildTerminalCaretString(fe.origPh, Math.floor((step / TOTAL_STEPS) * fe.origPh.length)));
            }
            if (step >= TOTAL_STEPS) {
              clearInterval(iv);
              if (fe.origVal) fe.el.value = fe.origVal;
              if (fe.origPh) fe.el.setAttribute('placeholder', fe.origPh);
            }
          }, STEP_INTERVAL);
          buildIntervals.push(iv);
        }, delay);
        buildTimers.push(tid);
      }
    }

    const totalDuration = Math.round((totalCount - 1) * staggerMs) + TOTAL_STEPS * STEP_INTERVAL + 50;
    const endTid = setTimeout(() => { if (onDone) onDone(); }, totalDuration);
    buildTimers.push(endTid);
  }

  function playTwoStageBuild(newView, finishCallback) {
    clearBuildJobs();
    showOverlay();

    const cards = Array.from(newView.querySelectorAll('.bento-card'));
    const allTextNodes = collectTextNodes(newView);
    const allFormFields = collectFormFields(newView);
    const allControls = Array.from(newView.querySelectorAll('input, select, textarea, button, canvas'));

    const cardTextMap = new Map();
    const cardFormMap = new Map();
    const cardControlsMap = new Map();
    const looseText = [], looseForm = [];

    for (let i = 0; i < cards.length; i++) {
      cardTextMap.set(cards[i], []);
      cardFormMap.set(cards[i], []);
      cardControlsMap.set(cards[i], []);
    }

    for (let i = 0; i < allTextNodes.length; i++) {
      const it = allTextNodes[i];
      const owner = it.parent ? it.parent.closest('.bento-card') : null;
      if (owner && cardTextMap.has(owner)) cardTextMap.get(owner).push(it);
      else looseText.push(it);
      it.node.nodeValue = '';
    }

    for (let i = 0; i < allFormFields.length; i++) {
      const fe = allFormFields[i];
      const owner = fe.el.closest('.bento-card');
      if (owner && cardFormMap.has(owner)) cardFormMap.get(owner).push(fe);
      else looseForm.push(fe);
      if (fe.origVal) fe.el.value = '';
      if (fe.origPh) fe.el.setAttribute('placeholder', '');
    }

    for (let i = 0; i < allControls.length; i++) {
      const ctrl = allControls[i];
      const owner = ctrl.closest('.bento-card');
      if (owner && cardControlsMap.has(owner)) {
        cardControlsMap.get(owner).push(ctrl);
        ctrl.style.transition = 'none';
        ctrl.style.opacity = '0';
      }
    }

    for (let i = 0; i < cards.length; i++) {
      const c = cards[i];
      c.style.transition = 'none';
      c.style.willChange = 'transform, opacity';
      c.style.opacity = '0';
      c.style.transform = 'translate3d(0, 14px, 0)';
      c.style.borderColor = 'rgba(125, 211, 252, 0.78)';
      c.style.boxShadow = '0 0 24px rgba(56, 189, 248, 0.24), inset 0 0 14px rgba(129, 140, 248, 0.16)';
    }

    const auroraState = {
      activeCard: null,
      progress: 0
    };
    const waveSparks = [];
    let auroraFrame = 0;

    function renderAuroraWave() {
      auroraFrame++;
      ovCtx.clearRect(0, 0, ovW, ovH);

      if (auroraState.activeCard) {
        const r = auroraState.activeCard.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) {
          const lineY = Math.max(
            Math.max(0, r.top + 2),
            Math.min(Math.min(ovH, r.bottom - 2), r.top + r.height * auroraState.progress)
          );

          const trailH = Math.min(48, Math.max(10, lineY - r.top));
          const vGrad = ovCtx.createLinearGradient(0, lineY - trailH, 0, lineY);
          vGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
          vGrad.addColorStop(0.55, 'rgba(129, 140, 248, 0.16)');
          vGrad.addColorStop(1, 'rgba(224, 242, 254, 0.28)');
          ovCtx.fillStyle = vGrad;
          ovCtx.fillRect(r.left, lineY - trailH, r.width, trailH);

          const hGrad = ovCtx.createLinearGradient(r.left, lineY, r.right, lineY);
          hGrad.addColorStop(0, '#38bdf8');
          hGrad.addColorStop(0.5, '#818cf8');
          hGrad.addColorStop(1, '#e0f2fe');

          ovCtx.strokeStyle = hGrad;
          ovCtx.lineWidth = 2.4;
          ovCtx.beginPath();
          const segments = 24;
          for (let s = 0; s <= segments; s++) {
            const sx = r.left + (r.width * s) / segments;
            const sy = lineY + Math.sin(auroraFrame * 0.22 + s * 0.45) * 2.2;
            if (s === 0) ovCtx.moveTo(sx, sy);
            else ovCtx.lineTo(sx, sy);
          }
          ovCtx.stroke();

          if (waveSparks.length < 45) {
            for (let k = 0; k < 2; k++) {
              waveSparks.push({
                x: r.left + Math.random() * r.width,
                y: lineY + (Math.random() - 0.5) * 4,
                vx: (Math.random() - 0.5) * 1.1,
                vy: -(0.4 + Math.random() * 1.1),
                alpha: 0.95,
                glyph: Math.random() > 0.45 ? '❄' : '✦',
                color: Math.random() > 0.5 ? '#e0f2fe' : '#a5f3fc'
              });
            }
          }
        }
      }

      ovCtx.font = '600 11px "JetBrains Mono", monospace';
      ovCtx.textAlign = 'center';
      ovCtx.textBaseline = 'middle';
      for (let i = waveSparks.length - 1; i >= 0; i--) {
        const sp = waveSparks[i];
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.alpha -= 0.032;
        if (sp.alpha <= 0) {
          waveSparks.splice(i, 1);
          continue;
        }
        ovCtx.globalAlpha = sp.alpha;
        ovCtx.fillStyle = sp.color;
        ovCtx.fillText(sp.glyph, sp.x, sp.y);
      }
      ovCtx.globalAlpha = 1;

      auroraRafId = requestAnimationFrame(renderAuroraWave);
    }
    auroraRafId = requestAnimationFrame(renderAuroraWave);

    activeBuildCleanup = () => {
      hideOverlay();
      for (let i = 0; i < cards.length; i++) {
        const c = cards[i];
        c.style.transition = ''; c.style.willChange = ''; c.style.opacity = ''; c.style.transform = '';
        c.style.borderColor = ''; c.style.boxShadow = '';
      }
      for (let i = 0; i < allControls.length; i++) {
        allControls[i].style.transition = '';
        allControls[i].style.opacity = '';
      }
      for (let i = 0; i < allTextNodes.length; i++) {
        const it = allTextNodes[i];
        it.node.nodeValue = it.orig;
        if (it.parent && it.parent.dataset.heightLocked) {
          it.parent.style.minHeight = it.parent.dataset.prevMinH;
          delete it.parent.dataset.heightLocked;
          delete it.parent.dataset.prevMinH;
        }
      }
      for (let i = 0; i < allFormFields.length; i++) {
        const fe = allFormFields[i];
        if (fe.origVal) fe.el.value = fe.origVal;
        if (fe.origPh) fe.el.setAttribute('placeholder', fe.origPh);
      }
    };

    if (!cards.length) {
      typewriteWithCaretBundle(looseText, looseForm, () => {
        activeBuildCleanup = null;
        hideOverlay();
        finishCallback();
      }, 420);
      return;
    }

    let looseDone = (looseText.length + looseForm.length) === 0;
    let cardsDone = false;

    const tryFinish = () => {
      if (cardsDone && looseDone) {
        auroraState.activeCard = null;
        activeBuildCleanup = null;
        hideOverlay();
        finishCallback();
      }
    };

    if (!looseDone) {
      typewriteWithCaretBundle(looseText, looseForm, () => {
        looseDone = true;
        tryFinish();
      }, 360);
    }

    const SHELL_SCAN_MS = 320;
    const TYPEWRITE_WAVE_MS = 440;

    function buildCardAtIndex(idx) {
      if (idx >= cards.length) {
        cardsDone = true;
        tryFinish();
        return;
      }

      const card = cards[idx];
      auroraState.activeCard = card;
      auroraState.progress = 0;
      const start = performance.now();

      function stepShell(now) {
        const rawT = Math.min(1, (now - start) / SHELL_SCAN_MS);
        const ease = 1 - Math.pow(1 - rawT, 3);
        auroraState.progress = ease;

        card.style.opacity = ease.toFixed(2);
        card.style.transform = `translate3d(0, ${((1 - ease) * 14).toFixed(2)}px, 0)`;

        if (rawT < 1) {
          requestAnimationFrame(stepShell);
        } else {
          auroraState.activeCard = null;
          card.style.transition = '';
          card.style.willChange = '';
          card.style.opacity = '';
          card.style.transform = '';

          const ctrls = cardControlsMap.get(card) || [];
          for (let k = 0; k < ctrls.length; k++) {
            ctrls[k].style.transition = 'opacity 0.2s ease';
            ctrls[k].style.opacity = '1';
          }

          typewriteWithCaretBundle(
            cardTextMap.get(card) || [],
            cardFormMap.get(card) || [],
            () => {
              for (let k = 0; k < ctrls.length; k++) {
                ctrls[k].style.transition = '';
                ctrls[k].style.opacity = '';
              }
              card.style.borderColor = '';
              card.style.boxShadow = '';
              buildCardAtIndex(idx + 1);
            },
            TYPEWRITE_WAVE_MS
          );
        }
      }

      requestAnimationFrame(stepShell);
    }

    buildCardAtIndex(0);
  }

  function initTabNavigation() {
    const navButtons = Array.from(document.querySelectorAll('.nav-link'));
    if (!navButtons.length) return;
    const statusPill = document.getElementById('sysStatus') || document.querySelector('.sys-status');

    navButtons.forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        if (window.RunicFX?.getTransitioning()) return;

        const rawTab = btn.dataset.tab || '';
        const targetId = rawTab.startsWith('tab-') ? rawTab : `tab-${rawTab}`;
        const targetView = document.getElementById(targetId);
        const currentView = document.querySelector('.tab-view.active');
        if (!targetView || targetView === currentView) return;

        window.RunicFX?.setTransitioning(true);
        clearTimeout(transitionGuardTimer);
        transitionGuardTimer = setTimeout(() => {
          clearBuildJobs();
          hideOverlay();
          window.RunicFX?.setTransitioning(false);
          window.RunicFX?.setCorrupt(false);
        }, 12000);

        navButtons.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');

        if (statusPill) {
          statusPill.textContent = currentView?.id === 'tab-ailab' ? 'BLIZZARD // GLITCH-7_SWEEP' : 'BLIZZARD // SECTOR_SWEEP';
          statusPill.style.color = '#7dd3fc';
        }

        window.RunicFX?.setCorrupt(true);
        const exitEffect = currentView?.id === 'tab-ailab' ? playDaemonExit : playShardShatter;

        exitEffect(currentView, () => {
          if (currentView) currentView.classList.remove('active');
          targetView.classList.add('active');
          window.RunicFX?.bindCardPhysics();
          window.RunicFX?.setCorrupt(false);

          if (statusPill) {
            statusPill.textContent = 'FROST // CRYSTALLIZING';
            statusPill.style.color = '#a5f3fc';
          }

          playTwoStageBuild(targetView, () => {
            window.RunicFX?.setCorrupt(false);
            if (statusPill) {
              statusPill.textContent = 'FROST // READY';
              statusPill.style.color = '';
            }
            clearTimeout(transitionGuardTimer);
            window.RunicFX?.setTransitioning(false);
          });
        });
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initTabNavigation);
  } else {
    initTabNavigation();
  }
})();
