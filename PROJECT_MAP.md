# PROJECT_MAP.md — RUNIC.SYS_NV

## ⚠️ Правило для ИИ-агента
**Перед любыми правками сначала читай этот файл.** Он содержит карту проекта: где лежит нужная логика. Не читай файлы «наугад» и не сканируй весь проект — открывай только тот модуль, который указан в карте для конкретной задачи. Это экономит контекст.

## Что это
Статический фронтенд (без сборки, чистый JS + HTML/CSS) — конструктор сборок Minecraft: поиск модов/шейдеров/сборок через Modrinth API и CurseForge (через прокси), профили сборок в localStorage, экспорт в `.mrpack`/`.jar`, AI-демон GLITCH-7 (Ollama + офлайн-мозг), FX-слои и новогодний ивент. Текущий опубликованный адрес: GitHub Pages — `https://policlinica1.github.io/runic-sys/`. В текущей ветке репозитория нет serverless-функции для `/api/cf`; CurseForge-клиент ссылается на отсутствующий серверный прокси. Для включения CurseForge потребуется отдельный backend и публикация на поддерживающем его хостинге.

## Дерево файлов
```
RUNIC.SYS_NV/
├── index.html            — единственная страница: 3 вкладки (#tab-studio, #tab-ailab, #tab-hub), подключение всех скриптов
├── style.css             — все стили (тёмная неоновая тема, глассморфизм)
├── modrinth.js           — ЯДРО: поиск каталога, профили сборок, зависимости (самый большой файл, ~50 КБ)
├── curseforge.js         — клиент CurseForge API v1 (через прокси /api/cf), переключатель источника
├── modpack-importer.js   — скачивание/распаковка готовых сборок .mrpack из Modrinth
├── drop-importer.js      — drag&drop локальных .mrpack и .jar (распознание по SHA-512)
├── exporter.js           — сборка .mrpack / .jar ZIP, JVM-args, README, гайд по лаунчерам
├── ai-lab.js             — GLITCH-7: AI-лаборатория, Ollama, офлайн-мозг, матричный череп-маскот
├── fx-ground.js          — RunicFX: фоновый canvas-канал (руны/стихии), физика карточек, corrupt-режим
├── fx-daemon.js          — RunicDaemon: FX-прорыв демона (CRYO_BLIZZARD breach)
├── fx-transitions.js     — переходы между вкладками (Blizzard Sweep, Aurora Wave, typewriter)
├── fx-interactive.js     — интерактивные виджеты вкладок, сценарии инject'а модов, routing-диаграмма хаба
├── fx-newyear.js         — новогодний протокол 2027: снег, шапка Санты на GLITCH-7, «Тайный Санта», зимние пресеты
├── fx-gifts.js           — адвент-подарки по дням декабря, салют, голограмма, инject подарков
├── fx-campfire-sfx.js    — звуковые эффекты костра (WebAudio, только в NY-режиме)
├── favicon.svg           — иконка сайта
├── robots.txt            — SEO
├── sitemap.xml           — SEO
(Серверная функция CurseForge в текущем репозитории отсутствует.)
```
Порядок загрузки скриптов (index.html): fx-ground → fx-daemon → fx-transitions → fx-interactive → modpack-importer → drop-importer → curseforge → modrinth → ai-lab → exporter → fx-newyear → fx-gifts → fx-campfire-sfx. Зависимость JSZip — с CDN.

## Карта модулей и ключевых функций

### Modrinth API
- `modrinth.js` — `API_BASE = 'https://api.modrinth.com/v2'`. Поиск: `fetchMods()` (~L624) → `/search?query&index=<sort>&facets` (facets: project_type, versions, categories, loader). Пагинация offset/`PAGE_SIZE=15`.
- Прямые `/search` также в: `ai-lab.js` (~L603, ~L825), `fx-newyear.js` (~L582, ~L932, ~L956), `fx-gifts.js` (~L238), `modpack-importer.js` (~L5), `exporter.js` (~L121, `/project/{id}/version`).

### Поиск/загрузка популярных сборок (modpacks)
- Вкладка «📦 Сборки»: `currentProjectType = 'modpack'` в `modrinth.js`; `TYPE_META.modpack`, `CATEGORY_PRESETS.modpack`; рендер кнопок `⬇ .mrpack` / `📦 В профиль` (~L741–765).
- «Популярные» = сортировка `#sortSelect` → `index=downloads` в запросе `/search` (`modrinth.js` L627, L691). Так же в «Тайном Санте»: `fx-newyear.js` L956 (`runSecretSanta`, `index=downloads`).
- Скачивание .mrpack: `modpack-importer.js` → `fetchLatestModpackFile()` (версия+loader → primary .mrpack), `downloadMrpackDirect()` (триггер <a download>). Вызовы: `modrinth.js` L821–836 (`[data-mp-download]`).
- Распаковка .mrpack в профиль: `unpackMrpackIntoProfile()` (JSZip + `modrinth.index.json`), вызов `modrinth.js` L838–856 (`[data-mp-unpack]`). Имена функций согласованы: `downloadMrpackDirect` / `unpackMrpackIntoProfile`.

### Скачивание файлов (.jar / .mrpack)
- Экспорт своей сборки: `exporter.js` (`window.RunicExport`) → `resolveMissingFiles()` (докачивает url+hashes через `/project/{id}/version`), `downloadMrpack()` (JSZip-архив с modrinth.index.json + overrides), `downloadJarsZip()` (ZIP модов), `buildManifest()`, `triggerDownload()`, `computeSmartJvm()`, `showGuide()`. Кнопки в index.html: `onclick="window.RunicExport?.downloadMrpack()"` и т.д.
- Локальные файлы: `drop-importer.js` (`window.RunicDropImporter`) → `processMrpackFile()` (JSZip-распаковка в новый/существующий профиль), `processJarFiles()` (SHA-512 → `POST /v2/version_files` → `window.RunicInjectMod`).

### GLITCH-7 и сканнер
- `ai-lab.js` (`window.RunicAI`): Ollama `http://localhost:11434` (`checkOllama`, `streamOllamaResponse`), офлайн-мозг `runOfflineBrain()` + `KNOWLEDGE_BASE` (ключевые слова → готовые моды), `ask()` — входной метод; `renderSmartInjections()` — кнопки `> INJECT` с проверкой через Modrinth `/search`; матричный череп-маскот (`renderMatrix`, SAFE/OVERCLOCK, `#glitchMascotBox`). Публичный API: `{ checkOllama, ask, updateContextBadge, setKernelMode }`.
- «Сканнер» узлов каталога — `fetchMods()` в `modrinth.js` (текст «Сканирование узлов Modrinth/CurseForge...»).

### Прочие точки входа (window.*)
- `window.RunicGetPackItems()` — состав текущей сборки (определяется в `modrinth.js` L1154; продублирован в exporter/ai-lab/newyear).
- `window.RunicInjectMod(id, title, cat, pType)` — добавить мод в сборку с зависимостями (`modrinth.js` L1157).
- `window.RunicHasMod(idOrSlug)` — проверка наличия (`modrinth.js` L1155).
- `window.RunicCurseForge` — `{ getSource, setSource, onSourceChange, search, resolveVersionData }`; поиск идёт через `/api/cf`, game id Minecraft = 432.
- `window.RunicFX` (fx-ground), `window.RunicDaemon.playBreach` (fx-daemon), `window.RunicNewYear` (fx-newyear), `window.RunicGifts` (fx-gifts).

### Профили и состояние
- localStorage: `runic_sys_profiles_v1` (профили: version, loader, items). Логика в `modrinth.js`: `loadProfiles/saveState/applyProfileToUI/createProfileWithItems/export/importProfileJson` (~L151–258). Дублируется в drop-importer/fx-newyear.
- Зависимости/коллизии: `checkAllDependencies()`, `addModWithDependencies()`, `autoFixPrimaryWarning()` (`modrinth.js` ~L431–620).

## Быстрая навигация «задача → файл»
| Задача | Файл(ы) |
|---|---|
| Поиск/каталог/фильтры/сортировка | modrinth.js (+ curseforge.js) |
| Профили сборок, дублей нет | modrinth.js |
| Готовые сборки: .mrpack скачать/распаковать | modpack-importer.js + modrinth.js (кнопки) |
| Экспорт .mrpack / .jar | exporter.js |
| Drag&drop .mrpack / .jar | drop-importer.js |
| GLITCH-7, AI, INJECT-кнопки | ai-lab.js |
| CurseForge API / ключ | curseforge.js + отдельный серверный прокси (пока отсутствует) |
| Анимации, переходы, фон | fx-ground/daemon/transitions/interactive.js |
| Новый год / подарки / салют | fx-newyear.js, fx-gifts.js, fx-campfire-sfx.js |
| Разметка, вкладки, кнопки | index.html |
| Стили | style.css |