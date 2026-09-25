/**
 * 🎨 Stamp Renderer — Renderiza carimbos via Canvas API
 * Modelos: Cantoneira, Assinatura Profissional, Assinatura Digital
 */
const StampRenderer = {
  COLORS: {
    BORDER: '#000000',
    PRIMARY: '#000000',
    SECONDARY: '#444444',
    GRAY: '#666666',
    LIGHT: '#888888'
  },
  FONT: 'Roboto, Arial, sans-serif',

  // --- Dimensões por modelo ---
  _getDimensoes(modelo) {
    switch (modelo) {
      case 'profissional': return { w: 720, h: 280 };
      case 'digital': return { w: 720, h: 320 };
      default: return { w: 720, h: 405 }; // cantoneira
    }
  },

  /**
   * Gera um HTMLCanvasElement com o carimbo
   * @param {Object} dados - { modelo, ...campos }
   * @returns {Promise<HTMLCanvasElement>}
   */
  async gerarCanvas(dados) {
    await this._carregarFonte();

    const modelo = dados.modelo || 'cantoneira';
    const { w, h } = this._getDimensoes(modelo);

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    // Fundo transparente
    ctx.clearRect(0, 0, w, h);

    if (modelo === 'profissional') {
      this._renderProfissional(ctx, dados, w, h);
    } else if (modelo === 'digital') {
      this._renderDigital(ctx, dados, w, h);
    } else {
      this._renderCantoneira(ctx, dados, w, h);
    }

    return canvas;
  },

  async gerarBlob(dados) {
    const canvas = await this.gerarCanvas(dados);
    return new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  },

  async gerarBase64(dados) {
    const canvas = await this.gerarCanvas(dados);
    return canvas.toDataURL('image/png');
  },

  async gerarThumbnail(dados) {
    const canvas = await this.gerarCanvas(dados);
    const thumbW = 200;
    const ratio = thumbW / canvas.width;
    const thumb = document.createElement('canvas');
    thumb.width = thumbW;
    thumb.height = canvas.height * ratio;
    const ctx = thumb.getContext('2d');
    ctx.drawImage(canvas, 0, 0, thumb.width, thumb.height);
    return thumb.toDataURL('image/png');
  },

  // ============================================================
  // MODELO 1: CANTONEIRA
  // ============================================================
  _renderCantoneira(ctx, dados, w, h) {
    const Perna = 70, Thick = 12;

    ctx.fillStyle = this.COLORS.BORDER;

    // Top-Left
    ctx.fillRect(0, 0, Perna, Thick);
    ctx.fillRect(0, 0, Thick, Perna);
    // Top-Right
    ctx.fillRect(w - Perna, 0, Perna, Thick);
    ctx.fillRect(w - Thick, 0, Thick, Perna);
    // Bottom-Left
    ctx.fillRect(0, h - Thick, Perna, Thick);
    ctx.fillRect(0, h - Perna, Thick, Perna);
    // Bottom-Right
    ctx.fillRect(w - Perna, h - Thick, Perna, Thick);
    ctx.fillRect(w - Thick, h - Perna, Thick, Perna);

    const centerX = w / 2;
    const larguraMaxima = w - (Perna * 2) - 30;

    ctx.textAlign = 'center';

    // CNPJ
    ctx.fillStyle = this.COLORS.SECONDARY;
    ctx.font = `500 40px ${this.FONT}`;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(dados.cnpj || '', centerX, 55);

    // Nome
    ctx.fillStyle = this.COLORS.PRIMARY;
    ctx.font = `700 36px ${this.FONT}`;
    ctx.textBaseline = 'top';
    const nomeLinhas = this._quebrarTexto(ctx, dados.nome || '', larguraMaxima);
    const nomeLineHeight = 36 * 1.25;
    let nomeY = 95;
    const blocoNomeAltura = nomeLinhas.length * nomeLineHeight;
    const enderecoY = Math.max(nomeY + blocoNomeAltura + 20, 260);

    for (const linha of nomeLinhas) {
      ctx.fillText(linha, centerX, nomeY);
      nomeY += nomeLineHeight;
    }

    // Endereço
    ctx.font = `400 20px ${this.FONT}`;
    ctx.textBaseline = 'top';
    ctx.fillText(dados.endereco || '', centerX, enderecoY);
    ctx.fillText(`${dados.bairro || ''} - CEP ${dados.cep || ''}`, centerX, enderecoY + 28);
    ctx.fillText(`${dados.cidade || ''} - ${dados.uf || ''}`, centerX, enderecoY + 56);
  },

  // ============================================================
  // MODELO 2: ASSINATURA PROFISSIONAL
  // ============================================================
  _renderProfissional(ctx, dados, w, h) {
    const FONT = this.FONT;
    const logoUrl = dados.logo || null;
    const margem = 25;

    // ─── ÁREA DO LOGO/ÍCONE (esquerda — ~40% da largura) ───
    const logoAreaW = w * 0.35;
    const logoAreaH = h - margem * 2;
    const logoSize = Math.min(logoAreaW - 20, logoAreaH - 10);
    const logoX = margem + (logoAreaW - logoSize) / 2;
    const logoY = margem + (logoAreaH - logoSize) / 2;

    if (logoUrl) {
      this._desenharLogo(ctx, logoUrl, logoX, logoY, logoSize, logoSize);
    } else {
      const iconKey = dados.icone || 'medico';
      this._desenharIcone(ctx, iconKey, logoX, logoY, logoSize, logoSize);
    }

    // ─── DIVISÓRIA VERTICAL ───
    const sepX = margem + logoAreaW + 5;
    ctx.strokeStyle = 'rgba(0,0,0,0.15)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sepX, margem + 10);
    ctx.lineTo(sepX, h - margem - 10);
    ctx.stroke();

    // ─── CONTEÚDO (direita) ───
    const textX = sepX + 22;
    const textMaxW = w - textX - margem;

    // Centralizar bloco de texto verticalmente
    const centerY = h / 2;

    // Nome (grande, itálico, bold)
    ctx.fillStyle = this.COLORS.PRIMARY;
    ctx.font = `italic 700 32px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const nomeY = centerY - 20;
    ctx.fillText(dados.nome || '', textX, nomeY, textMaxW);

    // Profissão + Registro
    ctx.fillStyle = this.COLORS.SECONDARY;
    ctx.font = `500 18px ${FONT}`;
    const profissaoLinha = [dados.profissao, dados.registro].filter(Boolean).join(' — ');
    const profY = centerY + 12;
    ctx.fillText(profissaoLinha, textX, profY, textMaxW);

    // Linha decorativa abaixo
    const linhaY = profY + 20;
    ctx.strokeStyle = 'rgba(0,0,0,0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(textX, linhaY);
    const linhaEndX = Math.min(textX + ctx.measureText(profissaoLinha).width + 20, w - margem);
    ctx.lineTo(linhaEndX, linhaY);
    ctx.stroke();
  },

  /**
   * Desenha ícone do catálogo no canvas via SVG image
   */
  _desenharIcone(ctx, iconKey, x, y, size) {
    const catalog = window.IconCatalog;
    if (!catalog || !catalog[iconKey]) return;

    const icon = catalog[iconKey];
    if (!icon.svg) return;

    // Substituir currentColor por #000 para canvas
    const svgBlack = icon.svg.replace(/currentColor/g, '#000');
    const svgData = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgBlack);

    const img = new Image();
    img.src = svgData;
    // Image loading via data URL é síncrono no canvas
    ctx.drawImage(img, x, y, size, size);
  },

  /**
   * Desenha logo do usuário no canvas (data URL)
   */
  _desenharLogo(ctx, logoUrl, x, y, w, h) {
    const img = new Image();
    img.src = logoUrl;
    // Data URLs são síncronos no canvas
    // Manter proporção (contain)
    const ratio = Math.min(w / img.width, h / img.height);
    const drawW = img.width * ratio;
    const drawH = img.height * ratio;
    const drawX = x + (w - drawW) / 2;
    const drawY = y + (h - drawH) / 2;
    ctx.drawImage(img, drawX, drawY, drawW, drawH);
  },

  // ============================================================
  // MODELO 3: ASSINATURA DIGITAL — cara de digital profissional
  // ============================================================
  _renderDigital(ctx, dados, w, h) {
    const FONT = this.FONT;
    const margem = 28;

    // ─── FUNDO: gradiente sutil verde-água digital ───
    const gradBg = ctx.createLinearGradient(0, 0, w, h);
    gradBg.addColorStop(0, '#f0faf8');
    gradBg.addColorStop(0.5, '#e8f6f3');
    gradBg.addColorStop(1, '#f5f9f7');
    ctx.fillStyle = gradBg;
    ctx.fillRect(0, 0, w, h);

    // ─── CIRCUIT BOARD DECORATIVO (fundo sutil) ───
    this._desenharCircuitos(ctx, w, h);

    // ─── HEADER ───
    ctx.fillStyle = '#1a3a35';
    ctx.font = `700 22px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('ASSINATURA DIGITAL', w / 2, margem);

    // Linha decorativa abaixo do header
    const headerLineY = margem + 32;
    ctx.strokeStyle = '#2d6b60';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(w * 0.15, headerLineY);
    ctx.lineTo(w * 0.85, headerLineY);
    ctx.stroke();

    // ─── CONTEÚDO: dados à esquerda, selo à direita ───
    const contentTop = headerLineY + 20;
    const contentBottom = h - margem;
    const contentH = contentBottom - contentTop;
    const dividerX = w * 0.50; // divider mais à esquerda → mais espaço pros dados

    // ─── LADO ESQUERDO: dados ───
    const leftX = margem + 10;
    const leftMaxW = dividerX - leftX - 20;

    // Ícone de cadeado menor
    const lockSize = 36;
    const lockX = leftX;
    const lockY = contentTop + 8;
    this._desenharCadeado(ctx, lockX, lockY, lockSize, '#2d6b60');

    // Texto ao lado do cadeado
    const textStartX = leftX + lockSize + 12;

    // Nome (grande, bold)
    ctx.fillStyle = '#1a1a2e';
    ctx.font = `700 26px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(dados.nome || '', textStartX, lockY + lockSize / 2, leftMaxW);

    // CPF
    const docLabel = dados.cpf ? `CPF: ${dados.cpf}` : (dados.documento || '');
    if (docLabel) {
      ctx.fillStyle = '#2d6b60';
      ctx.font = `500 16px ${FONT}`;
      ctx.fillText(docLabel, textStartX, lockY + lockSize + 22, leftMaxW);
    }

    // Cargo / Função
    let cargoY = lockY + lockSize + 48;
    if (dados.cargo) {
      ctx.fillStyle = '#333333';
      ctx.font = `500 15px ${FONT}`;
      ctx.fillText(dados.cargo, textStartX, cargoY, leftMaxW);
      cargoY += 22;
    }

    // Órgão / Empresa
    if (dados.orgao) {
      ctx.fillStyle = '#555555';
      ctx.font = `500 14px ${FONT}`;
      ctx.fillText(dados.orgao, textStartX, cargoY, leftMaxW);
      cargoY += 22;
    }

    // Ícone de caneta (menor, ao lado)
    const penSize = 24;
    const penX = leftX;
    const penY = cargoY + 4;
    this._desenharCaneta(ctx, penX, penY, penSize, '#2d6b60');

    // Texto legal (ao lado da caneta)
    if (dados.textoLegal) {
      ctx.fillStyle = '#666666';
      ctx.font = `400 12px ${FONT}`;
      ctx.textBaseline = 'top';
      const legalX = leftX + penSize + 8;
      const legalMaxW = leftMaxW - penSize - 8;
      const legalLinhas = this._quebrarTexto(ctx, dados.textoLegal, legalMaxW);
      for (let i = 0; i < Math.min(legalLinhas.length, 3); i++) {
        ctx.fillText(legalLinhas[i], legalX, penY + 4 + i * 15, legalMaxW);
      }
    }

    // ─── DIVISÓRIA VERTICAL ───
    ctx.strokeStyle = 'rgba(45, 107, 96, 0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(dividerX, contentTop + 8);
    ctx.lineTo(dividerX, contentBottom - 8);
    ctx.stroke();

    // ─── LADO DIREITO: SELO DIGITAL ───
    const sealAreaW = w - dividerX - margem;
    const sealAreaH = contentH;
    const sealSize = Math.min(sealAreaW - 20, sealAreaH - 16);
    const sealX = dividerX + (sealAreaW - sealSize) / 2;
    const sealY = contentTop + (sealAreaH - sealSize) / 2;
    this._desenharSeloDigital(ctx, sealX, sealY, sealSize);
  },

  /**
   * Desenha padrão de circuit board decorativo no fundo
   */
  _desenharCircuitos(ctx, w, h) {
    ctx.save();
    ctx.globalAlpha = 0.06;
    ctx.strokeStyle = '#2d6b60';
    ctx.lineWidth = 1;

    // Linhas horizontais
    for (let y = 30; y < h; y += 45) {
      ctx.beginPath();
      const startX = Math.random() * w * 0.3;
      const endX = startX + Math.random() * w * 0.4 + 50;
      ctx.moveTo(startX, y);
      ctx.lineTo(endX, y);
      ctx.stroke();

      // Nós (dots) nos cantos
      ctx.fillStyle = '#2d6b60';
      ctx.beginPath();
      ctx.arc(startX, y, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(endX, y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Linhas verticais
    for (let x = 50; x < w; x += 60) {
      ctx.beginPath();
      const startY = Math.random() * h * 0.3;
      const endY = startY + Math.random() * h * 0.4 + 40;
      ctx.moveTo(x, startY);
      ctx.lineTo(x, endY);
      ctx.stroke();
    }

    ctx.restore();
  },

  /**
   * Desenha ícone de cadeado digital
   */
  _desenharCadeado(ctx, x, y, size, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';

    const s = size;
    const cx = x + s / 2;
    const lockW = s * 0.55;
    const lockH = s * 0.4;
    const lockY = y + s * 0.45;

    // Arco (shackle)
    ctx.beginPath();
    ctx.arc(cx, lockY, lockW / 2, Math.PI, 0, false);
    ctx.stroke();

    // Corpo do cadeado (compatível com canvas antigo)
    const bodyX = cx - lockW / 2;
    const bodyW = lockW;
    const bodyH = lockH;
    const bodyR = 3;
    ctx.beginPath();
    ctx.moveTo(bodyX + bodyR, lockY);
    ctx.lineTo(bodyX + bodyW - bodyR, lockY);
    ctx.arcTo(bodyX + bodyW, lockY, bodyX + bodyW, lockY + bodyR, bodyR);
    ctx.lineTo(bodyX + bodyW, lockY + bodyH - bodyR);
    ctx.arcTo(bodyX + bodyW, lockY + bodyH, bodyX + bodyW - bodyR, lockY + bodyH, bodyR);
    ctx.lineTo(bodyX + bodyR, lockY + bodyH);
    ctx.arcTo(bodyX, lockY + bodyH, bodyX, lockY + bodyH - bodyR, bodyR);
    ctx.lineTo(bodyX, lockY + bodyR);
    ctx.arcTo(bodyX, lockY, bodyX + bodyR, lockY, bodyR);
    ctx.closePath();
    ctx.fill();

    // Buraco da chave (branco)
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, lockY + bodyH * 0.55, 3, 0, Math.PI * 2);
    ctx.fill();

    // Texto binário ao redor (decorativo)
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.4;
    ctx.font = `700 ${Math.round(s * 0.12)}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('101', x + s * 0.15, y + s * 0.2);
    ctx.fillText('010', x + s * 0.85, y + s * 0.2);
    ctx.fillText('110', x + s * 0.15, y + s * 0.8);
    ctx.fillText('001', x + s * 0.85, y + s * 0.8);
    ctx.globalAlpha = 1;

    ctx.restore();
  },

  /**
   * Desenha ícone de caneta (assinatura)
   */
  _desenharCaneta(ctx, x, y, size, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.7;

    const s = size;
    // Corpo da caneta (diagonal)
    ctx.save();
    ctx.translate(x + s * 0.5, y + s * 0.5);
    ctx.rotate(-Math.PI / 4);

    // Corpo
    ctx.fillRect(-s * 0.08, -s * 0.35, s * 0.16, s * 0.55);

    // Ponta
    ctx.beginPath();
    ctx.moveTo(-s * 0.08, s * 0.2);
    ctx.lineTo(0, s * 0.4);
    ctx.lineTo(s * 0.08, s * 0.2);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.restore();
  },

  /**
   * Desenha o selo digital com ondas — Canvas API puro (sem SVG)
   */
  _desenharSeloDigital(ctx, x, y, size) {
    const s = size;
    const cx = x + s / 2;
    const cy = y + s / 2;
    const rad = s / 2 - 4;

    ctx.save();

    // ─── Borda externa (dupla) ───
    ctx.strokeStyle = '#1a3a35';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, rad - 5, 0, Math.PI * 2);
    ctx.stroke();

    // ─── Fundo branco ───
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, cy, rad - 6, 0, Math.PI * 2);
    ctx.fill();

    // ─── Texto superior: AUTENTICIDADE DIGITAL ───
    ctx.fillStyle = '#1a3a35';
    ctx.font = `700 ${Math.round(s * 0.055)}px ${this.FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('AUTENTICIDADE', cx, y + rad * 0.38);
    ctx.fillText('DIGITAL GARANTIDA', cx, y + rad * 0.38 + s * 0.07);

    // ─── Ondas (wave lines) no centro ───
    const waveTop = cy - s * 0.18;
    const waveBottom = cy + s * 0.22;
    const waveCount = 12;
    const waveSpacing = (waveBottom - waveTop) / (waveCount + 1);
    const waveLeft = x + s * 0.18;
    const waveRight = x + s * 0.82;
    const waveAmplitude = s * 0.035;

    for (let i = 1; i <= waveCount; i++) {
      const wy = waveTop + i * waveSpacing;
      const opacity = 0.2 + (i / waveCount) * 0.7;
      ctx.strokeStyle = `rgba(26, 58, 53, ${opacity})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(waveLeft, wy);

      const segments = 20;
      const segW = (waveRight - waveLeft) / segments;
      for (let j = 0; j <= segments; j++) {
        const sx = waveLeft + j * segW;
        const offset = Math.sin((j / segments) * Math.PI * 4 + i * 0.5) * waveAmplitude;
        ctx.lineTo(sx, wy + offset);
      }
      ctx.stroke();
    }

    // ─── Texto central ───
    ctx.fillStyle = '#1a3a35';
    ctx.font = `900 ${Math.round(s * 0.1)}px ${this.FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Caixa central com fundo (compatível com canvas antigo)
    const boxW = s * 0.5;
    const boxH = s * 0.14;
    const boxX = cx - boxW / 2;
    const boxY = cy - boxH / 2;
    const boxR = 4;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(boxX + boxR, boxY);
    ctx.lineTo(boxX + boxW - boxR, boxY);
    ctx.arcTo(boxX + boxW, boxY, boxX + boxW, boxY + boxR, boxR);
    ctx.lineTo(boxX + boxW, boxY + boxH - boxR);
    ctx.arcTo(boxX + boxW, boxY + boxH, boxX + boxW - boxR, boxY + boxH, boxR);
    ctx.lineTo(boxX + boxR, boxY + boxH);
    ctx.arcTo(boxX, boxY + boxH, boxX, boxY + boxH - boxR, boxR);
    ctx.lineTo(boxX, boxY + boxR);
    ctx.arcTo(boxX, boxY, boxX + boxR, boxY, boxR);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#1a3a35';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#1a3a35';
    ctx.fillText('SELO DIGITAL', cx, cy);

    // ─── Estrelas decorativas ───
    const starY = cy - s * 0.15;
    this._desenharEstrela(ctx, cx - s * 0.12, starY, s * 0.025, '#1a3a35');
    this._desenharEstrela(ctx, cx, starY - s * 0.03, s * 0.03, '#1a3a35');
    this._desenharEstrela(ctx, cx + s * 0.12, starY, s * 0.025, '#1a3a35');

    // ─── Texto inferior ───
    ctx.fillStyle = '#1a3a35';
    ctx.font = `700 ${Math.round(s * 0.05)}px ${this.FONT}`;
    ctx.fillText('CERTIFICADO DE', cx, y + rad * 0.72);
    ctx.fillText('ASSINATURA', cx, y + rad * 0.72 + s * 0.06);

    // ─── Pontos nos cantos (decoração) ───
    const dotR = s * 0.015;
    ctx.fillStyle = '#1a3a35';
    [[x + 12, y + 12], [x + s - 12, y + 12], [x + 12, y + s - 12], [x + s - 12, y + s - 12]].forEach(([dx, dy]) => {
      ctx.beginPath();
      ctx.arc(dx, dy, dotR, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.restore();
  },

  /**
   * Desenha uma estrela de 5 pontas
   */
  _desenharEstrela(ctx, cx, cy, r, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const angle = (i * 4 * Math.PI) / 5 - Math.PI / 2;
      const x = cx + r * Math.cos(angle);
      const y = cy + r * Math.sin(angle);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  },

  // --- Utilitários ---
  _carregarFonte() {
    if (document.fonts && document.fonts.check('16px Roboto')) return Promise.resolve();
    try {
      const link = document.createElement('link');
      link.href = 'https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&display=swap';
      link.rel = 'stylesheet';
      document.head.appendChild(link);
      return document.fonts.ready || Promise.resolve();
    } catch (e) {
      return Promise.resolve();
    }
  },

  _quebrarTexto(ctx, texto, larguraMaxima) {
    if (!texto) return [];
    const palavras = texto.split(' ');
    const linhas = [];
    let linhaAtual = '';
    for (const palavra of palavras) {
      const teste = linhaAtual ? `${linhaAtual} ${palavra}` : palavra;
      if (ctx.measureText(teste).width > larguraMaxima && linhaAtual) {
        linhas.push(linhaAtual);
        linhaAtual = palavra;
      } else {
        linhaAtual = teste;
      }
    }
    if (linhaAtual) linhas.push(linhaAtual);
    return linhas;
  }
};

if (typeof window !== 'undefined') {
  window.StampRenderer = StampRenderer;
}
