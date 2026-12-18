// RUNIC.SYS — Modrinth API v2 & CurseForge Bridge, Multi-Type Content, Multi-Pack Profiles & Overclock Spectrum
(() => {
  const API_BASE = 'https://api.modrinth.com/v2';
  const STORAGE_KEY = 'runic_sys_profiles_v1';
  const PAGE_SIZE = 15;

  let currentProjectType = 'mod';
  let currentCategory = '';
  let currentOffset = 0;
  let totalHitsCount = 0;
  let loadedHitsCache = [];
  let searchTimer = null;

  const TYPE_META = {
    mod:          { badge: '',    folder: 'mods',          placeholder: 'Поиск модов (Create, Sodium, JEI, Ars Nouveau)...' },
    shader:       { badge: 'SHD', folder: 'shaderpacks',   placeholder: 'Поиск шейдеров (BSL, Complementary, Rethinking Voxels)...' },
    resourcepack: { badge: 'RP',  folder: 'resourcepacks', placeholder: 'Поиск ресурспаков (Faithful, Fresh Animations, Stay True)...' },
    datapack:     { badge: 'DP',  folder: 'datapacks',     placeholder: 'Поиск датапаков (Terralith, Incendium, Structory)...' },
    modpack:      { badge: 'MPK', folder: 'modpacks',      placeholder: 'Поиск готовых сборок (Fabulously Optimized, All the Mods, Better MC)...' }
  };

  const CATEGORY_PRESETS = {
    mod: [
      { cat: '', label: 'Все' },
      { cat: 'optimization', label: 'Оптимизация' },
      { cat: 'technology', label: 'Технологии' },
      { cat: 'magic', label: 'Магия' },
      { cat: 'adventure', label: 'Приключения' },
      { cat: 'utility', label: 'QoL' }
    ],
    shader: [
      { cat: '', label: 'Все' },
      { cat: 'realistic', label: 'Реалистичные' },
      { cat: 'fantasy', label: 'Фэнтези' },
      { cat: 'vanilla-like', label: 'Ванильные' },
      { cat: 'potato', label: 'Для слабых ПК' }
    ],
    resourcepack: [
      { cat: '', label: 'Все' },
      { cat: 'realistic', label: 'Реализм' },
      { cat: 'simplistic', label: 'Упрощённые' },
      { cat: 'themed', label: 'Тематические' },
      { cat: 'tweaks', label: 'Твики' },
      { cat: 'utility', label: 'Утилиты' }
    ],
    datapack: [
      { cat: '', label: 'Все' },
      { cat: 'worldgen', label: 'Генерация мира' },
      { cat: 'adventure', label: 'Приключения' },
      { cat: 'magic', label: 'Магия' },
      { cat: 'utility', label: 'Утилиты' }
    ],
    modpack: [
      { cat: '', label: 'Все сборки' },
      { cat: 'optimization', label: 'Оптимизация' },
      { cat: 'adventure', label: 'Приключения' },
      { cat: 'technology', label: 'Технологии' },
      { cat: 'magic', label: 'Магия' },
      { cat: 'lightweight', label: 'Лёгкие' }
    ]
  };

  const esc = (str) => String(str || '').replace(/[&<>"']/g, (m) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[m]));

  const safeUrl = (url) => {
    try {
      const u = new URL(url);
      return (u.protocol === 'https:' || u.protocol === 'http:') ? u.href : '';
    } catch { return ''; }
  };

  let state = {
    activeId: 'default',
    profiles: {
      default: { name: 'Основная сборка', version: '1.21.1', loader: 'neoforge', items: [] }
    }
  };

  const selectedMap = new Map();
  const missingDepsMap = new Map();
  const depNamesCache = new Map();

  const FALLBACK_MODS = [
    { project_id: 'sodium', slug: 'sodium', title: 'Sodium', author: 'jellysquid3', downloads: 45000000, project_type: 'mod', categories: ['optimization'], description: 'Мощнейшая оптимизация рендера и максимальный FPS.', icon_url: '' },
    { project_id: 'embeddium', slug: 'embeddium', title: 'Embeddium', author: 'FiniteReality', downloads: 18000000, project_type: 'mod', categories: ['optimization'], description: 'Форк Sodium для NeoForge и Forge с высокой совместимостью.', icon_url: '' },
    { project_id: 'ferrite-core', slug: 'ferrite-core', title: 'FerriteCore', author: 'malte0811', downloads: 32000000, project_type: 'mod', categories: ['optimization'], description: 'Снижение потребления оперативной памяти Minecraft на 30-45%.', icon_url: '' },
    { project_id: 'jei', slug: 'jei', title: 'Just Enough Items (JEI)', author: 'mezz', downloads: 95000000, project_type: 'mod', categories: ['utility'], description: 'Просмотр всех крафтов, рецептов и предметов в инвентаре.', icon_url: '' },
    { project_id: 'create', slug: 'create', title: 'Create', author: 'simibubi', downloads: 68000000, project_type: 'mod', categories: ['technology'], description: 'Кинетические механизмы, шестерёнки, поезда и автоматизация.', icon_url: '' },
    { project_id: 'ars-nouveau', slug: 'ars-nouveau', title: 'Ars Nouveau', author: 'baileyholl2', downloads: 24000000, project_type: 'mod', categories: ['magic'], description: 'Создание собственных заклинаний, магические ритуалы и артефакты.', icon_url: '' }
  ];

  const els = {
    version: document.getElementById('versionSelect'),
    loader: document.getElementById('loaderSelect'),
    sort: document.getElementById('sortSelect'),
    search: document.getElementById('searchInput'),
    typeTabs: document.getElementById('projectTypeTabs'),
    tabs: document.getElementById('categoryTabs'),
    list: document.getElementById('modsList'),
    chips: document.getElementById('selectedChips'),
    ram: document.getElementById('ramMetric'),
    count: document.getElementById('countMetric'),
    loaderMetric: document.getElementById('loaderMetric'),
    apiStatus: document.getElementById('apiStatusMetric'),
    densityText: document.getElementById('densityText'),
    densityFill: document.getElementById('densityFill'),
    packBadge: document.getElementById('packBadge'),
    presetBtn: document.getElementById('presetFpsBtn'),
    clearBtn: document.getElementById('clearPackBtn'),
    spectrumBox: document.getElementById('overclockSpectrum'),
    collisionAlert: document.getElementById('collisionAlert')
  };

  function isCurseForgeActive() {
    return window.RunicCurseForge?.getSource?.() === 'curseforge';
  }

  function toast(msg) {
    const box = document.getElementById('toastContainer');
    if (!box) return;
    const t = document.createElement('div');
    t.className = 'toast';
    if (msg.startsWith('[+]') || msg.startsWith('✓') || msg.startsWith('✦')) t.classList.add('toast-ok');
    else if (msg.startsWith('[!]')) t.classList.add('toast-err');
    else if (msg.startsWith('[-]') || msg.startsWith('🗑')) t.classList.add('toast-warn');
    t.textContent = msg;
    box.appendChild(t);
    setTimeout(() => t.remove(), 2600);
  }

  function formatDownloads(num) {
    if (num >= 1e6) return (num / 1e6).toFixed(1) + 'M';
    if (num >= 1e3) return Math.round(num / 1e3) + 'K';
    return String(num || 0);
  }

  function renderCategoryTabsForType(ptype) {
    if (!els.tabs) return;
    const list = CATEGORY_PRESETS[ptype] || CATEGORY_PRESETS.mod;
    currentCategory = '';
    els.tabs.innerHTML = list.map((c, idx) =>
      `<button class="tab-btn ${idx === 0 ? 'active' : ''}" data-cat="${esc(c.cat)}">${esc(c.label)}</button>`
    ).join('');
    if (els.search) {
      els.search.placeholder = TYPE_META[ptype]?.placeholder || TYPE_META.mod.placeholder;
    }
  }

  function loadProfiles() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.profiles && Object.keys(parsed.profiles).length) {
          state = parsed;
        }
      }
    } catch {}
    if (!state.profiles[state.activeId]) {
      state.activeId = Object.keys(state.profiles)[0];
    }
    applyProfileToUI(state.activeId);
  }

  function saveState() {
    const prof = state.profiles[state.activeId];
    if (prof) {
      prof.version = els.version?.value || '1.21.1';
      prof.loader = els.loader?.value || 'neoforge';
      prof.items = Array.from(selectedMap.values());
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {}
    renderProfileBar();
  }

  function applyProfileToUI(id) {
    state.activeId = id;
    const prof = state.profiles[id];
    if (!prof) return;
    if (els.version) els.version.value = prof.version || '1.21.1';
    if (els.loader) els.loader.value = prof.loader || 'neoforge';
    selectedMap.clear();
    missingDepsMap.clear();
    (prof.items || []).forEach(item => {
      selectedMap.set(item.id, item);
      if (item.depName) depNamesCache.set(item.id, item.depName);
    });
    saveState();
    updatePackUI();
  }

  function createProfileWithItems(name, version, loader, items) {
    const newId = 'pack_' + Date.now();
    state.profiles[newId] = {
      name: String(name || 'Импортированная сборка').slice(0, 44),
      version: version || '1.21.1',
      loader: loader || 'neoforge',
      items: Array.isArray(items) ? items : []
    };
    applyProfileToUI(newId);
    fetchMods(true);
    toast(`✦ Создан профиль «${state.profiles[newId].name}» (${state.profiles[newId].items.length} эл.)`);
  }

  function exportProfileJson() {
    const prof = state.profiles[state.activeId];
    if (!prof) return;
    const payload = {
      format: 'RUNIC_SYS_PROFILE_V1',
      exportedAt: new Date().toISOString(),
      profile: {
        name: prof.name,
        version: els.version?.value || prof.version || '1.21.1',
        loader: els.loader?.value || prof.loader || 'neoforge',
        items: Array.from(selectedMap.values())
      }
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeName = (prof.name || 'pack').replace(/[^a-zA-Z0-9а-яА-Я_-]+/g, '_');
    a.href = url;
    a.download = `RUNIC-profile-${safeName}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast(`✦ Профиль «${prof.name}» экспортирован в JSON`);
  }

  function importProfileJson(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const data = JSON.parse(String(ev.target?.result || '{}'));
        const imported = data.profile || data;
        if (!imported || !Array.isArray(imported.items)) {
          toast('[!] Неверный формат JSON-профиля');
          return;
        }
        createProfileWithItems(
          imported.name || file.name.replace(/\.json$/i, ''),
          imported.version || '1.21.1',
          imported.loader || 'neoforge',
          imported.items
        );
        await revalidateSelectedMods(true);
      } catch {
        toast('[!] Ошибка чтения JSON-файла');
      }
    };
    reader.readAsText(file);
  }

  function initProfileBar() {
    if (!els.chips || document.getElementById('profileManagerBar')) return;
    const wrap = document.createElement('div');
    wrap.id = 'profileManagerBar';
    wrap.style.cssText = 'display:flex;flex-direction:column;gap:6px;margin-bottom:12px;';
    wrap.innerHTML = `
      <div style="display:flex;gap:6px;align-items:center;">
        <select id="profileSelect" class="glass-select" style="padding:7px 10px;font-size:12px;flex:1;"></select>
        <button id="newProfileBtn" class="btn btn-glass btn-sm" title="Создать профиль" style="padding:7px 10px;">+</button>
        <button id="renameProfileBtn" class="btn btn-glass btn-sm" title="Переименовать" style="padding:7px 10px;">✎</button>
        <button id="delProfileBtn" class="btn btn-glass btn-sm" title="Удалить профиль" style="padding:7px 10px;color:#fca5a5;">🗑</button>
      </div>
      <div style="display:flex;gap:6px;align-items:center;">
        <button id="exportProfileBtn" class="btn btn-glass btn-sm" style="flex:1;font-size:11px;padding:5px 8px;">⬇ Экспорт JSON</button>
        <button id="importProfileBtn" class="btn btn-glass btn-sm" style="flex:1;font-size:11px;padding:5px 8px;">⬆ Импорт JSON</button>
        <input type="file" id="importProfileInput" accept=".json,application/json" style="display:none;" />
      </div>
    `;
    els.chips.parentNode.insertBefore(wrap, els.chips);

    document.getElementById('profileSelect')?.addEventListener('change', async (e) => {
      applyProfileToUI(e.target.value);
      await revalidateSelectedMods(true);
      fetchMods(true);
    });

    document.getElementById('newProfileBtn')?.addEventListener('click', () => {
      const name = prompt('Название новой сборки:', `Сборка #${Object.keys(state.profiles).length + 1}`);
      if (!name || !name.trim()) return;
      createProfileWithItems(name.trim(), els.version?.value || '1.21.1', els.loader?.value || 'neoforge', []);
    });

    document.getElementById('renameProfileBtn')?.addEventListener('click', () => {
      const prof = state.profiles[state.activeId];
      if (!prof) return;
      const name = prompt('Новое имя профиля:', prof.name);
      if (!name || !name.trim()) return;
      prof.name = name.trim();
      saveState();
      toast('✎ Профиль переименован');
    });

    document.getElementById('delProfileBtn')?.addEventListener('click', () => {
      const keys = Object.keys(state.profiles);
      if (keys.length <= 1) {
        toast('[!] Нельзя удалить единственный профиль');
        return;
      }
      const prof = state.profiles[state.activeId];
      if (!confirm(`Удалить профиль «${prof.name}»?`)) return;
      delete state.profiles[state.activeId];
      const nextId = Object.keys(state.profiles)[0];
      applyProfileToUI(nextId);
      fetchMods(true);
      toast('🗑 Профиль удалён');
    });

    document.getElementById('exportProfileBtn')?.addEventListener('click', exportProfileJson);
    const fileInput = document.getElementById('importProfileInput');
    document.getElementById('importProfileBtn')?.addEventListener('click', () => fileInput?.click());
    fileInput?.addEventListener('change', (e) => {
      importProfileJson(e.target.files?.[0]);
      e.target.value = '';
    });
  }

  function renderProfileBar() {
    const sel = document.getElementById('profileSelect');
    if (!sel) return;
    sel.innerHTML = Object.entries(state.profiles).map(([id, p]) =>
      `<option value="${esc(id)}" ${id === state.activeId ? 'selected' : ''}>${esc(p.name)} (${(p.items || []).length})</option>`
    ).join('');
  }

  async function resolveProjectInfo(projectId) {
    if (depNamesCache.has(projectId)) return depNamesCache.get(projectId);
    try {
      const res = await fetch(`${API_BASE}/project/${encodeURIComponent(projectId)}`);
      if (!res.ok) return null;
      const p = await res.json();
      const cats = (p.categories || []).join(' ').toLowerCase();
      const isLib = cats.includes('library') || p.title.toLowerCase().includes('api') || p.title.toLowerCase().includes('lib') || p.title.toLowerCase().includes('core') || p.title.toLowerCase().includes('config');
      const info = { title: p.title, slug: p.slug, isLib, categories: p.categories || [], project_type: p.project_type || 'mod' };
      depNamesCache.set(projectId, info);
      return info;
    } catch { return null; }
  }

  async function resolveVersionData(projectId, version, loader, projectType = 'mod', explicitSource = '') {
    const isCfItem = explicitSource === 'curseforge' || String(projectId).startsWith('cf-');
    if (isCfItem && window.RunicCurseForge?.resolveVersionData) {
      const cfNumId = String(projectId).replace(/^cf-/, '');
      return await window.RunicCurseForge.resolveVersionData(cfNumId, version, loader, projectType);
    }

    try {
      const params = new URLSearchParams({
        game_versions: JSON.stringify([version])
      });
      if (projectType === 'mod') {
        params.set('loaders', JSON.stringify([loader]));
      }
      const res = await fetch(`${API_BASE}/project/${encodeURIComponent(projectId)}/version?${params.toString()}`);
      if (!res.ok) return null;
      const versions = await res.json();
      if (!versions || !versions.length) return null;
      const latest = versions[0];
      const primaryFile = latest.files?.find(f => f.primary) || latest.files?.[0];
      const reqDeps = projectType === 'mod'
        ? (latest.dependencies || []).filter(d => d.dependency_type === 'required' && d.project_id).map(d => d.project_id)
        : [];

      const defaultExt = projectType === 'mod' ? '.jar' : '.zip';

      return {
        versionId: latest.id,
        fileName: primaryFile?.filename || `${projectId}${defaultExt}`,
        fileUrl: primaryFile?.url || '',
        fileSize: primaryFile?.size || 250000,
        hashes: primaryFile?.hashes || {},
        requiredDeps: reqDeps
      };
    } catch { return null; }
  }

  async function revalidateSelectedMods(silent = false) {
    if (!selectedMap.size) return;
    const version = els.version?.value || '1.21.1';
    const loader = els.loader?.value || 'neoforge';

    if (els.apiStatus) {
      els.apiStatus.textContent = 'Syncing Pack...';
      els.apiStatus.style.color = '#38bdf8';
    }

    missingDepsMap.clear();
    let incompatibleCount = 0;

    for (const [id, item] of selectedMap.entries()) {
      const pType = item.projectType || 'mod';
      const vData = await resolveVersionData(id, version, loader, pType, item.source || '');
      if (vData && vData.fileUrl) {
        item.incompatible = false;
        item.incompatReason = '';
        item.fileName = vData.fileName;
        item.fileUrl = vData.fileUrl;
        item.fileSize = vData.fileSize;
        item.hashes = vData.hashes;
        item.requiredDeps = vData.requiredDeps;
      } else {
        item.incompatible = true;
        item.incompatReason = pType === 'mod'
          ? `Нет версии под ${loader.toUpperCase()} ${version}`
          : `Нет версии под Minecraft ${version}`;
        item.fileUrl = '';
        item.hashes = {};
        incompatibleCount++;
      }
    }

    if (els.apiStatus) {
      els.apiStatus.textContent = isCurseForgeActive() ? 'CurseForge OK' : 'Modrinth OK';
      els.apiStatus.style.color = '#34d399';
    }

    saveState();
    updatePackUI();

    if (!silent && incompatibleCount > 0) {
      toast(`[!] Несовместимых элементов под ${loader.toUpperCase()} ${version}: ${incompatibleCount}`);
    }
  }

  async function addModWithDependencies(modObj, isDependency = false, depKind = 'LIB') {
    const id = modObj.project_id || modObj.id || modObj.slug;
    const projectType = modObj.project_type || currentProjectType || 'mod';
    const source = modObj.source || (String(id).startsWith('cf-') ? 'curseforge' : 'modrinth');
    const version = els.version?.value || '1.21.1';
    const loader = els.loader?.value || 'neoforge';

    if (selectedMap.has(id)) {
      if (!isDependency) toast(`[!] Уже в сборке: ${modObj.title}`);
      return false;
    }

    const vData = await resolveVersionData(id, version, loader, projectType, source);

    if (isDependency && !vData) {
      const info = await resolveProjectInfo(id);
      const depTitle = info?.title || id;
      missingDepsMap.set(id, {
        depId: id,
        depTitle,
        incompatible: true,
        version
      });
      return false;
    }

    const defaultExt = projectType === 'mod' ? '.jar' : '.zip';
    const item = {
      id,
      slug: modObj.slug || id,
      title: modObj.title || id,
      source,
      projectType,
      targetFolder: TYPE_META[projectType]?.folder || 'mods',
      categories: modObj.categories || [],
      isLib: isDependency,
      depKind: isDependency ? depKind : '',
      incompatible: !vData,
      incompatReason: !vData ? `Нет релиза под ${version}` : '',
      fileName: vData?.fileName || `${modObj.slug || id}${defaultExt}`,
      fileUrl: vData?.fileUrl || '',
      fileSize: vData?.fileSize || 350000,
      hashes: vData?.hashes || {},
      requiredDeps: vData?.requiredDeps || []
    };

    selectedMap.set(id, item);
    missingDepsMap.delete(id);

    if (!isDependency) {
      toast(`[+] Добавлен: ${item.title}`);
    } else {
      toast(`[+] Зависимость (${depKind}): ${item.title}`);
    }

    if (source === 'modrinth' && projectType === 'mod' && vData?.requiredDeps?.length) {
      const wrongLoaderIds = (loader === 'neoforge' || loader === 'forge')
        ? ['P7dR8mSH', 'fabric-api', 'qvIfYCYJ', 'qsl']
        : [];

      for (const depId of vData.requiredDeps) {
        if (wrongLoaderIds.includes(depId)) continue;
        if (selectedMap.has(depId)) continue;
        const info = await resolveProjectInfo(depId);
        if (info) {
          const kind = info.isLib ? 'LIB' : 'REQ';
          await addModWithDependencies({
            project_id: depId,
            slug: info.slug,
            title: info.title,
            source: 'modrinth',
            project_type: 'mod',
            categories: info.categories
          }, true, kind);
        }
      }
    }

    saveState();
    updatePackUI();
    return true;
  }

  function hasItemInPack(idOrSlug) {
    const q = String(idOrSlug || '').toLowerCase();
    for (const [k, v] of selectedMap.entries()) {
      if (k.toLowerCase() === q || (v.slug && v.slug.toLowerCase() === q) || (v.title && v.title.toLowerCase() === q)) {
        return true;
      }
    }
    return false;
  }

  function checkAllDependencies() {
    const warnings = [];
    const loader = els.loader?.value || 'neoforge';
    const version = els.version?.value || '1.21.1';

    selectedMap.forEach((mod) => {
      if (mod.incompatible) {
        warnings.push({
          type: 'critical',
          fixAction: 'remove_incompat',
          targetId: mod.id,
          text: `[!] MISMATCH: «${mod.title}» не поддерживает ${mod.projectType === 'mod' ? loader.toUpperCase() + ' ' : ''}${version}`
        });
      }
    });

    const modTitles = Array.from(selectedMap.values())
      .filter(m => (m.projectType || 'mod') === 'mod')
      .map(m => m.title.toLowerCase());
    const hasSodium = modTitles.some(t => t.includes('sodium') && !t.includes('extra'));
    const hasEmbeddium = modTitles.some(t => t.includes('embeddium'));

    if (hasSodium && hasEmbeddium) {
      warnings.push({
        type: 'critical',
        fixAction: 'fix_render',
        text: '[!] COLLISION: Конфликт рендера (Sodium + Embeddium)'
      });
    }

    selectedMap.forEach((mod) => {
      if ((mod.projectType || 'mod') !== 'mod') return;
      (mod.requiredDeps || []).forEach(depId => {
        if (selectedMap.has(depId)) return;
        if ((loader === 'neoforge' || loader === 'forge') && (depId === 'P7dR8mSH' || depId === 'fabric-api')) return;

        const missInfo = missingDepsMap.get(depId);
        const cached = depNamesCache.get(depId);
        const depTitle = missInfo?.depTitle || cached?.title || depId;

        if (missInfo?.incompatible) {
          warnings.push({
            type: 'critical',
            text: `[!] INCOMPATIBLE_MOD: Для «${mod.title}» нет версии «${depTitle}» под ${missInfo.version}`
          });
        } else {
          warnings.push({
            type: 'warn',
            fixAction: 'install_dep',
            depId,
            depTitle,
            text: `[!] MISSING_DEPENDENCY: Моду «${mod.title}» не хватает зависимости «${depTitle}»`
          });
        }
      });
    });

    return warnings;
  }

  async function autoFixPrimaryWarning(warning) {
    if (!warning || !warning.fixAction) return;
    const loader = els.loader?.value || 'neoforge';

    if (warning.fixAction === 'fix_render') {
      const dropKeyword = (loader === 'fabric' || loader === 'quilt') ? 'embeddium' : 'sodium';
      for (const [id, m] of selectedMap.entries()) {
        if (m.title.toLowerCase().includes(dropKeyword) && !m.title.toLowerCase().includes('extra')) {
          selectedMap.delete(id);
          toast(`[-] Конфликт рендера устранен: удален ${m.title}`);
        }
      }
      saveState();
      updatePackUI();
      renderList(loadedHitsCache);
    } else if (warning.fixAction === 'remove_incompat') {
      let removed = 0;
      for (const [id, m] of selectedMap.entries()) {
        if (m.incompatible) {
          selectedMap.delete(id);
          removed++;
        }
      }
      saveState();
      updatePackUI();
      renderList(loadedHitsCache);
      toast(`[-] Удалено несовместимых элементов: ${removed}`);
    } else if (warning.fixAction === 'install_dep' && warning.depId) {
      const info = await resolveProjectInfo(warning.depId);
      await addModWithDependencies({
        project_id: warning.depId,
        slug: info?.slug || warning.depId,
        title: info?.title || warning.depTitle || warning.depId,
        project_type: 'mod',
        categories: info?.categories || []
      }, true, info?.isLib ? 'LIB' : 'REQ');
      renderList(loadedHitsCache);
    }
  }

  async function fetchMods(reset = true) {
    const version = els.version?.value || '1.21.1';
    const loader = els.loader?.value || 'neoforge';
    const sort = els.sort?.value || 'relevance';
    const query = els.search?.value.trim() || '';
    const useCF = isCurseForgeActive();

    if (reset) {
      currentOffset = 0;
      loadedHitsCache = [];
      if (els.list) {
        els.list.innerHTML = `<div class="loading-state">Сканирование узлов ${useCF ? 'CurseForge' : 'Modrinth'}...</div>`;
      }
    }

    if (els.loaderMetric) els.loaderMetric.textContent = loader.toUpperCase();

    if (useCF && window.RunicCurseForge?.search) {
      try {
        const cfRes = await window.RunicCurseForge.search({
          projectType: currentProjectType,
          version,
          loader,
          category: currentCategory,
          query,
          sort,
          offset: currentOffset,
          limit: PAGE_SIZE
        });
        if (els.apiStatus) {
          els.apiStatus.textContent = 'CurseForge OK';
          els.apiStatus.style.color = '#fb923c';
        }
        totalHitsCount = cfRes.total_hits || 0;
        const newHits = cfRes.hits || [];
        loadedHitsCache = reset ? newHits : loadedHitsCache.concat(newHits);
        currentOffset = loadedHitsCache.length;
        renderList(loadedHitsCache);
      } catch (err) {
        if (els.apiStatus) {
          els.apiStatus.textContent = 'CF Key Needed';
          els.apiStatus.style.color = '#f87171';
        }
        const isMissingKey = String(err?.message || '').includes('CF_API_KEY_MISSING');
        if (els.list) {
          els.list.innerHTML = `<div class="loading-state" style="color:#fca5a5;">
            ${isMissingKey
              ? '[!] Переменная <b>CF_API_KEY</b> не задана в настройках Netlify (Environment variables).<br><span class="dim-text">Переключись на 🟢 Modrinth выше или добавь ключ API в Netlify.</span>'
              : '[!] Не удалось подключиться к прокси CurseForge (/api/cf). Проверь деплой на Netlify.'}
          </div>`;
        }
      }
      return;
    }

    const facets = [
      [`project_type:${currentProjectType}`],
      [`versions:${version}`]
    ];
    if (currentProjectType === 'mod') {
      facets.push([`categories:${loader}`]);
    }
    if (currentCategory) facets.push([`categories:${currentCategory}`]);

    const params = new URLSearchParams({
      limit: String(PAGE_SIZE),
      offset: String(currentOffset),
      index: sort,
      facets: JSON.stringify(facets)
    });
    if (query) params.set('query', query);

    try {
      const res = await fetch(`${API_BASE}/search?${params.toString()}`);
      if (!res.ok) throw new Error('API Error');
      const data = await res.json();
      if (els.apiStatus) {
        els.apiStatus.textContent = 'Modrinth OK';
        els.apiStatus.style.color = '#34d399';
      }
      totalHitsCount = data.total_hits || 0;
      const newHits = (data.hits || []).map(h => ({ ...h, source: 'modrinth', project_type: h.project_type || currentProjectType }));
      loadedHitsCache = reset ? newHits : loadedHitsCache.concat(newHits);
      currentOffset = loadedHitsCache.length;
      renderList(loadedHitsCache);
    } catch {
      if (els.apiStatus) {
        els.apiStatus.textContent = 'Offline Cache';
        els.apiStatus.style.color = '#fbbf24';
      }
      const filtered = FALLBACK_MODS.filter(m => !query || m.title.toLowerCase().includes(query.toLowerCase()));
      totalHitsCount = filtered.length;
      loadedHitsCache = filtered;
      renderList(filtered);
    }
  }

  function renderList(hits) {
    if (!els.list) return;
    if (!hits.length) {
      els.list.innerHTML = '<div class="loading-state">По данному запросу ничего не найдено.</div>';
      return;
    }

    const warnings = checkAllDependencies();
    const hasRenderConflict = warnings.some(w => w.text.includes('COLLISION'));
    const version = els.version?.value || '1.21.1';
    const loader = els.loader?.value || 'neoforge';

    const cardsHtml = hits.map(mod => {
      const id = mod.project_id || mod.slug;
      const pType = mod.project_type || currentProjectType || 'mod';
      const isCF = mod.source === 'curseforge' || String(id).startsWith('cf-');
      const added = selectedMap.has(id);
      const tLow = (mod.title || '').toLowerCase();
      const isConflictItem = added && pType === 'mod' && hasRenderConflict && (tLow.includes('sodium') || tLow.includes('embeddium'));
      const cleanIcon = safeUrl(mod.icon_url);
      const urlSegment = pType === 'resourcepack' ? 'resourcepack' : pType === 'shader' ? 'shader' : pType === 'datapack' ? 'datapack' : pType === 'modpack' ? 'modpack' : 'mod';
      const modPageUrl = safeUrl(mod.pageUrl || `https://modrinth.com/${urlSegment}/${mod.slug || id}`);

      const typeBadgeHtml = pType === 'shader'
        ? '<span style="font-size:10px;padding:1px 6px;border-radius:5px;background:rgba(236,72,153,0.18);color:#f472b6;border:1px solid rgba(236,72,153,0.4);">SHADER</span>'
        : pType === 'resourcepack'
          ? '<span style="font-size:10px;padding:1px 6px;border-radius:5px;background:rgba(16,185,129,0.18);color:#6ee7b7;border:1px solid rgba(16,185,129,0.4);">PACK</span>'
          : pType === 'datapack'
            ? '<span style="font-size:10px;padding:1px 6px;border-radius:5px;background:rgba(245,158,11,0.18);color:#fcd34d;border:1px solid rgba(245,158,11,0.4);">DATA</span>'
            : pType === 'modpack'
              ? '<span style="font-size:10px;padding:1px 6px;border-radius:5px;background:rgba(168,85,247,0.22);color:#d8b4fe;border:1px solid rgba(168,85,247,0.45);">MODPACK</span>'
              : '';

      const srcBadgeHtml = isCF
        ? '<span style="font-size:9.5px;padding:1px 5px;border-radius:5px;background:rgba(249,115,22,0.18);color:#fdba74;border:1px solid rgba(249,115,22,0.4);">CF</span>'
        : '';

      const iconHtml = cleanIcon
        ? `<img class="mod-icon" src="${cleanIcon}" alt="" loading="lazy" />`
        : `<div class="mod-icon" style="display:grid;place-items:center;font-weight:800;color:#fff;">${esc((mod.title || 'MD').slice(0, 2).toUpperCase())}</div>`;

      const actionAreaHtml = pType === 'modpack'
        ? `<div style="display:flex;gap:6px;flex-shrink:0;flex-wrap:wrap;justify-content:flex-end;">
             ${!isCF ? `<button class="btn btn-glass btn-sm" data-mp-download="${esc(id)}" title="Скачать оригинальный .mrpack">⬇ .mrpack</button>` : ''}
             <button class="btn btn-primary btn-sm" data-mp-unpack="${esc(id)}" title="Распаковать состав сборки в новый профиль">📦 В профиль</button>
           </div>`
        : `<button class="btn btn-sm ${added ? 'btn-added' : 'btn-primary'}" data-toggle-id="${esc(id)}">
             ${added ? '✓ В сборке' : '+ Добавить'}
           </button>`;

      return `
        <div class="mod-card" style="${isConflictItem ? 'border-color:#ef4444; box-shadow:0 0 18px rgba(239,68,68,0.28);' : ''}">
          <div class="mod-left">
            ${iconHtml}
            <div style="min-width:0;">
              <div class="mod-meta">
                <a href="${modPageUrl}" target="_blank" rel="noopener noreferrer" class="mod-name" style="text-decoration:none;" title="Открыть страницу проекта">${esc(mod.title)} ↗</a>
                ${typeBadgeHtml}
                ${srcBadgeHtml}
                <span class="mod-author">by ${esc(mod.author || 'unknown')}</span>
                <span class="mod-downloads">↓ ${formatDownloads(mod.downloads)}</span>
                ${isConflictItem ? '<span style="font-size:10px;padding:2px 7px;border-radius:6px;background:rgba(239,68,68,0.2);color:#fca5a5;border:1px solid #ef4444;">COLLISION</span>' : ''}
              </div>
              <div class="mod-desc">${esc(mod.description || 'Описание отсутствует')}</div>
            </div>
          </div>
          ${actionAreaHtml}
        </div>
      `;
    }).join('');

    const hasMore = hits.length < totalHitsCount;
    const loadMoreHtml = hasMore
      ? `<div style="display:flex;justify-content:center;padding-top:8px;">
           <button id="loadMoreModsBtn" class="btn btn-glass btn-sm" style="width:100%;">⬇ Загрузить ещё (${hits.length} из ${totalHitsCount})</button>
         </div>`
      : '';

    els.list.innerHTML = cardsHtml + loadMoreHtml;

    els.list.querySelectorAll('[data-toggle-id]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.toggleId;
        const mod = hits.find(h => (h.project_id || h.slug) === id);
        if (!mod) return;
        if (selectedMap.has(id)) {
          selectedMap.delete(id);
          saveState();
          toast(`[-] Удалён: ${mod.title}`);
          renderList(hits);
          updatePackUI();
        } else {
          btn.disabled = true;
          btn.textContent = '...';
          await addModWithDependencies({ ...mod, project_type: mod.project_type || currentProjectType }, false);
          renderList(hits);
        }
      });
    });

    els.list.querySelectorAll('[data-mp-download]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.mpDownload;
        const mod = hits.find(h => (h.project_id || h.slug) === id);
        if (!mod || !window.RunicModpackImporter) return;
        btn.disabled = true;
        const prev = btn.textContent;
        btn.textContent = '⏳...';
        try {
          await window.RunicModpackImporter.downloadMrpackDirect(id, mod.title, version, loader, toast);
        } finally {
          btn.disabled = false;
          btn.textContent = prev;
        }
      });
    });

    els.list.querySelectorAll('[data-mp-unpack]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.mpUnpack;
        const mod = hits.find(h => (h.project_id || h.slug) === id);
        if (!mod) return;
        if (mod.source === 'curseforge' || String(id).startsWith('cf-')) {
          toast('[!] Распаковка в профиль пока поддерживается только для сборок Modrinth (.mrpack)');
          return;
        }
        if (!window.RunicModpackImporter) {
          toast('[!] Модуль modpack-importer.js не подключён');
          return;
        }
        btn.disabled = true;
        const prev = btn.textContent;
        btn.textContent = '⏳ Распаковка...';
        try {
          const imported = await window.RunicModpackImporter.unpackMrpackIntoProfile(id, mod.title, version, loader, toast);
          if (imported && imported.items && imported.items.length) {
            createProfileWithItems(imported.packName || mod.title, imported.version, imported.loader, imported.items);
          }
        } finally {
          btn.disabled = false;
          btn.textContent = prev;
        }
      });
    });

    const loadMoreBtn = document.getElementById('loadMoreModsBtn');
    if (loadMoreBtn) {
      loadMoreBtn.addEventListener('click', async () => {
        loadMoreBtn.disabled = true;
        loadMoreBtn.textContent = 'Загрузка следующих...';
        await fetchMods(false);
      });
    }
  }

  function updatePackUI() {
    const count = selectedMap.size;
    let totalBytes = 0;
    let modCount = 0;
    let shaderCount = 0;

    selectedMap.forEach(m => {
      totalBytes += (m.fileSize || 350000);
      const pt = m.projectType || 'mod';
      if (pt === 'mod') modCount++;
      if (pt === 'shader') shaderCount++;
    });

    const filesMb = (totalBytes / (1024 * 1024)).toFixed(1);
    const totalRamMb = 1600 + Math.round(totalBytes / (1024 * 1024) * 14) + modCount * 65 + shaderCount * 220;
    const gb = (totalRamMb / 1024).toFixed(1);
    const density = Math.min(100, Math.round(((modCount + shaderCount * 1.5) / 15) * 100));
    const warnings = checkAllDependencies();
    const hasRenderConflict = warnings.some(w => w.text.includes('COLLISION'));

    if (els.ram) els.ram.textContent = `~${gb} ГБ`;
    if (els.count) els.count.textContent = count;
    if (els.packBadge) els.packBadge.textContent = `${count} эл. • ${filesMb} МБ`;
    if (els.densityText) els.densityText.textContent = `${density}%`;

    if (els.densityFill) {
      els.densityFill.style.width = `${Math.max(10, density)}%`;
      if (density > 75) {
        els.densityFill.style.background = 'linear-gradient(90deg, #f59e0b, #ef4444)';
      } else if (density > 40) {
        els.densityFill.style.background = 'linear-gradient(90deg, #8b5cf6, #ec4899)';
      } else {
        els.densityFill.style.background = 'linear-gradient(90deg, #06b6d4, #8b5cf6)';
      }
    }

    if (els.collisionAlert) {
      if (warnings.length) {
        const w = warnings[0];
        const isCrit = w.type === 'critical';
        els.collisionAlert.style.display = 'block';
        els.collisionAlert.style.background = isCrit ? 'rgba(239,68,68,0.18)' : 'rgba(245,158,11,0.16)';
        els.collisionAlert.style.borderColor = isCrit ? '#ef4444' : '#f59e0b';
        els.collisionAlert.style.color = isCrit ? '#fca5a5' : '#fcd34d';
        els.collisionAlert.innerHTML = `
          <div>${esc(w.text)}</div>
          ${w.fixAction ? `<button id="autoFixConflictBtn" class="btn btn-sm" style="margin-top:6px;width:100%;background:rgba(255,255,255,0.12);border:1px solid rgba(255,255,255,0.22);color:#fff;font-size:11px;padding:5px 8px;">🛠 Авто-исправить конфликт</button>` : ''}
        `;
        document.getElementById('autoFixConflictBtn')?.addEventListener('click', () => autoFixPrimaryWarning(w));
      } else {
        els.collisionAlert.style.display = 'none';
        els.collisionAlert.innerHTML = '';
      }
    }

    if (els.chips) {
      if (!count) {
        els.chips.innerHTML = '<span class="dim-text">Пока пусто — добавь моды, шейдеры или паки слева</span>';
      } else {
        els.chips.innerHTML = Array.from(selectedMap.values()).map(m => {
          const pt = m.projectType || 'mod';
          const isBad = m.incompatible || (pt === 'mod' && hasRenderConflict && (m.title.toLowerCase().includes('sodium') || m.title.toLowerCase().includes('embeddium')));
          let badge = '';
          if (m.incompatible) {
            badge = '<span style="font-size:9px;padding:1px 5px;border-radius:4px;background:rgba(239,68,68,0.3);color:#fecaca;margin-right:4px;">ERR</span>';
          } else if (pt === 'shader') {
            badge = '<span style="font-size:9px;padding:1px 5px;border-radius:4px;background:rgba(236,72,153,0.25);color:#f9a8d4;margin-right:4px;">SHD</span>';
          } else if (pt === 'resourcepack') {
            badge = '<span style="font-size:9px;padding:1px 5px;border-radius:4px;background:rgba(16,185,129,0.25);color:#6ee7b7;margin-right:4px;">RP</span>';
          } else if (pt === 'datapack') {
            badge = '<span style="font-size:9px;padding:1px 5px;border-radius:4px;background:rgba(245,158,11,0.25);color:#fde68a;margin-right:4px;">DP</span>';
          } else if (m.isLib) {
            if (m.depKind === 'REQ') {
              badge = '<span style="font-size:9px;padding:1px 5px;border-radius:4px;background:rgba(168,85,247,0.22);color:#d8b4fe;margin-right:4px;">REQ</span>';
            } else {
              badge = '<span style="font-size:9px;padding:1px 5px;border-radius:4px;background:rgba(56,189,248,0.2);color:#7dd3fc;margin-right:4px;">LIB</span>';
            }
          }
          return `
            <span class="mod-chip" title="${esc(m.incompatReason || m.targetFolder || '')}" style="${isBad ? 'border-color:#ef4444;background:rgba(239,68,68,0.16);color:#fecaca;' : ''}">
              ${badge}${esc(m.title)}
              <button data-remove-id="${esc(m.id)}">×</button>
            </span>
          `;
        }).join('');

        els.chips.querySelectorAll('[data-remove-id]').forEach(btn => {
          btn.addEventListener('click', () => {
            const remId = btn.dataset.removeId;
            const remMod = selectedMap.get(remId);
            selectedMap.delete(remId);
            saveState();
            updatePackUI();
            renderList(loadedHitsCache);
            const postWarnings = checkAllDependencies();
            if (postWarnings.length && remMod) {
              toast(`[!] Внимание: «${remMod.title}» нужен другим модам!`);
            }
          });
        });
      }
    }

    updateSpectrum();
  }

  function initSpectrumDOM() {
    if (!els.spectrumBox || els.spectrumBox.dataset.ready) return;
    els.spectrumBox.dataset.ready = '1';
    const rows = [
      { key: 'render', label: 'Рендер / FPS', color: '#06b6d4' },
      { key: 'tech',   label: 'Механизмы',    color: '#f59e0b' },
      { key: 'magic',  label: 'Эфир / Магия', color: '#a855f7' },
      { key: 'world',  label: 'Генерация мира', color: '#10b981' }
    ];
    els.spectrumBox.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <span class="telemetry-title">Спектр нагрузки ядра</span>
        <span class="mono" id="spectrumArchetype" style="font-size:11px;color:#c084fc;">IDLE_KERNEL</span>
      </div>
      ${rows.map(r => `
        <div style="margin-bottom:9px;">
          <div style="display:flex;justify-content:space-between;font-size:11px;color:#949db8;margin-bottom:4px;">
            <span>${r.label}</span>
            <span class="mono" id="specVal-${r.key}">10%</span>
          </div>
          <div style="height:6px;background:rgba(255,255,255,0.07);border-radius:99px;overflow:hidden;">
            <div id="specBar-${r.key}" style="height:100%;width:10%;background:${r.color};border-radius:99px;transition:width 0.55s cubic-bezier(0.22,1,0.36,1), background-color 0.4s ease;"></div>
          </div>
        </div>
      `).join('')}
    `;
  }

  function updateSpectrum() {
    initSpectrumDOM();
    let renderPts = 10, techPts = 10, magicPts = 10, worldPts = 10;

    selectedMap.forEach(m => {
      const cats = (m.categories || []).join(' ').toLowerCase();
      const pt = m.projectType || 'mod';
      if (pt === 'shader' || pt === 'resourcepack') renderPts = Math.min(100, renderPts + 22);
      if (pt === 'datapack') worldPts = Math.min(100, worldPts + 22);
      if (cats.includes('optimization')) renderPts = Math.min(100, renderPts + 25);
      if (cats.includes('technology')) techPts = Math.min(100, techPts + 28);
      if (cats.includes('magic')) magicPts = Math.min(100, magicPts + 28);
      if (cats.includes('adventure') || cats.includes('worldgen')) worldPts = Math.min(100, worldPts + 28);
      if (!cats && pt === 'mod') { renderPts = Math.min(100, renderPts + 12); worldPts = Math.min(100, worldPts + 12); }
    });

    const maxVal = Math.max(renderPts, techPts, magicPts, worldPts);
    let archetype = 'IDLE_KERNEL';
    let themeKey = 'idle';

    if (selectedMap.size > 0) {
      if (maxVal === renderPts) { archetype = 'OVERCLOCK // FPS_CORE'; themeKey = 'fps'; }
      else if (maxVal === techPts) { archetype = 'SECTOR // TECH_ENGINE'; themeKey = 'tech'; }
      else if (maxVal === magicPts) { archetype = 'RUNIC // ARCANE_FLOW'; themeKey = 'magic'; }
      else { archetype = 'WORLD // EXPLORATION'; themeKey = 'world'; }
    }

    document.body.dataset.archetype = themeKey;

    const archEl = document.getElementById('spectrumArchetype');
    if (archEl) archEl.textContent = archetype;

    const baseColors = {
      render: { bg: '#06b6d4', shadow: 'rgba(6, 182, 212, 0.5)' },
      tech:   { bg: '#f59e0b', shadow: 'rgba(245, 158, 11, 0.5)' },
      magic:  { bg: '#a855f7', shadow: 'rgba(168, 85, 247, 0.5)' },
      world:  { bg: '#10b981', shadow: 'rgba(16, 185, 129, 0.5)' }
    };

    const values = { render: renderPts, tech: techPts, magic: magicPts, world: worldPts };
    Object.keys(values).forEach(key => {
      const val = values[key];
      const bar = document.getElementById('specBar-' + key);
      const txt = document.getElementById('specVal-' + key);
      if (txt) txt.textContent = val + '%';
      if (bar) {
        bar.style.width = val + '%';
        if (val >= 85) {
          bar.style.background = '#ef4444';
          bar.style.boxShadow = '0 0 12px rgba(239, 68, 68, 0.75)';
        } else {
          bar.style.background = baseColors[key].bg;
          bar.style.boxShadow = '0 0 10px ' + baseColors[key].shadow;
        }
      }
    });
  }

  els.version?.addEventListener('change', async () => {
    saveState();
    await revalidateSelectedMods(false);
    fetchMods(true);
  });

  els.loader?.addEventListener('change', async () => {
    saveState();
    await revalidateSelectedMods(false);
    fetchMods(true);
  });

  els.sort?.addEventListener('change', () => fetchMods(true));

  els.search?.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => fetchMods(true), 350);
  });

  els.typeTabs?.addEventListener('click', (e) => {
    const btn = e.target.closest('.tab-btn');
    if (!btn) return;
    els.typeTabs.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentProjectType = btn.dataset.ptype || 'mod';
    renderCategoryTabsForType(currentProjectType);
    fetchMods(true);
  });

  els.tabs?.addEventListener('click', (e) => {
    const btn = e.target.closest('.tab-btn');
    if (!btn) return;
    els.tabs.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentCategory = btn.dataset.cat || '';
    fetchMods(true);
  });

  els.presetBtn?.addEventListener('click', async () => {
    const loader = els.loader?.value || 'neoforge';
    els.presetBtn.disabled = true;
    const renderMod = (loader === 'fabric' || loader === 'quilt')
      ? { project_id: 'sodium', slug: 'sodium', title: 'Sodium', project_type: 'mod', categories: ['optimization'] }
      : { project_id: 'embeddium', slug: 'embeddium', title: 'Embeddium', project_type: 'mod', categories: ['optimization'] };

    const presetQueue = [
      renderMod,
      { project_id: 'ferrite-core', slug: 'ferrite-core', title: 'FerriteCore', project_type: 'mod', categories: ['optimization'] },
      { project_id: 'jei', slug: 'jei', title: 'Just Enough Items (JEI)', project_type: 'mod', categories: ['utility'] }
    ];

    let addedCount = 0;
    const alreadyHad = [];

    for (const m of presetQueue) {
      if (hasItemInPack(m.project_id) || hasItemInPack(m.title)) {
        alreadyHad.push(m.title);
      } else {
        const ok = await addModWithDependencies(m, false);
        if (ok) addedCount++;
      }
    }

    if (addedCount > 0 && alreadyHad.length > 0) {
      toast(`⚡ Добавлено: ${addedCount}. Уже были: ${alreadyHad.join(', ')}`);
    } else if (addedCount === 0 && alreadyHad.length > 0) {
      toast('[!] Все моды базы FPS + QoL уже есть в сборке');
    }

    els.presetBtn.disabled = false;
    fetchMods(true);
  });

  els.clearBtn?.addEventListener('click', () => {
    selectedMap.clear();
    missingDepsMap.clear();
    saveState();
    toast('Сборка очищена');
    updatePackUI();
    renderList(loadedHitsCache);
  });

  window.RunicCurseForge?.onSourceChange?.(() => {
    fetchMods(true);
  });

  window.RunicGetPackItems = () => Array.from(selectedMap.values());
  window.RunicHasMod = hasItemInPack;

  window.RunicInjectMod = async (id, title, category = 'optimization', projectType = 'mod') => {
    if (hasItemInPack(id) || hasItemInPack(title)) {
      toast(`[!] «${title}» уже есть в сборке`);
      return;
    }
    await addModWithDependencies({ project_id: id, slug: id, title, project_type: projectType, categories: [category] }, false);
    renderList(loadedHitsCache);
  };

  initProfileBar();
  loadProfiles();
  renderCategoryTabsForType('mod');
  fetchMods(true);
})();
