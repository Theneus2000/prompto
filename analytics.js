// analytics.js — Lightweight analytics page for Prompto
// Extracts only the minimal logic needed for analytics.html.
// NO Quill, NO editor, NO modals, NO smart-variable/agilson fetches.

class AnalyticsManager {
    constructor() {
        this.snippets = {};
        this.charsSaved = 0;
        this.expansionCount = 0;
        this.dailyStats = {};
        this.currentLang = 'pt-BR';
        this.translations = (typeof translations !== 'undefined') ? translations : {};
        this.currentTheme = 'dark';
        this.streakCount = 0;

        this.init();
    }

    // ── Translation helper ──
    t(key) {
        if (this.translations[this.currentLang] && this.translations[this.currentLang][key]) {
            return this.translations[this.currentLang][key];
        }
        return key;
    }

    // ── Decompress snippet data (from shared.js format) ──
    decompressAndAdaptSnippets(rawSnippets) {
        const decompressed = {};
        if (!rawSnippets || typeof rawSnippets !== 'object') return decompressed;
        for (const [trigger, value] of Object.entries(rawSnippets)) {
            if (value && value.e !== undefined) {
                decompressed[trigger] = {
                    expansion: value.e,
                    group: value.g,
                    type: value.t,
                    usage: value.u || 0,
                    pinned: value.p || false
                };
            } else {
                decompressed[trigger] = {
                    expansion: value.expansion,
                    group: value.group,
                    type: value.type,
                    usage: value.usage || 0,
                    pinned: value.pinned || false
                };
            }
        }
        return decompressed;
    }

    // ── Level calculation (shared.js logic) ──
    calculateLevel(totalPoints) {
        const thresholds = [0, 3000, 9000, 18000, 54000, 144000, 432000, 1296000, 3024000, 12960000];
        let level = 1;
        for (let i = 0; i < thresholds.length; i++) {
            if (totalPoints >= thresholds[i]) level = i + 1;
            else break;
        }
        const currentThreshold = thresholds[level - 1];
        const nextThreshold = thresholds[level] || thresholds[thresholds.length - 1] * 1.5;
        const progressPercent = Math.min(100, ((totalPoints - currentThreshold) / (nextThreshold - currentThreshold)) * 100);
        return { level, currentThreshold, nextThreshold, progressPercent, isMaxLevel: level >= 10 };
    }

    // ── Format time saved ──
    formatTimeSaved(chars) {
        const minutes = chars / 200;
        if (minutes < 1) return Math.round(minutes * 60) + ' ' + (this.t('unit_seconds') || 'segundos');
        if (minutes < 60) return Math.floor(minutes) + ' ' + (this.t('unit_minutes') || 'minutos');
        const hours = minutes / 60;
        if (hours < 24) return hours.toFixed(1) + ' ' + (this.t('unit_hours') || 'horas');
        const days = hours / 24;
        if (days < 30) return days.toFixed(1) + ' ' + (this.t('unit_days') || 'dias');
        return (days / 30).toFixed(1) + ' ' + (this.t('unit_months') || 'meses');
    }

    // ── Initialize ──
    async init() {
        try {
            await this.setupLanguageAndTheme();
            await this.loadData();
            this.updateUI();
        } catch (e) {
            console.error('AnalyticsManager init error:', e);
        }
    }

    // ── Load data from chrome.storage.local ──
    async loadData() {
        try {
            const data = await chrome.storage.local.get([
                'snippets', 'expansionCount', 'charsSaved', 'dailyStats',
                'language', 'theme', 'installDate', 'streakCount'
            ]);
            this.snippets = this.decompressAndAdaptSnippets(data.snippets || {});
            this.expansionCount = data.expansionCount || 0;
            this.charsSaved = data.charsSaved || 0;
            this.dailyStats = data.dailyStats || {};
            this.streakCount = data.streakCount || 0;
        } catch (e) {
            console.error('loadData error:', e);
        }
    }

    // ── Setup language and theme ──
    async setupLanguageAndTheme() {
        const data = await chrome.storage.local.get(['language', 'theme']);

        // Language
        if (data.language) {
            this.currentLang = data.language;
        } else {
            const browserLang = navigator.language;
            if (browserLang.startsWith('en')) this.currentLang = 'en-US';
            else if (browserLang.startsWith('es')) this.currentLang = 'es-ES';
            else if (browserLang.startsWith('de')) this.currentLang = 'de-DE';
            else if (browserLang.startsWith('uk')) this.currentLang = 'uk-UA';
            else if (browserLang.startsWith('pt')) this.currentLang = 'pt-PT';
            else this.currentLang = 'pt-BR';
        }

        // Theme
        this.currentTheme = data.theme || 'dark';
        this.applyTheme();
        this.applyTranslations();
    }

    // ── Apply translations to data-i18n elements ──
    applyTranslations() {
        const dict = this.translations[this.currentLang] || this.translations['pt-BR'] || {};
        document.querySelectorAll('[data-i18n]').forEach(el => {
            const key = el.getAttribute('data-i18n');
            if (dict[key] && el.children.length === 0) {
                el.textContent = dict[key];
            }
        });
    }

    // ── Apply theme (slimmed — only CSS variables analytics uses) ──
    applyTheme() {
        const root = document.documentElement;
        const body = document.body;

        // Reset classes
        const themeClasses = ['dark-theme', 'light-theme', 'lavender-theme', 'sunset-theme', 'emerald-theme', 'cyber-theme', 'rose-theme', 'synthwave-theme', 'coffee-theme', 'terminal-theme', 'platinum-theme', 'dracula-theme', 'oceanic-theme', 'vintage-theme', 'noite_iluminada-theme', 'carnaval-theme', 'bouquet-theme', 'rose_garden-theme', 'creme-theme', 'papel_algodao-theme', 'seda_perolada-theme', 'argila_branca-theme', 'linho_fino-theme', 'nevoeiro-theme', 'glass-theme'];
        themeClasses.forEach(c => body.classList.remove(c));
        body.classList.add(this.currentTheme + '-theme');

        // Core variables needed for analytics display
        const themes = {
            'dark': { '--bg': 'oklch(12% 0.04 260)', '--bg-gradient': 'radial-gradient(circle at 30% 20%, oklch(25% 0.15 260 / 0.15) 0%, transparent 50%)', '--surface': 'oklch(20% 0.04 260 / 0.65)', '--surface-solid': 'oklch(18% 0.04 260)', '--text': 'oklch(99% 0.01 260)', '--text-muted': 'oklch(75% 0.02 260)', '--border': 'oklch(35% 0.05 260 / 0.5)', '--primary': 'oklch(70% 0.20 250)', '--primary-glow': 'oklch(70% 0.20 250 / 0.35)', '--accent': 'oklch(82% 0.12 200)', '--input-bg': 'oklch(15% 0.04 260 / 0.8)', '--sidebar-bg': 'oklch(18% 0.04 260)' },
            'light': { '--bg': 'oklch(98% 0.01 260)', '--bg-gradient': 'radial-gradient(circle at top right, oklch(90% 0.05 200 / 0.3), transparent 50%)', '--surface': 'oklch(100% 0 0 / 0.8)', '--surface-solid': 'oklch(100% 0 0)', '--text': 'oklch(15% 0.03 260)', '--text-muted': 'oklch(45% 0.02 260)', '--border': 'oklch(90% 0.02 260)', '--primary': 'oklch(60% 0.18 250)', '--primary-glow': 'oklch(60% 0.18 250 / 0.15)', '--accent': 'oklch(55% 0.20 260)', '--input-bg': 'oklch(99% 0 0)', '--sidebar-bg': 'oklch(96% 0.01 260)' },
            'lavender': { '--bg': 'oklch(97% 0.01 290)', '--surface': 'rgba(255, 255, 255, 0.7)', '--surface-solid': 'oklch(100% 0 0)', '--text': 'oklch(25% 0.06 290)', '--text-muted': 'oklch(50% 0.05 290)', '--border': 'oklch(90% 0.03 290 / 0.6)', '--primary': 'oklch(60% 0.15 300)', '--primary-glow': 'oklch(60% 0.15 300 / 0.25)', '--accent': 'oklch(70% 0.12 250)', '--input-bg': 'rgba(255, 255, 255, 0.9)', '--sidebar-bg': 'oklch(95% 0.02 290)' },
            'sunset': { '--bg': 'oklch(18% 0.04 300)', '--bg-gradient': 'linear-gradient(135deg, oklch(25% 0.08 320) 0%, oklch(15% 0.04 300) 100%)', '--surface': 'rgba(40, 20, 50, 0.6)', '--surface-solid': 'oklch(22% 0.06 300)', '--text': 'oklch(98% 0.01 300)', '--text-muted': 'oklch(80% 0.05 320)', '--border': 'oklch(45% 0.12 330 / 0.4)', '--primary': 'oklch(75% 0.18 45)', '--primary-glow': 'oklch(75% 0.18 45 / 0.3)', '--accent': 'oklch(70% 0.25 330)', '--input-bg': 'rgba(0, 0, 0, 0.3)', '--sidebar-bg': 'oklch(15% 0.04 300)' },
            'emerald': { '--bg': 'oklch(15% 0.05 160)', '--bg-gradient': 'linear-gradient(135deg, oklch(20% 0.08 160) 0%, oklch(12% 0.04 150) 100%)', '--surface': 'rgba(15, 30, 20, 0.6)', '--surface-solid': 'oklch(18% 0.06 160)', '--text': 'oklch(98% 0.01 160)', '--text-muted': 'oklch(80% 0.05 150)', '--border': 'oklch(40% 0.12 150 / 0.4)', '--primary': 'oklch(75% 0.18 155)', '--primary-glow': 'oklch(75% 0.18 155 / 0.3)', '--accent': 'oklch(85% 0.12 180)', '--input-bg': 'rgba(0, 20, 10, 0.3)', '--sidebar-bg': 'oklch(12% 0.05 160)' },
            'cyber': { '--bg': 'oklch(12% 0.03 240)', '--bg-gradient': 'linear-gradient(180deg, oklch(15% 0.05 240) 0%, oklch(10% 0.02 240) 100%)', '--surface': 'rgba(20, 25, 40, 0.7)', '--surface-solid': 'oklch(18% 0.06 240)', '--text': 'oklch(95% 0.02 200)', '--text-muted': 'oklch(65% 0.08 220)', '--border': 'oklch(40% 0.15 190 / 0.4)', '--primary': 'oklch(80% 0.18 190)', '--primary-glow': 'oklch(80% 0.18 190 / 0.4)', '--accent': 'oklch(85% 0.22 150)', '--input-bg': 'rgba(0, 5, 20, 0.5)', '--sidebar-bg': 'oklch(10% 0.03 240)' },
            'rose': { '--bg': 'oklch(15% 0.04 15)', '--bg-gradient': 'linear-gradient(135deg, oklch(22% 0.08 15) 0%, oklch(12% 0.04 20) 100%)', '--surface': 'rgba(40, 15, 20, 0.6)', '--surface-solid': 'oklch(20% 0.06 15)', '--text': 'oklch(98% 0.01 15)', '--text-muted': 'oklch(80% 0.05 20)', '--border': 'oklch(45% 0.15 15 / 0.4)', '--primary': 'oklch(70% 0.22 15)', '--primary-glow': 'oklch(70% 0.22 15 / 0.3)', '--accent': 'oklch(80% 0.12 350)', '--input-bg': 'rgba(20, 0, 0, 0.3)', '--sidebar-bg': 'oklch(12% 0.04 15)' },
            'synthwave': { '--bg': 'oklch(15% 0.12 290)', '--bg-gradient': 'linear-gradient(180deg, oklch(12% 0.1 290) 0%, oklch(22% 0.18 320) 100%)', '--surface': 'rgba(30, 10, 50, 0.6)', '--surface-solid': 'oklch(18% 0.15 290)', '--text': 'oklch(95% 0.05 320)', '--text-muted': 'oklch(75% 0.1 300)', '--border': 'oklch(50% 0.25 320 / 0.4)', '--primary': 'oklch(65% 0.3 320)', '--primary-glow': 'oklch(65% 0.3 320 / 0.5)', '--accent': 'oklch(75% 0.25 190)', '--input-bg': 'rgba(10, 0, 30, 0.4)', '--sidebar-bg': 'oklch(12% 0.12 290)' },
            'coffee': { '--bg': 'oklch(18% 0.04 45)', '--bg-gradient': 'radial-gradient(circle at top right, oklch(25% 0.06 60 / 0.3), transparent)', '--surface': 'rgba(45, 30, 25, 0.7)', '--surface-solid': 'oklch(22% 0.05 45)', '--text': 'oklch(94% 0.03 70)', '--text-muted': 'oklch(80% 0.04 65)', '--border': 'oklch(40% 0.08 50 / 0.5)', '--primary': 'oklch(65% 0.15 65)', '--primary-glow': 'oklch(65% 0.15 65 / 0.4)', '--accent': 'oklch(75% 0.1 80)', '--input-bg': 'rgba(30, 15, 10, 0.4)', '--sidebar-bg': 'oklch(15% 0.04 45)' },
            'terminal': { '--bg': 'oklch(0% 0 0)', '--bg-gradient': 'repeating-linear-gradient(0deg, oklch(5% 0.05 140 / 0.1) 0px, transparent 2px, transparent 4px)', '--surface': 'rgba(0, 15, 0, 0.8)', '--surface-solid': 'oklch(8% 0.05 140)', '--text': 'oklch(85% 0.22 140)', '--text-muted': 'oklch(60% 0.18 140)', '--border': 'oklch(45% 0.25 140 / 0.5)', '--primary': 'oklch(75% 0.3 140)', '--primary-glow': 'oklch(75% 0.3 140 / 0.5)', '--accent': 'oklch(80% 0.2 140)', '--input-bg': 'rgba(0, 5, 0, 0.6)', '--sidebar-bg': 'oklch(3% 0 0)' },
            'platinum': { '--bg': 'oklch(90% 0 0)', '--bg-gradient': 'linear-gradient(135deg, oklch(95% 0.01 250) 0%, oklch(85% 0.02 250) 100%)', '--surface': 'rgba(255, 255, 255, 0.5)', '--surface-solid': 'oklch(95% 0 0)', '--text': 'oklch(25% 0.02 250)', '--text-muted': 'oklch(50% 0.02 250)', '--border': 'oklch(80% 0.02 250 / 0.5)', '--primary': 'oklch(45% 0.05 250)', '--primary-glow': 'oklch(45% 0.05 250 / 0.2)', '--accent': 'oklch(60% 0.05 250)', '--input-bg': 'rgba(255, 255, 255, 0.8)', '--sidebar-bg': 'oklch(88% 0 0)' },
            'dracula': { '--bg': 'oklch(20% 0.06 270)', '--bg-gradient': 'linear-gradient(135deg, oklch(20% 0.06 270) 0%, oklch(15% 0.05 260) 100%)', '--surface': 'rgba(40, 42, 54, 0.8)', '--surface-solid': 'oklch(25% 0.05 270)', '--text': 'oklch(95% 0.02 270)', '--text-muted': 'oklch(70% 0.1 260)', '--border': 'oklch(40% 0.1 265 / 0.5)', '--primary': 'oklch(70% 0.25 330)', '--primary-glow': 'oklch(70% 0.25 330 / 0.3)', '--accent': 'oklch(75% 0.2 140)', '--input-bg': 'rgba(0, 0, 0, 0.2)', '--sidebar-bg': 'oklch(18% 0.06 270)' },
            'oceanic': { '--bg': 'oklch(15% 0.05 240)', '--bg-gradient': 'radial-gradient(circle at top left, oklch(25% 0.1 220 / 0.3), transparent 60%)', '--surface': 'rgba(10, 25, 47, 0.7)', '--surface-solid': 'oklch(18% 0.06 240)', '--text': 'oklch(90% 0.05 200)', '--text-muted': 'oklch(60% 0.05 220)', '--border': 'oklch(35% 0.1 220 / 0.4)', '--primary': 'oklch(75% 0.15 190)', '--primary-glow': 'oklch(75% 0.15 190 / 0.3)', '--accent': 'oklch(80% 0.1 230)', '--input-bg': 'rgba(10, 25, 47, 0.4)', '--sidebar-bg': 'oklch(12% 0.05 240)' },
            'vintage': { '--bg': 'oklch(94% 0.03 85)', '--bg-gradient': 'linear-gradient(135deg, oklch(96% 0.02 85) 0%, oklch(92% 0.04 80) 100%)', '--surface': 'rgba(250, 245, 235, 0.9)', '--surface-solid': 'oklch(95% 0.02 85)', '--text': 'oklch(30% 0.05 60)', '--text-muted': 'oklch(55% 0.06 60)', '--border': 'oklch(80% 0.05 70 / 0.5)', '--primary': 'oklch(50% 0.15 30)', '--primary-glow': 'oklch(50% 0.15 30 / 0.15)', '--accent': 'oklch(55% 0.12 250)', '--input-bg': 'rgba(255, 255, 255, 0.6)', '--sidebar-bg': 'oklch(92% 0.03 85)' },
            'noite_iluminada': { '--bg': 'oklch(10% 0.01 260)', '--bg-gradient': 'linear-gradient(135deg, oklch(12% 0.01 260) 0%, oklch(8% 0.01 260) 100%)', '--surface': 'rgba(25, 30, 35, 0.6)', '--surface-solid': 'oklch(16% 0.02 260)', '--text': 'oklch(98% 0 0)', '--text-muted': 'oklch(70% 0.05 260)', '--border': 'oklch(25% 0.02 260 / 0.5)', '--primary': 'oklch(72% 0.18 45)', '--primary-glow': 'oklch(72% 0.18 45 / 0.3)', '--accent': 'oklch(75% 0.15 190)', '--input-bg': 'rgba(255, 255, 255, 0.05)', '--sidebar-bg': 'oklch(8% 0.01 260)' },
            'carnaval': { '--bg': 'oklch(99% 0 0)', '--bg-gradient': 'linear-gradient(135deg, oklch(98% 0.01 250) 0%, oklch(99% 0 0) 100%)', '--surface': 'rgba(255, 255, 255, 0.9)', '--surface-solid': 'oklch(100% 0 0)', '--text': 'oklch(20% 0.05 260)', '--text-muted': 'oklch(60% 0.05 260)', '--border': 'oklch(90% 0.02 260)', '--primary': 'oklch(55% 0.22 260)', '--primary-glow': 'oklch(55% 0.22 260 / 0.2)', '--accent': 'oklch(80% 0.18 85)', '--input-bg': 'oklch(96% 0.01 260)', '--sidebar-bg': 'oklch(96% 0.01 250)' },
            'bouquet': { '--bg': 'oklch(96% 0.02 350)', '--bg-gradient': 'linear-gradient(135deg, oklch(98% 0.02 340) 0%, oklch(94% 0.04 355) 50%, oklch(96% 0.02 350) 100%)', '--surface': 'rgba(255, 250, 252, 0.85)', '--surface-solid': 'oklch(98% 0.02 350)', '--text': 'oklch(35% 0.06 345)', '--text-muted': 'oklch(60% 0.05 350)', '--border': 'oklch(85% 0.04 350 / 0.6)', '--primary': 'oklch(70% 0.18 355)', '--primary-glow': 'oklch(70% 0.18 355 / 0.25)', '--accent': 'oklch(78% 0.12 45)', '--input-bg': 'oklch(96% 0.02 350)', '--sidebar-bg': 'oklch(92% 0.03 350)' },
            'rose_garden': { '--bg': 'oklch(96% 0.02 355)', '--bg-gradient': 'linear-gradient(180deg, oklch(98% 0.02 350) 0%, oklch(94% 0.04 355) 50%, oklch(96% 0.02 355) 100%)', '--surface': 'rgba(255, 250, 252, 0.9)', '--surface-solid': 'oklch(97% 0.02 355)', '--text': 'oklch(30% 0.08 345)', '--text-muted': 'oklch(55% 0.06 350)', '--border': 'oklch(88% 0.05 355 / 0.7)', '--primary': 'oklch(72% 0.22 10)', '--primary-glow': 'oklch(72% 0.22 10 / 0.35)', '--accent': 'oklch(75% 0.15 40)', '--input-bg': 'oklch(95% 0.02 355)', '--sidebar-bg': 'oklch(92% 0.03 355)' },
            'creme': { '--bg': '#F5E4D4', '--bg-gradient': 'linear-gradient(135deg, oklch(95% 0.04 70) 0%, oklch(92% 0.05 75) 100%)', '--surface': 'rgba(255, 252, 245, 0.9)', '--surface-solid': 'oklch(95% 0.03 75)', '--text': '#3F362E', '--text-muted': 'oklch(45% 0.04 50)', '--border': 'oklch(70% 0.06 70 / 0.6)', '--primary': '#3F362E', '--primary-glow': 'oklch(25% 0.04 45 / 0.3)', '--accent': 'oklch(55% 0.12 35)', '--input-bg': 'oklch(98% 0.02 75)', '--sidebar-bg': 'oklch(92% 0.03 75)' },
            'glass': { '--bg': 'oklch(16% 0.06 260)', '--bg-gradient': 'radial-gradient(circle at 25% 15%, oklch(42% 0.18 250 / 0.15) 0%, transparent 40%)', '--surface': 'oklch(28% 0.10 260 / 0.35)', '--surface-solid': 'oklch(20% 0.06 260)', '--text': 'oklch(99% 0.01 260)', '--text-muted': 'oklch(70% 0.04 260)', '--border': 'oklch(55% 0.10 260 / 0.12)', '--primary': 'oklch(72% 0.22 250)', '--primary-glow': 'oklch(72% 0.22 250 / 0.2)', '--accent': 'oklch(82% 0.15 200)', '--input-bg': 'oklch(30% 0.10 260 / 0.2)', '--sidebar-bg': 'oklch(18% 0.06 260)' }
        };

        const selected = themes[this.currentTheme] || themes['dark'];
        Object.entries(selected).forEach(([key, value]) => root.style.setProperty(key, value));
    }

    // ── Main UI update ──
    updateUI() {
        this.renderGamification();
        this.renderActivityChart();
        this.updateAnalytics();
    }

    // ── Render gamification / level badge / progress ──
    renderGamification() {
        const totalPoints = this.charsSaved || 0;
        const info = this.calculateLevel(totalPoints);

        // Level Badge
        const levelBadge = document.getElementById('userLevelBadge');
        const levelNames = this.t('levels') || [];
        const name = levelNames[Math.min(info.level - 1, levelNames.length - 1)] || 'PRO';
        if (levelBadge) {
            levelBadge.textContent = name + ' \u2022 Lvl ' + info.level;
        }

        // Progress bar
        const expFill = document.getElementById('expFill');
        if (expFill) {
            expFill.style.width = info.progressPercent + '%';
        }

        // Chars detail
        const charsDetail = document.getElementById('charsDetail');
        if (charsDetail) {
            charsDetail.textContent = totalPoints.toLocaleString() + ' / ' + info.nextThreshold.toLocaleString() + ' ' + (this.t('chars_label') || 'CHARS');
        }

        // Percent detail
        const percentDetail = document.getElementById('percentDetail');
        if (percentDetail) {
            percentDetail.textContent = Math.round(info.progressPercent) + '%';
        }

        // Time saved message
        const timeSavedMsg = document.getElementById('timeSavedMsg');
        if (timeSavedMsg) {
            const hours = (totalPoints / 12000).toFixed(1);
            timeSavedMsg.innerHTML = (this.t('you_saved') || 'Voc\u00ea j\u00e1 economizou') + ' <strong>' + hours + ' ' + (this.t('time_saved_hours') || 'horas de vida') + '</strong>!';
        }

        // Snippet count
        const snippetCount = document.getElementById('snippetCount');
        if (snippetCount) {
            snippetCount.textContent = Object.keys(this.snippets).length;
        }

        // Expansion count
        const expansionCount = document.getElementById('expansionCount');
        if (expansionCount) {
            expansionCount.textContent = (this.charsSaved || 0).toLocaleString();
        }
    }

    // ── Render weekly activity chart ──
    renderActivityChart() {
        const chartContainer = document.querySelector('.activity-chart');
        if (!chartContainer) return;

        chartContainer.innerHTML = '';
        const today = new Date();
        const last7Days = [];

        // Weekday labels
        const weekdaysContainer = document.getElementById('weekdaysContainer');
        if (weekdaysContainer) {
            const weekdays = this.t('weekdays') || ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];
            weekdaysContainer.innerHTML = weekdays.map(function(day) { return '<span>' + day + '</span>'; }).join('');
        }

        for (let i = 6; i >= 0; i--) {
            const d = new Date();
            d.setDate(today.getDate() - i);
            last7Days.push(d.toISOString().split('T')[0]);
        }

        const counts = last7Days.map(function(date) { return this.dailyStats[date] || 0; }.bind(this));
        const maxCount = Math.max.apply(null, counts.concat([1]));

        counts.forEach(function(count, index) {
            const bar = document.createElement('div');
            bar.className = 'chart-bar';
            if (index === 6) bar.classList.add('active');
            const height = Math.max(5, (count / maxCount) * 100);
            bar.style.height = height + '%';
            bar.title = count + ' expans\u00f5es em ' + last7Days[index];
            chartContainer.appendChild(bar);
        });
    }

    // ── Update top snippets & variables, time saved ──
    updateAnalytics() {
        // Time saved hours
        const timeSavedHours = Math.round((this.charsSaved / 200 / 60) * 10) / 10;
        const timeSavedHoursElement = document.getElementById('timeSavedHours');
        if (timeSavedHoursElement) {
            if (timeSavedHours < 1) {
                timeSavedHoursElement.textContent = Math.round(timeSavedHours * 60) + 'min';
            } else {
                timeSavedHoursElement.textContent = timeSavedHours + 'h';
            }
        }

        // Top 5 snippets
        const topSnippetsList = document.getElementById('topSnippetsList');
        if (topSnippetsList) {
            const sortedSnippets = Object.entries(this.snippets)
                .map(function(entry) { return { trigger: entry[0], usage: entry[1].usage || 0 }; })
                .sort(function(a, b) { return b.usage - a.usage; })
                .slice(0, 5);

            if (sortedSnippets.length === 0) {
                topSnippetsList.innerHTML = '<p style="font-size:11px;color:var(--text-muted);text-align:center;padding:20px;">Crie seus primeiros promptos para ver estat\u00edsticas!</p>';
            } else {
                var maxUsage = sortedSnippets[0].usage || 1;
                topSnippetsList.innerHTML = sortedSnippets.map(function(snippet, index) {
                    return '<div class="top-snippet-item">' +
                        '<div class="top-snippet-rank">' + (index + 1) + '</div>' +
                        '<div class="top-snippet-info">' +
                        '<div style="display:flex;align-items:center;gap:8px;">' +
                        '<span class="top-snippet-trigger">' + snippet.trigger + '</span>' +
                        '</div>' +
                        '<div class="top-snippet-count">' + snippet.usage + ' usos</div>' +
                        '<div class="top-snippet-bar">' +
                        '<div class="top-snippet-bar-fill" style="width:' + ((snippet.usage / maxUsage) * 100) + '%"></div>' +
                        '</div>' +
                        '</div>' +
                        '</div>';
                }).join('');
            }
        }

        // Top 5 variables
        var topVariablesList = document.getElementById('topVariablesList');
        if (topVariablesList) {
            chrome.storage.local.get(['variableUsage'], function(data) {
                var variableUsage = data.variableUsage || {};
                var sortedVariables = Object.entries(variableUsage)
                    .map(function(entry) { return { name: entry[0], count: entry[1] }; })
                    .sort(function(a, b) { return b.count - a.count; })
                    .slice(0, 5);

                if (sortedVariables.length === 0) {
                    topVariablesList.innerHTML = '<p style="font-size:11px;color:var(--text-muted);text-align:center;padding:20px;">Use vari\u00e1veis para ver estat\u00edsticas!</p>';
                } else {
                    var maxCount = sortedVariables[0].count || 1;
                    topVariablesList.innerHTML = sortedVariables.map(function(variable, index) {
                        return '<div class="top-variable-item">' +
                            '<div class="top-variable-rank">' + (index + 1) + '</div>' +
                            '<div class="top-variable-info">' +
                            '<div style="display:flex;align-items:center;gap:8px;">' +
                            '<span class="top-variable-name">{{' + variable.name + '}}</span>' +
                            '</div>' +
                            '<div class="top-variable-count">' + variable.count + ' usos</div>' +
                            '<div class="top-variable-bar">' +
                            '<div class="top-variable-bar-fill" style="width:' + ((variable.count / maxCount) * 100) + '%"></div>' +
                            '</div>' +
                            '</div>' +
                            '</div>';
                    }).join('');
                }
            });
        }
    }
}

document.addEventListener('DOMContentLoaded', function() {
    window.analyticsManager = new AnalyticsManager();
});
