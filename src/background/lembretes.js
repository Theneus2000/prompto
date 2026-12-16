/**
 * ⏰ DESPERTADOR (lembretes) — métodos do BackgroundManager
 *
 * Carregado por importScripts em src/background/index.js, ANTES de
 * `new BackgroundManager()`. Fonte da verdade: chrome.storage.local
 * `lembretes_v1` (array). O chrome.alarms é só o gatilho: o Chrome pode
 * apagá-lo num reinício, por isso reconciliarLembretes() recria tudo a cada
 * start do service worker e dispara o que venceu com o navegador fechado.
 *
 * Aviso: notificação do sistema (permissão OPCIONAL `notifications`, pedida
 * na página de lembretes) ou, sem ela, uma janelinha popup da extensão. O som
 * é tocado na página offscreen (o service worker não toca áudio).
 *
 * Item: { id, quando, texto, url, titulo, criadoEm, status: 'ativo'|'tocou',
 *         tocouEm?, atrasado?, origem }
 */
(function () {
    'use strict';

    const CHAVE = 'lembretes_v1';
    const CHAVE_PREFS = 'lembretes_prefs';
    const MAX_ITENS = 50;
    const PAGINA = 'src/lembretes/lembretes.html';
    const SONECA_MIN = 15;

    const metodos = {
        LEMBRETE_ALARME: 'lembrete:',
        LEMBRETE_REPETIR: 'lemRep:',

        /** Alarme de repetição do som: só toca se o lembrete ainda está tocando. */
        async repetirSomLembrete(nomeAlarme) {
            const resto = nomeAlarme.slice(this.LEMBRETE_REPETIR.length);
            const id = resto.split(':')[0];
            const vez = Number(resto.split(':')[1]) || 1;
            const lista = await this.lerLembretes();
            const item = lista.find((l) => l.id === id);
            if (!item || item.status !== 'tocou') return;
            const prefs = await this.lerPrefsLembretes();
            if (prefs.som) this.tocarSomLembrete(vez === 1 ? 0.7 : 0.5);
        },

        async _limparRepeticoes(id) {
            try {
                await chrome.alarms.clear(this.LEMBRETE_REPETIR + id + ':1');
                await chrome.alarms.clear(this.LEMBRETE_REPETIR + id + ':2');
            } catch (e) { /* noop */ }
        },

        LEMBRETE_MENU: [
            { min: 15, rotulo: '15 minutos' },
            { min: 30, rotulo: '30 minutos' },
            { min: 60, rotulo: '1 hora' },
            { min: 120, rotulo: '2 horas' },
            { min: 240, rotulo: '4 horas' }
        ],

        // ── armazenamento (todas as mutações passam por uma fila) ──────────

        _filaLembretes(fn) {
            this._filaLem = (this._filaLem || Promise.resolve()).then(fn, fn);
            return this._filaLem;
        },

        async lerLembretes() {
            try {
                const d = await chrome.storage.local.get([CHAVE]);
                return Array.isArray(d[CHAVE]) ? d[CHAVE].filter((l) => l && l.id && typeof l.quando === 'number') : [];
            } catch (e) {
                return [];
            }
        },

        async gravarLembretes(lista) {
            await chrome.storage.local.set({ [CHAVE]: lista });
        },

        async lerPrefsLembretes() {
            try {
                const d = await chrome.storage.local.get([CHAVE_PREFS]);
                return Object.assign({ som: true, estilo: 'sistema' }, d[CHAVE_PREFS] || {});
            } catch (e) {
                return { som: true, estilo: 'sistema' };
            }
        },

        /** Só guarda URL de página web (http/https) — nunca chrome://, file:// etc. */
        _urlDeAba(raw) {
            if (!raw || !/^https?:\/\//i.test(String(raw))) return null;
            return this.validateOpenUrl(raw);
        },

        ehPaginaDaExtensao(sender) {
            const base = chrome.runtime.getURL('');
            return !!(sender && sender.id === chrome.runtime.id && typeof sender.url === 'string' && sender.url.indexOf(base) === 0);
        },

        // ── criar / cancelar / soneca ──────────────────────────────────────

        async criarLembrete({ quando, texto, url, titulo, origem }) {
            const agora = Date.now();
            const q = Number(quando);
            const min = (globalThis.PromptoShared && PromptoShared.LEMBRETE_MIN_MS) || 60000;
            const max = (globalThis.PromptoShared && PromptoShared.LEMBRETE_MAX_MS) || 7 * 86400000;
            // Tolerância de 5 s: o tempo foi calculado na aba, um instante antes.
            if (!Number.isFinite(q) || q < agora + min - 5000 || q > agora + max + 5000) {
                return { ok: false, erro: 'tempo_invalido' };
            }
            return this._filaLembretes(async () => {
                const lista = await this.lerLembretes();
                if (lista.filter((l) => l.status === 'ativo').length >= MAX_ITENS) {
                    return { ok: false, erro: 'limite' };
                }
                const item = {
                    id: 'l' + agora.toString(36) + Math.random().toString(36).slice(2, 6),
                    quando: Math.round(q),
                    texto: String(texto || '').trim().slice(0, 200),
                    url: this._urlDeAba(url),
                    titulo: String(titulo || '').trim().slice(0, 160),
                    criadoEm: agora,
                    status: 'ativo',
                    origem: String(origem || '').slice(0, 20)
                };
                if (!item.url) item.titulo = '';
                lista.push(item);
                await this.gravarLembretes(this._podarLembretes(lista));
                await chrome.alarms.create(this.LEMBRETE_ALARME + item.id, { when: item.quando });
                await this.atualizarBadgeLembretes();
                return { ok: true, lembrete: item };
            });
        },

        /** Mantém no máximo MAX_ITENS ativos e os 20 avisos mais recentes. */
        _podarLembretes(lista) {
            const ativos = lista.filter((l) => l.status === 'ativo');
            const tocados = lista.filter((l) => l.status !== 'ativo')
                .sort((a, b) => (b.tocouEm || 0) - (a.tocouEm || 0)).slice(0, 20);
            return ativos.concat(tocados);
        },

        async removerLembrete(id) {
            return this._filaLembretes(async () => {
                const lista = await this.lerLembretes();
                await this.gravarLembretes(lista.filter((l) => l.id !== id));
                try { await chrome.alarms.clear(this.LEMBRETE_ALARME + id); } catch (e) { /* noop */ }
                await this._limparRepeticoes(id);
                this._fecharNotificacao(id);
                await this.atualizarBadgeLembretes();
                return { ok: true };
            });
        },

        async sonecaLembrete(id, minutos) {
            const m = Math.min(Math.max(Number(minutos) || SONECA_MIN, 1), 7 * 24 * 60); // até 7 dias ("Amanhã 9:00" pode passar de 24 h)
            return this._filaLembretes(async () => {
                const lista = await this.lerLembretes();
                const item = lista.find((l) => l.id === id);
                if (!item) return { ok: false, erro: 'nao_encontrado' };
                item.status = 'ativo';
                item.quando = Date.now() + m * 60000;
                delete item.tocouEm;
                delete item.atrasado;
                await this.gravarLembretes(lista);
                await chrome.alarms.create(this.LEMBRETE_ALARME + id, { when: item.quando });
                await this._limparRepeticoes(id);
                this._fecharNotificacao(id);
                await this.atualizarBadgeLembretes();
                return { ok: true, lembrete: item };
            });
        },

        /** Abre a página guardada (ou a lista) e tira o lembrete da fila. */
        async abrirLembrete(id) {
            const lista = await this.lerLembretes();
            const item = lista.find((l) => l.id === id);
            const url = item && this._urlDeAba(item.url);
            if (url) {
                await chrome.tabs.create({ url });
                await this.removerLembrete(id);
            } else {
                await this.abrirPaginaLembretes('');
                if (item && item.status !== 'ativo') await this.removerLembrete(id);
            }
            return { ok: true };
        },

        async abrirPaginaLembretes(query) {
            const url = chrome.runtime.getURL(PAGINA) + (query ? '?' + query : '');
            try {
                const abas = await chrome.tabs.query({ url: chrome.runtime.getURL(PAGINA) + '*' });
                if (abas && abas.length && !query) {
                    await chrome.tabs.update(abas[0].id, { active: true });
                    if (abas[0].windowId !== undefined) await chrome.windows.update(abas[0].windowId, { focused: true });
                    return;
                }
            } catch (e) { /* segue criando */ }
            await chrome.tabs.create({ url });
        },

        /** Ações vindas da página de lembretes / popup. */
        async acaoLembrete(req) {
            switch (req.action) {
                case 'lembreteListar': {
                    const [lista, prefs] = [await this.lerLembretes(), await this.lerPrefsLembretes()];
                    return { ok: true, lembretes: lista.sort((a, b) => a.quando - b.quando), prefs };
                }
                case 'lembreteCancelar':
                    return this.removerLembrete(String(req.id || ''));
                case 'lembreteSoneca':
                    return this.sonecaLembrete(String(req.id || ''), req.minutos);
                case 'lembreteAbrir':
                    return this.abrirLembrete(String(req.id || ''));
                case 'lembretePrefs': {
                    const atual = await this.lerPrefsLembretes();
                    const p = req.prefs || {};
                    const novo = Object.assign(atual, {
                        som: p.som !== false,
                        estilo: p.estilo === 'cartao' ? 'cartao' : 'sistema'
                    });
                    await chrome.storage.local.set({ [CHAVE_PREFS]: novo });
                    if (req.testarSom) this.tocarSomLembrete();
                    return { ok: true, prefs: novo };
                }
                case 'lembreteTestarAviso': {
                    // Cria um lembrete de exemplo e dispara já, no estilo escolhido.
                    const r = await this.criarLembrete({ quando: Date.now() + 61000, texto: req.texto || '', url: req.url || '', origem: 'teste' });
                    if (r.ok) await this.dispararLembrete(r.lembrete.id);
                    return r;
                }
                default:
                    return { error: 'Ação não reconhecida' };
            }
        },

        // ── disparo ────────────────────────────────────────────────────────

        async dispararLembrete(id, extra) {
            const item = await this._filaLembretes(async () => {
                const lista = await this.lerLembretes();
                const l = lista.find((x) => x.id === id);
                if (!l || l.status !== 'ativo') return null; // já tocou (alarme + reconciliação)
                l.status = 'tocou';
                l.tocouEm = Date.now();
                if (extra && extra.atrasado) l.atrasado = true;
                await this.gravarLembretes(lista);
                try { await chrome.alarms.clear(this.LEMBRETE_ALARME + id); } catch (e) { /* noop */ }
                return l;
            });
            if (!item) return;
            await this.atualizarBadgeLembretes();
            const prefs = await this.lerPrefsLembretes();
            if (prefs.som) {
                this.tocarSomLembrete(1);
                // Insiste com educação: repete mais baixo em 1 e 3 min se
                // ninguém agiu (OK, soneca ou abrir cancelam as repetições).
                await chrome.alarms.create(this.LEMBRETE_REPETIR + item.id + ':1', { when: Date.now() + 60000 });
                await chrome.alarms.create(this.LEMBRETE_REPETIR + item.id + ':2', { when: Date.now() + 180000 });
            }
            await this.avisarLembrete(item);
        },

        async _temPermissaoNotificacao() {
            try {
                return !!(chrome.notifications && await chrome.permissions.contains({ permissions: ['notifications'] }));
            } catch (e) {
                return false;
            }
        },

        async avisarLembrete(item) {
            const lang = await this._idiomaLembretes();
            const T = (k, fb) => { const v = this.t(k, lang); return v && v !== k ? v : fb; };
            const prefs = await this.lerPrefsLembretes();
            // estilo 'cartao' = sempre o cartão do Prompto; 'sistema' = notificação
            // do Windows quando houver permissão (senão cai no cartão).
            if (prefs.estilo !== 'cartao' && await this._temPermissaoNotificacao()) {
                const hora = (globalThis.PromptoShared ? PromptoShared.formatarHoraLembrete(item.quando, Date.now(), lang) : '');
                const host = this._hostLembrete(item.url);
                const texto = item.texto || item.titulo || T('lem_padrao', 'Lembrete do Prompto');
                const base = {
                    iconUrl: chrome.runtime.getURL('icons/icon128.png'),
                    title: '⏰ ' + texto,
                    message: (item.atrasado ? T('lem_atrasado', 'Atrasado') + ' · ' : '') +
                        T('lem_marcado_para', 'Marcado para') + ' ' + hora +
                        (item.titulo && item.titulo !== texto ? '\n' + item.titulo : ''),
                    contextMessage: host ? host + ' · ' + T('lem_clique_abrir', 'clique para abrir') : 'Prompto',
                    // Chrome aceita no máximo 2 botões: OK fecha, Soneca adia.
                    // Clicar no corpo da notificação abre a página guardada.
                    buttons: [
                        { title: '✓ ' + T('lem_ok', 'OK') },
                        { title: '💤 ' + T('lem_soneca', 'Soneca') + ' ' + SONECA_MIN + ' min' }
                    ],
                    requireInteraction: true,
                    priority: 2,
                    silent: true // o som é o nosso (offscreen) — evita tocar dois
                };
                try {
                    const imagem = await this._bannerLembrete(item, { hora, host, texto, lang, T });
                    await chrome.notifications.create('lem:' + item.id, imagem
                        ? Object.assign({ type: 'image', imageUrl: imagem }, base)
                        : Object.assign({ type: 'basic' }, base));
                    return;
                } catch (e) {
                    // Sistema sem suporte a imagem: tenta a versão simples.
                    try {
                        await chrome.notifications.create('lem:' + item.id, Object.assign({ type: 'basic' }, base));
                        return;
                    } catch (e2) {
                        console.warn('[Lembretes] Notificação falhou, usando o cartão:', e2 && e2.message);
                    }
                }
            }
            await this.abrirCartaoLembrete(item.id);
        },

        _hostLembrete(url) {
            try { return url ? new URL(url).hostname.replace(/^www\./, '') : ''; } catch (e) { return ''; }
        },

        /**
         * Cartão do Prompto: janelinha sem barra de endereço, no canto superior
         * direito da janela em uso. Funciona em qualquer página e não é calado
         * pelo "Não perturbe" do Windows.
         */
        async abrirCartaoLembrete(id) {
            const W = 400, H = 520;
            const opts = {
                url: chrome.runtime.getURL(PAGINA) + '?tocando=' + encodeURIComponent(id),
                type: 'popup', width: W, height: H, focused: true
            };
            try {
                const jan = await chrome.windows.getLastFocused();
                if (jan && typeof jan.left === 'number' && jan.width > W + 40) {
                    opts.left = Math.max(0, jan.left + jan.width - W - 24);
                    opts.top = Math.max(0, (jan.top || 0) + 72);
                }
            } catch (e) { /* sem janela em foco: o Chrome escolhe a posição */ }
            try {
                await chrome.windows.create(opts);
            } catch (e) {
                console.error('[Lembretes] Não foi possível avisar:', e);
            }
        },

        /**
         * Imagem da notificação (720×360, 2:1 — o "hero" do aviso do Windows),
         * desenhada na hora com OffscreenCanvas, que existe no service worker.
         * Retorna data: URL ou null (sem OffscreenCanvas → notificação simples).
         */
        async _bannerLembrete(item, { hora, host, texto, T }) {
            if (typeof OffscreenCanvas === 'undefined') return null;
            const Wd = 720, Ht = 360;
            const cv = new OffscreenCanvas(Wd, Ht);
            const c = cv.getContext('2d');
            const FONTE = '"Segoe UI", "Plus Jakarta Sans", system-ui, sans-serif';

            // Fundo: gradiente profundo + brilhos suaves (azul Prompto / ciano)
            const g = c.createLinearGradient(0, 0, Wd, Ht);
            g.addColorStop(0, '#0f1024');
            g.addColorStop(0.55, '#1b1d3a');
            g.addColorStop(1, '#262a52');
            c.fillStyle = g;
            c.fillRect(0, 0, Wd, Ht);
            const brilho = (x, y, r, cor) => {
                const rg = c.createRadialGradient(x, y, 0, x, y, r);
                rg.addColorStop(0, cor);
                rg.addColorStop(1, 'rgba(0,0,0,0)');
                c.fillStyle = rg;
                c.fillRect(0, 0, Wd, Ht);
            };
            brilho(610, 60, 260, 'rgba(85,136,255,0.35)');
            brilho(80, 340, 220, 'rgba(127,200,216,0.18)');

            // Anéis do "despertador" à direita
            c.save();
            c.translate(590, 180);
            for (let i = 0; i < 3; i++) {
                c.beginPath();
                c.arc(0, 0, 62 + i * 30, 0, Math.PI * 2);
                c.strokeStyle = 'rgba(140,170,255,' + (0.32 - i * 0.09) + ')';
                c.lineWidth = 2;
                c.stroke();
            }
            c.beginPath();
            c.arc(0, 0, 52, 0, Math.PI * 2);
            const gc = c.createLinearGradient(-52, -52, 52, 52);
            gc.addColorStop(0, '#6f9bff');
            gc.addColorStop(1, '#4366e0');
            c.fillStyle = gc;
            c.shadowColor = 'rgba(85,136,255,0.6)';
            c.shadowBlur = 30;
            c.fill();
            c.shadowBlur = 0;
            // ponteiros
            c.strokeStyle = '#ffffff';
            c.lineCap = 'round';
            c.lineWidth = 6;
            c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -26); c.stroke();
            c.lineWidth = 5;
            c.beginPath(); c.moveTo(0, 0); c.lineTo(18, 10); c.stroke();
            c.fillStyle = '#ffffff';
            c.beginPath(); c.arc(0, 0, 5, 0, Math.PI * 2); c.fill();
            c.restore();

            // Selo "LEMBRETE" (ou "ATRASADO")
            const selo = (item.atrasado ? T('lem_atrasado', 'Atrasado') : T('lem_selo', 'Lembrete')).toUpperCase();
            c.font = '700 20px ' + FONTE;
            const sw = c.measureText(selo).width + 36;
            c.fillStyle = item.atrasado ? 'rgba(224,148,48,0.22)' : 'rgba(85,136,255,0.22)';
            this._retanguloArredondado(c, 48, 44, sw, 38, 19);
            c.fill();
            c.fillStyle = item.atrasado ? '#f3b765' : '#a9c1ff';
            c.textBaseline = 'middle';
            c.fillText(selo, 66, 64);

            // Horário em destaque
            c.textBaseline = 'alphabetic';
            c.fillStyle = '#ffffff';
            c.font = '800 112px ' + FONTE;
            c.fillText(hora, 44, 200);

            // Tarefa (até 2 linhas, com reticências)
            c.font = '600 32px ' + FONTE;
            c.fillStyle = '#e6e8f5';
            const linhas = this._quebrarTexto(c, texto, 440, 2);
            linhas.forEach((ln, i) => c.fillText(ln, 48, 252 + i * 40));

            // Rodapé: site da página guardada
            if (host) {
                c.font = '500 22px ' + FONTE;
                c.fillStyle = 'rgba(200,205,230,0.75)';
                c.fillText('🔗 ' + host, 48, Ht - 30);
            }

            const blob = await cv.convertToBlob({ type: 'image/png' });
            const bytes = new Uint8Array(await blob.arrayBuffer());
            let bin = '';
            for (let i = 0; i < bytes.length; i += 0x8000) {
                bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
            }
            return 'data:image/png;base64,' + btoa(bin);
        },

        _retanguloArredondado(c, x, y, w, h, r) {
            c.beginPath();
            c.moveTo(x + r, y);
            c.arcTo(x + w, y, x + w, y + h, r);
            c.arcTo(x + w, y + h, x, y + h, r);
            c.arcTo(x, y + h, x, y, r);
            c.arcTo(x, y, x + w, y, r);
            c.closePath();
        },

        _quebrarTexto(c, texto, largura, maxLinhas) {
            const palavras = String(texto || '').split(/\s+/).filter(Boolean);
            const linhas = [];
            let atual = '';
            for (const p of palavras) {
                const teste = atual ? atual + ' ' + p : p;
                if (c.measureText(teste).width <= largura) { atual = teste; continue; }
                if (atual) linhas.push(atual);
                atual = p;
                if (linhas.length === maxLinhas) break;
            }
            if (linhas.length < maxLinhas && atual) linhas.push(atual);
            const sobrou = linhas.join(' ').length < palavras.join(' ').length;
            if (linhas.length > maxLinhas) linhas.length = maxLinhas;
            if (sobrou && linhas.length) {
                let ult = linhas[linhas.length - 1];
                while (ult && c.measureText(ult + '…').width > largura) ult = ult.slice(0, -1);
                linhas[linhas.length - 1] = ult.trimEnd() + '…';
            }
            return linhas;
        },

        _fecharNotificacao(id) {
            try { if (chrome.notifications) chrome.notifications.clear('lem:' + id, () => void chrome.runtime.lastError); } catch (e) { /* noop */ }
        },

        registrarNotificacoes() {
            if (this._notifRegistradas || !chrome.notifications || !chrome.notifications.onClicked) return;
            this._notifRegistradas = true;
            const idDe = (nid) => (typeof nid === 'string' && nid.indexOf('lem:') === 0) ? nid.slice(4) : null;
            chrome.notifications.onClicked.addListener((nid) => {
                const id = idDe(nid);
                if (id) { this._fecharNotificacao(id); this.abrirLembrete(id); }
            });
            chrome.notifications.onButtonClicked.addListener((nid, idx) => {
                const id = idDe(nid);
                if (!id) return;
                // 0 = OK (dispensa e fecha) · 1 = Soneca
                if (idx === 1) this.sonecaLembrete(id, SONECA_MIN);
                else this.removerLembrete(id);
            });
            chrome.notifications.onClosed.addListener((nid, byUser) => {
                const id = idDe(nid);
                // Fechou no X: considera visto. Fechamento pelo sistema não conta.
                if (id && byUser) this.removerLembrete(id);
            });
        },

        /** Som do alarme na página offscreen (Web Audio — sem arquivo de áudio). */
        async tocarSomLembrete(volume) {
            this._offscreenUsos = (this._offscreenUsos || 0) + 1;
            try {
                await this.garantirOffscreen();
                await this.enviarMensagemComResultado({ target: 'offscreen', action: 'tocarAlarme', volume: volume || 1 });
            } catch (e) {
                console.warn('[Lembretes] Som indisponível:', e && e.message);
            } finally {
                this._offscreenUsos = Math.max(0, (this._offscreenUsos || 1) - 1);
                setTimeout(() => {
                    if (this._offscreenUsos > 0) return;
                    try { chrome.offscreen.closeDocument().catch(() => {}); } catch (e) { /* noop */ }
                }, 6000);
            }
        },

        // ── reconciliação + badge ──────────────────────────────────────────

        async reconciliarLembretes() {
            try {
                const lista = await this.lerLembretes();
                const agora = Date.now();
                for (const l of lista) {
                    if (l.status !== 'ativo') continue;
                    if (l.quando <= agora + 1000) {
                        // Venceu com o navegador fechado / PC desligado.
                        await this.dispararLembrete(l.id, { atrasado: l.quando < agora - 120000 });
                    } else {
                        const al = await chrome.alarms.get(this.LEMBRETE_ALARME + l.id);
                        if (!al) await chrome.alarms.create(this.LEMBRETE_ALARME + l.id, { when: l.quando });
                    }
                }
                await this.atualizarBadgeLembretes();
            } catch (e) {
                console.error('[Lembretes] Reconciliação falhou:', e);
            }
        },

        /** "45m", "1h30", "2d"… cabe nos ~4 caracteres do badge. */
        _textoBadgeLembrete(ms) {
            const min = Math.max(1, Math.ceil(ms / 60000));
            if (min < 60) return min + 'm';
            if (min < 24 * 60) {
                const h = Math.floor(min / 60), r = min % 60;
                return r ? h + 'h' + String(r).padStart(2, '0') : h + 'h';
            }
            return Math.round(min / 1440) + 'd';
        },

        async atualizarBadgeLembretes(enabledForcado) {
            try {
                const d = await chrome.storage.local.get(['isEnabled', CHAVE]);
                const ativa = enabledForcado !== undefined ? enabledForcado !== false : d.isEnabled !== false;
                const lista = Array.isArray(d[CHAVE]) ? d[CHAVE] : [];
                const ativos = lista.filter((l) => l && l.status === 'ativo');
                const tocando = lista.some((l) => l && l.status === 'tocou');
                const lang = await this._idiomaLembretes();

                // Contagem regressiva a cada minuto só enquanto houver lembrete.
                if (ativos.length) {
                    const tick = await chrome.alarms.get('lembretesTick');
                    if (!tick) await chrome.alarms.create('lembretesTick', { periodInMinutes: 1 });
                } else {
                    await chrome.alarms.clear('lembretesTick');
                }

                let texto = '', cor = '#00C853', titulo = '';
                if (!ativa) {
                    texto = 'OFF'; cor = '#FF1744';
                } else if (tocando) {
                    texto = '!'; cor = '#E53935';
                    titulo = this.t('lem_badge_tocando', lang);
                } else if (ativos.length) {
                    const prox = ativos.reduce((a, b) => (a.quando <= b.quando ? a : b));
                    texto = this._textoBadgeLembrete(prox.quando - Date.now());
                    cor = '#2563EB';
                    titulo = '⏰ ' + (prox.texto || this.t('lem_padrao', lang)) + ' — ' +
                        (globalThis.PromptoShared ? PromptoShared.formatarHoraLembrete(prox.quando, Date.now(), lang) : '');
                }
                await chrome.action.setBadgeText({ text: texto });
                await chrome.action.setBadgeBackgroundColor({ color: cor });
                const base = chrome.runtime.getManifest().action.default_title || 'Prompto';
                await chrome.action.setTitle({ title: titulo && titulo.indexOf('lem_') !== 0 ? base + '\n' + titulo : base });
            } catch (e) {
                console.warn('[Lembretes] Badge:', e && e.message);
            }
        },

        async _idiomaLembretes() {
            try {
                const d = await chrome.storage.local.get(['language']);
                return d.language || 'pt-BR';
            } catch (e) {
                return 'pt-BR';
            }
        },

        // ── entradas: menu de contexto e omnibox ───────────────────────────

        async lembreteDoMenu(info, tab) {
            const texto = String(info.selectionText || '').trim().slice(0, 200);
            const url = info.linkUrl || (tab && tab.url) || '';
            const titulo = info.linkUrl ? '' : (tab && tab.title) || '';
            if (info.menuItemId === 'lembrar-outro') {
                const p = new URLSearchParams();
                if (texto || titulo) p.set('texto', texto || titulo);
                if (this._urlDeAba(url)) p.set('url', url);
                await this.abrirPaginaLembretes('novo=1&' + p.toString());
                return;
            }
            const min = Number(String(info.menuItemId).slice('lembrar-'.length));
            if (!min) return;
            await this.criarLembrete({
                quando: Date.now() + min * 60000,
                texto: texto || titulo,
                url, titulo,
                origem: 'menu'
            });
        },

        _xmlOmnibox(s) {
            return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
        },

        /** true quando o texto é um pedido de lembrete (já sugeriu). */
        async omniboxSugerirLembrete(text) {
            if (!globalThis.PromptoShared) return false;
            const r = PromptoShared.lerLembrete(text);
            if (!r) return false;
            const lang = await this._idiomaLembretes();
            const T = (k, fb) => { const v = this.t(k, lang); return v && v !== k ? v : fb; };
            if (r.incompleto) {
                chrome.omnibox.setDefaultSuggestion({
                    description: this._xmlOmnibox(r.foraDoLimite
                        ? T('lem_fora_limite', 'Use de 1 minuto a 7 dias')
                        : T('lem_dica', 'Lembrete: digite um tempo — 2h, 30m, 1h30 ou 14:30'))
                });
                return true;
            }
            const hora = PromptoShared.formatarHoraLembrete(r.quando, Date.now(), lang);
            chrome.omnibox.setDefaultSuggestion({
                description: '⏰ ' + this._xmlOmnibox(T('lem_lembrar_em', 'Lembrar em')) + ' <match>' +
                    this._xmlOmnibox(PromptoShared.formatarDuracao(r.ms)) + '</match> (' + this._xmlOmnibox(hora) + ')' +
                    (r.texto ? ' — ' + this._xmlOmnibox(r.texto) : '') +
                    ' <dim>· ' + this._xmlOmnibox(T('lem_desta_pagina', 'com esta página')) + '</dim>'
            });
            return true;
        },

        async omniboxCriarLembrete(text) {
            if (!globalThis.PromptoShared) return false;
            const r = PromptoShared.lerLembrete(text);
            if (!r) return false;
            if (r.incompleto) return true; // não cria nada, mas também não tenta como bang
            let aba = null;
            try { [aba] = await chrome.tabs.query({ active: true, lastFocusedWindow: true }); } catch (e) { /* noop */ }
            await this.criarLembrete({
                quando: r.quando, texto: r.texto,
                url: aba && aba.url, titulo: aba && aba.title,
                origem: 'omnibox'
            });
            return true;
        }
    };

    Object.assign(BackgroundManager.prototype, metodos);
})();
