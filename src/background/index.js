/**
 * 🔧 BACKGROUND SERVICE WORKER
 * Service worker minimalista para Manifest V3
 * @version 1.26.0
 */

class BackgroundManager {
    constructor() {
        this.setupEventListeners();
        this.initializeExtension();
    }

    setupEventListeners() {
        // Instalação
        chrome.runtime.onInstalled.addListener((details) => {
            this.handleInstallation(details);
        });

        // Startup
        chrome.runtime.onStartup.addListener(() => {
            this.handleStartup();
        });

        // Mensagens
        chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
            this.handleMessage(request, sender, sendResponse);
            return true;
        });

        // Menu de contexto — criação em handleInstallation(); listener aqui
        chrome.contextMenus.onClicked.addListener((info, tab) => {
            if (info.menuItemId === "save-to-prompto" && info.selectionText) {
                chrome.tabs.sendMessage(tab.id, {
                    action: "openCaptureModal",
                    text: info.selectionText
                }).catch(() => { });
            }
        });

        // Atalhos de teclado
        chrome.commands.onCommand.addListener((command) => {
            if (command === "open-dashboard") {
                chrome.tabs.create({
                    url: chrome.runtime.getURL('dashboard.html')
                });
            }
        });

        // Alarmes (backup automático)
        chrome.alarms.onAlarm.addListener((alarm) => {
            if (alarm.name === 'autoBackup') {
                this.performAutoBackup();
            }
        });
    }

    async initializeExtension() {
        const data = await chrome.storage.local.get(['isFirstInstall']);
        if (!data.isFirstInstall) {
            await this.setupDefaultSettings();
        }
        // MV3: service worker pode reiniciar a qualquer momento, sempre reagendar
        await this.scheduleAutoBackup();
    }

    async handleInstallation(details) {
        console.log('Prompto instalado:', details.reason);

        if (details.reason === 'install') {
            await this.setupDefaultSettings();
            chrome.tabs.create({
                url: chrome.runtime.getURL('welcome.html')
            });
        }

        // Context menu — idempotent: remove old if present, then create
        try { await chrome.contextMenus.remove('save-to-prompto'); } catch (e) { /* first install */ }
        chrome.contextMenus.create({
            id: "save-to-prompto",
            title: "Salvar seleção como Prompto",
            contexts: ["selection"]
        });

        this.updateBadge(true);
    }

    async handleStartup() {
        const data = await chrome.storage.local.get(['isEnabled']);
        this.updateBadge(data.isEnabled !== false);
        // scheduleAutoBackup() already called by initializeExtension()
    }

    async setupDefaultSettings() {
        const defaultSnippets = {
            '/email': { e: 'seu.email@exemplo.com', g: 'Contato', t: 'text', u: 0 },
            '/tel': { e: '(11) 99999-9999', g: 'Contato', t: 'text', u: 0 },
            '/nome': { e: 'Seu Nome Completo', g: 'Pessoal', t: 'text', u: 0 },
            '/obg': { e: 'Obrigado pelo seu contato!', g: 'Geral', t: 'text', u: 0 }
        };

        const defaultAutoBackupConfig = {
            enabled: true,
            frequency: 'weekly',
            dayOfWeek: 1,
            time: '09:00',
            customDays: []
        };

        await chrome.storage.local.set({
            snippets: defaultSnippets,
            isEnabled: true,
            isFirstInstall: true,
            expansionCount: 0,
            charsSaved: 0,
            formattingEnabled: true,
            installDate: Date.now(),
            version: chrome.runtime.getManifest().version,
            autoBackupConfig: defaultAutoBackupConfig,
            theme: 'dark',
            language: 'pt-BR'
        });
    }

    async handleMessage(request, sender, sendResponse) {
        try {
            switch (request.action) {
                case 'getSnippets':
                    const data = await chrome.storage.local.get(['snippets']);
                    sendResponse({ snippets: data.snippets || {} });
                    break;

                case 'incrementExpansion':
                    await this.incrementExpansionCount(request.charsSaved || 0);
                    sendResponse({ success: true });
                    break;

                case 'updateBadge':
                    this.updateBadge(request.enabled);
                    sendResponse({ success: true });
                    break;

                case 'updateAutoBackupConfig':
                    await chrome.storage.local.set({ autoBackupConfig: request.config });
                    await this.scheduleAutoBackup();
                    sendResponse({ success: true });
                    break;

                case 'lookupCNPJ':
                    sendResponse(await this.lookupCNPJ(request.cnpj));
                    break;

                case 'lookupCEP':
                    sendResponse(await this.lookupCEP(request.cep));
                    break;

                case 'lookupCotacao':
                    sendResponse(await this.lookupCotacao(request.moeda, request.oficial === true));
                    break;

                case 'lookupClima':
                    sendResponse(await this.lookupClima(request.cidade));
                    break;

                case 'openUrl': {
                    const safe = this.validateOpenUrl(request.url);
                    if (!safe) {
                        sendResponse({ error: 'URL inválida ou bloqueada' });
                        break;
                    }
                    try {
                        await chrome.tabs.create({ url: safe });
                        sendResponse({ success: true });
                    } catch (e) {
                        sendResponse({ error: e.message });
                    }
                    break;
                }

                default:
                    sendResponse({ error: 'Ação não reconhecida' });
            }
        } catch (error) {
            console.error('Erro:', error);
            sendResponse({ error: error.message });
        }
    }

    validateOpenUrl(raw) {
        const BLOCKED_SCHEMES = ['javascript', 'data', 'vbscript', 'file'];
        let u = String(raw || '').trim();
        if (!u) return null;
        if (!/^[a-z][a-z0-9+.\-]*:/i.test(u)) u = 'https://' + u;
        const m = u.match(/^([a-z][a-z0-9+.\-]*):/i);
        if (!m) return null;
        const scheme = m[1].toLowerCase();
        if (BLOCKED_SCHEMES.indexOf(scheme) !== -1) return null;
        if (scheme === 'http' || scheme === 'https') {
            try {
                const parsed = new URL(u);
                if (!parsed.hostname) return null;
                return parsed.href;
            } catch (e) { return null; }
        }
        // esquema custom: exige "://" (ex.: zoommtg://zoom.us/join)
        if (!/^[a-z][a-z0-9+.\-]*:\/\//i.test(u)) return null;
        return u;
    }

    // ========================================
    // 🔎 CONSULTAS CNPJ / CEP (cadeia de fallback)
    // ========================================

    /**
     * Provedores de CNPJ em ordem de preferência. O formato de saída de todos
     * é normalizado para o schema BrasilAPI, que é o que as UIs já consomem.
     */
    get cnpjProviders() {
        return [
            {
                name: 'opencnpj',
                url: (cnpj) => `https://api.opencnpj.org/${cnpj}`,
                normalize: (d) => ({
                    ...d,
                    cnae_fiscal_descricao: (Array.isArray(d.cnaes) && d.cnaes.find((c) => c.is_principal)?.descricao) || '',
                    descricao_situacao_cadastral: d.situacao_cadastral || '',
                    ddd_telefone_1: Array.isArray(d.telefones) && d.telefones.length
                        ? `${d.telefones[0].ddd || ''}${d.telefones[0].numero || ''}`
                        : ''
                })
            },
            {
                name: 'minhareceita',
                url: (cnpj) => `https://minhareceita.org/${cnpj}`,
                normalize: (d) => d
            },
            {
                name: 'brasilapi',
                url: (cnpj) => `https://brasilapi.com.br/api/cnpj/v1/${cnpj}`,
                normalize: (d) => d
            }
        ];
    }

    /**
     * Provedores de CEP em ordem de preferência. Saída normalizada no schema
     * ViaCEP (logradouro/bairro/localidade/uf/ibge).
     */
    get cepProviders() {
        return [
            {
                name: 'viacep',
                url: (cep) => `https://viacep.com.br/ws/${cep}/json/`,
                normalize: (d) => (d && d.erro) ? null : d
            },
            {
                name: 'brasilapi-v2',
                url: (cep) => `https://brasilapi.com.br/api/cep/v2/${cep}`,
                normalize: (d) => ({
                    cep: d.cep || '',
                    logradouro: d.street || '',
                    complemento: '',
                    bairro: d.neighborhood || '',
                    localidade: d.city || '',
                    uf: d.state || '',
                    ibge: (d.ibge && d.ibge.city) || ''
                })
            }
        ];
    }

    /**
     * GET com timeout curto: uma API lenta não pode travar a cadeia nem a
     * expansão que está esperando por ela.
     * @param {string} url
     * @param {number} timeoutMs
     * @returns {Promise<Object|null>}
     */
    async fetchJson(url, timeoutMs = 8000) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        try {
            const res = await fetch(url, { signal: controller.signal });
            if (!res.ok) return null;
            return await res.json();
        } finally {
            clearTimeout(timer);
        }
    }

    /**
     * Percorre a cadeia e devolve o primeiro resultado utilizável.
     * @param {Array} providers
     * @param {string} value - valor já limpo (só dígitos)
     * @returns {Promise<Object|null>}
     */
    async lookupWithFallback(providers, value) {
        for (const provider of providers) {
            try {
                const data = await this.fetchJson(provider.url(value));
                const normalized = data ? provider.normalize(data, value) : null;
                if (normalized) return normalized;
            } catch (e) {
                // Provedor fora do ar ou sem o registro: segue para o próximo.
            }
        }
        return null;
    }

    async lookupCNPJ(cnpj) {
        const clean = String(cnpj || '').replace(/\D/g, '');
        if (clean.length !== 14) return { ok: false, error: 'CNPJ inválido' };
        const data = await this.lookupWithFallback(this.cnpjProviders, clean);
        return data ? { ok: true, data } : { ok: false, error: 'CNPJ não encontrado' };
    }

    async lookupCEP(cep) {
        const clean = String(cep || '').replace(/\D/g, '');
        if (clean.length !== 8) return { ok: false, error: 'CEP inválido' };
        const data = await this.lookupWithFallback(this.cepProviders, clean);
        return data ? { ok: true, data } : { ok: false, error: 'CEP não encontrado' };
    }

    // ========================================
    // 💱 COTAÇÃO DE MOEDAS
    // ========================================

    /**
     * Provedores de câmbio. O primário é o oficial (BACEN/PTAX); o AwesomeAPI
     * só entra quando o BACEN não responde.
     *
     * Usamos CotacaoMoedaPeriodo (janela de 7 dias terminando hoje) em vez de
     * CotacaoMoedaDia: a PTAX só existe em dia útil, e num fim de semana ou
     * feriado o "dia" devolve value:[]. Com o período, o último boletim útil
     * vem na mesma resposta — uma requisição em vez de sair retrocedendo.
     */
    get cotacaoProviders() {
        return [
            {
                name: 'bacen-ptax',
                // Olinda exige a data em MM-DD-AAAA.
                url: (moeda) => {
                    const fmt = (d) => `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}-${d.getFullYear()}`;
                    const fim = new Date();
                    const inicio = new Date(fim.getTime() - 7 * 86400000);
                    return 'https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/' +
                        'CotacaoMoedaPeriodo(moeda=@moeda,dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao)' +
                        `?@moeda='${moeda}'&@dataInicial='${fmt(inicio)}'&@dataFinalCotacao='${fmt(fim)}'&$format=json`;
                },
                normalize: (d, moeda) => {
                    const linhas = Array.isArray(d && d.value) ? d.value : [];
                    if (!linhas.length) return null;
                    // Prefere o boletim de Fechamento (a PTAX oficial do dia);
                    // se o dia ainda não fechou, usa o boletim mais recente.
                    const fechamentos = linhas.filter((l) => /fechamento/i.test(l.tipoBoletim || ''));
                    const linha = fechamentos.length ? fechamentos[fechamentos.length - 1] : linhas[linhas.length - 1];
                    if (!linha || typeof linha.cotacaoCompra !== 'number') return null;
                    return {
                        moeda: moeda,
                        compra: linha.cotacaoCompra,
                        venda: linha.cotacaoVenda,
                        data: (linha.dataHoraCotacao || '').slice(0, 10),
                        hora: (linha.dataHoraCotacao || '').slice(11, 19),
                        boletim: linha.tipoBoletim || '',
                        fonte: 'PTAX'
                    };
                }
            },
            {
                name: 'awesomeapi',
                url: (moeda) => `https://economia.awesomeapi.com.br/last/${moeda}-BRL`,
                normalize: (d, moeda) => {
                    if (!d) return null;
                    const chave = Object.keys(d)[0];
                    const q = chave ? d[chave] : null;
                    if (!q || !q.bid) return null;
                    const partes = String(q.create_date || '').split(' ');
                    return {
                        moeda: q.code || moeda,
                        compra: parseFloat(q.bid),
                        venda: parseFloat(q.ask),
                        data: partes[0] || '',
                        hora: partes[1] || '',
                        variacao: parseFloat(q.varBid || '0'),
                        boletim: '',
                        fonte: 'AwesomeAPI'
                    };
                }
            }
        ];
    }

    /**
     * @param {string} moeda - código ISO de 3 letras (USD, EUR, GBP...)
     * @param {boolean} oficial - true restringe ao BACEN/PTAX (variável {{ptax:}})
     */
    async lookupCotacao(moeda, oficial = false) {
        const codigo = String(moeda || '').trim().toUpperCase();
        if (!/^[A-Z]{3}$/.test(codigo)) return { ok: false, error: 'Moeda inválida' };
        const providers = oficial
            ? this.cotacaoProviders.filter((p) => p.name === 'bacen-ptax')
            : this.cotacaoProviders;
        const data = await this.lookupWithFallback(providers, codigo);
        return data ? { ok: true, data } : { ok: false, error: 'Cotação não encontrada' };
    }

    // ========================================
    // 🌤️ CLIMA (Open-Meteo)
    // ========================================

    /**
     * Clima via Open-Meteo (https://open-meteo.com): sem chave, com CORS,
     * gratuito para uso não comercial (~10k chamadas/dia).
     *
     * ATRIBUIÇÃO OBRIGATÓRIA: os dados de previsão são do Open-Meteo,
     * licenciados sob Creative Commons Attribution 4.0 International
     * (CC BY 4.0). Não remova esta menção ao reaproveitar este código.
     *
     * São duas chamadas: geocoding (cidade -> lat/lon) e forecast.
     * Não há segundo provedor — se falhar, devolve ok:false e o chamador
     * troca por placeholder sem travar a expansão.
     */
    async lookupClima(cidade) {
        const nome = String(cidade || '').trim();
        if (!nome) return { ok: false, error: 'Cidade inválida' };
        try {
            const geo = await this.fetchJson('https://geocoding-api.open-meteo.com/v1/search' +
                `?name=${encodeURIComponent(nome)}&count=1&language=pt&format=json`);
            const lugar = geo && Array.isArray(geo.results) ? geo.results[0] : null;
            if (!lugar) return { ok: false, error: 'Cidade não encontrada' };

            const fc = await this.fetchJson('https://api.open-meteo.com/v1/forecast' +
                `?latitude=${encodeURIComponent(lugar.latitude)}&longitude=${encodeURIComponent(lugar.longitude)}` +
                '&current=temperature_2m,weather_code' +
                '&daily=weather_code,temperature_2m_max,temperature_2m_min' +
                `&timezone=${encodeURIComponent(lugar.timezone || 'auto')}&forecast_days=2`);
            if (!fc || !fc.current) return { ok: false, error: 'Previsão indisponível' };

            const daily = fc.daily || {};
            return {
                ok: true,
                data: {
                    cidade: lugar.name || nome,
                    uf: lugar.admin1 || '',
                    pais: lugar.country || '',
                    temp: fc.current.temperature_2m,
                    codigo: fc.current.weather_code,
                    max: Array.isArray(daily.temperature_2m_max) ? daily.temperature_2m_max[0] : null,
                    min: Array.isArray(daily.temperature_2m_min) ? daily.temperature_2m_min[0] : null,
                    data: (fc.current.time || '').slice(0, 10)
                }
            };
        } catch (e) {
            return { ok: false, error: 'Clima indisponível' };
        }
    }

    async incrementExpansionCount(savedChars) {
        const data = await chrome.storage.local.get(['expansionCount', 'charsSaved']);

        await chrome.storage.local.set({
            expansionCount: (data.expansionCount || 0) + 1,
            charsSaved: (data.charsSaved || 0) + savedChars
        });
    }

    updateBadge(enabled) {
        chrome.action.setBadgeText({
            text: enabled ? '' : 'OFF'
        });
        chrome.action.setBadgeBackgroundColor({
            color: enabled ? '#00C853' : '#FF1744'
        });
    }

    async performAutoBackup() {
        try {
            const data = await chrome.storage.local.get(['autoBackupConfig', 'lastAutoBackup']);
            const config = data.autoBackupConfig;
            if (!config || config.enabled === false) return;

            const now = new Date();
            const lastBackup = data.lastAutoBackup ? new Date(data.lastAutoBackup) : null;
            if (!this.shouldPerformBackup(now, lastBackup, config)) return;

            console.log('🔄 Executando backup automático...');
            const backupData = await this.createBackupData();
            await this.saveAutoBackup(backupData);
            await chrome.storage.local.set({ lastAutoBackup: now.toISOString() });
            console.log('✅ Backup automático concluído:', backupData.name);

            // Toast visual na aba ativa
            try {
                const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
                if (tab?.id) {
                    chrome.tabs.sendMessage(tab.id, {
                        action: 'showToast',
                        message: 'Backup automático realizado! ☁️',
                        type: 'info',
                        duration: 4000
                    }).catch(() => { });
                }
            } catch (e) { }
        } catch (error) {
            console.error('❌ Erro no backup automático:', error);
        }
    }

    shouldPerformBackup(now, lastBackup, config) {
        const [targetHour, targetMinute] = (config.time || '09:00').split(':').map(Number);
        const scheduledTime = new Date(now);
        scheduledTime.setHours(targetHour, targetMinute, 0, 0);
        if (now < scheduledTime) return false;
        if (!lastBackup) return true;

        const today = new Date(now); today.setHours(0, 0, 0, 0);
        const lastDay = new Date(lastBackup); lastDay.setHours(0, 0, 0, 0);
        if (lastDay.getTime() === today.getTime()) return false;

        switch (config.frequency) {
            case 'daily': return true;
            case 'weekly': return now.getDay() === (config.dayOfWeek !== undefined ? Number(config.dayOfWeek) : 1);
            case 'custom': return config.customDays?.includes(now.getDate()) ?? false;
            default: return false;
        }
    }

    async createBackupData() {
        const data = await chrome.storage.local.get(['snippets', 'expansionCount', 'charsSaved', 'formattingEnabled', 'isEnabled']);
        const now = new Date();
        return {
            id: 'auto_' + Date.now(),
            name: `Backup Automático ${now.toLocaleDateString('pt-BR')} ${now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`,
            timestamp: now.toISOString(),
            type: 'automatic',
            data: {
                snippets: data.snippets || {},
                expansionCount: data.expansionCount || 0,
                charsSaved: data.charsSaved || 0,
                formattingEnabled: data.formattingEnabled !== false,
                isEnabled: data.isEnabled !== false
            },
            stats: {
                totalSnippets: Object.keys(data.snippets || {}).length,
                totalGroups: new Set(Object.values(data.snippets || {}).map(s => s.g || s.group)).size
            }
        };
    }

    async saveAutoBackup(backupData) {
        const data = await chrome.storage.local.get(['autoBackups']);
        let autoBackups = data.autoBackups || [];
        autoBackups.unshift(backupData);
        if (autoBackups.length > 7) autoBackups = autoBackups.slice(0, 7);
        await chrome.storage.local.set({ autoBackups });
        console.log(`💾 Backups automáticos: ${autoBackups.length}/7`);
    }

    async scheduleAutoBackup() {
        try {
            const data = await chrome.storage.local.get(['autoBackupConfig']);
            const config = data.autoBackupConfig;

            // Sempre limpa antes de recriar (chrome.alarms.create ignora se já existe)
            await chrome.alarms.clear('autoBackup');

            if (!config || config.enabled === false) {
                console.log('🔄 Backup automático: Desativado');
                return;
            }

            await chrome.alarms.create('autoBackup', {
                delayInMinutes: 1,
                periodInMinutes: 20
            });
            console.log('🔄 Backup automático: Agendado', config);
        } catch (error) {
            console.error('Erro ao agendar backup:', error);
        }
    }
}

// Inicializar
new BackgroundManager();
