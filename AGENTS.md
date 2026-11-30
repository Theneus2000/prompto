# AGENTS.md — Prompto (Chrome extension)

Compact guidance for agents. Every line is something easy to get wrong in this repo.

## What this is

Vanilla-JS Chrome **MV3** extension (text-snippet expander). No framework, no bundler, no package manager. Loaded unpacked directly from this folder.

## Build / test / verify

- **No `package.json`, no npm scripts, no build, no lint, no tests, no CI.** `npm install` / `npm test` / `npm run build` do nothing — don't look for them.
- Only syntax check available: `node --check <file>` on the plain JS files (`content.js`, `popup.js`, `popup-drawers.js`, `popup.premium.js`, `dashboard.js`, `analytics.js`, `shared.js`, `locales.js`, `theme-boot.js`, `src/background/index.js`).
- **Run `.\check.ps1` before packaging**: version sync (manifest ↔ README badge ↔ CHANGELOG entry/footer ↔ this file), local markdown links in root `*.md`, and `node --check` on all live JS (including `src/modules/FormulaWizard.js` / `PromptFormatter.js`). Release checklist: `docs/validation.md`.
- Verify by loading unpacked: `chrome://extensions` → Developer mode → Load unpacked → select this folder. After edits, click the reload icon; for content-script changes also reload the tab.
- The MV3 service worker (`src/background/index.js`) is terminated and restarted by Chrome at will; reload the extension to pick up background changes.

## What actually runs vs. dead code — READ THIS

The README's "modular architecture" is **mostly not wired in**. Live entrypoints (from `manifest.json` and HTML `<script>` tags):

- Content script: `content.js` (legacy monolith, ~260 KB) + `locales.js` + `shared.js`, injected together on `<all_urls>` (`manifest.json` `content_scripts`). Its `TextExpander` is defined inline, **not** loaded from `src/modules`.
- Popup UI (`popup.html`): Loads in two phases — `<head>` loads `vendor/fonts.css`, `vendor/fontawesome.min.css`, inline `<style>` (v4.0 design system), `theme-boot.js`, `locales.js`, `shared.js`. `<head>` also links `smart-vars.css`. At end of `<body>`: `popup-drawers.js`, `smart-vars-panel.js`, `popup.js`, `popup.premium.js`. **No static Quill `<script>` tags** — only a static `<link href="quill/quill.snow.css">` in `<head>`; the Quill JS is lazy-loaded by `popup.js` at runtime.
- Dashboard UI (`dashboard.html`): `vendor/fonts.css`, `vendor/fontawesome.min.css`, `baseline.css`, `dashboard-inline.css`, `smart-vars.css`, `locales.js` (defer), `shared.js` (defer), `smart-vars-panel.js` (defer), `dashboard.js` (defer). External `theme-boot.js` in `<head>` prevents FOUC. **All dashboard styles live in `dashboard-inline.css`** — don't add styles back inside `dashboard.html`.
- Analytics page (`analytics.html`): `baseline.css`, `locales.js`, `analytics.js`. It does **NOT** load `dashboard.js`; edit `analytics.js` for that page.
- `welcome.html` (+ `welcome.js`, which prints the manifest version) — opened by the background on first install.
- Background: `src/background/index.js` (modular, live). Owns: first-install defaults + opens `welcome.html`, keyboard commands → `dashboard.html` (`open-dashboard`) and bang bar in the active tab (`open-bang-bar`), context menu "save-to-prompto", **omnibox keyword `!`** (bang → URL), snippet auto-backup alarm (`autoBackup`), **S360 auto-backup alarm `s360AutoBackup`** (general backup — promptos + S360; every 3 days + first run when data exists; also saved to disk), and message actions `getSnippets` / `incrementExpansion` / `updateBadge` / `updateAutoBackupConfig` / `openUrl` / `s360BackupNow` / `s360SetBackupConfig`.
- `src/background/offscreen.html` + `offscreen.js` — offscreen page used **only** to build the S360 backup blob and call `chrome.downloads.download` (MV3 service workers have no `URL.createObjectURL`). Its messages carry `target: 'offscreen'`, which the background's `onMessage` ignores. Permissions `downloads` + `offscreen` exist for this.
- `src/modules/FormulaWizard.js` and `src/modules/PromptFormatter.js` are the only modular `src/` files actually used — both **lazy-loaded at runtime** via `shared.js` `PromptoShared.loadScriptOnce(...)`, not by `<script>` tags.
- S360 page (`s360.html`): `src/s360/s360.css`, `src/s360/s360-controller.js` + `src/s360/tools/carimbos/*` + `src/s360/tools/mesclador/mesclador.js` + `src/s360/tools/links/links.js` + `src/s360/tools/backup/backup.js`, all via `<script>` tags. See the S360 section below — `src/stamps/*` is a dead duplicate.

**Dead / aspirational — editing has NO effect on the running extension:** `src/content/index.js`, `src/popup/index.js`, `src/dashboard/index.js`, `src/modules/{VariableProcessor,TextExpander,PickerUI,FormManager}.js`, `src/core/PromptoBaseManager.js`, `src/popup/PopupManager.js`, `src/dashboard/DashboardManager.js`, `src/modules/variables/*`, `src/config/*.json`, and `src/stamps/*` (only the orphaned `stamps.html` loads it).

**Live `src/` files:** `src/background/index.js`, `src/background/offscreen.{html,js}`, `src/modules/FormulaWizard.js`, `src/modules/PromptFormatter.js`, `src/s360/*.js`.

- **Expansion only happens in `content.js`.** `window._processSocialVars` in `popup.js`/`dashboard.js` is defined but never called — popup/dashboard only list variables (suggestion list + `smart_variables.json`). Document/deadline variables (`{{extenso:}}`, `{{data_ata}}`, `{{diautil:}}`, `{{dias_uteis:}}`, `{{feriado}}`, RH: `{{avisoprevio:}}`, `{{experiencia:}}`, `{{ferias:}}`, `{{tempo_casa:}}`, `{{idade:}}`, fiscal: `{{nfe:}}`, tables: `{{inss:}}`, `{{irrf:}}`, `{{simples:}}`, `{{vencimento:}}`…; unparseable args return `undefined` and pass through to the repeatable step) and CNPJ societário fields (`socios`, `capital`, `natureza`…) live in `shared.js` (`processarVariaveisDocumentos`, `cnpjCampoSocietario`); `content.js` calls them before the repeatable-variable step, which would otherwise swallow any `{{nome:valor}}`. National holidays are computed locally (`feriadosNacionais`), no API. **Legal tables (salário mínimo, INSS, IRRF) live in `shared.js` `TABELAS_LEGAIS` keyed by year — update every January**; `SIMPLES_ANEXOS` (LC 155/2016) and `VENCIMENTOS` (due day + antecipa/prorroga) sit next to it.

→ To change runtime behavior, edit the legacy files (`content.js`, `popup.js`, `dashboard.js`, `analytics.js`, `shared.js`, `locales.js`) or the live `src/background/index.js` / `src/modules/*`.

## Key file relationships (v4.0 design)

- `popup-drawers.js` — Small IIFE that handles collapsible drawer toggles (Gemini, Backup) in the popup. No inline `onclick` attributes anywhere (CSP compliant).
- `smart-vars-panel.js` + `smart-vars.css` — the **Smart Variables picker** shared by popup and dashboard (`PromptoVarsPanel.open({ categorias, inserir, t })`, called from `openSmartVariablesPicker()`). The user describes what they will write and a local intent engine (`INTENCOES` + accent-free prefix matching, no network/AI) ranks variables from `smart_variables.json` with the reason shown; cards show a live preview for variables that ask nothing. **Follows the active theme**: every `--pv-*` color is derived (`color-mix`) from the tokens `applyTheme()` sets on `<html>` (`--bg`, `--surface-solid`, `--text`, `--text-muted`, `--primary`, `--accent`, `--input-bg`); the Seafoam→Abyss teal values are only fallbacks. Text contrast was measured ≥ 4.5:1 on all 25 themes — re-check when adding a theme. Honours `prefers-reduced-motion`. UI strings are `pv_*` keys in `locales.js`. When adding a variable, add intent words in `INTENCOES` if users would describe it differently.
- `popup.premium.js` — Extends `PopupManager.prototype` with `PromptoCharts` and other premium features. **Must load after `popup.js`** which defines the base class.
- `theme-boot.js` — Tiny script that applies theme class from `chrome.storage.local` to `<html>` element before body renders (prevents FOUC). Loaded in `<head>` by `popup.html`.
- `popup.css` — Exists (3664 lines) but is **NOT loaded by `popup.html`**. The popup uses inline `<style>` blocks instead. `popup.css` may be used by other contexts; don't delete it but don't add it to popup.html.
- `dashboard-inline.css` — All dashboard styles. Uses v4.0 design tokens in `:root`, glassmorphism cards, Outfit font for headers. 2-column grid layout (`1fr 380px`).

## Data & config

- `smart_variables.json` (root) — the live variable catalog, fetched **on demand** (only when the picker opens) by `popup.js`/`dashboard.js`.
- `agilson_rules.json` (root) — Agilson formatting-assistant rules consumed by `src/modules/PromptFormatter.js`; also fetched on demand, not at startup. It is cached per session behind an `agilsonRulesLoaded` flag, so a JSON edit requires an extension reload to take effect.
- Both root JSONs are in `web_accessible_resources`; the content script does **not** fetch them.
- `src/config/*.json` (variables/themes/gamification) are only read by the dead `PromptoBaseManager` (`src/core/PromptoBaseManager.js:164`); the live legacy UI does **not** fetch them. Confirm the real source before changing themes/levels.
- All user data lives in `chrome.storage.local`. No backend. External calls: `{{gemini:...}}` (Gemini API, only if a key is configured) and the CNPJ/CEP lookups `{{cnpj:...}}` → `brasilapi.com.br` / `{{cep:...}}` → `viacep.com.br` (implemented in `content.js`, `popup.js`, `dashboard.js`.

## Assets & vendored deps

- **Fonts and icons are self-hosted in `vendor/`** — there are no CDN links anymore: `vendor/fonts.css`, `vendor/fontawesome.min.css`, `vendor/fonts/*.woff2`, `vendor/fonts/*.ttf`, `vendor/webfonts/*.woff2`. Do **not** reintroduce `fonts.googleapis.com` / `cdnjs.cloudflare.com` links — offline rendering and the packaged extension depend on these local files. To change fonts, edit `vendor/fonts.css`.
- **Plus Jakarta Sans** and **Outfit** fonts are self-hosted. Outfit uses TTF format (weights 500/600/700).
- `baseline.css` is a live shared stylesheet (loaded by dashboard, analytics, welcome, `s360.html`, `stamps.html`). **Not** loaded by `popup.html`, which uses inline `<style>` blocks instead — don't assume popup inherits baseline tokens.
- Quill is vendored in `quill/` and **lazy-loaded at runtime**: `popup.js` `loadQuillOnce()` and `dashboard.js` `_loadQuillAssets()` inject `quill/quill.snow.css` + `quill.min.js` + `quill-format-painter.min.js` via `chrome.runtime.getURL`. Do **not** add static Quill `<script>` tags back into the HTML (that reintroduces the startup delay), and don't add Quill via a package manager.
- `web_accessible_resources` lists exactly: `src/config/*.json`, `src/core/*.js`, `src/modules/*.js`, `src/popup/*.js`, `src/dashboard/*.js`, `src/stamps/*.js`, `src/s360/*.js`, `src/s360/*.css`, `src/s360/tools/carimbos/*.js`, `src/s360/tools/mesclador/*.js`, `vendor/pdf-lib.min.js`, `vendor/fonts.css`, `vendor/fonts/*`, `vendor/webfonts/*`, `src/s360/tools/links/*.js`, `src/s360/tools/backup/*.js`, `stamps.html`, `stamps.css`, `s360.html`, `smart_variables.json`, `agilson_rules.json`, `NivelDesenho/*`, `Nivel_Toast/*`. **Not** `quill/`, **not** `src/background`, **not** subdirs like `src/modules/variables/*`. Add any new asset a web page/sandboxed page must fetch here.
- **The content script's shadow DOM does NOT inherit page CSS** — so it injects `vendor/fonts.css` via a `<link>` **inside the shadow root** (`ensureShadowRoot`). Never reintroduce `@import url('https://fonts.googleapis.com/...')` there: an external CDN is remote content, breaks offline use and is a Chrome Web Store rejection reason. `--font-main` must be **Plus Jakarta Sans** (Inter is NOT vendored); Outfit is vendored as TTF.

## Packaging (Chrome Web Store)

- The zip must contain **runtime only**. Required runtime set: `manifest.json`, `content.js`, `locales.js`, `shared.js`, `popup.html`, `popup.js`, `popup-drawers.js`, `smart-vars-panel.js`, `smart-vars.css`, `popup.premium.js`, `dashboard.html`, `dashboard.js`, `dashboard-inline.css`, `analytics.html`, `analytics.js`, `baseline.css`, `theme-boot.js`, `welcome.html`, `welcome.js`, `smart_variables.json`, `agilson_rules.json`, `quill/`, `vendor/`, `NivelDesenho/`, `Nivel_Toast/`, `_locales/`, `src/` (incl. `src/background/index.js`, `src/stamps/`, `src/s360/`), `stamps.html`, `stamps.css`, `s360.html`, plus icons `icons/icon16/32/48/128.png` — never the whole `icons/` folder (it has junk: `old/`, old txt files). Use `package-chrome-store.ps1` to build the zip with proper forward-slash entries.
- Name convention: `prompto-v<version>-chrome-store.zip` (`version` from `manifest.json`).
- **ZIP entry-separator gotcha (Windows):** PowerShell 5.1's `Compress-Archive` **and** `[System.IO.Compression.ZipFile]::CreateFromDirectory` write `\` into nested entry paths. Build entries manually with `ZipArchive` + `CreateEntryFromFile`, replacing `\` with `/`, or nested resources (e.g. `src/...`, `vendor/fonts.css`) will be missing after upload.
- Exclude: `landing/`, `docs/`, `.superpowers/`, `premium-tester/`, `prompto-v*-chrome-store/`, `*.zip`, `AGENTS.md`, `README.md`, `CHANGELOG.md`, `background.js` (root), `folder_variavel_imagem.html`, `i.a_prompto.json`.
- **After building, verify entries** (nested paths must use `/`, not `\`): `[System.IO.Compression.ZipFile]::OpenRead((Resolve-Path "prompto-v<version>-chrome-store.zip")).Entries.FullName | Where-Object { $_ -match 'src/s360|vendor/fonts.css|_locales|icons/icon128' }` — a v1.48 build has ~107 entries, 4.9 MB.

## Ignore these

- `*.zip` and `prompto-v1.26.0-chrome-store/` — stale release artifacts/snapshots, not source.
- `landing/` — separate standalone marketing site (own `index.html`/`app.js`/`i18n.js`); not part of the extension runtime.
- `premium-tester/index.html`, `.superpowers/` (brainstorm artifacts), `docs/superpowers/` (planning/spec artifacts) — not runtime.
- `background.js` (root) — superseded by `src/background/index.js`; not loaded.
- `popup.premium.css` — exists but is referenced nowhere (not by any HTML, not at runtime); effectively dead. Don't assume it's loaded alongside `popup.premium.js`.
- Unreferenced orphans: `folder_variavel_imagem.html`, `i.a_prompto.json`. `src/types/`, `src/ui/`, `src/utils/` are empty scaffolding dirs.
- Already-removed assets — do **not** resurrect: `promocao/`, `icons/icon33.png`, `icons/old .png`.

## i18n

- Two separate i18n systems — don't mix them up. (1) `_locales/{lang}/messages.json` feeds `__MSG_*` placeholders only (manifest name/description, HTML attributes); it does NOT drive UI text. (2) The legacy UI translates via `locales.js`'s `translations` dict, read by a `t(key)` method inside `popup.js`/`dashboard.js`/`content.js`. To change visible UI text, edit `locales.js` (all 6 languages).
- `applyLanguage()` in `popup.js` (and `dashboard.js`) queries `[data-i18n]` elements to set innerHTML, `[data-i18n-placeholder]` for placeholders, `[data-i18n-title]` for titles. **All user-visible text in HTML must have a `data-i18n` attribute** or it stays hardcoded in Portuguese.
- The `locales.js` file also does a few hardcoded ID-based button updates (`addSnippetBtn`, `exportSnippetsBtn`, `importSnippetsBtn`, `confirmManualImportBtn`).

## Permissions (Chrome Web Store)

- `manifest.json` `permissions` must list **only APIs the live code calls** — the Store rejects unused ones (v1.65 was rejected for `scripting`, used only by the dead root `background.js`). Current set: `storage`, `clipboardRead`, `contextMenus`, `alarms`, `downloads`, `offscreen`, plus `host_permissions` http/https. `activeTab` was dropped too (no API uses it; host permissions cover tabs). Before adding a permission, grep the live files for the `chrome.<api>` call that needs it.

## Version

- `manifest.json` `version` (1.71) is the source of truth. Keep the README badge, the CHANGELOG entry and the CHANGELOG footer line (`*Última atualização: DD/MM/YYYY - vX.YZ*`) in sync when bumping.

## Extension behavior quirks

- Content script injects on `<all_urls>`, `run_at: document_start`, `all_frames: true` — broad; watch performance and global leakage. Styles are isolated via Shadow DOM.
- SPA URL-change detection uses `popstate`/`hashchange` + a 1s `setInterval` comparing `location.href` (cleared on `pagehide` only — `unload` triggers a Permissions-Policy violation on sites like `expert.hcm.adp.com`). Don't reintroduce a document-wide `MutationObserver` for this — the previous observers were removed for CPU cost.
- Keyboard shortcut `Ctrl/Cmd+Shift+Space` opens the dashboard (manifest `commands.open-dashboard`). The bang bar has **four** entry points: (1) `Ctrl+Space` — the primary one — via a content-script listener on `window` (capture, top frame only, registered at `document_start` so it runs before any page listener; listening on `document` instead lets sites like ADP swallow the key). `Ctrl+Alt+Space` / `Ctrl+Alt+.` are also accepted (ABNT2 keyboards report Ctrl+Alt as AltGr), and there is **no `isComposing` guard** for the same reason. On pages where `Ctrl+Space` is a native shortcut (Google Sheets = select column) `ctrlSpaceReservadoPelaPagina()` returns true and the key is left to the page. (2) the `open-bang-bar` command, which has **no `suggested_key` on purpose** (Chrome rejects `Ctrl+Alt+*` in manifest commands — AltGr conflict — and an invalid `suggested_key` makes the whole extension fail to load), bindable at `chrome://extensions/shortcuts`; (3) the context menu "Prompto: abrir barra de bangs" (`ensureContextMenus()`, keyboard-free); (4) the **omnibox** — `"omnibox": { "keyword": "!" }`, handled by `omniboxSuggest`/`omniboxEntered` in the background. It is the only path that works on `edge://newtab` / `chrome://` (no content script there) and needs `!` + Space/Tab + the bang. `toggleBangBar()` debounces 120ms so overlapping paths never cancel each other.
- S360 data lives in `chrome.storage.local` under `s360_links_v1` (`{ links, categoriasOrdem }` — `categoriasOrdem` is the user's custom group order in the Central de Links), `stamps`, `s360_backup_config`, `s360_auto_backup` (single slot) and `s360_last_download`. The automatic backup (tool **Backup geral**) covers `snippets` (promptos) + `s360_links_v1` + `stamps` + settings (`S360_CONFIG_KEYS`: theme/language/flags, emoji prefs, `geminiModel`, profile, gamification); `geminiApiKey` is deliberately excluded because the file is written to disk in plain text. If it doesn't fit the 10 MB quota it degrades in steps — first without `stamps[].imagemBase64`, then without `snippets` — flagged in `omitidos`, while the file written to disk always keeps the full payload. An empty backup is never written.
- Snippet content limit ("Fiscal de Letrinhas") is **50,000 chars**, enforced in `popup.js` and `dashboard.js` `saveDQE()` on both visible text (`getText()`) and cleaned HTML (`expansionContent`), plus a live char counter (`maxChars = 50000`). Don't reintroduce a lower limit; `chrome.storage.local` quota is 10 MB (no `unlimitedStorage` permission).
- **CSP is strict `script-src 'self'`** (MV3 default — `manifest.json` declares no `content_security_policy`, and `unsafe-inline` is not allowed for extension pages): **no inline `<script>` blocks at all**, no inline `onclick` handlers. All pages now load the external `theme-boot.js` (v1.65 removed the last inline blocks from `dashboard.html`/`stamps.html`; `welcome.html` uses `welcome.js`). Never add an inline block back. Use `addEventListener` in external JS files or `data-action` + event delegation.
- Collapsible drawers (Gemini, Backup in dashboard) use CSS class toggling (`.open` class) with JS event listeners registered in dedicated files (`popup-drawers.js` for popup, `dashboard.js` `setupEventListeners()` for dashboard).

## Societário 360° (S360) — two copies, only one is live

- **Live page: `s360.html`** → loads `src/s360/s360-controller.js` + `src/s360/tools/carimbos/*` (stamp-api, stamp-storage, icon-catalog, stamp-renderer, carimbos) + `src/s360/tools/mesclador/mesclador.js` + `src/s360/tools/links/links.js` + `src/s360/tools/backup/backup.js`, plus `src/s360/s360.css` **and** `stamps.css`. Shell renders the tool list/sidebar into `#s360-tool-container` / `#s360-sidebar`.
- **S360 tools:** Carimbos, Mesclador PDF, **Central de Links** (`s360_links_v1`; groups ▲▼-reordered, persisted in `categoriasOrdem`; optional `bang` per link feeds the omnibox) and **Backup geral** (manual export/import of `snippets` + `s360_links_v1` + `stamps` + settings with a per-selection modal — promptos by group, links by category, carimbos by type, settings by key; selected scopes are replaced, unselected data stays, plus the automatic full cycle every 3 days).
- **Legacy duplicate: `stamps.html` + `src/stamps/*`** — same feature, older copy. `stamps.html` is now **orphaned**: not linked from `popup.html` or `dashboard.html` (dashboard nav points at `s360.html`), only listed in `web_accessible_resources` and the packaging script. **Editing `src/stamps/*` does not affect the live S360 page** — edit `src/s360/tools/carimbos/*`.
- **Access:** `360°` icon-button in the popup header (`#s360Btn`, wired in `popup.js` → `chrome.tabs.create({ url: ... 's360.html' })`) and nav link in `dashboard.html` sidebar.
- **Canvas renderer:** 720×405px, Perna=70, Thick=12, colors #000000/#444444, Roboto font (lazy-loaded from Google Fonts — only file that uses an external font). Don't change dimensions without updating the renderer constants.
- **CSP:** No inline onclick handlers — uses `data-action` attributes + event delegation on grid.
