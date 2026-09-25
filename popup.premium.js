// ============ PromptoCharts — SVG puro, sem dependências ============
const PromptoCharts = (() => {
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs = {}, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };
  // Catmull-Rom -> Bézier (curva suave)
  const smooth = (pts) => {
    if (pts.length < 2) return '';
    let d = `M${pts[0][0]},${pts[0][1]}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      d += ` C${p1[0] + (p2[0] - p0[0]) / 6},${p1[1] + (p2[1] - p0[1]) / 6}` +
           ` ${p2[0] - (p3[0] - p1[0]) / 6},${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]},${p2[1]}`;
    }
    return d;
  };

  function spark(svg, values) {
    if (!svg) return;
    svg.innerHTML = '';
    const W = 100, H = 28, max = Math.max(...values, 1), n = values.length;
    const pts = values.map((v, i) => [(i / Math.max(n - 1, 1)) * W, H - 3 - (v / max) * (H - 8)]);
    const line = smooth(pts);
    el('path', { class: 's-area', d: `${line} L${W},${H} L0,${H} Z` }, svg);
    el('path', { class: 's-line', d: line }, svg);
    const last = pts[pts.length - 1];
    el('circle', { class: 's-dot', cx: last[0] - 1.5, cy: last[1], r: 2 }, svg);
  }

  function area(host, values, labels, opts = {}) {
    host.querySelectorAll('svg, .chart-tip').forEach((n) => n.remove());
    const W = 380, H = 138, L = 6, R = 6, T = 14, B = 20;
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none' });
    const max = Math.max(...values, 1) * 1.15, n = values.length;
    const x = (i) => L + (i / Math.max(n - 1, 1)) * (W - L - R);
    const y = (v) => T + (1 - v / max) * (H - T - B);
    const pts = values.map((v, i) => [x(i), y(v)]);
    const gid = 'g' + Math.random().toString(36).slice(2, 8);

    const defs = el('defs', {}, svg);
    const grad = el('linearGradient', { id: gid, x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    el('stop', { offset: '0%', 'stop-color': 'var(--p-cyan)', 'stop-opacity': .35 }, grad);
    el('stop', { offset: '100%', 'stop-color': 'var(--p-cyan)', 'stop-opacity': 0 }, grad);

    [0, .5, 1].forEach((f) => { const gy = T + f * (H - T - B); el('line', { class: 'c-grid', x1: L, x2: W - R, y1: gy, y2: gy }, svg); });

    const line = smooth(pts);
    el('path', { d: `${line} L${x(n - 1)},${H - B} L${x(0)},${H - B} Z`, fill: `url(#${gid})` }, svg);

    // média móvel de 3 dias (tendência)
    const ma = values.map((_, i) => { const s = values.slice(Math.max(0, i - 2), i + 1); return s.reduce((a, b) => a + b, 0) / s.length; });
    el('path', { class: 'c-avg', d: smooth(ma.map((v, i) => [x(i), y(v)])) }, svg);
    el('path', { class: 'c-line', d: line }, svg);

    // marcador do pico
    const peak = values.indexOf(Math.max(...values));
    if (values[peak] > 0) el('circle', { class: 'c-peak', cx: x(peak), cy: y(values[peak]), r: 4 }, svg);

    // rótulos do eixo X: início, meio, fim
    [0, Math.floor((n - 1) / 2), n - 1].forEach((i, k) =>
      el('text', { class: 'c-label', x: x(i), y: H - 4, 'text-anchor': k === 0 ? 'start' : k === 2 ? 'end' : 'middle' }, svg).textContent = labels[i]);

    // interação (hover)
    const cursor = el('line', { class: 'c-cursor', y1: T, y2: H - B }, svg);
    const dot = el('circle', { class: 'c-dot', r: 4 }, svg);
    const tip = document.createElement('div'); tip.className = 'chart-tip';
    const hit = el('rect', { x: 0, y: 0, width: W, height: H, fill: 'transparent' }, svg);
    hit.addEventListener('mousemove', (e) => {
      const r = svg.getBoundingClientRect();
      const i = Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) / r.width * W - L) / (W - L - R) * (n - 1))));
      cursor.setAttribute('x1', x(i)); cursor.setAttribute('x2', x(i)); cursor.style.opacity = .5;
      dot.setAttribute('cx', x(i)); dot.setAttribute('cy', y(values[i])); dot.style.opacity = 1;
      tip.style.left = `${(x(i) / W) * 100}%`; tip.style.top = `${(y(values[i]) / H) * 100}%`; tip.style.opacity = 1;
      tip.textContent = `${labels[i]} · ${(opts.format || String)(values[i])}`;
    });
    hit.addEventListener('mouseleave', () => { cursor.style.opacity = 0; dot.style.opacity = 0; tip.style.opacity = 0; });
    host.appendChild(svg); host.appendChild(tip);
  }

  function ring(svg, pct) {
    if (!svg) return;
    const r = 34, c = 2 * Math.PI * r;
    if (!svg.firstChild) {
      el('circle', { class: 'ring-track', cx: 42, cy: 42, r }, svg);
      const f = el('circle', { class: 'ring-fill', cx: 42, cy: 42, r, transform: 'rotate(-90 42 42)' }, svg);
      f.style.strokeDasharray = c; f.style.strokeDashoffset = c;
    }
    const f = svg.querySelector('.ring-fill');
    requestAnimationFrame(() => { f.style.strokeDashoffset = c * (1 - Math.min(pct, 100) / 100); });
  }

  function bars(host, items) {
    if (!host) return;
    host.innerHTML = '';
    const max = Math.max(...items.map((i) => i.value), 1);
    if (!items.length || max === 0) { host.innerHTML = '<div style="font-size:10px;color:var(--p-muted)">Sem uso registrado ainda.</div>'; return; }
    items.forEach((it) => {
      const row = document.createElement('div'); row.className = 'bar-row';
      row.innerHTML = '<span class="name"></span><span class="track"><i class="fill"></i></span><span class="val"></span>';
      row.querySelector('.name').textContent = it.label;
      row.querySelector('.val').textContent = it.value;
      host.appendChild(row);
      requestAnimationFrame(() => { row.querySelector('.fill').style.width = `${(it.value / max) * 100}%`; });
    });
  }
  return { spark, area, ring, bars };
})();

// ============ PopupManager — métodos premium ============

PopupManager.prototype.mount = function (node) {
  (document.getElementById('popupContainer') || document.body).appendChild(node);
};

PopupManager.prototype.computeStats = function () {
  const stats = this.dailyStats || {};
  const pad = (n) => String(n).padStart(2, '0');
  const localKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const count = (d) => stats[localKey(d)] ?? stats[d.toISOString().slice(0, 10)] ?? 0;
  const dates = [], all = [];
  for (let i = 59; i >= 0; i--) {
    const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - i);
    dates.push(d); all.push(count(d));
  }
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const week = sum(all.slice(-7)), prev = sum(all.slice(-14, -7));
  let streak = 0;
  for (let i = all.length - 1; i >= 0; i--) { if (all[i] > 0) streak++; else if (i === all.length - 1) continue; else break; }
  const byDow = [0, 0, 0, 0, 0, 0, 0];
  dates.slice(-28).forEach((d, i) => { byDow[d.getDay()] += all.slice(-28)[i]; });
  const totalExp = this.expansionCount || sum(Object.values(stats));
  return {
    dates, all, week, prev, streak, byDow,
    today: all[all.length - 1],
    delta: prev > 0 ? Math.round(((week - prev) / prev) * 100) : null,
    bestDow: Math.max(...byDow) > 0 ? byDow.indexOf(Math.max(...byDow)) : null,
    avgChars: totalExp > 0 ? (this.charsSaved || 0) / totalExp : 0
  };
};

PopupManager.prototype.renderInsights = function () {
  const s = this.computeStats();
  const lang = this.currentLang;
  const nf = new Intl.NumberFormat(lang, { notation: 'compact', maximumFractionDigits: 1 });
  const $ = (id) => document.getElementById(id);
  const set = (id, v) => { const e = $(id); if (e) e.textContent = v; };
  const badge = (id, delta, suffix = '') => {
    const e = $(id); if (!e) return;
    if (delta == null) { e.textContent = ''; e.className = 'kpi-delta'; return; }
    e.className = 'kpi-delta ' + (delta >= 0 ? 'up' : 'down');
    e.textContent = `${delta >= 0 ? '▲' : '▼'} ${Math.abs(delta)}%${suffix}`;
  };

  // KPIs
  set('kpiToday', s.today);
  set('kpiWeek', s.week);
  set('kpiStreak', `${s.streak}d`);
  set('kpiStreakHint', s.streak >= 3 ? '🔥 em sequência' : 'use hoje para manter');
  badge('kpiWeekDelta', s.delta, ' vs semana ant.');
  const yesterday = s.all[s.all.length - 2];
  badge('kpiTodayDelta', yesterday > 0 ? Math.round(((s.today - yesterday) / yesterday) * 100) : null, ' vs ontem');
  set('kpiCharsHint', s.avgChars ? `≈ ${Math.round(s.avgChars)} chars / expansão` : '');
  PromptoCharts.spark($('sparkToday'), s.all.slice(-14));
  PromptoCharts.spark($('sparkWeek'), s.all.slice(-14).map((_, i, a) => a.slice(Math.max(0, i - 6), i + 1).reduce((x, y) => x + y, 0)));
  let acc = 0;
  PromptoCharts.spark($('sparkChars'), s.all.slice(-14).map((v) => (acc += v * s.avgChars)));

  // Gráfico principal
  const range = this.chartRange || 14;
  const fmtDay = new Intl.DateTimeFormat(lang, { day: '2-digit', month: 'short' });
  const vals = s.all.slice(-range), labels = s.dates.slice(-range).map((d) => fmtDay.format(d));
  const host = $('activityChart');
  if (host) PromptoCharts.area(host, vals, labels, { format: (v) => `${v} expansões` });
  const total = vals.reduce((a, b) => a + b, 0);
  const hoursEst = (total * s.avgChars) / 12000;
  const foot = $('activityFoot');
  if (foot) foot.innerHTML = `<span><b>${total}</b> expansões</span><span><b>≈ ${hoursEst.toFixed(1)}h</b> economizadas (est.)</span><span><b>${(total / range).toFixed(1)}</b>/dia</span>`;

  // Top promptos
  const top = Object.entries(this.snippets)
    .map(([k, v]) => ({ label: k, value: v.usage || 0 }))
    .sort((a, b) => b.value - a.value).slice(0, 5);
  PromptoCharts.bars($('topBars'), top.filter((t) => t.value > 0));

  // Anel de nível: ETA por ritmo dos últimos 7 dias
  const L = this._lvl;
  let etaDays = null;
  if (L && s.avgChars > 0 && s.week > 0 && L.level < 10) {
    etaDays = Math.ceil((L.nextThreshold - L.totalPoints) / ((s.week * s.avgChars) / 7));
  }
  const etaEl = $('levelEta');
  if (etaEl) etaEl.textContent = etaDays ? `Nível ${L.level + 1} em ~${etaDays} dias` : '';

  // Insights automáticos
  const tips = [];
  if (s.bestDow != null) {
    const wd = new Intl.DateTimeFormat(lang, { weekday: 'long' }).format(new Date(2024, 0, 7 + s.bestDow));
    tips.push(`📈 Seu dia mais produtivo é <b>${wd}</b>.`);
  }
  if (top[0] && top[0].value > 0) {
    const totalUse = Object.values(this.snippets).reduce((a, v) => a + (v.usage || 0), 0);
    tips.push(`⭐ <b>${this.escapeHtml(top[0].label)}</b> concentra ${Math.round((top[0].value / totalUse) * 100)}% de todo o seu uso.`);
  }
  const dormant = Object.values(this.snippets).filter((v) => !v.usage).length;
  if (dormant >= 3) tips.push(`🧹 <b>${dormant}</b> promptos nunca foram usados. Revise ou arquive.`);
  if (etaDays) tips.push(`🎯 No ritmo atual, você chega ao <b>Nível ${L.level + 1}</b> em ~${etaDays} dias.`);
  if (!this.geminiApiKey) tips.push('✨ Conecte o Gemini em ⚙ para gerar promptos com IA.');
  if (!tips.length) tips.push('Use seus promptos para começar a ver insights aqui.');
  const ul = $('smartTips');
  if (ul) ul.innerHTML = tips.slice(0, 3).map((t) => `<li>${t}</li>`).join('');
};

PopupManager.prototype.openComposer  = function () { document.getElementById('popupContainer').classList.add('is-composing'); this.loadQuillOnce().catch(() => {}); setTimeout(() => document.getElementById('newTrigger')?.focus(), 350); };
PopupManager.prototype.closeComposer = function () { document.getElementById('popupContainer').classList.remove('is-composing'); };
PopupManager.prototype.openSettings  = function () { document.getElementById('popupContainer').classList.add('is-settings'); };
PopupManager.prototype.closeSettings = function () { document.getElementById('popupContainer').classList.remove('is-settings'); };
