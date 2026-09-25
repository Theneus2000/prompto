# AGENTS.md — Prompto (Chrome extension)

Compact guidance for agents. Every line is something easy to get wrong in this repo.

## What this is
Vanilla-JS Chrome **MV3** extension (text-snippet expander). No framework, no bundler, no package manager. Loaded unpacked directly from this folder.

## Build / test / verify
- **No `package.json`, no npm scripts, no build, no lint, no tests, no CI.** `npm install` / `npm test` / `npm run build` do nothing — don't look for them.
- Only syntax check available: `node --check <file>` on the plain JS files (`content.js`, `popup.js`, `popup-drawers.js`, `popup.premium.js`, `dashboard.js`, `analytics.js`, `shared.js`, `locales.js`, `theme-boot.js`, `src/background/index.js`).
- Verify by loading unpacked: `chrome://extensions` → Developer mode → Load unpacked → select this folder. After edits, click the reload icon; for content-script changes also reload the tab.
- The MV3 service worker (`src/background/index.js`) is terminated and restarted by Chrome at will; reload the extension to pick up background changes.

## What actually runs vs. dead code — READ THIS
The README's "modular architecture" is **mostly not wired in**. Live entrypoints (from `manifest.json` and HTML `<script>` tags):
- Content script: `content.js` (legacy monolith, ~260 KB) + `locales.js` + `shared.js`, injected together on `<all_urls>` (`manifest.json` `content_scripts`). Its `TextExpander` is defined inline, **not** loaded from `src/modules`.
- Popup UI (`popup.html`): Loads in two phases — `<head>` loads `vendor/fonts.css`, `vendor/fontawesome.min.css`, inline `<style>` (v4.0 design system), `theme-boot.js`, `locales.js`, `shared.js`. At end of `<body>`: `popup-drawers.js`, `popup.js`, `popup.premium.js`. **No static Quill `<script>` tags** — only a static `<link href="quill/quill.snow.css">` in `<head>`; the Quill JS is lazy-loaded by `popup.js` at runtime.
- Dashboard UI (`dashboard.html`): `vendor/fonts.css`, `vendor/fontawesome.min.css`, `baseline.css`, `dashboard-inline.css`, `locales.js` (defer), `shared.js` (defer), `dashboard.js` (defer). Inline theme-boot `<script>` in `<head>` prevents FOUC. **All dashboard styles live in `dashboard-inline.css`** — don't add styles back inside `dashboard.html`.
- Analytics page (`analytics.html`): `baseline.css`, `locales.js`, `analytics.js`. It does **NOT** load `dashboard.js`; edit `analytics.js` for that page.
- `welcome.html` — opened by the background on first install.
- Background: `src/background/index.js` (modular, live). Owns: first-install defaults + opens `welcome.html`, keyboard command → `dashboard.html`, context menu "save-to-prompto", auto-backup alarm (`autoBackup`), and message actions `getSnippets` / `incrementExpansion` / `updateBadge` / `updateAutoBackupConfig`.
- `src/modules/FormulaWizard.js` and `src/modules/PromptFormatter.js` are the only modular `src/` files actually used — both **lazy-loaded at runtime** via `shared.js` `PromptoShared.loadScriptOnce(...)`, not by `<script>` tags.
- S360 page (`s360.html`): `src/s360/s360.css`, `src/s360/s360-controller.js` + `src/s360/tools/carimbos/*` + `src/s360/tools/mesclador/mesclador.js`, all via `<script>` tags. See the S360 section below — `src/stamps/*` is a dead duplicate.

**Dead / aspirational — editing has NO effect on the running extension:** `src/content/index.js`, `src/popup/index.js`, `src/dashboard/index.js`, `src/modules/{VariableProcessor,TextExpander,PickerUI,FormManager}.js`, `src/core/PromptoBaseManager.js`, `src/popup/PopupManager.js`, `src/dashboard/DashboardManager.js`, `src/modules/variables/*`, `src/config/*.json`, and `src/stamps/*` (only the orphaned `stamps.html` loads it).

**Live `src/` files:** `src/background/index.js`, `src/modules/FormulaWizard.js`, `src/modules/PromptFormatter.js`, `src/s360/*.js`.

→ To change runtime behavior, edit the legacy files (`content.js`, `popup.js`, `dashboard.js`, `analytics.js`, `shared.js`, `locales.js`) or the live `src/background/index.js` / `src/modules/*`.

## Key file relationships (v4.0 design)
- `popup-drawers.js` — Small IIFE that handles collapsible drawer toggles (Gemini, Backup) in the popup. No inline `onclick` attributes anywhere (CSP compliant).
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
- `web_accessible_resources` lists exactly: `src/config/*.json`, `src/core/*.js`, `src/modules/*.js`, `src/popup/*.js`, `src/dashboard/*.js`, `src/stamps/*.js`, `src/s360/*.js`, `src/s360/*.css`, `src/s360/tools/carimbos/*.js`, `src/s360/tools/mesclador/*.js`, `vendor/pdf-lib.min.js`, `stamps.html`, `stamps.css`, `s360.html`, `smart_variables.json`, `agilson_rules.json`, `NivelDesenho/*`, `Nivel_Toast/*`. **Not** `quill/`, **not** `vendor/`, **not** `src/background`, **not** subdirs like `src/modules/variables/*`. Add any new asset a web page must fetch here.

## Packaging (Chrome Web Store)
- The zip must contain **runtime only**. Required runtime set: `manifest.json`, `content.js`, `locales.js`, `shared.js`, `popup.html`, `popup.js`, `popup-drawers.js`, `popup.premium.js`, `dashboard.html`, `dashboard.js`, `dashboard-inline.css`, `analytics.html`, `analytics.js`, `baseline.css`, `theme-boot.js`, `welcome.html`, `smart_variables.json`, `agilson_rules.json`, `quill/`, `vendor/`, `NivelDesenho/`, `Nivel_Toast/`, `_locales/`, `src/` (incl. `src/background/index.js`, `src/stamps/`, `src/s360/`), `stamps.html`, `stamps.css`, `s360.html`, plus icons `icons/icon16/32/48/128.png` — never the whole `icons/` folder (it has junk: `old/`, old txt files). Use `package-chrome-store.ps1` to build the zip with proper forward-slash entries.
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

## Version
- `manifest.json` `version` (1.48) is the source of truth. Keep the README badge, the CHANGELOG entry and the CHANGELOG footer line (`*Última atualização: DD/MM/YYYY - vX.YZ*`) in sync when bumping.

## Extension behavior quirks
- Content script injects on `<all_urls>`, `run_at: document_start`, `all_frames: true` — broad; watch performance and global leakage. Styles are isolated via Shadow DOM.
- SPA URL-change detection uses `popstate`/`hashchange` + a 1s `setInterval` comparing `location.href` (cleared on `pagehide`/`unload`). Don't reintroduce a document-wide `MutationObserver` for this — the previous observers were removed for CPU cost.
- Keyboard shortcut `Ctrl/Cmd+Shift+Space` opens the dashboard (manifest `commands.open-dashboard`).
- Snippet content limit ("Fiscal de Letrinhas") is **50,000 chars**, enforced in `popup.js` and `dashboard.js` `saveDQE()` on both visible text (`getText()`) and cleaned HTML (`expansionContent`), plus a live char counter (`maxChars = 50000`). Don't reintroduce a lower limit; `chrome.storage.local` quota is 10 MB (no `unlimitedStorage` permission).
- **CSP is strict `script-src 'self'`** — no inline `onclick` handlers, no inline `<script>` blocks in HTML (except theme-boot which runs before CSP enforcement). Use `addEventListener` in external JS files or `data-action` + event delegation.
- Collapsible drawers (Gemini, Backup in dashboard) use CSS class toggling (`.open` class) with JS event listeners registered in dedicated files (`popup-drawers.js` for popup, `dashboard.js` `setupEventListeners()` for dashboard).

## Societário 360° (S360) — two copies, only one is live
- **Live page: `s360.html`** → loads `src/s360/s360-controller.js` + `src/s360/tools/carimbos/*` (stamp-api, stamp-storage, icon-catalog, stamp-renderer, carimbos) + `src/s360/tools/mesclador/mesclador.js`, plus `src/s360/s360.css` **and** `stamps.css`. Shell renders the tool list/sidebar into `#s360-tool-container` / `#s360-sidebar`.
- **Legacy duplicate: `stamps.html` + `src/stamps/*`** — same feature, older copy. `stamps.html` is now **orphaned**: not linked from `popup.html` or `dashboard.html` (dashboard nav points at `s360.html`), only listed in `web_accessible_resources` and the packaging script. **Editing `src/stamps/*` does not affect the live S360 page** — edit `src/s360/tools/carimbos/*`.
- **Access:** `360°` icon-button in the popup header (`#s360Btn`, wired in `popup.js` → `chrome.tabs.create({ url: ... 's360.html' })`) and nav link in `dashboard.html` sidebar.
- **Canvas renderer:** 720×405px, Perna=70, Thick=12, colors #000000/#444444, Roboto font (lazy-loaded from Google Fonts — only file that uses an external font). Don't change dimensions without updating the renderer constants.
- **CSP:** No inline onclick handlers — uses `data-action` attributes + event delegation on grid.
