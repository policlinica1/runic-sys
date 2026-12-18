/**
 * RUNIC.SYS_NY — Module: drop-importer.js (Ледяной Сканер локальных .mrpack и .jar файлов)
 * - Глобальный Drag & Drop оверлей [❄] DROP_ARCHIVE_TO_CRYSTALLIZE
 * - Импорт .mrpack через JSZip + modrinth.index.json (создание нового профиля или добавление в сборку)
 * - Пакетная идентификация .jar файлов по SHA-512 через POST https://api.modrinth.com/v2/version_files
 */
(function () {
  'use strict';

  const API_BASE = 'https://api.modrinth.com/v2';
  const STORAGE_KEY = 'runic_sys_profiles_v1';

  let dragDepth = 0;
  let overlayEl = null;
  let statusTextEl = null;

  function toast(msg, type = 'ok') {
    const box = document.getElementById('toastContainer');
    if (!box) return;
    const t = document.createElement('div');
    t.className = 'toast ' + (type === 'err' ? 'toast-err' : type === 'warn' ? 'toast-warn' : 'toast-ok');
    t.textContent = msg;
    box.appendChild(t);
    setTimeout(() => t.remove(), 3400);
  }

  function injectStyles() {
    if (document.getElementById('runic-drop-importer-styles')) return;
    const style = document.createElement('style');
    style.id = 'runic-drop-importer-styles';
    style.textContent = `
      #runicCryoDropOverlay {
        position: fixed;
        inset: 0;
        z-index: 10050;
        display: none;
        place-items: center;
        background: radial-gradient(circle at center, rgba(8, 28, 48, 0.86) 0%, rgba(2, 6, 16, 0.94) 100%);
        backdrop-filter: blur(8px);
        pointer-events: none;
        animation: cryoDropFadeIn 0.18s ease-out;
      }
      #runicCryoDropOverlay.active {
        display: grid;
      }
      @keyframes cryoDropFadeIn {
        from { opacity: 0; transform: scale(1.015); }
        to { opacity: 1; transform: scale(1); }
      }
      .cryo-drop-frame {
        position: relative;
        width: min(680px, 90vw);
        padding: 42px 28px;
        border-radius: 20px;
        border: 2px dashed rgba(125, 211, 252, 0.85);
        background: linear-gradient(145deg, rgba(14, 116, 144, 0.24), rgba(15, 23, 42, 0.78));
        box-shadow:
          0 0 42px rgba(56, 189, 248, 0.38),
          inset 0 0 32px rgba(165, 243, 252, 0.22);
        text-align: center;
      }
      .cryo-drop-corner {
        position: absolute;
        width: 18px;
        height: 18px;
        border-color: #e0f2fe;
        border-style: solid;
      }
      .cryo-drop-corner.tl { top: -2px; left: -2px; border-width: 3px 0 0 3px; border-top-left-radius: 12px; }
      .cryo-drop-corner.tr { top: -2px; right: -2px; border-width: 3px 3px 0 0; border-top-right-radius: 12px; }
      .cryo-drop-corner.bl { bottom: -2px; left: -2px; border-width: 0 0 3px 3px; border-bottom-left-radius: 12px; }
      .cryo-drop-corner.br { bottom: -2px; right: -2px; border-width: 0 3px 3px 0; border-bottom-right-radius: 12px; }

      .cryo-drop-icon {
        font-size: 42px;
        margin-bottom: 12px;
        color: #7dd3fc;
        text-shadow: 0 0 20px rgba(56, 189, 248, 0.85);
        animation: cryoPulse 1.8s ease-in-out infinite;
      }
      @keyframes cryoPulse {
        0%, 100% { transform: scale(1); }
        50% { transform: scale(1.1); }
      }
      .cryo-drop-title {
        font-family: 'JetBrains Mono', monospace;
        font-size: 15px;
        font-weight: 700;
        letter-spacing: 0.06em;
        color: #f0f9ff;
        margin-bottom: 8px;
      }
      .cryo-drop-sub {
        font-size: 13px;
        color: #bae6fd;
        line-height: 1.5;
      }
    `;
    document.head.appendChild(style);
  }

  function ensureOverlay() {
    if (overlayEl) return;
    injectStyles();
    overlayEl = document.createElement('div');
    overlayEl.id = 'runicCryoDropOverlay';
    overlayEl.innerHTML = `
      <div class="cryo-drop-frame">
        <span class="cryo-drop-corner tl"></span>
        <span class="cryo-drop-corner tr"></span>
        <span class="cryo-drop-corner bl"></span>
        <span class="cryo-drop-corner br"></span>
        <div class="cryo-drop-icon">❄</div>
        <div class="cryo-drop-title" id="runicCryoDropTitle">[❄] DROP_ARCHIVE_TO_CRYSTALLIZE // ПЕРЕТАЩИТЕ .MRPACK ИЛИ .JAR ФАЙЛЫ</div>
        <div class="cryo-drop-sub">Поддерживается мгновенная распаковка сборок <b>.mrpack</b> и пакетное распознавание модов <b>.jar</b> по SHA-512</div>
      </div>
    `;
    document.body.appendChild(overlayEl);
    statusTextEl = document.getElementById('runicCryoDropTitle');
  }

  function showOverlay(customTitle) {
    ensureOverlay();
    if (statusTextEl && customTitle) {
      statusTextEl.textContent = customTitle;
    } else if (statusTextEl) {
      statusTextEl.textContent = '[❄] DROP_ARCHIVE_TO_CRYSTALLIZE // ПЕРЕТАЩИТЕ .MRPACK ИЛИ .JAR ФАЙЛЫ';
    }
    overlayEl.classList.add('active');
  }

  function hideOverlay() {
    dragDepth = 0;
    if (overlayEl) {
      overlayEl.classList.remove('active');
    }
  }

  function detectTypeFromPath(filePath) {
    const p = String(filePath || '').toLowerCase();
    if (p.startsWith('shaderpacks/')) return { projectType: 'shader', targetFolder: 'shaderpacks' };
    if (p.startsWith('resourcepacks/')) return { projectType: 'resourcepack', targetFolder: 'resourcepacks' };
    if (p.startsWith('datapacks/')) return { projectType: 'datapack', targetFolder: 'datapacks' };
    return { projectType: 'mod', targetFolder: 'mods' };
  }

  function extractProjectIdFromUrl(url) {
    const m = String(url || '').match(/cdn\.modrinth\.com\/data\/([a-zA-Z0-9]+)\//);
    return m ? m[1] : '';
  }

  function createNewProfileInStorage(name, version, loader, items) {
    try {
      let store = { activeId: 'default', profiles: {} };
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.profiles) store = parsed;
      }
      const newId = 'pack_' + Date.now();
      store.activeId = newId;
      store.profiles[newId] = {
        name: String(name || 'Импортированная сборка').slice(0, 44),
        version: version || '1.21.1',
        loader: loader || 'neoforge',
        items: Array.isArray(items) ? items : []
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
      return newId;
    } catch {
      return null;
    }
  }

  async function processMrpackFile(file) {
    if (typeof JSZip === 'undefined') {
      toast('[!] Библиотека JSZip не загружена', 'err');
      return;
    }

    showOverlay(`[❄] CRYSTALLIZING_MRPACK // ЧТЕНИЕ ${file.name.toUpperCase()}...`);
    try {
      const buf = await file.arrayBuffer();
      const zip = await JSZip.loadAsync(buf);
      const indexEntry = zip.file('modrinth.index.json');
      if (!indexEntry) {
        toast('[!] В архиве .mrpack отсутствует modrinth.index.json', 'err');
        return;
      }

      const rawJson = await indexEntry.async('string');
      const indexJson = JSON.parse(rawJson);
      const files = Array.isArray(indexJson.files) ? indexJson.files : [];

      const deps = indexJson.dependencies || {};
      const version = deps.minecraft || document.getElementById('versionSelect')?.value || '1.21.1';
      let loader = document.getElementById('loaderSelect')?.value || 'neoforge';
      if (deps.neoforge) loader = 'neoforge';
      else if (deps['fabric-loader']) loader = 'fabric';
      else if (deps.forge) loader = 'forge';
      else if (deps['quilt-loader']) loader = 'quilt';

      const items = [];
      for (const entry of files) {
        if (entry.env && entry.env.client === 'unsupported') continue;
        const url = Array.isArray(entry.downloads) ? entry.downloads[0] : '';
        const rawPath = entry.path || '';
        const fileName = rawPath.split('/').pop() || 'unknown.jar';
        const { projectType, targetFolder } = detectTypeFromPath(rawPath);
        const extractedId = extractProjectIdFromUrl(url) || fileName.replace(/\.(jar|zip)$/i, '');
        const cleanTitle = fileName
          .replace(/\.(jar|zip)$/i, '')
          .replace(/[-_](fabric|neoforge|forge|quilt|mc)?[-_]?\d+\.\d+.*$/i, '')
          .replace(/[-_]+/g, ' ')
          .trim() || fileName;

        items.push({
          id: extractedId,
          slug: extractedId,
          title: cleanTitle,
          source: 'modrinth',
          projectType,
          targetFolder,
          categories: [],
          isLib: false,
          depKind: '',
          incompatible: false,
          incompatReason: '',
          fileName,
          fileUrl: url,
          fileSize: Number(entry.fileSize) || 350000,
          hashes: entry.hashes || {},
          requiredDeps: []
        });
      }

      const packName = indexJson.name || file.name.replace(/\.mrpack$/i, '');
      const newProfileId = createNewProfileInStorage(packName, version, loader, items);

      if (newProfileId) {
        const profileSelect = document.getElementById('profileSelect');
        if (profileSelect) {
          const opt = document.createElement('option');
          opt.value = newProfileId;
          opt.textContent = `${packName} (${items.length})`;
          profileSelect.appendChild(opt);
          profileSelect.value = newProfileId;
          profileSelect.dispatchEvent(new Event('change'));
          toast(`❄ Импортирована сборка «${packName}» (${items.length} эл. • ${loader.toUpperCase()} ${version})`);
          return;
        }
      }

      // Резервный вариант: инъекция напрямую в активный профиль
      const verSel = document.getElementById('versionSelect');
      const ldrSel = document.getElementById('loaderSelect');
      if (verSel) verSel.value = version;
      if (ldrSel) ldrSel.value = loader;

      if (typeof window.RunicInjectMod === 'function') {
        for (const it of items) {
          await window.RunicInjectMod(it.id, it.title, 'utility', it.projectType);
        }
      }
      toast(`❄ Сборка «${packName}» распакована (${items.length} эл.)`);
    } catch {
      toast('[!] Не удалось прочитать .mrpack архив', 'err');
    }
  }

  async function computeSha512Hex(file) {
    const buffer = await file.arrayBuffer();
    const hashBuffer = await crypto.subtle.digest('SHA-512', buffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  async function processJarFiles(jarFiles) {
    if (!jarFiles.length) return;
    showOverlay(`[❄] HASHING_PAYLOAD // СКАНИРОВАНИЕ ${jarFiles.length} .JAR ФАЙЛОВ...`);

    try {
      const hashToFile = new Map();
      const hashes = [];

      for (const file of jarFiles) {
        const hex = await computeSha512Hex(file);
        hashes.push(hex);
        hashToFile.set(hex, file);
      }

      showOverlay(`[❄] MODRINTH_LOOKUP // ИДЕНТИФИКАЦИЯ ${hashes.length} ХЕШЕЙ SHA-512...`);

      const res = await fetch(`${API_BASE}/version_files`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          hashes,
          algorithm: 'sha512'
        })
      });

      if (!res.ok) {
        throw new Error(`HTTP_${res.status}`);
      }

      const matchedMap = await res.json();
      const matchedEntries = Object.entries(matchedMap || {});

      if (!matchedEntries.length) {
        toast('[!] Ни один из .jar файлов не найден в базе SHA-512 Modrinth', 'warn');
        return;
      }

      const projectIds = Array.from(new Set(matchedEntries.map(([, ver]) => ver.project_id).filter(Boolean)));
      const projectsInfo = new Map();

      if (projectIds.length) {
        try {
          const pRes = await fetch(`${API_BASE}/projects?ids=${encodeURIComponent(JSON.stringify(projectIds))}`);
          if (pRes.ok) {
            const pList = await pRes.json();
            if (Array.isArray(pList)) {
              pList.forEach((p) => projectsInfo.set(p.id, p));
            }
          }
        } catch {}
      }

      let addedCount = 0;
      for (const [, verObj] of matchedEntries) {
        const pid = verObj.project_id;
        if (!pid) continue;
        const pInfo = projectsInfo.get(pid);
        const title = pInfo?.title || verObj.name || pid;
        const cat = (pInfo?.categories && pInfo.categories[0]) || 'utility';
        const pType = pInfo?.project_type || 'mod';

        const already = typeof window.RunicHasMod === 'function' && window.RunicHasMod(pid);
        if (!already && typeof window.RunicInjectMod === 'function') {
          await window.RunicInjectMod(pid, title, cat, pType);
          addedCount++;
        }
      }

      const unmatchedCount = jarFiles.length - matchedEntries.length;
      if (addedCount > 0) {
        toast(`❄ Распознано и добавлено: ${addedCount} из ${jarFiles.length} .jar` + (unmatchedCount > 0 ? ` (не опознано: ${unmatchedCount})` : ''));
      } else {
        toast(`✓ Все опознанные моды (${matchedEntries.length}) уже есть в сборке`);
      }
    } catch {
      toast('[!] Ошибка при пакетной проверке .jar файлов по SHA-512', 'err');
    }
  }

  function hasSupportedFiles(dataTransfer) {
    if (!dataTransfer) return false;
    if (dataTransfer.types && Array.from(dataTransfer.types).includes('Files')) return true;
    return false;
  }

  function initDragAndDrop() {
    window.addEventListener('dragenter', (e) => {
      if (!hasSupportedFiles(e.dataTransfer)) return;
      e.preventDefault();
      dragDepth++;
      showOverlay();
    });

    window.addEventListener('dragover', (e) => {
      if (!hasSupportedFiles(e.dataTransfer)) return;
      e.preventDefault();
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = 'copy';
      }
    });

    window.addEventListener('dragleave', (e) => {
      if (!hasSupportedFiles(e.dataTransfer)) return;
      e.preventDefault();
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) {
        hideOverlay();
      }
    });

    window.addEventListener('drop', async (e) => {
      if (!hasSupportedFiles(e.dataTransfer)) return;
      e.preventDefault();
      dragDepth = 0;

      const files = Array.from(e.dataTransfer?.files || []);
      if (!files.length) {
        hideOverlay();
        return;
      }

      const mrpackFiles = files.filter((f) => f.name.toLowerCase().endsWith('.mrpack'));
      const jarFiles = files.filter((f) => f.name.toLowerCase().endsWith('.jar'));

      if (!mrpackFiles.length && !jarFiles.length) {
        hideOverlay();
        toast('[!] Поддерживаются только архивы .mrpack и моды .jar', 'warn');
        return;
      }

      try {
        for (const mp of mrpackFiles) {
          await processMrpackFile(mp);
        }
        if (jarFiles.length) {
          await processJarFiles(jarFiles);
        }
      } finally {
        hideOverlay();
      }
    });
  }

  window.RunicDropImporter = {
    processMrpackFile,
    processJarFiles
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDragAndDrop);
  } else {
    initDragAndDrop();
  }
})();
