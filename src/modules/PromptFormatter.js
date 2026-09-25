/**
 * PromptFormatter — Sugestão de formatação para prompts (sem IA).
 *
 * Função pura: recebe o HTML do editor Quill e devolve uma lista de sugestões
 * independentes (estrutura + regras do agilson_rules.json). Cada sugestão
 * carrega o HTML completo com apenas aquela mudança aplicada, para que o
 * chamador aplique via setContents([]) + dangerouslyPasteHTML (Delta sincronizado).
 *
 * Carregado via <script> em popup.html e dashboard.html (padrão FormulaWizard.js).
 * Expõe: window.PromptFormatter = { suggest }
 */
(function () {
    'use strict';

    // Palavras-chave que iniciam um título/seção (viram <h3>)
    var SECTION_KEYWORDS = [
        'contexto', 'tarefa', 'objetivo', 'formato de saída', 'formato de saida',
        'exemplo', 'restrições', 'restricoes', 'regras', 'você é', 'voce e',
        'preciso que', 'papel', 'instruções', 'instrucoes', 'dados', 'escopo',
        'entrada', 'saída', 'saida', 'critérios', 'criterios', 'requisitos',
        'resumo', 'introdução', 'introducao', 'conclusão', 'conclusao',
        'análise', 'analise', 'diagnóstico', 'diagnostico', 'plano de ação', 'plano de acao',
        'próximos passos', 'proximos passos', 'observações', 'observacoes',
        'anexos', 'referências', 'referencias', 'sugestões', 'sugestoes',
        'orçamento', 'orcamento', 'benefícios', 'beneficios', 'diferenciais',
        'avaliação', 'avaliacao', 'pré-requisitos', 'pre-requisitos', 'contato'
    ];

    // Palavras-chave de título → emoji (SÓ em títulos, nunca no corpo)
    var TITLE_EMOJIS = [
        { keyword: 'contexto', emoji: '🧠' },
        { keyword: 'tarefa', emoji: '📋' },
        { keyword: 'objetivo', emoji: '🎯' },
        { keyword: 'formato de saída', emoji: '📤' },
        { keyword: 'formato de saida', emoji: '📤' },
        { keyword: 'exemplo', emoji: '💡' },
        { keyword: 'restrições', emoji: '⚠️' },
        { keyword: 'restricoes', emoji: '⚠️' },
        { keyword: 'regras', emoji: '📏' },
        { keyword: 'papel', emoji: '🎭' },
        { keyword: 'instruções', emoji: '📝' },
        { keyword: 'instrucoes', emoji: '📝' },
        { keyword: 'dados', emoji: '📊' },
        { keyword: 'resumo', emoji: '📄' },
        { keyword: 'introdução', emoji: '🚪' },
        { keyword: 'introducao', emoji: '🚪' },
        { keyword: 'conclusão', emoji: '🏁' },
        { keyword: 'conclusao', emoji: '🏁' },
        { keyword: 'análise', emoji: '🔍' },
        { keyword: 'analise', emoji: '🔍' },
        { keyword: 'diagnóstico', emoji: '🩺' },
        { keyword: 'diagnostico', emoji: '🩺' },
        { keyword: 'plano de ação', emoji: '🗺️' },
        { keyword: 'plano de acao', emoji: '🗺️' },
        { keyword: 'próximos passos', emoji: '👣' },
        { keyword: 'proximos passos', emoji: '👣' },
        { keyword: 'observações', emoji: '📌' },
        { keyword: 'observacoes', emoji: '📌' },
        { keyword: 'anexos', emoji: '📎' },
        { keyword: 'referências', emoji: '🔗' },
        { keyword: 'referencias', emoji: '🔗' },
        { keyword: 'sugestões', emoji: '💡' },
        { keyword: 'sugestoes', emoji: '💡' },
        { keyword: 'orçamento', emoji: '💰' },
        { keyword: 'orcamento', emoji: '💰' },
        { keyword: 'benefícios', emoji: '✨' },
        { keyword: 'beneficios', emoji: '✨' },
        { keyword: 'diferenciais', emoji: '⭐' },
        { keyword: 'avaliação', emoji: '📊' },
        { keyword: 'avaliacao', emoji: '📊' },
        { keyword: 'pré-requisitos', emoji: '🔧' },
        { keyword: 'pre-requisitos', emoji: '🔧' },
        { keyword: 'contato', emoji: '📞' }
    ];

    // Termos técnicos → <strong>
    var TECH_TERMS = [
        // termos compostos primeiro (evita casar só a primeira palavra do par)
        'nota fiscal', 'api rest', 'banco de dados',
        'json', 'csv', 'markdown', 'html', 'css', 'api', 'sql', 'excel', 'pdf',
        'url', 'tabela', 'lista', 'javascript', 'python', 'typescript',
        'regex', 'xml', 'yaml', 'git', 'docker', 'http', 'https',
        'cnpj', 'cpf', 'cep', 'pix', 'boleto', 'nfe', 'rest', 'graphql',
        'websocket', 'ssl', 'oauth', 'jwt', 'sdk', 'cli', 'ui', 'ux',
        'seo', 'crm', 'erp', 'saas', 'frontend', 'backend', 'deploy',
        'kubernetes', 'aws', 'azure', 'postgres', 'mysql', 'mongodb',
        'redis', 'github', 'endpoint', 'token', 'webhook', 'crud'
    ];

    // Verbos imperativos → <strong> no início da frase
    var IMPERATIVE_VERBS = [
        'faça', 'faca', 'gere', 'crie', 'escreva', 'liste', 'traduza',
        'resuma', 'explique', 'analise', 'evite', 'use', 'inclua',
        'adicione', 'remova', 'formate', 'organize', 'revise', 'valide',
        'compare', 'sugira', 'transforme', 'converta', 'extraia',
        'confirme', 'verifique', 'envie', 'responda', 'aguarde', 'confira',
        'consulte', 'acesse', 'informe', 'solicite', 'execute', 'elabore',
        'monte', 'detalhe', 'especifique', 'priorize', 'agrupe', 'separe',
        'justifique', 'exemplifique', 'finalize', 'conclua', 'apresente',
        'entregue', 'prepare', 'defina', 'identifique', 'categorize',
        'estabeleça', 'estabeleca', 'garanta', 'considere', 'mantenha',
        'corrija', 'atualize', 'personalize', 'preencha'
    ];

    function normalizeText(s) {
        return String(s).toLowerCase().replace(/\s+/g, ' ').trim();
    }

    function isSectionTitle(text) {
        var t = normalizeText(text);
        if (t.length === 0 || t.length >= 100) return false;
        if (t.charAt(t.length - 1) === ':') return true;
        return SECTION_KEYWORDS.some(function (kw) {
            return t.indexOf(kw) === 0;
        });
    }

    function emojiForTitle(text) {
        var t = normalizeText(text);
        for (var i = 0; i < TITLE_EMOJIS.length; i++) {
            if (t.indexOf(TITLE_EMOJIS[i].keyword) === 0) {
                return TITLE_EMOJIS[i].emoji;
            }
        }
        return null;
    }

    function isBulletLine(text) {
        return /^([-*•]|\d+\.)\s+/.test(text.trim());
    }

    function splitListItems(text) {
        return text.split(/\s*[,;]\s*|\s+e\s+/)
            .map(function (s) { return s.trim(); })
            .filter(function (s) { return s.length > 0; });
    }

    // Linha curta que parece item de lista (sem pontuação final de frase)
    function isShortLine(block) {
        if (!block || block.tagName !== 'P') return false;
        var t = (block.textContent || '').trim();
        if (t.length === 0) return false;
        if (t.length > 60) return false;
        if (/[.!?]$/.test(t)) return false;
        return true;
    }

    // Envolve ocorrências do regex em <strong> dentro dos text nodes de root.
    // Pula text nodes que já estão dentro de <strong> (respeita formatação existente).
    function wrapMatches(root, regex) {
        var changed = false;
        var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false);
        var textNodes = [];
        while (walker.nextNode()) textNodes.push(walker.currentNode);
        textNodes.forEach(function (tn) {
            var parent = tn.parentNode;
            if (!parent || parent.tagName === 'STRONG') return;
            var value = tn.nodeValue;
            if (!regex.test(value)) return;
            regex.lastIndex = 0;
            var frag = document.createDocumentFragment();
            var lastIndex = 0;
            var match;
            while ((match = regex.exec(value)) !== null) {
                if (match.index > lastIndex) {
                    frag.appendChild(document.createTextNode(value.slice(lastIndex, match.index)));
                }
                var strong = document.createElement('strong');
                strong.textContent = match[0];
                frag.appendChild(strong);
                lastIndex = match.index + match[0].length;
                changed = true;
                if (match[0].length === 0) regex.lastIndex++; // evita loop infinito
            }
            if (lastIndex < value.length) {
                frag.appendChild(document.createTextNode(value.slice(lastIndex)));
            }
            parent.replaceChild(frag, tn);
        });
        return changed;
    }

    function techTermsRegex() {
        // \b nas bordas para casar palavra inteira (case-insensitive)
        return new RegExp('\\b(' + TECH_TERMS.join('|') + ')\\b', 'gi');
    }

    // Destaca o verbo imperativo inicial de um bloco <p> (só se começar com texto puro).
    function highlightImperative(block) {
        var text = (block.textContent || '').trim();
        var t = normalizeText(text);
        var matched = IMPERATIVE_VERBS.some(function (v) {
            return t === v || t.indexOf(v + ' ') === 0;
        });
        if (!matched) return false;
        var first = block.firstChild;
        if (!first || first.nodeType !== 3) return false; // conservador: só texto puro no início
        var firstWord = text.split(/\s+/)[0];
        var strong = document.createElement('strong');
        strong.textContent = firstWord;
        var rest = first.nodeValue.replace(
            new RegExp('^\\s*' + firstWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
            ''
        );
        first.nodeValue = rest;
        block.insertBefore(strong, first);
        return true;
    }

    // Troca a primeira ocorrência de keyword por suggestion dentro de um bloco.
    function replaceKeywordInBlock(block, keyword, suggestion) {
        var walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT, null, false);
        var nodes = [];
        while (walker.nextNode()) nodes.push(walker.currentNode);
        for (var n = 0; n < nodes.length; n++) {
            var tn = nodes[n];
            var idx = tn.nodeValue.toLowerCase().indexOf(keyword);
            if (idx === -1) continue;
            var frag = document.createDocumentFragment();
            if (idx > 0) frag.appendChild(document.createTextNode(tn.nodeValue.slice(0, idx)));
            frag.appendChild(document.createTextNode(suggestion));
            if (idx + keyword.length < tn.nodeValue.length) {
                frag.appendChild(document.createTextNode(tn.nodeValue.slice(idx + keyword.length)));
            }
            tn.parentNode.replaceChild(frag, tn);
            return;
        }
    }

    // Candidatos de estrutura: cada um com type/label/message e apply(root) que
    // aplica APENAS aquela mudança em um clone do documento.
    function collectStructureCandidates(doc) {
        var body = doc.body;
        var kids = Array.prototype.slice.call(body.children);
        var candidates = [];

        // 1. Títulos/seções: <p> curto com keyword de seção ou ':' final → <h3>
        kids.forEach(function (block, i) {
            if (block.tagName !== 'P') return;
            var text = (block.textContent || '').trim();
            if (!isSectionTitle(text)) return;
            var emoji = emojiForTitle(text);
            candidates.push({
                type: 'title',
                label: 'Título de seção',
                message: emoji
                    ? 'Que tal transformar "' + text + '" em um título com um toque de emoji? Fica muito mais organizado.'
                    : 'Que tal transformar "' + text + '" em um título de seção? Fica muito mais organizado.',
                apply: function (root) {
                    var h3 = root.createElement('h3');
                    h3.textContent = (emoji && text.indexOf(emoji) === -1) ? emoji + ' ' + text : text;
                    var target = root.body.children[i];
                    if (target) root.body.replaceChild(h3, target);
                }
            });
        });

        // 2. Linhas com '-', '*', '•' → <ul>
        kids.forEach(function (block, i) {
            if (block.tagName !== 'P') return;
            var t = (block.textContent || '').trim();
            if (!isBulletLine(t)) return;
            candidates.push({
                type: 'list',
                label: 'Lista com marcadores',
                message: 'Essas linhas ficariam ótimas como uma lista com marcadores. Que tal?',
                apply: function (root) {
                    var ul = root.createElement('ul');
                    t.split(/\n/).forEach(function (line) {
                        line = line.trim();
                        if (!line) return;
                        var li = root.createElement('li');
                        li.setAttribute('data-list', 'bullet');
                        li.textContent = line.replace(/^([-*•]|\d+\.)\s+/, '');
                        ul.appendChild(li);
                    });
                    var target = root.body.children[i];
                    if (target) root.body.replaceChild(ul, target);
                }
            });
        });

        // 3. 3+ itens curtos separados por vírgula/';'/'e' → <ul>
        kids.forEach(function (block, i) {
            if (block.tagName !== 'P') return;
            var t = (block.textContent || '').trim();
            var items = splitListItems(t);
            if (items.length < 3 || t.length >= 200) return;
            candidates.push({
                type: 'list',
                label: 'Lista com marcadores',
                message: 'Esses itens ficariam ótimos como uma lista com marcadores. Que tal?',
                apply: function (root) {
                    var ul = root.createElement('ul');
                    items.forEach(function (item) {
                        var li = root.createElement('li');
                        li.setAttribute('data-list', 'bullet');
                        li.textContent = item;
                        ul.appendChild(li);
                    });
                    var target = root.body.children[i];
                    if (target) root.body.replaceChild(ul, target);
                }
            });
        });

        // 4. Linhas curtas consecutivas (3+) → <ul>
        var i = 0;
        while (i < kids.length) {
            var j = i;
            while (j < kids.length && isShortLine(kids[j])) j++;
            if (j - i >= 3) {
                (function (start, end) {
                    candidates.push({
                        type: 'list',
                        label: 'Lista com marcadores',
                        message: 'Essas linhas curtas ficariam ótimas como uma lista com marcadores. Que tal?',
                        apply: function (root) {
                            var ul = root.createElement('ul');
                            for (var k = start; k < end; k++) {
                                var li = root.createElement('li');
                                li.setAttribute('data-list', 'bullet');
                                li.textContent = (root.body.children[k].textContent || '').trim().replace(/^([-*•]|\d+\.)\s+/, '');
                                ul.appendChild(li);
                            }
                            root.body.replaceChild(ul, root.body.children[start]);
                            for (var r = start + 1; r < end; r++) {
                                if (root.body.children[start + 1]) root.body.removeChild(root.body.children[start + 1]);
                            }
                        }
                    });
                })(i, j);
                i = j;
            } else {
                i = (j === i) ? i + 1 : j;
            }
        }

        // 4b. Parágrafo com passos numerados (3+) → <ol> (lista ordenada)
        kids.forEach(function (block, i) {
            if (block.tagName !== 'P') return;
            var lines = (block.textContent || '').trim().split(/\n/)
                .map(function (l) { return l.trim(); })
                .filter(function (l) { return l.length > 0; });
            if (lines.length < 3) return;
            var numbered = lines.every(function (l) { return /^\d+[.)]\s+/.test(l); });
            if (!numbered) return;
            candidates.push({
                type: 'olist',
                label: 'Lista numerada (passos)',
                message: 'Esses passos ficariam ótimos como uma lista numerada. Que tal?',
                apply: function (root) {
                    var ol = root.createElement('ol');
                    lines.forEach(function (line) {
                        var li = root.createElement('li');
                        li.setAttribute('data-list', 'ordered');
                        li.textContent = line.replace(/^\d+[.)]\s+/, '');
                        ol.appendChild(li);
                    });
                    var target = root.body.children[i];
                    if (target) root.body.replaceChild(ol, target);
                }
            });
        });

        // 4c. Linhas numeradas consecutivas (3+) → <ol> (lista ordenada)
        var k = 0;
        while (k < kids.length) {
            var m = k;
            while (m < kids.length && kids[m].tagName === 'P' && /^\d+[.)]\s+/.test((kids[m].textContent || '').trim())) m++;
            if (m - k >= 3) {
                (function (start, end) {
                    candidates.push({
                        type: 'olist',
                        label: 'Lista numerada (passos)',
                        message: 'Esses passos ficariam ótimos como uma lista numerada. Que tal?',
                        apply: function (root) {
                            var ol = root.createElement('ol');
                            for (var n = start; n < end; n++) {
                                var li = root.createElement('li');
                                li.setAttribute('data-list', 'ordered');
                                li.textContent = (root.body.children[n].textContent || '').trim().replace(/^\d+[.)]\s+/, '');
                                ol.appendChild(li);
                            }
                            root.body.replaceChild(ol, root.body.children[start]);
                            for (var r = start + 1; r < end; r++) {
                                if (root.body.children[start + 1]) root.body.removeChild(root.body.children[start + 1]);
                            }
                        }
                    });
                })(k, m);
                k = m;
            } else {
                k = (m === k) ? k + 1 : m;
            }
        }

        // 5. Negrito em termos técnicos (testa em clone; pula <strong> existente)
        kids.forEach(function (block, i) {
            if (block.tagName !== 'P' && block.tagName !== 'LI') return;
            var probe = block.cloneNode(true);
            if (!wrapMatches(probe, techTermsRegex())) return;
            candidates.push({
                type: 'bold',
                label: 'Negrito em termos-chave',
                message: 'Posso destacar os termos técnicos em negrito? Eles ganham mais destaque.',
                apply: function (root) {
                    var target = root.body.children[i];
                    if (target) wrapMatches(target, techTermsRegex());
                }
            });
        });

        // 6. Instrução com verbo imperativo no início
        kids.forEach(function (block, i) {
            if (block.tagName !== 'P') return;
            var probe = block.cloneNode(true);
            if (!highlightImperative(probe)) return;
            candidates.push({
                type: 'instruction',
                label: 'Instrução destacada',
                message: 'Que tal destacar a instrução em negrito? Fica mais clara para quem lê.',
                apply: function (root) {
                    var target = root.body.children[i];
                    if (target) highlightImperative(target);
                }
            });
        });

        return candidates;
    }

    // Candidatos de regras (agilson_rules.json): replace/append/prepend por keyword.
    function collectRuleCandidates(doc, rules) {
        var body = doc.body;
        var candidates = [];
        if (!rules || !rules.length) return candidates;

        rules.forEach(function (rule) {
            if (!rule || !rule.match || !rule.suggestion) return;
            var keywords = rule.match.map(function (k) { return String(k).toLowerCase(); });
            var kids = Array.prototype.slice.call(body.children);
            // Texto completo do documento: se a sugestão já existe em qualquer
            // parágrafo, não a oferece de novo (evita replicação após Aplicar).
            var bodyText = (body.textContent || '').toLowerCase();

            kids.forEach(function (block, i) {
                if (block.tagName !== 'P') return;
                var text = (block.textContent || '').toLowerCase();
                // Não sugere o que já está no texto (evita duplicar)
                if (bodyText.indexOf(String(rule.suggestion).toLowerCase()) !== -1) return;

                var matchedKeyword = null;
                var matched = null;
                for (var k = 0; k < keywords.length; k++) {
                    if (text.indexOf(keywords[k]) !== -1) {
                        matchedKeyword = rule.match[k];
                        matched = keywords[k];
                        break;
                    }
                }
                if (!matched) return;

                // Regra pode definir "skipIf": tokens que, se presentes no parágrafo,
                // indicam que a sugestão já foi aplicada ou é desnecessária
                // (ex.: "Prezado, {{SAUDACAO}}!" já usa a saudação adaptativa).
                if (rule.skipIf && rule.skipIf.length) {
                    var skip = false;
                    for (var s = 0; s < rule.skipIf.length; s++) {
                        if (text.indexOf(String(rule.skipIf[s]).toLowerCase()) !== -1) {
                            skip = true;
                            break;
                        }
                    }
                    if (skip) return;
                }

                var action = rule.action || 'append';
                var suggestion = rule.suggestion;
                var label = rule.label || rule.id;

                if (action === 'replace') {
                    candidates.push({
                        type: 'rule',
                        label: label,
                        message: 'Percebi que você usou "' + matchedKeyword + '" — que tal "' + suggestion + '"? Deixa o texto mais profissional.',
                        apply: function (root) {
                            var target = root.body.children[i];
                            if (!target) return;
                            var paraText = (target.textContent || '').trim().replace(/[,.;:!?]+$/, '').toLowerCase();
                            if (paraText === matched) {
                                target.textContent = suggestion;
                            } else {
                                replaceKeywordInBlock(target, matched, suggestion);
                            }
                        }
                    });
                } else if (action === 'prepend') {
                    candidates.push({
                        type: 'rule',
                        label: label,
                        message: 'Que tal começar com "' + suggestion + '"? Dá um toque mais profissional.',
                        apply: function (root) {
                            var target = root.body.children[i];
                            if (!target) return;
                            var np = root.createElement('p');
                            np.textContent = suggestion;
                            target.parentNode.insertBefore(np, target);
                        }
                    });
                } else { // append
                    candidates.push({
                        type: 'rule',
                        label: label,
                        message: 'Que tal acrescentar "' + suggestion + '"? Complementa bem o texto.',
                        apply: function (root) {
                            var target = root.body.children[i];
                            if (!target) return;
                            var np = root.createElement('p');
                            np.textContent = suggestion;
                            target.parentNode.insertBefore(np, target.nextSibling);
                        }
                    });
                }
            });
        });

        return candidates;
    }

    function suggest(html, rules) {
        var suggestions = [];
        var doc = new DOMParser().parseFromString(html, 'text/html');
        var candidates = collectStructureCandidates(doc).concat(collectRuleCandidates(doc, rules || []));

        candidates.forEach(function (cand, idx) {
            var clone = doc.cloneNode(true);
            cand.apply(clone);
            suggestions.push({
                id: 's' + (idx + 1),
                type: cand.type,
                label: cand.label,
                message: cand.message,
                html: clone.body.innerHTML
            });
        });

        return { suggestions: suggestions };
    }

    window.PromptFormatter = {
        suggest: suggest
    };
})();