// RUNIC.SYS — Modpack Importer (.mrpack / modrinth.index.json Unpacker)
window.RunicModpackImporter = (() => {
  const API_BASE = 'https://api.modrinth.com/v2';

  async function fetchLatestModpackFile(projectId, version, loader) {
    const params = new URLSearchParams({
      game_versions: JSON.stringify([version]),
      loaders: JSON.stringify([loader])
    });

    const res = await fetch(`${API_BASE}/project/${encodeURIComponent(projectId)}/version?${params.toString()}`);
    if (!res.ok) return null;

    const versions = await res.json();
    if (!Array.isArray(versions) || !versions.length) return null;

    // Never silently fall back to another Minecraft version or loader.
    const compatibleVersions = versions.filter(ver =>
      Array.isArray(ver.game_versions) &&
      ver.game_versions.includes(version) &&
      Array.isArray(ver.loaders) &&
      ver.loaders.includes(loader)
    );

    for (const ver of compatibleVersions) {
      const files = Array.isArray(ver.files) ? ver.files : [];
      const file = files.find(f => f.primary && /\\.mrpack$/i.test(f.filename || ''))
        || files.find(f => /\\.mrpack$/i.test(f.filename || ''));

      if (file?.url) return { ver, file };
    }

    return null;
  }

  async function downloadMrpackDirect(projectId, title, version, loader, onToast) {
    try {
      if (onToast) onToast(`⏳ Поиск .mrpack для «${title}»...`);
      const found = await fetchLatestModpackFile(projectId, version, loader);
      if (!found) {
        if (onToast) onToast(`[!] Не найден файл .mrpack для «${title}»`);
        return false;
      }
      const a = document.createElement('a');
      a.href = found.file.url;
      a.download = found.file.filename || `${projectId}.mrpack`;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.click();
      if (onToast) onToast(`⬇ Скачивание: ${found.file.filename}`);
      return true;
    } catch {
      if (onToast) onToast('[!] Ошибка при получении ссылки на .mrpack');
      return false;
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

  async function unpackMrpackIntoProfile(projectId, title, version, loader, onToast) {
    if (typeof JSZip === 'undefined') {
      if (onToast) onToast('[!] JSZip не загружен');
      return null;
    }

    try {
      if (onToast) onToast(`⏳ Загрузка архива «${title}»...`);
      const found = await fetchLatestModpackFile(projectId, version, loader);
      if (!found) {
        if (onToast) onToast(`[!] Не найден совместимый .mrpack для «${title}»`);
        return null;
      }

      const zipRes = await fetch(found.file.url);
      if (!zipRes.ok) throw new Error('CDN fetch failed');
      const buf = await zipRes.arrayBuffer();

      const zip = await JSZip.loadAsync(buf);
      const indexEntry = zip.file('modrinth.index.json');
      if (!indexEntry) {
        if (onToast) onToast('[!] В архиве отсутствует modrinth.index.json');
        return null;
      }

      const indexRaw = await indexEntry.async('string');
      const indexJson = JSON.parse(indexRaw);
      const files = Array.isArray(indexJson.files) ? indexJson.files : [];

      const deps = indexJson.dependencies || {};
      const detectedVersion = deps.minecraft || version;
      let detectedLoader = loader;
      if (deps.neoforge) detectedLoader = 'neoforge';
      else if (deps['fabric-loader']) detectedLoader = 'fabric';
      else if (deps.forge) detectedLoader = 'forge';
      else if (deps['quilt-loader']) detectedLoader = 'quilt';

      const unpackedItems = [];
      for (const entry of files) {
        if (entry.env && entry.env.client === 'unsupported') continue;
        const url = Array.isArray(entry.downloads) ? entry.downloads[0] : '';
        const rawPath = entry.path || '';
        const fileName = rawPath.split('/').pop() || 'unknown.jar';
        const { projectType, targetFolder } = detectProjectIdAndFolder(rawPath);
        const extractedId = extractProjectIdFromUrl(url) || fileName.replace(/\.(jar|zip)$/i, '');
        const cleanTitle = fileName
          .replace(/\.(jar|zip)$/i, '')
          .replace(/[-_](fabric|neoforge|forge|quilt|mc)?[-_]?\d+\.\d+.*$/i, '')
          .replace(/[-_]+/g, ' ')
          .trim() || fileName;

        unpackedItems.push({
          id: extractedId,
          slug: extractedId,
          title: cleanTitle,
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

      return {
        packName: indexJson.name || title,
        version: detectedVersion,
        loader: detectedLoader,
        items: unpackedItems,
        indexJson
      };
    } catch {
      if (onToast) onToast('[!] Не удалось распаковать .mrpack (ошибка сети или формата)');
      return null;
    }
  }

  function detectProjectIdAndFolder(rawPath) {
    return detectTypeFromPath(rawPath);
  }

  return {
    downloadMrpackDirect,
    unpackMrpackIntoProfile
  };
})();
