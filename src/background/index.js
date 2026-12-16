/**
 * 🔧 BACKGROUND SERVICE WORKER
 * Service worker minimalista para Manifest V3
 * @version 1.26.0
 */

// Dicionário de traduções (mesmo locales.js usado pelo content script) para os
// textos do omnibox. Em try/catch para nunca derrubar o service worker.
try { importScripts('/locales.js'); } catch (e) { /* usa fallback com a chave */ }
// Leitor de lembretes (lerLembrete/formatarDuracao) compartilhado com a barra de bangs.
try { importScripts('/shared.js'); } catch (e) { console.warn('[Lembretes] shared.js indisponível:', e && e.message); }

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
            // Mensagem destinada à página offscreen (download de backup)
            if (request && request.target === 'offscreen') return false;
            this.handleMessage(request, sender, sendResponse);
            return true;
        });

        // Menu de contexto — criação em ensureContextMenus(); listener aqui
        chrome.contextMenus.onClicked.addListener((info, tab) => {
            if (info.menuItemId === "save-to-prompto" && info.selectionText) {
                chrome.tabs.sendMessage(tab.id, {
                    action: "openCaptureModal",
                    text: info.selectionText
                }).catch(() => { });
            } else if (typeof info.menuItemId === 'string' && info.menuItemId.indexOf('lembrar-') === 0) {
                this.lembreteDoMenu(info, tab);
            } else if (info.menuItemId === "open-bang-bar") {
                // Caminho sem teclado: sempre funciona, mesmo quando a página
                // engole o atalho ou o teclado do usuário não entrega o combo.
                this.toggleBangBarInActiveTab();
            }
        });

        // Atalhos de teclado
        chrome.commands.onCommand.addListener((command) => {
            if (command === "open-dashboard") {
                chrome.tabs.create({
                    url: chrome.runtime.getURL('dashboard.html')
                });
            } else if (command === "open-bang-bar") {
                this.toggleBangBarInActiveTab();
            }
        });

        // Omnibox (barra de endereço): "!" + Espaço/Tab abre um bang. Diferente
        // do Ctrl+Space, funciona em qualquer página — inclusive edge://newtab
        // e chrome://newtab, onde o content script não roda.
        chrome.omnibox.onInputChanged.addListener((text, suggest) => this.omniboxSuggest(text, suggest));
        chrome.omnibox.onInputEntered.addListener((text, disposition) => this.omniboxEntered(text, disposition));

        // Alarmes (backup automático)
        chrome.alarms.onAlarm.addListener((alarm) => {
            if (alarm.name === 'autoBackup') {
                this.performAutoBackup();
            } else if (alarm.name === 's360AutoBackup') {
                this.performS360AutoBackup();
            } else if (alarm.name.indexOf(this.LEMBRETE_ALARME) === 0) {
                this.dispararLembrete(alarm.name.slice(this.LEMBRETE_ALARME.length));
            } else if (alarm.name.indexOf(this.LEMBRETE_REPETIR) === 0) {
                this.repetirSomLembrete(alarm.name);
            } else if (alarm.name === 'lembretesTick') {
                this.atualizarBadgeLembretes();
            }
        });

        // Notificações do despertador (permissão opcional: a API só existe
        // depois que o usuário a concede — registra já ou quando chegar).
        this.registrarNotificacoes();
        if (chrome.permissions && chrome.permissions.onAdded) {
            chrome.permissions.onAdded.addListener(() => this.registrarNotificacoes());
        }

        // Dados do S360 mudaram: garante o backup automático (respeitando os 3 dias)
        chrome.storage.onChanged.addListener((changes, area) => {
            if (area === 'local' && (changes.s360_links_v1 || changes.stamps || changes.snippets)) {
                this.ensureS360AutoBackup();
            }
        });
    }

    async initializeExtension() {
        const data = await chrome.storage.local.get(['isFirstInstall']);
        if (!data.isFirstInstall) {
            await this.setupDefaultSettings();
        }
        // Recriado a cada start do service worker: garante os menus também em
        // recarga de extensão desempacotada (nem sempre dispara onInstalled).
        await this.ensureContextMenus();
        // MV3: service worker pode reiniciar a qualquer momento, sempre reagendar
        await this.scheduleAutoBackup();
        await this.scheduleS360AutoBackup();
        // Despertador: dispara o que venceu com o navegador fechado e recria
        // alarmes que o Chrome possa ter apagado num reinício.
        await this.reconciliarLembretes();
        // Primeiro backup geral: se nunca houve (ou passou de 3 dias), faz agora
        await this.ensureS360AutoBackup();
    }

    /**
     * Menus de contexto da extensão. O service worker roda isto a cada start e
     * também no onInstalled, então duas execuções podem se cruzar (o
     * "Cannot create item with duplicate id" clássico). Aqui a criação é
     * serializada e sempre passa por um removeAll antes — sem create órfão.
     */
    async ensureContextMenus() {
        // Guard no escopo do MÓDULO: vale entre instâncias (o script pode ser
        // avaliado mais de uma vez em recarregamentos do worker desempacotado).
        if (BackgroundManager._menusCriando) return BackgroundManager._menusCriando;
        BackgroundManager._menusCriando = (async () => {
            try {
                await chrome.contextMenus.removeAll();
            } catch (e) {
                console.warn('[Menus] removeAll falhou:', e && e.message);
            }
            const menus = [
                { id: "save-to-prompto", title: "Salvar seleção como Prompto", contexts: ["selection"] },
                { id: "open-bang-bar", title: "Prompto: abrir barra de bangs", contexts: ["page", "editable"] },
                { id: "lembrar-raiz", title: "⏰ Lembrar disto em…", contexts: ["page", "selection", "link"] }
            ].concat(this.LEMBRETE_MENU.map((op) => ({
                id: 'lembrar-' + op.min, parentId: 'lembrar-raiz', title: op.rotulo, contexts: ["page", "selection", "link"]
            }))).concat([
                { id: 'lembrar-outro', parentId: 'lembrar-raiz', title: 'Outro horário…', contexts: ["page", "selection", "link"] }
            ]);
            for (const menu of menus) {
                try {
                    await chrome.contextMenus.create(menu);
                } catch (e) {
                    // Corrida rara: outro start já recriou. Segue sem quebrar.
                    console.warn('[Menus] Não foi possível criar "' + menu.id + '":', e && e.message);
                }
            }
        })().finally(() => { BackgroundManager._menusCriando = null; });
        return BackgroundManager._menusCriando;
    }

    async handleInstallation(details) {
        console.log('Prompto instalado:', details.reason);

        if (details.reason === 'install') {
            await this.setupDefaultSettings();
            chrome.tabs.create({
                url: chrome.runtime.getURL('welcome.html')
            });
        }

        // Context menus — idempotente (limpa e recria)
        await this.ensureContextMenus();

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

                case 'lembreteCriar': {
                    // Aba comum: URL/título vêm do próprio Chrome (não do pedido).
                    // Página da extensão: vale o que o formulário mandou.
                    const daAba = sender && sender.tab && !this.ehPaginaDaExtensao(sender);
                    sendResponse(await this.criarLembrete({
                        quando: request.quando,
                        texto: request.texto,
                        // URL/título da aba vêm do próprio Chrome quando a origem é uma aba
                        url: daAba ? sender.tab.url : request.url,
                        titulo: daAba ? sender.tab.title : request.titulo,
                        origem: request.origem || 'barra'
                    }));
                    break;
                }

                case 'lembreteListar':
                case 'lembreteCancelar':
                case 'lembreteSoneca':
                case 'lembreteAbrir':
                case 'lembretePrefs':
                case 'lembreteTestarAviso':
                    // Só as páginas da extensão gerenciam a lista; aba comum apenas cria.
                    if (!this.ehPaginaDaExtensao(sender)) { sendResponse({ error: 'não permitido' }); break; }
                    sendResponse(await this.acaoLembrete(request));
                    break;

                case 's360BackupNow':
                    sendResponse(await this.performS360AutoBackup({ baixar: request.baixar !== false }));
                    break;

                case 's360SetBackupConfig':
                    sendResponse(await this.setS360BackupConfig(request.config || {}));
                    break;

                default:
                    sendResponse({ error: 'Ação não reconhecida' });
            }
        } catch (error) {
            console.error('Erro:', error);
            sendResponse({ error: error.message });
        }
    }

    /**
     * Valida a URL antes de abrir numa nova aba (espelha normalizeUrl de
     * src/s360/tools/links/links.js). Bloqueia esquemas perigosos e exige host
     * para http(s); esquemas custom precisam de "://".
     * @param {string} raw
     * @returns {string|null} URL normalizada ou null se bloqueada/inválida
     */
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

    /**
     * Comando do manifest "open-bang-bar": abre/fecha a barra de bangs na aba
     * ativa. Vai só para o frame principal (frameId 0) — o content script roda
     * em todos os frames e a barra é um overlay de viewport.
     */
    async toggleBangBarInActiveTab() {
        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            if (!tab || !tab.id) return;
            await chrome.tabs.sendMessage(tab.id, { action: 'toggleBangBar' }, { frameId: 0 });
        } catch (e) {
            // Sem content script na aba (chrome://, Web Store, PDF viewer, nova aba)
            // ou frame principal ainda carregando: nada a fazer.
        }
    }

    // ========================================
    // ⌨️ OMNIBOX (barra de endereço)
    // ========================================

    /**
     * Texto traduzido do locales.js (carregado via importScripts). Se o
     * dicionário não estiver disponível, devolve a própria chave.
     */
    t(key, lang) {
        const dict = (typeof translations !== 'undefined') ? translations : null;
        if (!dict) return key;
        const l = dict[lang] || dict['pt-BR'] || {};
        return l[key] || key;
    }

    /**
     * Bangs da Central de Links (S360) + idioma ativo.
     * @returns {Promise<{bangs: Array<{bang:string,nome:string,url:string}>, lang: string}>}
     */
    async getBangContext() {
        try {
            const data = await chrome.storage.local.get(['s360_links_v1', 'language']);
            const links = (data.s360_links_v1 && data.s360_links_v1.links) || [];
            const bangs = links
                .filter((l) => l && typeof l.bang === 'string' && l.bang)
                .map((l) => ({ bang: l.bang, nome: l.nome || '', url: l.url || '' }));
            return { bangs, lang: data.language || 'pt-BR' };
        } catch (e) {
            return { bangs: [], lang: 'pt-BR' };
        }
    }

    /** "adp folha de ponto" -> { trigger: "adp", query: "folha de ponto" } */
    parseBangInput(text) {
        const s = String(text || '').trim().replace(/^!+/, '');
        const sp = s.search(/\s/);
        return sp === -1
            ? { trigger: s.toLowerCase(), query: '' }
            : { trigger: s.slice(0, sp).toLowerCase(), query: s.slice(sp + 1).trim() };
    }

    /**
     * Sugestões do omnibox: casa o gatilho em qualquer parte (prefixo primeiro)
     * e preserva a query digitada no conteúdo sugerido.
     */
    async omniboxSuggest(text, suggest) {
        if (await this.omniboxSugerirLembrete(text)) { suggest([]); return; }
        const { bangs, lang } = await this.getBangContext();
        const { trigger, query } = this.parseBangInput(text);

        if (!bangs.length) {
            chrome.omnibox.setDefaultSuggestion({ description: this.t('bang_no_bangs', lang) });
            suggest([]);
            return;
        }

        if (!trigger) {
            chrome.omnibox.setDefaultSuggestion({ description: this.t('omnibox_hint', lang) });
            suggest(bangs.slice(0, 8).map((b) => ({
                content: b.bang,
                description: '!<match>' + b.bang + '</match> — ' + b.nome
            })));
            return;
        }

        const comeca = bangs.filter((b) => b.bang.indexOf(trigger) === 0);
        const contem = bangs.filter((b) => b.bang.indexOf(trigger) > 0);
        const matches = comeca.concat(contem);

        if (!matches.length) {
            chrome.omnibox.setDefaultSuggestion({
                description: this.t('bang_not_found', lang) + ': <match>' + trigger + '</match>'
            });
            suggest([]);
            return;
        }

        chrome.omnibox.setDefaultSuggestion({ description: this.t('omnibox_hint', lang) });
        suggest(matches.slice(0, 8).map((b) => ({
            content: query ? (b.bang + ' ' + query) : b.bang,
            description: '!<match>' + b.bang + '</match> — ' + b.nome
        })));
    }

    /**
     * Enter no omnibox: resolve o gatilho, monta a URL (%s -> query) e abre
     * conforme o "disposition" escolhido pelo Chrome.
     */
    async omniboxEntered(text, disposition) {
        if (await this.omniboxCriarLembrete(text)) return;
        const { bangs } = await this.getBangContext();
        const { trigger, query } = this.parseBangInput(text);
        if (!trigger) return;

        const entry = bangs.find((b) => b.bang === trigger) ||
                      bangs.find((b) => b.bang.indexOf(trigger) === 0);
        if (!entry) return;

        let url = entry.url;
        if (url.indexOf('%s') !== -1) {
            url = url.split('%s').join(encodeURIComponent(query));
        }
        const safe = this.validateOpenUrl(url);
        if (!safe) return;

        if (disposition === 'currentTab') {
            chrome.tabs.update({ url: safe });
        } else if (disposition === 'newBackgroundTab') {
            chrome.tabs.create({ url: safe, active: false });
        } else {
            chrome.tabs.create({ url: safe });
        }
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
                normalize: (d) => {
                    // O OpenCNPJ marca a opção pelo Simples/MEI com "S"/"N"; o
                    // resto do app consome o booleano do schema BrasilAPI.
                    const flagSN = (v) => (v === 'S' || v === true ? true : (v === 'N' || v === false ? false : null));
                    return {
                        ...d,
                        cnae_fiscal_descricao: (Array.isArray(d.cnaes) && d.cnaes.find((c) => c.is_principal)?.descricao) || '',
                        descricao_situacao_cadastral: d.situacao_cadastral || '',
                        ddd_telefone_1: Array.isArray(d.telefones) && d.telefones.length
                            ? `${d.telefones[0].ddd || ''}${d.telefones[0].numero || ''}`
                            : '',
                        porte: d.porte || d.porte_empresa || '',
                        opcao_pelo_simples: flagSN(d.opcao_simples),
                        opcao_pelo_mei: flagSN(d.opcao_mei),
                        data_opcao_pelo_simples: d.data_opcao_simples || null,
                        data_exclusao_do_simples: d.data_exclusao_simples || null,
                        data_opcao_pelo_mei: d.data_opcao_mei || null,
                        data_exclusao_do_mei: d.data_exclusao_mei || null
                    };
                }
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

        // Percorre os provedores mesclando o resultado: o primeiro que responde
        // define os dados cadastrais e os seguintes só preenchem o que faltou.
        // É o que garante o regime tributário — o OpenCNPJ não devolve esse
        // bloco, então quem responde primeiro costuma não trazê-lo.
        const regimeKeys = [
            'regime_tributario', 'opcao_pelo_simples', 'opcao_pelo_mei',
            'data_opcao_pelo_simples', 'data_exclusao_do_simples',
            'data_opcao_pelo_mei', 'data_exclusao_do_mei', 'porte',
            'data_inicio_atividade'
        ];
        let data = null;
        for (const provider of this.cnpjProviders) {
            try {
                const raw = await this.fetchJson(provider.url(clean));
                const normalized = raw ? provider.normalize(raw, clean) : null;
                if (!normalized) continue;
                if (!data) {
                    data = normalized;
                } else {
                    for (const key of regimeKeys) {
                        if ((data[key] === undefined || data[key] === null) && normalized[key] !== undefined) {
                            data[key] = normalized[key];
                        }
                    }
                }
                // Provedor que traz o bloco de regime encerra a busca.
                if (normalized.regime_tributario !== undefined) break;
            } catch (e) {
                // Provedor fora do ar ou sem o registro: segue para o próximo.
            }
        }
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
        // O badge também mostra o despertador ("1h30", "!"); OFF tem prioridade.
        this.atualizarBadgeLembretes(enabled);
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

    // ========================================
    // 💾 BACKUP AUTOMÁTICO DO S360
    // ========================================

    /**
     * Configurações que entram no backup geral (preferências, perfil e
     * gamificação). A chave da API Gemini fica de fora de propósito: o arquivo
     * é gravado em texto puro no disco a cada ciclo.
     */
    get S360_CONFIG_KEYS() {
        return [
            'theme', 'language', 'isEnabled', 'formattingEnabled', 'autoSwitchTheme',
            'autoBackupConfig', 'isTourDone',
            'emojiCategoryOrder', 'emojiCustomGroups', 'emojiHiddenCategories',
            'emojiRenamedCategories', 'emojiRecent', 'geminiModel',
            'userName', 'userEmail', 'userCompany', 'userPhone', 'userRole',
            'expansionCount', 'charsSaved', 'dailyStats', 'streakCount',
            'lastActiveDate', 'lastLevelShown', 'hackerModeUnlocked',
            'timeLordUnlocked', 'legendaryModeActivated', 'variableUsage',
            'clientes_v1', 'ficha_cliente_prefs', 'lembretes_prefs'
        ];
    }

    /**
     * Chaves cobertas pelo backup automático. O slot do S360 virou a central de
     * backup geral do Prompto: além dos dados do 360°, guarda os promptos e as
     * configurações.
     */
    get S360_BACKUP_KEYS() {
        return ['s360_links_v1', 'stamps', 'snippets'].concat(this.S360_CONFIG_KEYS);
    }

    /** Janela entre backups automáticos: 3 dias. */
    get S360_BACKUP_INTERVALO_MS() {
        return 3 * 24 * 60 * 60 * 1000;
    }

    /** Cota do chrome.storage.local (sem a permissão unlimitedStorage). */
    get STORAGE_QUOTA_BYTES() {
        return 10 * 1024 * 1024;
    }

    /** Bytes → texto curto ("2,4 MB"). */
    formatarBytes(bytes) {
        if (typeof bytes !== 'number' || !isFinite(bytes)) return '—';
        if (bytes < 1024) return bytes + ' B';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1).replace('.', ',') + ' KB';
        return (bytes / (1024 * 1024)).toFixed(2).replace('.', ',') + ' MB';
    }

    /** Tamanho do arquivo .json em bytes (UTF-8), para diagnóstico de cota. */
    medirJsonBytes(obj) {
        try {
            const json = JSON.stringify(obj);
            if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(json).length;
            return json.length;
        } catch (e) {
            return null;
        }
    }

    /** Tamanho real das chaves (chrome.storage usa JSON + UTF-8, não chaves). */
    async medirBytes(chaves) {
        const bytes = await chrome.storage.local.getBytesInUse(chaves);
        return typeof bytes === 'number' ? bytes : null;
    }

    /** Subpasta padrão do backup, dentro da pasta de Downloads. */
    get S360_BACKUP_PASTA_PADRAO() {
        return 'prompto-s360-backups';
    }

    /**
     * O chrome.downloads só aceita caminho relativo à pasta de Downloads — a API
     * não tem caminho absoluto (E:\...). Então o que o usuário configura é uma
     * subpasta daqui: normaliza separadores, tira barras das pontas, descarta
     * blocos '.'/'..' e os caracteres proibidos no Windows.
     */
    normalizarPastaBackup(valor) {
        const partes = String(valor == null ? '' : valor)
            .replace(/\\/g, '/')
            .split('/')
            .map((parte) => parte.trim().replace(/[<>:"|?*\u0000-\u001f]/g, '').replace(/^\.+$/, ''))
            .filter((parte) => parte.length > 0)
            .map((parte) => parte.slice(0, 60));
        const caminho = partes.join('/').slice(0, 120);
        return caminho || this.S360_BACKUP_PASTA_PADRAO;
    }

    /**
     * Config do backup automático. `pasta` é a subpasta de Downloads onde o
     * arquivo é gravado; `perguntar` abre a janela "Salvar como" a cada backup —
     * é o único caminho para gravar fora da pasta de Downloads.
     */
    async getS360BackupConfig() {
        try {
            const data = await chrome.storage.local.get(['s360_backup_config']);
            const cfg = data.s360_backup_config || {};
            return {
                auto: cfg.auto !== false,
                pasta: this.normalizarPastaBackup(cfg.pasta),
                perguntar: cfg.perguntar === true
            };
        } catch (e) {
            return { auto: true, pasta: this.S360_BACKUP_PASTA_PADRAO, perguntar: false };
        }
    }

    async setS360BackupConfig(patch) {
        const atual = await this.getS360BackupConfig();
        const novo = Object.assign({}, atual, patch || {});
        novo.auto = novo.auto !== false;
        novo.pasta = this.normalizarPastaBackup(novo.pasta);
        novo.perguntar = novo.perguntar === true;
        await chrome.storage.local.set({ s360_backup_config: novo });
        await this.scheduleS360AutoBackup();
        if (novo.auto) await this.ensureS360AutoBackup();
        return novo;
    }

    /**
     * Monta o payload do backup. `nivel` define o que é sacrificado quando o
     * arquivo não cabe na cota do storage local:
     *   0 = completo (promptos + links + carimbos com imagem)
     *   1 = sem as imagens base64 dos carimbos
     *   2 = sem as imagens e sem os promptos
     * O arquivo salvo no disco usa sempre o nível 0.
     */
    buildS360BackupPayload(dados, nivel) {
        const n = Number(nivel) || 0;
        const payload = {
            app: 'prompto-s360',
            version: 3,
            auto: true,
            exportadoEm: new Date().toISOString(),
            omitidos: [],
            dados: {}
        };
        this.S360_BACKUP_KEYS.forEach((k) => {
            payload.dados[k] = dados[k] === undefined ? null : dados[k];
        });
        if (n >= 1 && Array.isArray(payload.dados.stamps)) {
            payload.dados.stamps = payload.dados.stamps.map((s) => {
                const copia = Object.assign({}, s);
                delete copia.imagemBase64;
                return copia;
            });
            payload.omitidos.push('stamps.imagemBase64');
        }
        if (n >= 2) {
            payload.dados.snippets = null;
            payload.omitidos.push('snippets');
        }
        return payload;
    }

    /** Guarda o payload no slot único, baixando de nível até caber na cota. */
    async guardarS360AutoBackup(dados) {
        let ultimoErro = null;
        for (const nivel of [0, 1, 2]) {
            const tentativa = this.buildS360BackupPayload(dados, nivel);
            try {
                await chrome.storage.local.set({ s360_auto_backup: tentativa });
                if (nivel > 0) {
                    console.warn('[S360 Backup] Cota excedida — backup guardado no nível', nivel,
                        '· omitidos:', tentativa.omitidos.join(', '));
                }
                return tentativa;
            } catch (e) {
                ultimoErro = e;
                console.warn('[S360 Backup] Nível', nivel, 'não coube na cota:', e);
            }
        }
        throw ultimoErro || new Error('não foi possível guardar o backup');
    }

    /**
     * Gera e guarda o backup automático geral — promptos + dados do S360 — em
     * chrome.storage.local, num slot único (s360_auto_backup), e também salva o
     * arquivo completo no disco.
     */
    async performS360AutoBackup(opcoes) {
        if (this._s360BackupRodando) return { ok: false, motivo: 'em andamento' };
        this._s360BackupRodando = true;
        const baixar = !opcoes || opcoes.baixar !== false;
        try {
            const config = await this.getS360BackupConfig();
            if (!config.auto) return { ok: false, motivo: 'desativado' };

            const dados = await chrome.storage.local.get(this.S360_BACKUP_KEYS);
            console.log('[S360 Backup] 1/5 leu', this.S360_BACKUP_KEYS.length, 'chaves');
            // O slot é só cache; o arquivo no disco é o backup completo.
            const guardado = await this.guardarS360AutoBackup(dados);
            const payload = this.buildS360BackupPayload(dados, 0);
            console.log('[S360 Backup] 2/5 payload montado:',
                this.formatarBytes(this.medirJsonBytes(payload)),
                guardado.omitidos.length ? '(omitidos: ' + guardado.omitidos.join(', ') + ')' : '');
            let bytesSlot = null;
            let bytesOriginais = null;
            try {
                bytesSlot = await this.medirBytes(['s360_auto_backup']);
                bytesOriginais = await this.medirBytes(this.S360_BACKUP_KEYS);
                console.log('[S360 Backup] 3/5 mediu storage:', bytesSlot, '/', bytesOriginais);
            } catch (e) {
                // getBytesInUse indisponível não pode impedir o backup.
                console.warn('[S360 Backup] 3/5 getBytesInUse indisponível:', e && e.message);
            }
            const tamanhos = {
                bytesSlot: bytesSlot,
                bytesOriginais: bytesOriginais,
                bytesOriginaisFalhou: bytesOriginais === null || bytesSlot === null,
                bytesArquivo: this.medirJsonBytes(payload),
                bytesArquivoLeve: this.medirJsonBytes(this.buildS360BackupPayload(dados, 2)),
                cota: this.STORAGE_QUOTA_BYTES,
                omitidos: guardado.omitidos
            };
            // Rede de segurança de verdade: também salva o arquivo no disco
            let download = null;
            if (baixar) {
                console.log('[S360 Backup] 4/5 vai baixar o arquivo');
                download = await this.baixarS360Backup(payload);
                console.log('[S360 Backup] 4/5 download respondeu:', JSON.stringify(download));
                await chrome.storage.local.set({
                    s360_last_download: {
                        ok: !!download.ok,
                        em: new Date().toISOString(),
                        erro: download.ok ? null : (download.erro || 'desconhecido'),
                        pasta: download.pasta || null,
                        caminho: download.filename || null,
                        perguntar: config.perguntar === true,
                        tamanhos: tamanhos
                    }
                });
            }

            console.log('💾 Backup automático geral:', payload.exportadoEm,
                guardado.omitidos.length ? '(omitidos: ' + guardado.omitidos.join(', ') + ')' : '',
                download ? (download.ok ? '· baixado' : '· download falhou: ' + download.erro) : '',
                '· arquivo ' + this.formatarBytes(tamanhos.bytesArquivo) +
                ' · slot ' + this.formatarBytes(tamanhos.bytesSlot) +
                ' · contas ' + this.formatarBytes(tamanhos.bytesOriginais) +
                ' de ' + this.formatarBytes(tamanhos.cota));
            return {
                ok: true,
                exportadoEm: payload.exportadoEm,
                omitidos: guardado.omitidos,
                tamanhos: tamanhos,
                download: download
            };
        } catch (e) {
            console.error('❌ Falha no backup automático do S360:', e && e.stack ? e.stack : e);
            const motivo = (e && e.message) ? e.message : String(e);
            // Deixa o fracasso visível para quem olhar o status depois.
            try {
                await chrome.storage.local.set({
                    s360_last_download: { ok: false, em: new Date().toISOString(), erro: 'falha ao gerar: ' + motivo }
                });
            } catch (e2) { /* storage indisponível: segue */ }
            return { ok: false, erro: motivo };
        } finally {
            this._s360BackupRodando = false;
        }
    }

    /**
     * Envia a mensagem de topo e resolve com a resposta; `{ __semResposta: true }`
     * quando o worker/página morre no meio (onMessage nunca chama sendResponse).
     */
    enviarMensagemComResultado(mensagem) {
        return new Promise((resolve) => {
            try {
                chrome.runtime.sendMessage(mensagem, (resp) => {
                    void chrome.runtime.lastError; // "message port closed" não é erro fatal
                    resolve(resp);
                });
            } catch (e) {
                resolve(undefined);
            }
        });
    }

    /**
     * Garante a página offscreen, dispara o download e só considera sucesso o que
     * a própria página confirmou. Se a resposta não chegar (worker suspenso ou
     * página derrubada), reenvia UMA vez antes de desistir.
     */
    async dispararDownloadS360(mensagem) {
        await this.garantirOffscreen();
        let resp = await this.enviarMensagemComResultado(mensagem);
        if (!resp || typeof resp !== 'object') {
            console.warn('[S360 Backup] Sem resposta da página offscreen — reenviando uma vez');
            await this.garantirOffscreen();
            resp = await this.enviarMensagemComResultado(mensagem);
        }
        if (!resp || typeof resp !== 'object') {
            return { ok: false, erro: 'a página de download não respondeu' };
        }
        return resp;
    }

    /** Garante a página offscreen (só usada para gerar o download do backup). */
    async garantirOffscreen() {
        try {
            if (await chrome.offscreen.hasDocument()) return;
        } catch (e) { /* versões sem hasDocument: tenta criar */ }
        try {
            await chrome.offscreen.createDocument({
                url: 'src/background/offscreen.html',
                reasons: ['BLOBS', 'AUDIO_PLAYBACK'],
                justification: 'Gerar o arquivo .json do backup geral e tocar o aviso sonoro do despertador.'
            });
        } catch (e) {
            // Corrida: outra execução (alarme + "Fazer agora") pode ter criado a
            // página entre o hasDocument() e o createDocument(). Ainda assim pode
            // haver um fechamento agendado; espera o onMessage passar a existir.
            console.warn('[Backup] Offscreen já existia ou falhou ao criar:', e && e.message);
        }
        for (let i = 0; i < 5; i++) {
            try {
                if (chrome.runtime.getContexts) {
                    const ctx = await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] });
                    if (ctx && ctx.length) return;
                } else if (await chrome.offscreen.hasDocument()) {
                    return;
                }
            } catch (e) { /* segue tentando */ }
            await new Promise((resolve) => setTimeout(resolve, 100));
        }
    }

    /**
     * Salva o backup no disco. O blob precisa nascer na página offscreen: o
     * service worker não tem URL.createObjectURL.
     */
    async baixarS360Backup(payload) {
        const json = JSON.stringify(payload, null, 2);
        const dia = String(payload.exportadoEm || '').slice(0, 10) || 'sem-data';
        const config = await this.getS360BackupConfig();
        const pasta = this.normalizarPastaBackup(config.pasta);
        const filename = pasta + '/prompto-s360-auto-' + dia + '.json';
        this._offscreenUsos = (this._offscreenUsos || 0) + 1;
        try {
            const resp = await this.dispararDownloadS360({
                target: 'offscreen',
                action: 'baixarJson',
                json: json,
                filename: filename,
                // "Salvar como" é a única saída para fora de Downloads; com ele
                // ligado o caminho final é o que o usuário escolher na janela.
                saveAs: config.perguntar === true
            });
            return Object.assign({}, resp, { pasta: pasta, filename: filename });
        } catch (e) {
            console.error('[S360 Backup] Falha no download automático:', e);
            return { ok: false, erro: e.message };
        } finally {
            // O blob URL só vive enquanto a página offscreen existir, então o
            // fechamento é adiado: o navegador precisa ler o arquivo antes.
            this._offscreenUsos = Math.max(0, (this._offscreenUsos || 1) - 1);
            setTimeout(() => {
                if (this._offscreenUsos > 0) return; // outra execução ainda usa a página
                try { chrome.offscreen.closeDocument().catch(() => {}); } catch (e) { /* noop */ }
            }, 10000);
        }
    }

    /** Faz o backup agora se nunca houve ou se o último tem 3+ dias. */
    async ensureS360AutoBackup() {
        try {
            const config = await this.getS360BackupConfig();
            if (!config.auto) return;
            const data = await chrome.storage.local.get(['s360_auto_backup'].concat(this.S360_BACKUP_KEYS));
            const ultimo = data.s360_auto_backup && data.s360_auto_backup.exportadoEm;
            // Backup antigo (sem promptos/config) é tratado como vencido: regera já na atualização.
            const versaoAntiga = ((data.s360_auto_backup && data.s360_auto_backup.version) || 1) < 3;
            const venceu = versaoAntiga || !ultimo || (Date.now() - new Date(ultimo).getTime() >= this.S360_BACKUP_INTERVALO_MS);
            if (!venceu) return;
            // Não grava backup vazio — não serviria de rede de segurança
            const links = (data['s360_links_v1'] && Array.isArray(data['s360_links_v1'].links))
                ? data['s360_links_v1'].links.length : 0;
            const carimbos = Array.isArray(data['stamps']) ? data['stamps'].length : 0;
            const promptos = Object.keys(data.snippets || {}).length;
            if (!links && !carimbos && !promptos) return;
            await this.performS360AutoBackup();
        } catch (e) {
            console.error('❌ ensureS360AutoBackup:', e);
        }
    }

    /** (Re)agenda o alarme do backup automático do S360 (a cada 3 dias). */
    async scheduleS360AutoBackup() {
        try {
            await chrome.alarms.clear('s360AutoBackup');
            const config = await this.getS360BackupConfig();
            if (!config.auto) {
                console.log('🔄 Backup automático do S360: Desativado');
                return;
            }
            await chrome.alarms.create('s360AutoBackup', { periodInMinutes: 3 * 24 * 60 });
            console.log('🔄 Backup automático do S360: Agendado (a cada 3 dias)');
        } catch (e) {
            console.error('Erro ao agendar backup do S360:', e);
        }
    }
}

// Despertador (lembretes) — métodos em arquivo próprio
try { importScripts('/src/background/lembretes.js'); } catch (e) { console.error('[Lembretes] falhou ao carregar:', e); }

// Inicializar
new BackgroundManager();
