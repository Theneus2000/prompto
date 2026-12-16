/**
 * 💾 Backup geral — tool S360
 * Central de backup do Prompto: exporta/restaura os promptos, os dados do
 * Societário 360° (links e carimbos) e as configurações — preferências, perfil
 * e gamificação — com seleção por grupo, categoria, tipo e chave.
 * O ciclo automático continua gerando o arquivo completo a cada 3 dias.
 * Registro via S360Tools.register — contrato em src/s360/s360-controller.js
 */
(function() {
  'use strict';

  var APP_ID = 'prompto-s360';
  var BACKUP_VERSION = 3;
  var LAST_BACKUP_KEY = 's360_last_backup';
  var AUTO_KEY = 's360_auto_backup';
  var CONFIG_KEY = 's360_backup_config';
  var DOWNLOAD_KEY = 's360_last_download';
  var TAMANHOS_KEY = 's360_last_tamanhos';
  var PASTA_PADRAO = 'prompto-s360-backups';

  var MODELO_LABEL = { cantoneira: 'Cantoneira', profissional: 'Profissional', digital: 'Digital', outro: 'Outros' };
  var MODELO_ORDEM = ['cantoneira', 'profissional', 'digital', 'outro'];

  // Configurações que também entram no backup geral. Cada escopo vira uma seção
  // no modal; `padraoOff` deixa o item desmarcado por padrão e `segredo` evita
  // expor o valor na tela.
  var CONFIG_META = {
    preferencias: {
      titulo: 'Preferências',
      itens: [
        { chave: 'theme', rotulo: 'Tema' },
        { chave: 'language', rotulo: 'Idioma' },
        { chave: 'isEnabled', rotulo: 'Extensão ativa' },
        { chave: 'formattingEnabled', rotulo: 'Formatação automática' },
        { chave: 'autoSwitchTheme', rotulo: 'Troca automática de tema' },
        { chave: 'autoBackupConfig', rotulo: 'Agenda do backup de promptos' },
        { chave: 'isTourDone', rotulo: 'Tour concluído' },
        { chave: 'emojiCategoryOrder', rotulo: 'Ordem das categorias de emoji' },
        { chave: 'emojiCustomGroups', rotulo: 'Grupos de emoji' },
        { chave: 'emojiHiddenCategories', rotulo: 'Categorias de emoji ocultas' },
        { chave: 'emojiRenamedCategories', rotulo: 'Categorias de emoji renomeadas' },
        { chave: 'emojiRecent', rotulo: 'Emojis recentes' },
        { chave: 'geminiModel', rotulo: 'Modelo Gemini' }
      ]
    },
    perfil: {
      titulo: 'Perfil',
      itens: [
        { chave: 'userName', rotulo: 'Nome' },
        { chave: 'userEmail', rotulo: 'E-mail' },
        { chave: 'userCompany', rotulo: 'Empresa' },
        { chave: 'userPhone', rotulo: 'Telefone' },
        { chave: 'userRole', rotulo: 'Cargo' }
      ]
    },
    gamificacao: {
      titulo: 'Gamificação',
      itens: [
        { chave: 'expansionCount', rotulo: 'Expansões' },
        { chave: 'charsSaved', rotulo: 'Caracteres salvos' },
        { chave: 'dailyStats', rotulo: 'Estatísticas diárias' },
        { chave: 'streakCount', rotulo: 'Sequência de dias' },
        { chave: 'lastActiveDate', rotulo: 'Último dia ativo' },
        { chave: 'lastLevelShown', rotulo: 'Último nível exibido' },
        { chave: 'hackerModeUnlocked', rotulo: 'Modo hacker' },
        { chave: 'timeLordUnlocked', rotulo: 'Time Lord' },
        { chave: 'legendaryModeActivated', rotulo: 'Modo lendário' },
        { chave: 'variableUsage', rotulo: 'Uso das variáveis' },
        { chave: 'lembretes_prefs', rotulo: 'Preferências do despertador' }
      ]
    },
    clientes: {
      titulo: 'Clientes',
      itens: [
        { chave: 'clientes_v1', rotulo: 'Fichas de clientes (CNPJs consultados)' },
        { chave: 'ficha_cliente_prefs', rotulo: 'Campos preferidos da ficha' }
      ]
    },
    seguranca: {
      titulo: 'Segurança',
      itens: [
        { chave: 'geminiApiKey', rotulo: 'Chave da API Gemini', segredo: true, padraoOff: true }
      ]
    }
  };

  var CONTENT_KEYS = ['snippets', 's360_links_v1', 'stamps'];
  var CONFIG_SCOPES = ['preferencias', 'perfil', 'gamificacao', 'clientes', 'seguranca'];
  var SCOPES = ['promptos', 'links', 'carimbos'].concat(CONFIG_SCOPES);

  var CONFIG_KEYS = [];
  CONFIG_SCOPES.forEach(function(scope) {
    CONFIG_META[scope].itens.forEach(function(item) { CONFIG_KEYS.push(item.chave); });
  });

  // Tudo que o backup manual cobre (o automático deixa a chave da API de fora).
  var DATA_KEYS = CONTENT_KEYS.concat(CONFIG_KEYS);

  var refs = {};
  var selecao = null; // { modo: 'export'|'import', dados, atual, arquivo }
  // Última config lida do storage: deixa a escolha de destino disponível sem um
  // novo await no meio do clique (o "Salvar como" exige ativação do usuário).
  var cfgCache = normalizarConfig(null);

  // Ícones SVG (stroke, currentColor) — ícone estrutural não usa emoji.
  var ICONE = {
    exportar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/></svg>',
    importar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21V9"/><path d="m7 14 5-5 5 5"/><path d="M5 3h14"/></svg>',
    agora:    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    baixar:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/></svg>'
  };

  // ---------- utils ----------
  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Espelha normalizarPastaBackup do service worker: o chrome.downloads só aceita
  // caminho relativo à pasta de Downloads, então isto é sempre uma subpasta dela.
  function normalizarPasta(valor) {
    var partes = String(valor == null ? '' : valor)
      .replace(/\\/g, '/')
      .split('/')
      .map(function(p) { return p.trim().replace(/[<>:"|?*\u0000-\u001f]/g, '').replace(/^\.+$/, ''); })
      .filter(function(p) { return p.length > 0; })
      .map(function(p) { return p.slice(0, 60); });
    return partes.join('/').slice(0, 120) || PASTA_PADRAO;
  }

  function normalizarConfig(cfg) {
    var c = cfg || {};
    return {
      auto: c.auto !== false,
      pasta: normalizarPasta(c.pasta),
      perguntar: c.perguntar === true
    };
  }

  function showToast(msg) {
    var toast = document.getElementById('backupToast');
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('visivel');
    setTimeout(function() { toast.classList.remove('visivel'); }, 3000);
  }

  function formatarData(iso) {
    if (!iso) return '—';
    try { return new Date(iso).toLocaleString('pt-BR'); } catch (e) { return String(iso); }
  }

  function formatarDataCurta(iso) {
    if (!iso) return '—';
    try {
      var d = new Date(iso);
      return d.toLocaleDateString('pt-BR') + ' ' +
        d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    } catch (e) { return String(iso); }
  }

  function hojeISO() {
    return new Date().toISOString().slice(0, 10);
  }

  /**
   * Salva um JSON. Com `perguntar` ligado tenta o seletor do Windows (File System
   * Access API) — único caminho para gravar fora de Downloads; sem suporte, ou se
   * o usuário cancelar, cai no download comum. Devolve false só quando cancelado.
   */
  async function baixarJson(obj, nome, perguntar) {
    var json = JSON.stringify(obj, null, 2);
    if (perguntar && typeof window.showSaveFilePicker === 'function') {
      try {
        var handle = await window.showSaveFilePicker({
          suggestedName: nome,
          types: [{ description: 'Backup do Prompto (JSON)', accept: { 'application/json': ['.json'] } }]
        });
        var writable = await handle.createWritable();
        await writable.write(json);
        await writable.close();
        return true;
      } catch (e) {
        if (e && e.name === 'AbortError') return false;
        // Página sem suporte/permissão: segue para o download normal.
        console.warn('[S360 Backup] "Salvar como" indisponível:', e && e.message);
      }
    }
    var blob = new Blob([json], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = nome;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function() { URL.revokeObjectURL(url); }, 1000);
    return true;
  }

  // Botão em estado de carregamento: desabilitado + spinner (evita clique duplo).
  function btnBusy(btn, busy) {
    if (!btn) return;
    if (busy) {
      btn.dataset.busy = '1';
      btn.setAttribute('aria-busy', 'true');
      btn.disabled = true;
    } else {
      delete btn.dataset.busy;
      btn.removeAttribute('aria-busy');
      btn.disabled = false;
    }
  }

  // ---------- leitura dos dados ----------
  function grupoDoSnippet(v) {
    if (v && typeof v === 'object') return v.g || v.group || 'Geral';
    return 'Geral';
  }

  function categoriaDoLink(l) {
    return (l && typeof l.categoria === 'string' && l.categoria.trim()) ? l.categoria.trim() : 'Sem categoria';
  }

  function modeloDoCarimbo(s) {
    var m = s && (s.modelo || (s.dados && s.dados.modelo));
    return (typeof m === 'string' && m) ? m : 'outro';
  }

  function resumoDados(dados) {
    var links = dados && dados['s360_links_v1'];
    var carimbos = dados && dados['stamps'];
    var promptos = dados && dados['snippets'];
    return {
      links: (links && Array.isArray(links.links)) ? links.links.length : 0,
      carimbos: Array.isArray(carimbos) ? carimbos.length : 0,
      promptos: (promptos && typeof promptos === 'object' && !Array.isArray(promptos))
        ? Object.keys(promptos).length : 0
    };
  }

  function formatarBytes(bytes) {
    if (typeof bytes !== 'number' || !isFinite(bytes) || bytes < 0) return '—';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1).replace('.', ',') + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2).replace('.', ',') + ' MB';
  }

  function previewValor(v) {
    if (v === undefined || v === null) return '—';
    if (typeof v === 'boolean') return v ? 'ativado' : 'desativado';
    if (typeof v === 'number') return String(v);
    if (typeof v === 'string') return v.length > 22 ? v.slice(0, 22) + '…' : v;
    if (Array.isArray(v)) return v.length + ' item(ns)';
    if (typeof v === 'object') return Object.keys(v).length + ' campo(s)';
    return '';
  }

  // ---------- árvore de seleção ----------
  function arvoreSelecao(dados) {
    var arvore = {};
    SCOPES.forEach(function(scope) { arvore[scope] = []; });
    dados = dados || {};

    var snips = dados['snippets'] || {};
    var porGrupo = Object.create(null);
    Object.keys(snips).forEach(function(k) {
      var g = grupoDoSnippet(snips[k]);
      porGrupo[g] = (porGrupo[g] || 0) + 1;
    });
    arvore.promptos = Object.keys(porGrupo)
      .sort(function(a, b) { return a.localeCompare(b, 'pt-BR'); })
      .map(function(g) { return { chave: g, rotulo: g, qtd: porGrupo[g] }; });

    var L = dados['s360_links_v1'] || {};
    var porCat = Object.create(null);
    (Array.isArray(L.links) ? L.links : []).forEach(function(l) {
      var c = categoriaDoLink(l);
      porCat[c] = (porCat[c] || 0) + 1;
    });
    var ordem = Array.isArray(L.categoriasOrdem) ? L.categoriasOrdem : [];
    arvore.links = Object.keys(porCat)
      .sort(function(a, b) {
        var ia = ordem.indexOf(a), ib = ordem.indexOf(b);
        if (ia === -1 && ib === -1) return a.localeCompare(b, 'pt-BR');
        if (ia === -1) return 1;
        if (ib === -1) return -1;
        return ia - ib;
      })
      .map(function(c) { return { chave: c, rotulo: c, qtd: porCat[c] }; });

    var st = Array.isArray(dados['stamps']) ? dados['stamps'] : [];
    var porModelo = Object.create(null);
    st.forEach(function(s) {
      var m = modeloDoCarimbo(s);
      porModelo[m] = (porModelo[m] || 0) + 1;
    });
    arvore.carimbos = MODELO_ORDEM
      .filter(function(m) { return porModelo[m]; })
      .map(function(m) { return { chave: m, rotulo: MODELO_LABEL[m] || m, qtd: porModelo[m] }; });
    Object.keys(porModelo).forEach(function(m) {
      if (MODELO_ORDEM.indexOf(m) === -1) {
        arvore.carimbos.push({ chave: m, rotulo: m, qtd: porModelo[m] });
      }
    });

    CONFIG_SCOPES.forEach(function(scope) {
      arvore[scope] = CONFIG_META[scope].itens
        .filter(function(item) { return dados[item.chave] !== undefined; })
        .map(function(item) {
          return {
            chave: item.chave,
            rotulo: item.rotulo,
            preview: item.segredo ? 'oculta' : previewValor(dados[item.chave]),
            padraoOff: !!item.padraoOff
          };
        });
    });

    return arvore;
  }

  function selecaoCompleta(arvore) {
    var sel = {};
    SCOPES.forEach(function(scope) {
      sel[scope] = {};
      (arvore[scope] || []).forEach(function(item) {
        if (item.padraoOff) return;
        sel[scope][item.chave] = true;
      });
    });
    return sel;
  }

  function contarSelecao(sel) {
    return SCOPES.reduce(function(total, scope) {
      return total + Object.keys(sel[scope] || {}).length;
    }, 0);
  }

  function arvoreVazia(arvore) {
    return !SCOPES.some(function(scope) { return (arvore[scope] || []).length; });
  }

  // ---------- filtro (exportação) ----------
  function filtrarDados(dados, sel) {
    var out = {};
    dados = dados || {};

    if (Object.keys(sel.promptos).length) {
      var snips = dados['snippets'] || {};
      var filtrados = {};
      Object.keys(snips).forEach(function(k) {
        if (sel.promptos[grupoDoSnippet(snips[k])]) filtrados[k] = snips[k];
      });
      out['snippets'] = filtrados;
    } else {
      out['snippets'] = null;
    }

    if (Object.keys(sel.links).length) {
      var L = dados['s360_links_v1'] || {};
      var links = (Array.isArray(L.links) ? L.links : []).filter(function(l) {
        return sel.links[categoriaDoLink(l)];
      });
      var ordem = (Array.isArray(L.categoriasOrdem) ? L.categoriasOrdem : []).filter(function(c) {
        return sel.links[c];
      });
      links.forEach(function(l) {
        var c = categoriaDoLink(l);
        if (ordem.indexOf(c) === -1) ordem.push(c);
      });
      out['s360_links_v1'] = { links: links, categoriasOrdem: ordem };
    } else {
      out['s360_links_v1'] = null;
    }

    if (Object.keys(sel.carimbos).length) {
      var st = Array.isArray(dados['stamps']) ? dados['stamps'] : [];
      out['stamps'] = st.filter(function(s) { return sel.carimbos[modeloDoCarimbo(s)]; });
    } else {
      out['stamps'] = null;
    }

    CONFIG_SCOPES.forEach(function(scope) {
      CONFIG_META[scope].itens.forEach(function(item) {
        if (!sel[scope] || !sel[scope][item.chave]) return;
        if (dados[item.chave] === undefined) return;
        out[item.chave] = dados[item.chave];
      });
    });

    return out;
  }

  // ---------- mescla (importação) ----------
  // O que foi marcado substitui o atual do mesmo grupo/categoria/tipo; o resto
  // do usuário permanece intacto.
  function mesclarDados(atual, arquivo, sel) {
    var patch = {};
    atual = atual || {};
    arquivo = arquivo || {};

    if (arquivo['snippets'] && Object.keys(sel.promptos).length) {
      var base = Object.assign({}, atual['snippets'] || {});
      Object.keys(base).forEach(function(k) {
        if (sel.promptos[grupoDoSnippet(base[k])]) delete base[k];
      });
      Object.keys(arquivo['snippets']).forEach(function(k) {
        if (sel.promptos[grupoDoSnippet(arquivo['snippets'][k])]) base[k] = arquivo['snippets'][k];
      });
      patch['snippets'] = base;
    }

    if (arquivo['s360_links_v1'] && Object.keys(sel.links).length) {
      var atualL = atual['s360_links_v1'] || {};
      var arquivoL = arquivo['s360_links_v1'] || {};
      var importados = (Array.isArray(arquivoL.links) ? arquivoL.links : []).filter(function(l) {
        return sel.links[categoriaDoLink(l)];
      });
      var ids = Object.create(null);
      importados.forEach(function(l) { if (l && l.id) ids[l.id] = true; });
      var mantidos = (Array.isArray(atualL.links) ? atualL.links : []).filter(function(l) {
        if (sel.links[categoriaDoLink(l)]) return false;
        if (l && l.id && ids[l.id]) return false;
        return true;
      });
      var ordem = (Array.isArray(atualL.categoriasOrdem) ? atualL.categoriasOrdem : []).filter(function(c) {
        return !sel.links[c];
      });
      var ordemArquivo = Array.isArray(arquivoL.categoriasOrdem) ? arquivoL.categoriasOrdem : [];
      var novas = [];
      ordemArquivo.forEach(function(c) {
        if (sel.links[c] && novas.indexOf(c) === -1) novas.push(c);
      });
      importados.forEach(function(l) {
        var c = categoriaDoLink(l);
        if (novas.indexOf(c) === -1) novas.push(c);
      });
      patch['s360_links_v1'] = { links: importados.concat(mantidos), categoriasOrdem: ordem.concat(novas) };
    }

    if (Array.isArray(arquivo['stamps']) && Object.keys(sel.carimbos).length) {
      var atualSt = Array.isArray(atual['stamps']) ? atual['stamps'] : [];
      var importadosSt = arquivo['stamps'].filter(function(s) {
        return sel.carimbos[modeloDoCarimbo(s)];
      });
      var idsSt = Object.create(null);
      importadosSt.forEach(function(s) { if (s && s.id) idsSt[s.id] = true; });
      var mantidosSt = atualSt.filter(function(s) {
        if (sel.carimbos[modeloDoCarimbo(s)]) return false;
        if (s && s.id && idsSt[s.id]) return false;
        return true;
      });
      var juntos = importadosSt.concat(mantidosSt);
      juntos.sort(function(a, b) {
        var da = a && a.criadoEm ? Date.parse(a.criadoEm) : 0;
        var db = b && b.criadoEm ? Date.parse(b.criadoEm) : 0;
        return db - da;
      });
      if (juntos.length > 100) juntos.length = 100;
      patch['stamps'] = juntos;
    }

    CONFIG_SCOPES.forEach(function(scope) {
      CONFIG_META[scope].itens.forEach(function(item) {
        if (!sel[scope] || !sel[scope][item.chave]) return;
        var v = arquivo[item.chave];
        if (v === undefined || v === null) return;
        patch[item.chave] = v;
      });
    });

    return patch;
  }

  // ---------- storage ----------
  async function lerTudo() {
    try {
      return await chrome.storage.local.get(DATA_KEYS.concat([LAST_BACKUP_KEY]));
    } catch (e) {
      console.error('[S360 Backup] Falha ao ler storage:', e);
      return {};
    }
  }

  async function lerAuto() {
    try {
      var data = await chrome.storage.local.get([AUTO_KEY, CONFIG_KEY, DOWNLOAD_KEY, TAMANHOS_KEY]);
      var download = data[DOWNLOAD_KEY] || null;
      if (!download || !download.tamanhos) {
        if (data[TAMANHOS_KEY]) {
          download = Object.assign({}, download || {}, { tamanhos: data[TAMANHOS_KEY] });
        }
      }
      return {
        backup: data[AUTO_KEY] || null,
        config: normalizarConfig(data[CONFIG_KEY]),
        download: download
      };
    } catch (e) {
      return { backup: null, config: normalizarConfig(null), download: null };
    }
  }

  // ---------- render ----------
  async function renderResumo() {
    var dados = await lerTudo();
    var r = resumoDados(dados);
    if (refs.promptosNum) refs.promptosNum.textContent = String(r.promptos);
    if (refs.linksNum) refs.linksNum.textContent = String(r.links);
    if (refs.carimbosNum) refs.carimbosNum.textContent = String(r.carimbos);
    if (refs.ultimoData) refs.ultimoData.textContent = formatarDataCurta(dados[LAST_BACKUP_KEY]);
  }

  function ehNumero(v) {
    return typeof v === 'number' && isFinite(v);
  }

  /**
   * Diagnóstico de cota: quanto o backup ocupa no arquivo e no storage.
   * Cada rótulo só aparece se tiver número — nunca fica "Outras chaves:" solto.
   * Sem medidas do service worker, cai numa estimativa pelo que está guardado.
   */
  function linhaTamanhos(tamanhos, backup) {
    var t = (tamanhos && typeof tamanhos === 'object') ? tamanhos : {};
    var cota = ehNumero(t.cota) ? t.cota : (10 * 1024 * 1024);
    var partes = [];

    if (ehNumero(t.bytesArquivo)) {
      partes.push('Arquivo completo: ' + formatarBytes(t.bytesArquivo));
    } else if (backup) {
      partes.push('Arquivo completo (estimado): ' + formatarBytes(JSON.stringify(backup).length * 2));
    }

    if (ehNumero(t.bytesSlot)) {
      partes.push('Cópia no storage: ' + formatarBytes(t.bytesSlot) + ' de ' + formatarBytes(cota));
    }
    if (ehNumero(t.bytesArquivoLeve)) {
      partes.push('Sem imagens/promptos: ' + formatarBytes(t.bytesArquivoLeve));
    }
    if (ehNumero(t.bytesOriginais) && ehNumero(t.bytesSlot)) {
      partes.push('Outras chaves: ' + formatarBytes(t.bytesOriginais - t.bytesSlot));
    }
    if (t.bytesOriginaisFalhou) {
      partes.push('getBytesInUse indisponível');
    }

    var omitidos = (backup && Array.isArray(backup.omitidos)) ? backup.omitidos : null;
    if (omitidos && omitidos.length) partes.push('omitidos: ' + omitidos.join(', '));
    if (!partes.length) partes.push('sem medições — rode "Fazer agora" novamente');

    return partes.join(' · ');
  }

  async function renderAuto() {
    var auto = await lerAuto();
    var ligado = auto.config.auto !== false;
    cfgCache = auto.config;
    if (refs.autoToggle) refs.autoToggle.checked = ligado;
    if (refs.autoLabel) refs.autoLabel.textContent = ligado ? 'Ativado' : 'Desativado';
    if (refs.pasta) refs.pasta.value = auto.config.pasta;
    if (refs.perguntar) refs.perguntar.checked = auto.config.perguntar;
    if (refs.autoStatus) {
      if (!ligado) {
        refs.autoStatus.textContent = 'Backup automático desligado. Nada é salvo no disco.';
      } else if (!auto.backup) {
        refs.autoStatus.textContent = 'Ainda não há backup automático — ele sai assim que houver promptos, links ou carimbos.';
      } else {
        var r = resumoDados(auto.backup.dados || {});
        var omitidos = (auto.backup.omitidos || []).map(function(k) {
          return k === 'snippets' ? 'os promptos' : 'as imagens dos carimbos';
        });
        var extra = omitidos.length ? ' (sem ' + omitidos.join(' e sem ') + ')' : '';
        var linhas = [
          'Último automático: ' + formatarDataCurta(auto.backup.exportadoEm) +
            ' — ' + r.promptos + ' prompto(s), ' + r.links + ' link(s) e ' + r.carimbos + ' carimbo(s)' + extra
        ];

        if (auto.download) {
          if (auto.download.ok) {
            var onde = auto.download.perguntar
              ? 'na pasta escolhida no "Salvar como"'
              : 'em Downloads/' + (auto.download.caminho || (auto.config.pasta + '/'));
            linhas.push('Arquivo salvo ' + onde + ' (' + formatarDataCurta(auto.download.em) + ')');
          } else {
            linhas.push('Atenção: o último download falhou — ' + (auto.download.erro || 'erro'));
          }
        }
        linhas.push(linhaTamanhos(auto.download && auto.download.tamanhos, auto.backup));
        refs.autoStatus.textContent = linhas.join('\n');
      }
    }
    if (refs.btnBaixarAuto) refs.btnBaixarAuto.disabled = !auto.backup;
  }

  // ---------- modal de seleção ----------
  function blocoSelecao(scope, titulo, itens, marcados, vazio) {
    var total = itens.reduce(function(t, i) { return t + (typeof i.qtd === 'number' ? i.qtd : 1); }, 0);
    var head = '<label class="backup-sel-head">' +
      '<input type="checkbox" data-scope-all="' + scope + '"' + (itens.length ? ' checked' : ' disabled') + ' />' +
      '<span class="backup-sel-sec-nome">' + escapeHtml(titulo) + '</span>' +
      '<span class="backup-sel-qtd">' + total + '</span>' +
    '</label>';

    var corpo;
    if (!itens.length) {
      corpo = '<div class="backup-sel-vazio">' + escapeHtml(vazio) + '</div>';
    } else {
      corpo = '<div class="backup-sel-itens">' + itens.map(function(i) {
        var valor = (i.preview !== undefined) ? i.preview : i.qtd;
        return '<label class="backup-sel-item' + (i.padraoOff ? ' backup-sel-item--aviso' : '') + '">' +
          '<input type="checkbox" data-scope="' + scope + '" data-key="' + escapeHtml(i.chave) + '"' +
            (marcados[i.chave] ? ' checked' : '') + ' />' +
          '<span class="backup-sel-item-nome">' + escapeHtml(i.rotulo) + '</span>' +
          '<span class="backup-sel-item-qtd">' + escapeHtml(valor) + '</span>' +
        '</label>';
      }).join('') + '</div>';
    }

    return '<section class="backup-sel-sec">' + head + corpo + '</section>';
  }

  function renderSelecao(arvore, sel, modo) {
    var restaurando = modo === 'import';
    if (refs.selTitle) refs.selTitle.textContent = restaurando ? 'O que restaurar?' : 'O que exportar?';
    if (refs.selText) {
      refs.selText.textContent = restaurando
        ? 'Os itens marcados substituem os atuais dos mesmos grupos, categorias, tipos e chaves de configuração. O que ficar desmarcado permanece intacto.'
        : 'Escolha os grupos de promptos, as categorias de links, os tipos de carimbos e as configurações que devem entrar no arquivo.';
    }
    if (refs.selConfirm) refs.selConfirm.textContent = restaurando ? 'Restaurar' : 'Exportar';
    if (refs.selErro) refs.selErro.textContent = '';

    if (refs.selLista) {
      var blocos = [
        blocoSelecao('promptos', 'Promptos', arvore.promptos, sel.promptos, 'Nenhum prompto no backup.'),
        blocoSelecao('links', 'Links', arvore.links, sel.links, 'Nenhum link no backup.'),
        blocoSelecao('carimbos', 'Carimbos', arvore.carimbos, sel.carimbos, 'Nenhum carimbo no backup.')
      ];
      CONFIG_SCOPES.forEach(function(scope) {
        if ((arvore[scope] || []).length) {
          blocos.push(blocoSelecao(scope, CONFIG_META[scope].titulo, arvore[scope], sel[scope], ''));
        }
      });
      refs.selLista.innerHTML = blocos.join('');
    }
  }

  function atualizarCabecalhos() {
    if (!refs.selLista) return;
    refs.selLista.querySelectorAll('[data-scope-all]').forEach(function(head) {
      var scope = head.dataset.scopeAll;
      var itens = refs.selLista.querySelectorAll('[data-scope="' + scope + '"]');
      var marcados = 0;
      itens.forEach(function(i) { if (i.checked) marcados++; });
      head.checked = itens.length > 0 && marcados === itens.length;
      head.indeterminate = marcados > 0 && marcados < itens.length;
    });
  }

  function lerSelecao() {
    var sel = {};
    SCOPES.forEach(function(scope) { sel[scope] = {}; });
    if (refs.selLista) {
      refs.selLista.querySelectorAll('[data-scope][data-key]').forEach(function(i) {
        if (i.checked && sel[i.dataset.scope]) sel[i.dataset.scope][i.dataset.key] = true;
      });
    }
    return sel;
  }

  function abrirSelecao(modo, dados, atual, arquivo) {
    var arvore = arvoreSelecao(dados);
    selecao = { modo: modo, dados: dados, atual: atual, arquivo: arquivo };
    renderSelecao(arvore, selecaoCompleta(arvore), modo);
    atualizarCabecalhos();
    if (refs.selOverlay) refs.selOverlay.classList.add('ativo');
  }

  function fecharSelecao() {
    selecao = null;
    if (refs.selOverlay) refs.selOverlay.classList.remove('ativo');
  }

  async function confirmarSelecao() {
    if (!selecao) { fecharSelecao(); return; }
    var sel = lerSelecao();
    if (!contarSelecao(sel)) {
      if (refs.selErro) refs.selErro.textContent = 'Marque ao menos um item para continuar.';
      return;
    }
    if (refs.selErro) refs.selErro.textContent = '';

    var modo = selecao.modo;
    var atual = selecao.atual || {};
    var arquivo = selecao.arquivo || {};
    var dados = selecao.dados || {};
    var restaurando = false;

    btnBusy(refs.selConfirm, true);
    try {
      if (modo === 'export') {
        var payload = {
          app: APP_ID,
          version: BACKUP_VERSION,
          exportadoEm: new Date().toISOString(),
          dados: filtrarDados(dados, sel)
        };
        var salvou = await baixarJson(payload, 'prompto-backup-' + hojeISO() + '.json', cfgCache.perguntar);
        if (!salvou) {
          fecharSelecao();
          showToast('Exportação cancelada');
          return;
        }
        await chrome.storage.local.set({ [LAST_BACKUP_KEY]: new Date().toISOString() });
        fecharSelecao();
        await renderResumo();
        showToast('Backup exportado');
      } else {
        var patch = mesclarDados(atual, arquivo, sel);
        if (!Object.keys(patch).length) {
          fecharSelecao();
          showToast('Nada para restaurar');
          return;
        }
        restaurando = true;
        await chrome.storage.local.set(patch);
        if (typeof patch.theme === 'string' && patch.theme) {
          document.documentElement.className = patch.theme + '-theme';
        }
        fecharSelecao();
        await renderResumo();
        showToast('Backup restaurado');
      }
    } catch (e) {
      console.error('[S360 Backup] Falha na operação:', e);
      if (restaurando) showToast('Não foi possível restaurar o backup');
      fecharSelecao();
    } finally {
      btnBusy(refs.selConfirm, false);
    }
  }

  // ---------- export ----------
  async function abrirExportacao() {
    var dados = await lerTudo();
    if (arvoreVazia(arvoreSelecao(dados))) {
      showToast('Não há nada para exportar');
      return;
    }
    abrirSelecao('export', dados, dados, null);
  }

  // ---------- import ----------
  function validarPayload(obj) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return 'Arquivo inválido.';
    if (obj.app !== APP_ID) return 'Este arquivo não é um backup do Prompto.';
    if (!obj.dados || typeof obj.dados !== 'object' || Array.isArray(obj.dados)) return 'Backup sem dados.';
    return null;
  }

  function abrirSeletorArquivo() {
    if (refs.file) refs.file.click();
  }

  function onArquivo(e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = async function(ev) {
      var texto = String((ev.target && ev.target.result) || '');
      e.target.value = '';
      var obj;
      try { obj = JSON.parse(texto); }
      catch (err) { showToast('JSON inválido'); return; }
      var erro = validarPayload(obj);
      if (erro) { showToast(erro); return; }

      var dados = obj.dados || {};
      if (arvoreVazia(arvoreSelecao(dados))) {
        showToast('O arquivo não tem itens para restaurar');
        return;
      }
      var atual = await lerTudo();
      abrirSelecao('import', dados, atual, dados);
    };
    reader.readAsText(file);
  }

  // ---------- backup automático ----------
  /**
   * Consolida o que o service worker devolveu. Como ele pode ser encerrado no
   * meio da operação, nada aqui confia em campos ausentes: sem resposta vira
   * erro explícito em vez de exceção.
   */
  async function registrarResultado(resp) {
    try {
      if (!resp || typeof resp !== 'object') {
        await chrome.storage.local.set({
          [DOWNLOAD_KEY]: {
            ok: false,
            em: new Date().toISOString(),
            erro: 'o backup não respondeu — a extensão pode ter sido suspensa no meio'
          }
        });
        return;
      }
      if (resp.tamanhos && typeof resp.tamanhos === 'object') {
        await chrome.storage.local.set({ [TAMANHOS_KEY]: resp.tamanhos });
      }
      if (resp.ok === false) {
        await chrome.storage.local.set({
          [DOWNLOAD_KEY]: {
            ok: false,
            em: new Date().toISOString(),
            erro: resp.erro || resp.motivo || 'falha ao gerar o backup'
          }
        });
        return;
      }
      if (resp.download && typeof resp.download === 'object') {
        await chrome.storage.local.set({
          [DOWNLOAD_KEY]: {
            ok: !!resp.download.ok,
            em: new Date().toISOString(),
            erro: resp.download.ok ? null : (resp.download.erro || 'desconhecido'),
            tamanhos: resp.tamanhos || null
          }
        });
      }
    } catch (e) {
      console.warn('[S360 Backup] Não foi possível registrar o resultado:', e);
    }
  }

  async function baixarAuto() {
    btnBusy(refs.btnBaixarAuto, true);
    try {
      var auto = await lerAuto();
      if (!auto.backup) { showToast('Nenhum backup automático disponível'); return; }
      var dia = (auto.backup.exportadoEm || '').slice(0, 10) || hojeISO();
      var salvou = await baixarJson(auto.backup, 'prompto-s360-auto-' + dia + '.json', auto.config.perguntar);
      showToast(salvou ? 'Backup automático baixado' : 'Download cancelado');
    } finally {
      btnBusy(refs.btnBaixarAuto, false);
      renderAuto();
    }
  }

  async function fazerAgora() {
    btnBusy(refs.btnAgora, true);
    try {
      var resp = await chrome.runtime.sendMessage({ action: 's360BackupNow' });
      // O background pode ser suspenso antes de gravar o resultado; registra aqui
      // também para o status nunca ficar com um erro antigo.
      await registrarResultado(resp);
      await renderAuto();
      await renderResumo();
      if (resp && resp.ok) {
        if (resp.download && !resp.download.ok) showToast('Backup salvo, mas o download falhou');
        else if (cfgCache.perguntar) showToast('Backup salvo na pasta que você escolheu');
        else if (resp.download && resp.download.pasta) showToast('Backup salvo em Downloads/' + resp.download.pasta + '/');
        else showToast('Backup atualizado e salvo em Downloads');
      } else {
        showToast((resp && (resp.erro || resp.motivo)) || 'Falha ao gerar o backup');
      }
    } catch (e) {
      showToast('Não foi possível falar com a extensão');
    } finally {
      btnBusy(refs.btnAgora, false);
    }
  }

  async function onPastaChange(e) {
    var valor = (e.target && e.target.value) || '';
    try {
      var cfg = await chrome.runtime.sendMessage({ action: 's360SetBackupConfig', config: { pasta: valor } });
      var normalizada = (cfg && cfg.pasta) || normalizarPasta(valor);
      if (refs.pasta) refs.pasta.value = normalizada;
      await renderAuto();
      showToast('Pasta de destino: Downloads/' + normalizada + '/');
    } catch (err) {
      showToast('Não foi possível salvar a pasta de destino');
      renderAuto();
    }
  }

  async function onPerguntarChange(e) {
    var ligado = !!(e.target && e.target.checked);
    try {
      await chrome.runtime.sendMessage({ action: 's360SetBackupConfig', config: { perguntar: ligado } });
      await renderAuto();
      showToast(ligado ? '"Salvar como" ativado' : '"Salvar como" desativado');
    } catch (err) {
      showToast('Não foi possível alterar a configuração');
      if (refs.perguntar) refs.perguntar.checked = !ligado;
    }
  }

  async function onToggleAuto(e) {
    var ligado = !!(e.target && e.target.checked);
    try {
      await chrome.runtime.sendMessage({ action: 's360SetBackupConfig', config: { auto: ligado } });
      await renderAuto();
      showToast(ligado ? 'Backup automático ativado' : 'Backup automático desativado');
    } catch (err) {
      showToast('Não foi possível alterar a configuração');
      if (refs.autoToggle) refs.autoToggle.checked = !ligado;
    }
  }

  // ---------- registro ----------
  S360Tools.register({
    id: 'backup',
    label: 'Backup geral',
    icon: '\u{1F4BE}',
    desc: 'Exporte e restaure tudo: promptos, links, carimbos e configurações.',

    init: function(container) {
      container.innerHTML = [
        '<div class="backup-s360">',

          '<p class="backup-s360-intro">',
            'Central de backup do Prompto: salve em um arquivo <code>.json</code> os seus <strong>promptos</strong>, os dados do <strong>Societário 360°</strong> (links e carimbos) e as <strong>configurações</strong> — preferências, perfil e gamificação. ',
            'Você escolhe o que entra no arquivo e o que volta na restauração.',
          '</p>',

          // Resumo
          '<div class="backup-resumo">',
            '<div class="backup-metric">',
              '<span class="backup-metric-num" id="backupPromptosNum">0</span>',
              '<span class="backup-metric-label">Promptos</span>',
            '</div>',
            '<div class="backup-metric-divider" aria-hidden="true"></div>',
            '<div class="backup-metric">',
              '<span class="backup-metric-num" id="backupLinksNum">0</span>',
              '<span class="backup-metric-label">Links</span>',
            '</div>',
            '<div class="backup-metric-divider" aria-hidden="true"></div>',
            '<div class="backup-metric">',
              '<span class="backup-metric-num" id="backupCarimbosNum">0</span>',
              '<span class="backup-metric-label">Carimbos</span>',
            '</div>',
            '<div class="backup-metric-divider" aria-hidden="true"></div>',
            '<div class="backup-metric">',
              '<span class="backup-metric-num backup-metric-num--sm" id="backupUltimoData">—</span>',
              '<span class="backup-metric-label">Último backup manual</span>',
            '</div>',
          '</div>',

          // Manual
          '<section class="backup-bloco">',
            '<div class="backup-bloco-head">',
              '<h3 class="backup-bloco-titulo">Backup manual</h3>',
              '<p class="backup-bloco-desc">Exporte uma cópia escolhendo os grupos, categorias e tipos — ou restaure só o que precisar de um arquivo existente.</p>',
            '</div>',
            '<div class="backup-acoes">',
              '<button type="button" class="backup-btn backup-btn--primario" id="backupExportar" data-action="exportar">',
                ICONE.exportar, 'Exportar backup',
              '</button>',
              '<button type="button" class="backup-btn backup-btn--secundario" data-action="importar">',
                ICONE.importar, 'Importar backup',
              '</button>',
            '</div>',
            '<input type="file" id="backupFileInput" accept="application/json,.json" style="display:none;" />',
          '</section>',

          // Automático
          '<section class="backup-bloco">',
            '<div class="backup-bloco-head">',
              '<h3 class="backup-bloco-titulo">Backup automático</h3>',
              '<p class="backup-bloco-desc">A cada 3 dias o Prompto gera o backup completo sozinho — promptos + dados do 360° + configurações (a chave da API Gemini fica de fora). O primeiro sai assim que houver dados.</p>',
            '</div>',
            '<label class="backup-switch">',
              '<input type="checkbox" id="backupAutoToggle" />',
              '<span class="backup-switch-track" aria-hidden="true"><span class="backup-switch-thumb"></span></span>',
              '<span class="backup-switch-label" id="backupAutoLabel">Ativado</span>',
            '</label>',
            '<div class="backup-destino">',
              '<label class="backup-destino-label" for="backupPasta">Pasta de destino</label>',
              '<div class="backup-destino-linha">',
                '<span class="backup-destino-prefixo" aria-hidden="true">Downloads/</span>',
                '<input type="text" id="backupPasta" class="backup-destino-input" spellcheck="false" autocomplete="off" autocapitalize="off" placeholder="prompto-s360-backups" aria-label="Subpasta de Downloads onde o backup será salvo" />',
              '</div>',
              '<label class="backup-switch backup-switch--compacta">',
                '<input type="checkbox" id="backupPerguntar" />',
                '<span class="backup-switch-track" aria-hidden="true"><span class="backup-switch-thumb"></span></span>',
                '<span class="backup-switch-label">Perguntar onde salvar (Salvar como)</span>',
              '</label>',
              '<p class="backup-destino-aviso">O Chrome não deixa a extensão gravar fora da pasta de Downloads por conta própria. Para salvar em outra unidade (ex.: <code>E:\\Backups</code>), ligue <strong>Perguntar onde salvar</strong> — a janela do Windows abre a cada backup e você escolhe a pasta.</p>',
            '</div>',
            '<div class="backup-auto-status" id="backupAutoStatus" role="status">—</div>',
            '<div class="backup-acoes">',
              '<button type="button" class="backup-btn backup-btn--secundario" id="backupAgora" data-action="agora">',
                ICONE.agora, 'Fazer agora',
              '</button>',
              '<button type="button" class="backup-btn backup-btn--secundario" id="backupBaixarAuto" data-action="baixar-auto" disabled>',
                ICONE.baixar, 'Baixar automático',
              '</button>',
            '</div>',
          '</section>',

        '</div>',

        '<div class="stamp-toast" id="backupToast" role="status" aria-live="polite"></div>',

        '<div class="confirm-overlay" id="backupSelOverlay">',
          '<div class="confirm-modal confirm-modal--sel" role="dialog" aria-modal="true" aria-labelledby="backupSelTitle">',
            '<h3 class="confirm-title" id="backupSelTitle">O que exportar?</h3>',
            '<p class="confirm-text" id="backupSelText"></p>',
            '<div class="backup-sel-lista" id="backupSelLista"></div>',
            '<p class="backup-sel-erro" id="backupSelErro" role="alert"></p>',
            '<div class="confirm-actions">',
              '<button class="confirm-btn-cancel" id="backupSelCancel">Cancelar</button>',
              '<button class="backup-sel-confirm" id="backupSelConfirm">Exportar</button>',
            '</div>',
          '</div>',
        '</div>'
      ].join('');

      refs = {
        promptosNum: document.getElementById('backupPromptosNum'),
        linksNum: document.getElementById('backupLinksNum'),
        carimbosNum: document.getElementById('backupCarimbosNum'),
        ultimoData: document.getElementById('backupUltimoData'),
        file: document.getElementById('backupFileInput'),
        btnExportar: document.getElementById('backupExportar'),
        btnAgora: document.getElementById('backupAgora'),
        btnBaixarAuto: document.getElementById('backupBaixarAuto'),
        autoStatus: document.getElementById('backupAutoStatus'),
        autoToggle: document.getElementById('backupAutoToggle'),
        autoLabel: document.getElementById('backupAutoLabel'),
        pasta: document.getElementById('backupPasta'),
        perguntar: document.getElementById('backupPerguntar'),
        selOverlay: document.getElementById('backupSelOverlay'),
        selTitle: document.getElementById('backupSelTitle'),
        selText: document.getElementById('backupSelText'),
        selLista: document.getElementById('backupSelLista'),
        selErro: document.getElementById('backupSelErro'),
        selConfirm: document.getElementById('backupSelConfirm')
      };

      container.addEventListener('click', function(e) {
        var el = e.target.closest('[data-action]');
        if (!el || el.disabled) return;
        if (el.dataset.action === 'exportar') abrirExportacao();
        else if (el.dataset.action === 'importar') abrirSeletorArquivo();
        else if (el.dataset.action === 'agora') fazerAgora();
        else if (el.dataset.action === 'baixar-auto') baixarAuto();
      });
      if (refs.file) refs.file.addEventListener('change', onArquivo);
      if (refs.autoToggle) refs.autoToggle.addEventListener('change', onToggleAuto);
      if (refs.pasta) refs.pasta.addEventListener('change', onPastaChange);
      if (refs.perguntar) refs.perguntar.addEventListener('change', onPerguntarChange);

      if (refs.selLista) {
        refs.selLista.addEventListener('change', function(e) {
          var el = e.target;
          if (el && el.dataset && el.dataset.scopeAll) {
            var scope = el.dataset.scopeAll;
            refs.selLista.querySelectorAll('[data-scope="' + scope + '"]').forEach(function(i) {
              i.checked = el.checked;
            });
          }
          atualizarCabecalhos();
        });
      }

      var btnCancel = document.getElementById('backupSelCancel');
      if (btnCancel) btnCancel.addEventListener('click', fecharSelecao);
      if (refs.selConfirm) refs.selConfirm.addEventListener('click', confirmarSelecao);
      if (refs.selOverlay) {
        refs.selOverlay.addEventListener('click', function(e) {
          if (e.target === e.currentTarget) fecharSelecao();
        });
      }
      document.addEventListener('keydown', onEsc);

      renderResumo();
      renderAuto();
    },

    destroy: function() {
      document.removeEventListener('keydown', onEsc);
      fecharSelecao();
      refs = {};
    }
  });

  function onEsc(e) {
    if (e.key === 'Escape' && refs.selOverlay && refs.selOverlay.classList.contains('ativo')) {
      fecharSelecao();
    }
  }

})();
