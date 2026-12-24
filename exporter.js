// RUNIC.SYS — Launcher Hub, Payload Compiler, Smart JVM Generator & Real .mrpack / .jar ZIP Builder
window.RunicExport = (() => {
  let pipeTimers = [];

  function clearPipeTimers() {
    pipeTimers.forEach((id) => clearTimeout(id));
    pipeTimers = [];
  }

  function normalizeModItem(raw) {
    if (!raw || typeof raw !== 'object') return null;

    const fileObj = raw.file && typeof raw.file === 'object' ? raw.file : {};
    const url = raw.fileUrl || fileObj.url || '';
    const filename = raw.fileName || fileObj.filename || (raw.slug || raw.id ? `${raw.slug || raw.id}.jar` : '');
    const size = Number(raw.fileSize ?? fileObj.size ?? 0) || 0;
    const hashes = raw.hashes && typeof raw.hashes === 'object' ? raw.hashes : {};
    const sha1 = hashes.sha1 || fileObj.sha1 || '';
    const sha512 = hashes.sha512 || fileObj.sha512 || '';

    return {
      id: raw.id || raw.project_id || raw.slug || '',
      slug: raw.slug || raw.id || '',
      title: raw.title || raw.name || raw.id || 'Unknown Mod',
      source: raw.source || (String(raw.id || raw.project_id || '').startsWith('cf-') ? 'curseforge' : 'modrinth'),
      projectType: raw.projectType || raw.project_type || 'mod',
      targetFolder: raw.targetFolder || (raw.projectType === 'shader' || raw.project_type === 'shader' ? 'shaderpacks' : raw.projectType === 'resourcepack' || raw.project_type === 'resourcepack' ? 'resourcepacks' : raw.projectType === 'datapack' || raw.project_type === 'datapack' ? 'datapacks' : 'mods'),
      isDep: Boolean(raw.isLib || raw.isDep),
      depKind: raw.depKind || '',
      incompatible: Boolean(raw.incompatible),
      file: url
        ? {
            filename,
            url,
            sha1,
            sha512,
            size
          }
        : null
    };
  }

  function getModItems() {
    if (typeof window.RunicGetPackItems === 'function') {
      const items = window.RunicGetPackItems();
      if (Array.isArray(items) && items.length > 0) {
        return items.map(normalizeModItem).filter(Boolean);
      }
    }

    try {
      const raw = localStorage.getItem('runic_sys_profiles_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        const activeId = parsed.activeId || 'default';
        const prof = parsed.profiles?.[activeId];
        const sourceList = Array.isArray(prof?.items)
          ? prof.items
          : Array.isArray(prof?.mods)
            ? prof.mods
            : [];
        if (sourceList.length > 0) {
          return sourceList.map(normalizeModItem).filter(Boolean);
        }
      }
    } catch (e) {}

    return Array.from(document.querySelectorAll('#selectedChips .mod-chip')).map((el) => {
      const clone = el.cloneNode(true);
      clone.querySelectorAll('button, span').forEach((n) => n.remove());
      return {
        id: '',
        slug: '',
        title: clone.textContent.trim(),
        isDep: false,
        depKind: '',
        incompatible: false,
        file: null
      };
    });
  }

  function computeSmartJvm(version, loader, items) {
    const count = items.length;
    let totalBytes = 0;
    items.forEach((m) => {
      totalBytes += m.file?.size || 350000;
    });

    const rawMb = 1800 + Math.round((totalBytes / (1024 * 1024)) * 15) + count * 70;
    const roundedMb = Math.min(16384, Math.max(2048, Math.ceil(rawMb / 512) * 512));
    const minMb = Math.max(1024, Math.floor(roundedMb / 2));

    const minorVer = parseInt((version.split('.')[1] || '21'), 10);
    const isJava21 = minorVer >= 21 || (minorVer === 20 && version.includes('1.20.5')) || (minorVer === 20 && version.includes('1.20.6'));

    const gcFlags = isJava21
      ? '-XX:+UseZGC -XX:+ZGenerational -XX:+AlwaysPreTouch -XX:+DisableExplicitGC -XX:+PerfDisableSharedMem'
      : '-XX:+UseG1GC -XX:+ParallelRefProcEnabled -XX:MaxGCPauseMillis=200 -XX:+UnlockExperimentalVMOptions -XX:+DisableExplicitGC -XX:+AlwaysPreTouch -XX:G1NewSizePercent=30 -XX:G1MaxNewSizePercent=40 -XX:G1HeapRegionSize=8M -XX:G1ReservePercent=20 -XX:G1HeapWastePercent=5 -XX:G1MixedGCCountTarget=4 -XX:InitiatingHeapOccupancyPercent=15 -XX:G1MixedGCLiveThresholdPercent=90 -XX:G1RSetUpdatingPauseTimePercent=5 -XX:SurvivorRatio=32 -XX:+PerfDisableSharedMem -XX:MaxTenuringThreshold=1';

    const args = `-Xms${minMb}M -Xmx${roundedMb}M ${gcFlags}`;
    const javaLabel = isJava21 ? 'Java 21 (Generational ZGC)' : 'Java 17 (Aikar G1GC)';

    return {
      minMb,
      maxMb: roundedMb,
      gbText: `${(roundedMb / 1024).toFixed(1)} ГБ`,
      javaLabel,
      args,
      loaderUpper: loader.toUpperCase()
    };
  }

  function getPackData() {
    const version = document.getElementById('versionSelect')?.value || '1.21.1';
    const loader = document.getElementById('loaderSelect')?.value || 'neoforge';
    const ram = document.getElementById('ramMetric')?.textContent || '~1.6 ГБ';
    const profileName = document.getElementById('profileSelect')?.selectedOptions?.[0]?.textContent || 'RUNIC.SYS Pack';
    const items = getModItems();
    const jvm = computeSmartJvm(version, loader, items);
    return { version, loader, ram, profileName, items, jvm };
  }

  async function resolveMissingFiles(items, version, loader) {
    const resolved = [];
    for (const item of items) {
      if (item.incompatible) {
        resolved.push(item);
        continue;
      }
      if (item.file && item.file.url && item.file.sha512 && item.file.sha1) {
        resolved.push(item);
        continue;
      }
      if (!item.id) {
        resolved.push(item);
        continue;
      }
      try {
        if (item.source === 'curseforge' || String(item.id).startsWith('cf-')) {
          const cfId = String(item.id).replace(/^cf-/, '');
          const cfData = await window.RunicCurseForge?.resolveVersionData?.(cfId, version, loader, item.projectType || 'mod');
          if (cfData?.fileUrl) {
            resolved.push({
              ...item,
              file: {
                filename: cfData.fileName || `${item.slug || item.id}.jar`,
                url: cfData.fileUrl,
                sha1: cfData.hashes?.sha1 || '',
                sha512: cfData.hashes?.sha512 || '',
                size: cfData.fileSize || 0
              }
            });
          } else {
            resolved.push(item);
          }
          continue;
        }

        const params = new URLSearchParams({
          loaders: JSON.stringify([loader]),
          game_versions: JSON.stringify([version])
        });
        const res = await fetch(`https://api.modrinth.com/v2/project/${encodeURIComponent(item.id)}/version?${params.toString()}`);
        if (!res.ok) {
          resolved.push(item);
          continue;
        }
        const versions = await res.json();
        if (!versions || !versions.length) {
          resolved.push(item);
          continue;
        }
        const ver = versions[0];
        const primaryFile = ver.files?.find((f) => f.primary) || ver.files?.[0];
        if (primaryFile && primaryFile.url) {
          resolved.push({
            ...item,
            file: {
              filename: primaryFile.filename,
              url: primaryFile.url,
              sha1: primaryFile.hashes?.sha1 || '',
              sha512: primaryFile.hashes?.sha512 || '',
              size: primaryFile.size || 0
            }
          });
        } else {
          resolved.push(item);
        }
      } catch (e) {
        resolved.push(item);
      }
    }
    return resolved;
  }

  function runPipeline(pack, finalText, format) {
    const pipe = document.getElementById('payloadPipelineBox');
    const preview = document.getElementById('exportPreviewBox');

    clearPipeTimers();
    if (preview) preview.dataset.format = format;

    const readyHashesCount = pack.items.filter((m) => m.file && m.file.sha512 && !m.incompatible).length;
    const steps = [
      `[OK] SCAN_MOD_GRAPH (${pack.items.length} nodes)...`,
      `[OK] TUNE_JVM_PROFILE (${pack.jvm.javaLabel} • -Xmx${pack.jvm.maxMb}M)...`,
      `[OK] SYNC_MODRINTH_METADATA (${readyHashesCount}/${pack.items.length} SHA-512 cached • ${pack.loader.toUpperCase()} ${pack.version})...`,
      `[DONE] PAYLOAD_COMPILED`
    ];

    if (pipe) {
      pipe.style.display = 'block';
      pipe.innerHTML = `<div style="color:#38bdf8;">COMPILING_PAYLOAD...</div>`;
      steps.forEach((step, idx) => {
        const tid = setTimeout(() => {
          const color = idx === steps.length - 1 ? '#34d399' : '#949db8';
          pipe.innerHTML += `<div style="color:${color};margin-top:3px;">${step}</div>`;
          if (idx === steps.length - 1 && preview) {
            preview.value = finalText;
          }
        }, (idx + 1) * 100);
        pipeTimers.push(tid);
      });
    } else if (preview) {
      preview.value = finalText;
    }
  }

  function getTargetFolder(item) {
    const folder = item.targetFolder || (
      item.projectType === 'shader' ? 'shaderpacks' :
      item.projectType === 'resourcepack' ? 'resourcepacks' :
      item.projectType === 'datapack' ? 'datapacks' : 'mods'
    );
    return ['mods', 'shaderpacks', 'resourcepacks', 'datapacks'].includes(folder) ? folder : 'mods';
  }

  function generateMrpackJson(pack, itemsOverride) {
    const list = itemsOverride || pack.items;
    const loaderKey = pack.loader === 'neoforge' ? 'neoforge'
      : pack.loader === 'fabric' ? 'fabric-loader'
      : pack.loader === 'quilt' ? 'quilt-loader' : 'forge';

    const validFiles = list
      .filter((m) => !m.incompatible && m.file && m.file.url && m.file.sha512)
      .map((m) => ({
        path: `${getTargetFolder(m)}/${m.file.filename}`,
        hashes: {
          sha1: m.file.sha1 || '',
          sha512: m.file.sha512
        },
        env: { client: 'required', server: 'required' },
        downloads: [m.file.url],
        fileSize: m.file.size || 0
      }));

    return JSON.stringify({
      formatVersion: 1,
      game: 'minecraft',
      versionId: '1.0.0-runic',
      name: `RUNIC.SYS Pack (${pack.version})`,
      summary: `Сборка создана в RUNIC.SYS | ОЗУ: ${pack.jvm.gbText} | ${pack.jvm.javaLabel}`,
      dependencies: {
        minecraft: pack.version,
        [loaderKey]: 'latest'
      },
      files: validFiles
    }, null, 2);
  }

  function buildReportText(pack) {
    return [
      `=== RUNIC.SYS MODPACK REPORT ===`,
      `Profile: ${pack.profileName}`,
      `Minecraft: ${pack.version}`,
      `Loader: ${pack.loader.toUpperCase()}`,
      `Runtime: ${pack.jvm.javaLabel}`,
      `Recommended RAM: ${pack.jvm.gbText} (-Xms${pack.jvm.minMb}M -Xmx${pack.jvm.maxMb}M)`,
      `Total Mods: ${pack.items.length}`,
      ``,
      `--- OPTIMAL JVM ARGUMENTS ---`,
      pack.jvm.args,
      ``,
      `--- MOD LIST ---`,
      ...(pack.items.length
        ? pack.items.map((m, i) => `${i + 1}. ${m.title}${m.incompatible ? ' [INCOMPATIBLE]' : ''}${m.isDep ? ` [${m.depKind || 'LIB'}]` : ''}${m.file?.filename ? ` (${m.file.filename})` : ''}`)
        : ['(Сборка пока пуста)'])
    ].join('\n');
  }

  function buildOverridesFiles(pack) {
    const readme = buildReportText(pack);
    const recommendedOptions = [
      'version:3953',
      'autoJump:false',
      'enableVsync:false',
      'maxFps:260',
      'renderDistance:12',
      'simulationDistance:8',
      'entityDistanceScaling:1.0',
      'particles:1',
      'graphicsMode:1',
      'biomeBlendRadius:2',
      'prioritizeChunkUpdates:2',
      'tutorialStep:none',
      'pauseOnLostFocus:false'
    ].join('\n');

    return { readme, recommendedOptions };
  }

  function buildManifest(format) {
    const pack = getPackData();
    let output = '';

    if (format === 'mrpack') {
      output = generateMrpackJson(pack);
    } else if (format === 'curseforge') {
      output = JSON.stringify({
        minecraft: {
          version: pack.version,
          modLoaders: [{ id: `${pack.loader}-latest`, primary: true }]
        },
        manifestType: 'minecraftModpack',
        manifestVersion: 1,
        name: 'RUNIC.SYS Custom Pack',
        version: '1.0.0',
        author: 'RUNIC.SYS Architect',
        jvmArgs: pack.jvm.args,
        files: pack.items
          .filter((m) => !m.incompatible)
          .map((m) => ({
            modName: m.title,
            projectSlug: m.slug || m.id,
            fileName: m.file?.filename || '',
            required: true
          }))
      }, null, 2);
    } else {
      output = buildReportText(pack);
    }

    runPipeline(pack, output, format);
    return output;
  }

  async function downloadMrpack() {
    const pack = getPackData();
    if (!pack.items.length) {
      alert('Сначала добавь хотя бы один мод в Студии сборки!');
      return;
    }
    if (typeof JSZip === 'undefined') {
      alert('Библиотека JSZip не загружена.');
      return;
    }

    const pipe = document.getElementById('payloadPipelineBox');
    const preview = document.getElementById('exportPreviewBox');
    const compatibleItems = pack.items.filter((m) => !m.incompatible);
    const needFetchCount = compatibleItems.filter((m) => !(m.file && m.file.url && m.file.sha512)).length;

    if (pipe) {
      pipe.style.display = 'block';
      pipe.innerHTML = needFetchCount > 0
        ? `<div style="color:#38bdf8;">[BUSY] Дозагрузка SHA-512 хешей (${needFetchCount} из ${compatibleItems.length})...</div>`
        : `<div style="color:#38bdf8;">[OK] Все ${compatibleItems.length} SHA-512 хешей в кэше, генерация overrides + .mrpack...</div>`;
    }

    const resolvedItems = await resolveMissingFiles(compatibleItems, pack.version, pack.loader);
    const unresolvedItems = resolvedItems.filter((m) => !m.file || !m.file.url || !m.file.sha512);
    if (unresolvedItems.length) {
      const names = unresolvedItems.map(m => m.title || m.id || 'Неизвестный файл').join(', ');
      const message = `Экспорт отменён: не удалось проверить файлы (${unresolvedItems.length}): ${names}. Исправь совместимость или попробуй позже.`;
      if (pipe) pipe.textContent = message;
      alert(message);
      return;
    }
    const validCount = resolvedItems.length;
    const indexJson = generateMrpackJson(pack, resolvedItems);

    if (preview) {
      preview.value = indexJson;
      preview.dataset.format = 'mrpack';
    }

    const { readme, recommendedOptions } = buildOverridesFiles({ ...pack, items: resolvedItems });

    const zip = new JSZip();
    zip.file('modrinth.index.json', indexJson);
    const overrides = zip.folder('overrides');
    overrides.file('README_RUNIC.txt', readme);
    overrides.file('options.txt', recommendedOptions);

    const blob = await zip.generateAsync({ type: 'blob' });
    triggerDownload(blob, `RUNIC-SYS-${pack.version}-${pack.loader}.mrpack`);

    if (pipe) {
      pipe.innerHTML += `<div style="color:#34d399;margin-top:3px;">[DONE] Архив .mrpack упакован (${validCount} модов + overrides/options.txt + JVM)</div>`;
    }
  }

  async function downloadJarsZip() {
    const pack = getPackData();
    if (!pack.items.length) {
      alert('Сначала добавь хотя бы один мод в Студии сборки!');
      return;
    }
    if (typeof JSZip === 'undefined') {
      alert('Библиотека JSZip не загружена.');
      return;
    }

    const pipe = document.getElementById('payloadPipelineBox');
    if (pipe) {
      pipe.style.display = 'block';
      pipe.innerHTML = `<div style="color:#38bdf8;">[BUSY] Подготовка прямых ссылок на .jar с CDN Modrinth...</div>`;
    }

    const compatibleItems = pack.items.filter((m) => !m.incompatible);
    const resolvedItems = await resolveMissingFiles(compatibleItems, pack.version, pack.loader);
    const unresolvedItems = resolvedItems.filter(m => !m.file || !m.file.url);
    if (unresolvedItems.length) {
      const names = unresolvedItems.map(m => m.title || m.id || 'Неизвестный файл').join(', ');
      alert(`Архив не создан: не удалось получить файлы (${unresolvedItems.length}): ${names}.`);
      return;
    }
    const downloadable = resolvedItems;

    const zip = new JSZip();
    const { readme, recommendedOptions } = buildOverridesFiles({ ...pack, items: resolvedItems });
    zip.file('README_RUNIC.txt', readme);
    zip.file('options.txt', recommendedOptions);

    let okCount = 0;

    for (const mod of downloadable) {
      try {
        const res = await fetch(mod.file.url);
        if (!res.ok) continue;
        const arrayBuf = await res.arrayBuffer();
        zip.folder(getTargetFolder(mod)).file(mod.file.filename, arrayBuf);
        okCount++;
        if (pipe) {
          pipe.innerHTML = `<div style="color:#38bdf8;">[DL ${okCount}/${downloadable.length}] ${mod.file.filename}</div>`;
        }
      } catch (e) {}
    }

    if (okCount !== downloadable.length) {
      const message = `Архив не создан: удалось скачать только ${okCount} из ${downloadable.length} файлов. Повтори попытку.`;
      if (pipe) pipe.textContent = message;
      alert(message);
      return;
    }

    const blob = await zip.generateAsync({ type: 'blob' });
    triggerDownload(blob, `RUNIC-mods-${pack.version}-${pack.loader}.zip`);

    if (pipe) {
      pipe.innerHTML = `<div style="color:#34d399;">[DONE] Упаковано ${okCount} из ${downloadable.length} .jar + README_RUNIC.txt и options.txt!</div>`;
    }
  }

  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function copyCurrent() {
    const preview = document.getElementById('exportPreviewBox');
    if (!preview || !preview.value) return;
    navigator.clipboard.writeText(preview.value);
  }

  function showGuide(client) {
    const box = document.getElementById('clientGuideBox');
    if (!box) return;
    const pack = getPackData();
    const guides = {
      prism: {
        title: 'Prism Launcher — Импорт .mrpack',
        steps: `1. Нажми «⬇ .mrpack» справа.<br>2. В Prism нажми «Добавить сборку» → «Импорт из zip» и выбери скачанный .mrpack.<br>3. В настройках Java вставь аргументы (${pack.jvm.javaLabel}):<br><code style="display:block;margin-top:4px;padding:5px 7px;border-radius:6px;background:rgba(0,0,0,0.45);color:#7dd3fc;word-break:break-all;">${pack.jvm.args}</code>`
      },
      modrinth: {
        title: 'Modrinth App — Прямой запуск',
        steps: `1. Нажми «⬇ .mrpack» справа.<br>2. Перетащи файл .mrpack прямо в окно Modrinth App — моды и <code>options.txt</code> установятся сами.<br>3. Рекомендуемая память: <b>${pack.jvm.gbText}</b> (${pack.jvm.javaLabel}).`
      },
      curseforge: {
        title: 'CurseForge / Ручная установка',
        steps: `1. Нажми «📦 Архив с .jar» справа.<br>2. Распакуй папку <code>mods</code> и файл <code>options.txt</code> из архива в директорию твоего профиля Minecraft.<br>3. Выдели <b>${pack.jvm.gbText}</b> ОЗУ в настройках профиля.`
      },
      multimc: {
        title: 'MultiMC / Legacy / TLauncher',
        steps: `1. Нажми «📦 Архив с .jar» справа.<br>2. Установи нужный загрузчик (${pack.loader.toUpperCase()}) и скопируй <code>.jar</code> файлы в папку <code>mods</code>.<br>3. Аргументы JVM:<br><code style="display:block;margin-top:4px;padding:5px 7px;border-radius:6px;background:rgba(0,0,0,0.45);color:#7dd3fc;word-break:break-all;">${pack.jvm.args}</code>`
      }
    };
    const g = guides[client];
    if (!g) return;
    box.style.display = 'block';
    box.innerHTML = `<div style="font-weight:700;font-size:12px;color:#fff;margin-bottom:4px;">${g.title}</div><div style="font-size:11px;color:#cbd5e1;line-height:1.45;">${g.steps}</div>`;
  }

  return { buildManifest, downloadMrpack, downloadJarsZip, copyCurrent, showGuide };
})();
