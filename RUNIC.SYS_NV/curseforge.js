// RUNIC.SYS — CurseForge API v1 Client Bridge (via Netlify Function /api/cf)
window.RunicCurseForge = (() => {
  const PROXY_URL = '/api/cf';
  const MINECRAFT_GAME_ID = 432;

  const CLASS_IDS = {
    mod: 6,
    shader: 6552,
    resourcepack: 12,
    datapack: 6945,
    modpack: 4471
  };

  const LOADER_TYPES = {
    forge: 1,
    fabric: 4,
    quilt: 5,
    neoforge: 6
  };

  const SORT_FIELDS = {
    relevance: 1,
    downloads: 6,
    updated: 3
  };

  const CATEGORY_IDS = {
    optimization: 406,
    technology: 412,
    magic: 419,
    adventure: 422,
    utility: 5191,
    worldgen: 406
  };

  let activeSource = 'modrinth'; // 'modrinth' | 'curseforge'
  const listeners = new Set();

  function getSource() {
    return activeSource;
  }

  function setSource(src) {
    const next = src === 'curseforge' ? 'curseforge' : 'modrinth';
    if (activeSource === next) return;
    activeSource = next;
    updateSwitchUI();
    listeners.forEach((fn) => {
      try { fn(activeSource); } catch {}
    });
  }

  function onSourceChange(fn) {
    if (typeof fn === 'function') listeners.add(fn);
  }

  function updateSwitchUI() {
    const mrBtn = document.getElementById('srcModrinthBtn');
    const cfBtn = document.getElementById('srcCurseForgeBtn');
    const isCF = activeSource === 'curseforge';

    if (mrBtn) {
      mrBtn.style.background = !isCF ? 'rgba(16, 185, 129, 0.22)' : 'transparent';
      mrBtn.style.color = !isCF ? '#6ee7b7' : '#64748b';
      mrBtn.style.borderColor = !isCF ? 'rgba(16, 185, 129, 0.48)' : 'transparent';
    }
    if (cfBtn) {
      cfBtn.style.background = isCF ? 'rgba(249, 115, 22, 0.24)' : 'transparent';
      cfBtn.style.color = isCF ? '#fdba74' : '#64748b';
      cfBtn.style.borderColor = isCF ? 'rgba(249, 115, 22, 0.52)' : 'transparent';
    }
  }

  function injectSourceSwitcher() {
    const typeTabs = document.getElementById('projectTypeTabs');
    if (!typeTabs || document.getElementById('sourceSwitchBar')) return;

    const bar = document.createElement('div');
    bar.id = 'sourceSwitchBar';
    bar.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;flex-wrap:wrap;';
    bar.innerHTML = `
      <span class="mono" style="font-size:10.5px;color:#949db8;letter-spacing:0.05em;">ИСТОЧНИК КАТАЛОГА</span>
      <div style="display:inline-flex;gap:4px;padding:3px;border-radius:10px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08);">
        <button id="srcModrinthBtn" class="mono" style="padding:5px 11px;border-radius:7px;border:1px solid transparent;font-size:11px;font-weight:700;cursor:pointer;transition:all 0.25s ease;">🟢 Modrinth</button>
        <button id="srcCurseForgeBtn" class="mono" style="padding:5px 11px;border-radius:7px;border:1px solid transparent;font-size:11px;font-weight:700;cursor:pointer;transition:all 0.25s ease;">🔥 CurseForge</button>
      </div>
    `;

    typeTabs.parentElement.insertBefore(bar, typeTabs);
    document.getElementById('srcModrinthBtn')?.addEventListener('click', () => setSource('modrinth'));
    document.getElementById('srcCurseForgeBtn')?.addEventListener('click', () => setSource('curseforge'));
    updateSwitchUI();
  }

  function mapCfModToHit(m, projectType) {
    const id = `cf-${m.id}`;
    const author = (m.authors && m.authors[0]?.name) || 'CurseForge';
    const categories = (m.categories || []).map((c) => (c.slug || c.name || '').toLowerCase());
    const pageUrl = m.links?.websiteUrl || `https://www.curseforge.com/minecraft/mc-mods/${m.slug}`;

    return {
      project_id: id,
      cfId: m.id,
      slug: m.slug || id,
      title: m.name || id,
      author,
      downloads: m.downloadCount || 0,
      project_type: projectType,
      source: 'curseforge',
      pageUrl,
      categories,
      description: m.summary || 'Описание отсутствует',
      icon_url: m.logo?.thumbnailUrl || m.logo?.url || ''
    };
  }

  async function search({ projectType = 'mod', version = '1.21.1', loader = 'neoforge', category = '', query = '', sort = 'relevance', offset = 0, limit = 15 }) {
    const params = new URLSearchParams({
      endpoint: '/mods/search',
      gameId: String(MINECRAFT_GAME_ID),
      classId: String(CLASS_IDS[projectType] || CLASS_IDS.mod),
      gameVersion: version,
      sortField: String(SORT_FIELDS[sort] || 1),
      sortOrder: 'desc',
      index: String(offset),
      pageSize: String(limit)
    });

    if (projectType === 'mod' && LOADER_TYPES[loader]) {
      params.set('modLoaderType', String(LOADER_TYPES[loader]));
    }
    if (category && CATEGORY_IDS[category]) {
      params.set('categoryId', String(CATEGORY_IDS[category]));
    }
    if (query) {
      params.set('searchFilter', query);
    }

    const res = await fetch(`${PROXY_URL}?${params.toString()}`);
    if (!res.ok) {
      let errCode = `HTTP_${res.status}`;
      try {
        const errData = await res.json();
        if (errData.error) errCode = errData.error;
      } catch {}
      throw new Error(errCode);
    }

    const json = await res.json();
    const list = Array.isArray(json.data) ? json.data : [];
    const total = json.pagination?.totalCount ?? list.length;

    return {
      hits: list.map((m) => mapCfModToHit(m, projectType)),
      total_hits: total
    };
  }

  async function resolveVersionData(cfNumericId, version, loader, projectType = 'mod') {
    try {
      const params = new URLSearchParams({
        endpoint: `/mods/${cfNumericId}/files`,
        gameVersion: version,
        pageSize: '10'
      });
      if (projectType === 'mod' && LOADER_TYPES[loader]) {
        params.set('modLoaderType', String(LOADER_TYPES[loader]));
      }

      const res = await fetch(`${PROXY_URL}?${params.toString()}`);
      if (!res.ok) return null;
      const json = await res.json();
      const files = Array.isArray(json.data) ? json.data : [];
      if (!files.length) return null;

      const latest = files[0];
      const sha1Obj = (latest.hashes || []).find((h) => h.algo === 1);
      const defaultExt = projectType === 'mod' ? '.jar' : '.zip';

      return {
        versionId: String(latest.id),
        fileName: latest.fileName || `cf-${cfNumericId}${defaultExt}`,
        fileUrl: latest.downloadUrl || '',
        fileSize: latest.fileLength || 350000,
        hashes: sha1Obj ? { sha1: sha1Obj.value } : {},
        requiredDeps: []
      };
    } catch {
      return null;
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectSourceSwitcher);
  } else {
    injectSourceSwitcher();
  }

  return {
    getSource,
    setSource,
    onSourceChange,
    search,
    resolveVersionData
  };
})();
