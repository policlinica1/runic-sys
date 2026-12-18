// RUNIC.SYS — Module 3: Tab-Specific Interactive Widgets & Mod Injection Pulse
(() => {
  const SCENARIOS = [
    {
      id: 'fps',
      label: '⚡ Кибер-FPS',
      hint: '+~0.3 ГБ ОЗУ • Максимальный фреймрейт и отсечение сущностей',
      color: '#06b6d4',
      mods: [
        { id: 'embeddium', title: 'Embeddium', cat: 'optimization', loaders: ['neoforge', 'forge'] },
        { id: 'sodium', title: 'Sodium', cat: 'optimization', loaders: ['fabric', 'quilt'] },
        { id: 'ferrite-core', title: 'FerriteCore', cat: 'optimization', loaders: ['neoforge', 'forge', 'fabric', 'quilt'] },
        { id: 'entityculling', title: 'Entity Culling', cat: 'optimization', loaders: ['neoforge', 'forge', 'fabric', 'quilt'] }
      ]
    },
    {
      id: 'tech',
      label: '⚙️ Индустрия',
      hint: '+~0.9 ГБ ОЗУ • Кинетика Create, энергия и цифровая МЭ-сеть',
      color: '#f59e0b',
      mods: [
        { id: 'create', title: 'Create', cat: 'technology', loaders: ['neoforge', 'forge', 'fabric'] },
        { id: 'applied-energistics-2', title: 'Applied Energistics 2', cat: 'technology', loaders: ['neoforge', 'forge', 'fabric'] },
        { id: 'jei', title: 'Just Enough Items (JEI)', cat: 'utility', loaders: ['neoforge', 'forge', 'fabric'] }
      ]
    },
    {
      id: 'arcane',
      label: '🔮 Эфир',
      hint: '+~0.8 ГБ ОЗУ • Конструктор заклинаний, гримуары и ритуалы',
      color: '#a855f7',
      mods: [
        { id: 'ars-nouveau', title: 'Ars Nouveau', cat: 'magic', loaders: ['neoforge', 'forge'] },
        { id: 'irons-spells-n-spellbooks', title: "Iron's Spells 'n Spellbooks", cat: 'magic', loaders: ['neoforge', 'forge'] },
        { id: 'botania', title: 'Botania', cat: 'magic', loaders: ['forge', 'fabric'] }
      ]
    },
    {
      id: 'world',
      label: '🧭 Приключения',
      hint: '+~0.7 ГБ ОЗУ • Новые биомы, данжи, миникарта и рюкзаки',
      color: '#10b981',
      mods: [
        { id: 'terralith', title: 'Terralith', cat: 'adventure', loaders: ['neoforge', 'forge', 'fabric', 'quilt'] },
        { id: 'yungs-better-dungeons', title: "YUNG's Better Dungeons", cat: 'adventure', loaders: ['neoforge', 'forge', 'fabric'] },
        { id: 'xaeros-minimap', title: "Xaero's Minimap", cat: 'utility', loaders: ['neoforge', 'forge', 'fabric'] }
      ]
    }
  ];

  // 1. Летящий световой импульс от кнопки добавления мода к сайдбару «Состав сборки»
  function spawnInjectBeam(sourceEl) {
    const target = document.getElementById('selectedChips') || document.getElementById('packBadge');
    if (!sourceEl || !target) return;

    const r1 = sourceEl.getBoundingClientRect();
    const r2 = target.getBoundingClientRect();
    if (!r1.width || !r2.width) return;

    const startX = r1.left + r1.width / 2;
    const startY = r1.top + r1.height / 2;
    const endX = r2.left + Math.min(r2.width * 0.5, 90);
    const endY = r2.top + 14;

    const orb = document.createElement('div');
    Object.assign(orb.style, {
      position: 'fixed',
      left: `${startX}px`,
      top: `${startY}px`,
      width: '10px',
      height: '10px',
      borderRadius: '50%',
      background: 'radial-gradient(circle, #fff 10%, #38bdf8 60%, #a855f7 100%)',
      boxShadow: '0 0 14px #38bdf8, 0 0 24px #a855f7',
      pointerEvents: 'none',
      zIndex: '9998',
      transform: 'translate(-50%, -50%)'
    });
    document.body.appendChild(orb);

    const start = performance.now();
    const duration = 420;

    function tick(now) {
      const t = Math.min(1, (now - start) / duration);
      const ease = 1 - Math.pow(1 - t, 3);
      const arcY = Math.sin(t * Math.PI) * -36;
      const curX = startX + (endX - startX) * ease;
      const curY = startY + (endY - startY) * ease + arcY;
      orb.style.left = `${curX}px`;
      orb.style.top = `${curY}px`;
      orb.style.opacity = (t > 0.8 ? (1 - t) / 0.2 : 1).toFixed(2);

      if (t < 1) {
        requestAnimationFrame(tick);
      } else {
        orb.remove();
        const card = target.closest('.bento-card');
        if (card) {
          card.style.borderColor = 'rgba(56, 189, 248, 0.75)';
          setTimeout(() => { card.style.borderColor = ''; }, 350);
        }
      }
    }
    requestAnimationFrame(tick);
  }

  document.addEventListener('click', (e) => {
    const addBtn = e.target.closest('[data-toggle-id]');
    if (addBtn && !addBtn.classList.contains('btn-added')) {
      spawnInjectBeam(addBtn);
    }
  });

  // 2. Студия сборки: панель быстрых сценариев сборки с предпросмотром нагрузки
  function initStudioScenarios() {
    const clearBtn = document.getElementById('clearPackBtn');
    const btnRow = clearBtn?.parentElement;
    if (!btnRow || document.getElementById('scenarioDeckBox')) return;

    const deck = document.createElement('div');
    deck.id = 'scenarioDeckBox';
    deck.style.cssText = 'margin-top:14px;padding-top:12px;border-top:1px solid rgba(255,255,255,0.07);';
    deck.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:8px;flex-wrap:wrap;">
        <span class="mono" style="font-size:10.5px;color:#949db8;letter-spacing:0.05em;">БЫСТРЫЕ СЦЕНАРИИ СБОРКИ</span>
        <span id="scenarioPreviewHint" class="mono" style="font-size:10.5px;color:#646e8a;">Наведи на пресет для оценки нагрузки</span>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;" id="scenarioBtnsRow"></div>
    `;
    btnRow.insertAdjacentElement('afterend', deck);

    const row = deck.querySelector('#scenarioBtnsRow');
    const hintEl = deck.querySelector('#scenarioPreviewHint');

    SCENARIOS.forEach((sc) => {
      const btn = document.createElement('button');
      btn.className = 'btn btn-glass btn-sm';
      btn.style.fontSize = '11.5px';
      btn.textContent = sc.label;

      btn.addEventListener('mouseenter', () => {
        if (hintEl) {
          hintEl.textContent = sc.hint;
          hintEl.style.color = sc.color;
        }
        btn.style.borderColor = sc.color;
      });

      btn.addEventListener('mouseleave', () => {
        if (hintEl) {
          hintEl.textContent = 'Наведи на пресет для оценки нагрузки';
          hintEl.style.color = '#646e8a';
        }
        btn.style.borderColor = '';
      });

      btn.addEventListener('click', async () => {
        if (typeof window.RunicInjectMod !== 'function') return;
        const loader = document.getElementById('loaderSelect')?.value || 'neoforge';
        const compatible = sc.mods.filter((m) => m.loaders.includes(loader));
        btn.disabled = true;
        spawnInjectBeam(btn);
        for (const m of compatible) {
          await window.RunicInjectMod(m.id, m.title, m.cat);
        }
        btn.disabled = false;
      });

      row.appendChild(btn);
    });
  }

  // 3. Хаб лаунчеров: визуальная схема маршрутизации Payload [Профиль] -> [SHA-512 Ядро] -> [Клиент]
  function initHubRoutingDiagram() {
    const guideBox = document.getElementById('clientGuideBox');
    const parentCard = guideBox?.parentElement;
    if (!parentCard || document.getElementById('hubRoutingDiagram')) return;

    const diagram = document.createElement('div');
    diagram.id = 'hubRoutingDiagram';
    diagram.style.cssText = 'margin-top:12px;padding:12px;border-radius:12px;background:rgba(6,8,15,0.72);border:1px solid rgba(255,255,255,0.08);';
    diagram.innerHTML = `
      <div class="mono" style="font-size:10px;color:#646e8a;margin-bottom:8px;letter-spacing:0.05em;">МАРШРУТИЗАЦИЯ PAYLOAD // LIVE GRAPH</div>
      <div style="display:grid;grid-template-columns:1fr auto 1fr auto 1fr;align-items:center;gap:6px;text-align:center;">
        <div id="routeNodeSrc" class="mono" style="padding:7px 6px;border-radius:8px;background:rgba(139,92,246,0.14);border:1px solid rgba(139,92,246,0.38);font-size:10.5px;color:#d8b4fe;">Профиль</div>
        <div id="routeLine1" style="height:2px;width:22px;background:rgba(255,255,255,0.15);border-radius:2px;transition:all 0.3s ease;"></div>
        <div id="routeNodeCore" class="mono" style="padding:7px 6px;border-radius:8px;background:rgba(56,189,248,0.12);border:1px solid rgba(56,189,248,0.35);font-size:10.5px;color:#7dd3fc;">SHA-512 Ядро</div>
        <div id="routeLine2" style="height:2px;width:22px;background:rgba(255,255,255,0.15);border-radius:2px;transition:all 0.3s ease;"></div>
        <div id="routeNodeDst" class="mono" style="padding:7px 6px;border-radius:8px;background:rgba(16,185,129,0.12);border:1px solid rgba(16,185,129,0.35);font-size:10.5px;color:#6ee7b7;">Target Client</div>
      </div>
    `;
    parentCard.appendChild(diagram);

    function pulseRoute(targetLabel) {
      const dst = document.getElementById('routeNodeDst');
      const l1 = document.getElementById('routeLine1');
      const l2 = document.getElementById('routeLine2');
      const src = document.getElementById('routeNodeSrc');
      const count = typeof window.RunicGetPackItems === 'function' ? window.RunicGetPackItems().length : 0;

      if (src) src.textContent = `Пак (${count} мод.)`;
      if (dst && targetLabel) dst.textContent = targetLabel;

      if (l1) {
        l1.style.background = '#38bdf8';
        l1.style.boxShadow = '0 0 10px #38bdf8';
      }
      setTimeout(() => {
        if (l1) { l1.style.background = 'rgba(255,255,255,0.15)'; l1.style.boxShadow = 'none'; }
        if (l2) { l2.style.background = '#10b981'; l2.style.boxShadow = '0 0 10px #10b981'; }
      }, 220);
      setTimeout(() => {
        if (l2) { l2.style.background = 'rgba(255,255,255,0.15)'; l2.style.boxShadow = 'none'; }
      }, 480);
    }

    document.getElementById('tab-hub')?.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      const txt = btn.textContent.trim();
      if (txt.includes('Prism')) pulseRoute('Prism Launcher');
      else if (txt.includes('Modrinth App')) pulseRoute('Modrinth App');
      else if (txt.includes('CurseForge')) pulseRoute('CurseForge');
      else if (txt.includes('MultiMC')) pulseRoute('MultiMC');
      else if (txt.includes('.mrpack') || txt.includes('.jar') || txt.includes('Modrinth') || txt.includes('Список')) {
        pulseRoute(null);
      }
    });
  }

  function boot() {
    initStudioScenarios();
    initHubRoutingDiagram();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
