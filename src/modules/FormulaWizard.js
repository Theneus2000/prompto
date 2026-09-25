/**
 * ⚡ FÓRMULA MÁGICA — Assistente Visual de Variáveis
 * Permite montar variáveis dinâmicas complexas sem conhecer a sintaxe do VariableProcessor.
 * @version 1.0.0
 */

// ============================================================
// 🔑 LogicType enum
// ============================================================

const LogicType = {
  IF: 'if',
  IF_EMPTY: 'if_empty',
  CALC: 'calc',
  DATE: 'date',
  COUNTER: 'counter',
  RANDOM: 'random',
  FORMAT_TEXT: 'format_text',
  REPLACE_TEXT: 'replace_text',
  EXTRACT_TEXT: 'extract_text',
  COMBINE_TEXT: 'combine_text',
  RANDOM_NUMBER: 'random_number',
  ROUND_NUMBER: 'round_number',
  PERCENTAGE: 'percentage',
  GENERATE_ID: 'generate_id',
  PAGE_INFO: 'page_info',
  USER_DATA: 'user_data',
};

// ============================================================
// 🏭 CodeGenerator
// ============================================================

const CodeGenerator = {
  generate(type, fields) {
    switch (type) {
      case LogicType.IF: return this.generateIf(fields);
      case LogicType.IF_EMPTY: return this.generateIfEmpty(fields);
      case LogicType.CALC: return this.generateCalc(fields);
      case LogicType.DATE: return this.generateDate(fields);
      case LogicType.COUNTER: return this.generateCounter(fields);
      case LogicType.RANDOM: return this.generateRandom(fields);
      case LogicType.FORMAT_TEXT: return this.generateFormatText(fields);
      case LogicType.REPLACE_TEXT: return this.generateReplaceText(fields);
      case LogicType.EXTRACT_TEXT: return this.generateExtractText(fields);
      case LogicType.COMBINE_TEXT: return this.generateCombineText(fields);
      case LogicType.RANDOM_NUMBER: return this.generateRandomNumber(fields);
      case LogicType.ROUND_NUMBER: return this.generateRoundNumber(fields);
      case LogicType.PERCENTAGE: return this.generatePercentage(fields);
      case LogicType.GENERATE_ID: return this.generateID(fields);
      case LogicType.PAGE_INFO: return this.generatePageInfo(fields);
      case LogicType.USER_DATA: return this.generateUserData(fields);
      default: return null;
    }
  },
  generateIf(fields) {
    const { variable = '', operator = '==', reference = '', ifTrue = '', ifFalse = '' } = fields;
    return `{{se:${variable}${operator}${reference}|${ifTrue}|${ifFalse}}}`;
  },
  generateIfEmpty(fields) {
    const { variable = '', defaultText = '' } = fields;
    return `{{se_vazio:${variable}|${defaultText}}}`;
  },
  generateCalc(fields) {
    const { expression = '', prefix = '', suffix = '' } = fields;
    return `${prefix}{{calc:${expression}}}${suffix}`;
  },
  generateDate(fields) {
    const { base = 'today', operation = '+', amount = 1, unit = 'dias', baseDate = '' } = fields;
    const amt = parseInt(amount, 10) || 1;
    if (base === 'today') {
      return `{{DATA:${operation}${amt}_${unit}}}`;
    }
    // base = 'input' com data escolhida no calendário — calcula direto
    if (baseDate) {
      const [y, m, d] = baseDate.split('-').map(Number);
      const date = new Date(y, m - 1, d);
      const sign = operation === '-' ? -1 : 1;
      switch (unit) {
        case 'dias': date.setDate(date.getDate() + sign * amt); break;
        case 'semanas': date.setDate(date.getDate() + sign * amt * 7); break;
        case 'meses': date.setMonth(date.getMonth() + sign * amt); break;
        case 'anos': date.setFullYear(date.getFullYear() + sign * amt); break;
      }
      const dd = String(date.getDate()).padStart(2, '0');
      const mm = String(date.getMonth() + 1).padStart(2, '0');
      const yy = date.getFullYear();
      return `${dd}/${mm}/${yy}`;
    }
    // fallback: pede data em tempo de expansão
    return `{{datecalc:input|${operation}${amt}|${unit}}}`;
  },
  generateCounter(fields) {
    const { name = '' } = fields;
    return `{{contador:${name}}}`;
  },
  generateRandom(fields) {
    const { options = [] } = fields;
    return `{{random:${options.join('|')}}}`;
  },
  generateFormatText(fields) {
    const { text = '', formatType = 'upper' } = fields;
    return `{{${formatType}:${text}}}`;
  },
  generateReplaceText(fields) {
    const { text = '', search = '', replace = '' } = fields;
    return `{{replace:${text}|${search}|${replace}}}`;
  },
  generateExtractText(fields) {
    const { text = '', extractType = 'first', amount = 10, start = 0, end = 10 } = fields;
    if (extractType === 'substring') return `{{substring:${text}|${start}|${end}}}`;
    return `{{${extractType}:${text}|${amount}}}`;
  },
  generateCombineText(fields) {
    const { text1 = '', text2 = '', text3 = '', text4 = '', text5 = '', separator = ' ' } = fields;
    const texts = [text1, text2, text3, text4, text5].filter(t => t !== '');
    return texts.join(separator);
  },
  generateRandomNumber(fields) {
    const { min = 1, max = 100, decimals = 0 } = fields;
    return `{{randomNum:${min}|${max}|${decimals}}}`;
  },
  generateRoundNumber(fields) {
    const { number = '', roundType = 'round', decimals = 0 } = fields;
    if (decimals > 0) return `{{${roundType}:${number}|${decimals}}}`;
    return `{{${roundType}:${number}}}`;
  },
  generatePercentage(fields) {
    const { value = '', percent = 10, calcType = 'calculate' } = fields;
    const p = parseFloat(percent) / 100;
    switch (calcType) {
      case 'calculate': return `{{calc:${value}*${p}}}`;
      case 'add': return `{{calc:${value}*(1+${p})}}`;
      case 'subtract': return `{{calc:${value}*(1-${p})}}`;
      default: return `{{calc:${value}*${p}}}`;
    }
  },
  generateID(fields) {
    const { idType = 'uuid', prefix = '' } = fields;
    const code = idType === 'uuid' ? '{{UUID}}' :
      idType === 'short' ? '{{shortid}}' :
        idType === 'timestamp' ? '{{timestamp}}' :
          `{{contador:${prefix || 'id'}}}`;
    return prefix && idType !== 'counter' ? `${prefix}${code}` : code;
  },
  generatePageInfo(fields) {
    const { infoType = 'title' } = fields;
    switch (infoType) {
      case 'title': return '{{pageTitle}}';
      case 'url': return '{{pageURL}}';
      case 'selection': return '{{clipboard}}';
      default: return '{{pageTitle}}';
    }
  },
  generateUserData(fields) {
    const { dataType = 'name' } = fields;
    switch (dataType) {
      case 'name': return '{{userName}}';
      case 'firstName': return '{{firstName}}';
      case 'email': return '{{userEmail}}';
      case 'company': return '{{userCompany}}';
      case 'role': return '{{userRole}}';
      default: return '{{userName}}';
    }
  },
  validate(type, fields) {
    const missing = [];
    switch (type) {
      case LogicType.IF: {
        if (!fields.variable) missing.push('variable');
        if (!fields.operator) missing.push('operator');
        if (!fields.reference) missing.push('reference');
        if (!fields.ifTrue) missing.push('ifTrue');
        break;
      }
      case LogicType.IF_EMPTY: {
        if (!fields.variable) missing.push('variable');
        if (!fields.defaultText) missing.push('defaultText');
        break;
      }
      case LogicType.CALC: {
        if (!fields.expression) missing.push('expression');
        break;
      }
      case LogicType.DATE: {
        if (!fields.base) missing.push('base');
        if (!fields.operation) missing.push('operation');
        if (fields.amount === undefined || fields.amount === null || fields.amount === '') missing.push('amount');
        if (!fields.unit) missing.push('unit');
        // Se base = 'input', exige que baseDate esteja preenchido
        if (fields.base === 'input' && !fields.baseDate) missing.push('baseDate');
        break;
      }
      case LogicType.COUNTER: {
        if (!fields.name) missing.push('name');
        break;
      }
      case LogicType.RANDOM: {
        const opts = fields.options || [];
        if (!Array.isArray(opts) || opts.filter(o => o !== '').length < 2) missing.push('options');
        break;
      }
      case LogicType.FORMAT_TEXT: {
        if (!fields.text) missing.push('text');
        if (!fields.formatType) missing.push('formatType');
        break;
      }
      case LogicType.REPLACE_TEXT: {
        if (!fields.text) missing.push('text');
        if (!fields.search) missing.push('search');
        if (!fields.replace) missing.push('replace');
        break;
      }
      case LogicType.EXTRACT_TEXT: {
        if (!fields.text) missing.push('text');
        if (!fields.extractType) missing.push('extractType');
        if (fields.extractType === 'substring') {
          if (fields.start === undefined || fields.start === '') missing.push('start');
          if (fields.end === undefined || fields.end === '') missing.push('end');
        } else {
          if (!fields.amount) missing.push('amount');
        }
        break;
      }
      case LogicType.COMBINE_TEXT: {
        if (!fields.text1 && !fields.text2) missing.push('text1');
        break;
      }
      case LogicType.RANDOM_NUMBER: {
        if (fields.min === undefined || fields.min === '') missing.push('min');
        if (fields.max === undefined || fields.max === '') missing.push('max');
        break;
      }
      case LogicType.ROUND_NUMBER: {
        if (!fields.number) missing.push('number');
        if (!fields.roundType) missing.push('roundType');
        break;
      }
      case LogicType.PERCENTAGE: {
        if (!fields.value) missing.push('value');
        if (fields.percent === undefined || fields.percent === '') missing.push('percent');
        if (!fields.calcType) missing.push('calcType');
        break;
      }
      case LogicType.GENERATE_ID: {
        if (!fields.idType) missing.push('idType');
        break;
      }
      case LogicType.PAGE_INFO: {
        if (!fields.infoType) missing.push('infoType');
        break;
      }
      case LogicType.USER_DATA: {
        if (!fields.dataType) missing.push('dataType');
        break;
      }
      default:
        missing.push('type');
    }
    return { valid: missing.length === 0, missingFields: missing };
  },
};

// ============================================================
// 📚 TemplateRegistry
// ============================================================

const TEMPLATES = {
  if: [
    {
      name: 'Urgente ou Normal', logicType: LogicType.IF,
      fields: { variable: '{{input:Prioridade?}}', operator: '==', reference: 'urgente', ifTrue: '🔴 URGENTE', ifFalse: '🟢 Normal' }
    },
    {
      name: 'Aprovado ou Reprovado', logicType: LogicType.IF,
      fields: { variable: '{{input:Status?}}', operator: '==', reference: 'aprovado', ifTrue: '✅ Aprovado', ifFalse: '❌ Reprovado' }
    },
    {
      name: 'Personalizado', logicType: LogicType.IF,
      fields: { variable: '', operator: '==', reference: '', ifTrue: '', ifFalse: '' }
    },
  ],
  if_empty: [
    {
      name: 'Nome do destinatário', logicType: LogicType.IF_EMPTY,
      fields: { variable: 'nomeDestinatario', defaultText: 'Prezado(a)' }
    },
    {
      name: 'Assunto do email', logicType: LogicType.IF_EMPTY,
      fields: { variable: 'assuntoEmail', defaultText: '[Sem assunto]' }
    },
    {
      name: 'Personalizado', logicType: LogicType.IF_EMPTY,
      fields: { variable: '', defaultText: '' }
    },
  ],
  calc: [
    {
      name: 'Acréscimo 10%', logicType: LogicType.CALC,
      fields: { expression: '{{input:Valor base?}}*1.1', prefix: 'R$ ', suffix: '' }
    },
    {
      name: 'Desconto', logicType: LogicType.CALC,
      fields: { expression: '{{input:Valor?}}*0.9', prefix: 'R$ ', suffix: '' }
    },
    {
      name: 'Personalizado', logicType: LogicType.CALC,
      fields: { expression: '', prefix: '', suffix: '' }
    },
  ],
  date: [
    {
      name: 'Vencimento 14 dias', logicType: LogicType.DATE,
      fields: { base: 'today', operation: '+', amount: 14, unit: 'dias' }
    },
    {
      name: 'Próximo mês', logicType: LogicType.DATE,
      fields: { base: 'today', operation: '+', amount: 1, unit: 'meses' }
    },
    {
      name: 'Personalizado', logicType: LogicType.DATE,
      fields: { base: 'today', operation: '+', amount: 1, unit: 'dias' }
    },
  ],
  counter: [
    { name: 'Protocolo', logicType: LogicType.COUNTER, fields: { name: 'protocolo' } },
    { name: 'Personalizado', logicType: LogicType.COUNTER, fields: { name: '' } },
  ],
  random: [
    {
      name: 'Saudação variada', logicType: LogicType.RANDOM,
      fields: { options: ['Olá', 'Oi', 'Bom dia', 'Boa tarde'] }
    },
    {
      name: 'Personalizado', logicType: LogicType.RANDOM,
      fields: { options: ['', ''] }
    },
  ],
  format_text: [
    { name: 'Nome em MAIÚSCULAS', logicType: LogicType.FORMAT_TEXT, fields: { text: '{{input:Nome}}', formatType: 'upper' } },
    { name: 'Email em minúsculas', logicType: LogicType.FORMAT_TEXT, fields: { text: '{{input:Email}}', formatType: 'lower' } },
    { name: 'Título Capitalizado', logicType: LogicType.FORMAT_TEXT, fields: { text: '{{input:Título}}', formatType: 'title' } },
    { name: 'Personalizado', logicType: LogicType.FORMAT_TEXT, fields: { text: '', formatType: 'upper' } },
  ],
  replace_text: [
    { name: 'Trocar vírgula por ponto', logicType: LogicType.REPLACE_TEXT, fields: { text: '{{input:Valor}}', search: ',', replace: '.' } },
    { name: 'Remover espaços', logicType: LogicType.REPLACE_TEXT, fields: { text: '{{input:Texto}}', search: ' ', replace: '' } },
    { name: 'Personalizado', logicType: LogicType.REPLACE_TEXT, fields: { text: '', search: '', replace: '' } },
  ],
  extract_text: [
    { name: 'Primeiros 10 caracteres', logicType: LogicType.EXTRACT_TEXT, fields: { text: '{{input:Texto}}', extractType: 'first', amount: 10 } },
    { name: 'Últimos 5 caracteres', logicType: LogicType.EXTRACT_TEXT, fields: { text: '{{input:Código}}', extractType: 'last', amount: 5 } },
    { name: 'Personalizado', logicType: LogicType.EXTRACT_TEXT, fields: { text: '', extractType: 'first', amount: 10 } },
  ],
  combine_text: [
    { name: 'Nome completo', logicType: LogicType.COMBINE_TEXT, fields: { text1: '{{input:Nome}}', text2: '{{input:Sobrenome}}', text3: '', text4: '', text5: '', separator: ' ' } },
    { name: 'Endereço', logicType: LogicType.COMBINE_TEXT, fields: { text1: '{{input:Rua}}', text2: '{{input:Número}}', text3: '{{input:Cidade}}', text4: '', text5: '', separator: ', ' } },
    { name: 'Personalizado', logicType: LogicType.COMBINE_TEXT, fields: { text1: '', text2: '', text3: '', text4: '', text5: '', separator: ' ' } },
  ],
  random_number: [
    { name: 'Número de 1 a 100', logicType: LogicType.RANDOM_NUMBER, fields: { min: 1, max: 100, decimals: 0 } },
    { name: 'Decimal 0 a 1', logicType: LogicType.RANDOM_NUMBER, fields: { min: 0, max: 1, decimals: 2 } },
    { name: 'Personalizado', logicType: LogicType.RANDOM_NUMBER, fields: { min: 1, max: 100, decimals: 0 } },
  ],
  round_number: [
    { name: 'Arredondar valor', logicType: LogicType.ROUND_NUMBER, fields: { number: '{{input:Valor}}', roundType: 'round', decimals: 0 } },
    { name: 'Arredondar para cima', logicType: LogicType.ROUND_NUMBER, fields: { number: '{{input:Valor}}', roundType: 'ceil', decimals: 0 } },
    { name: 'Personalizado', logicType: LogicType.ROUND_NUMBER, fields: { number: '', roundType: 'round', decimals: 0 } },
  ],
  percentage: [
    { name: 'Calcular 10%', logicType: LogicType.PERCENTAGE, fields: { value: '{{input:Valor}}', percent: 10, calcType: 'calculate' } },
    { name: 'Acrescentar 15%', logicType: LogicType.PERCENTAGE, fields: { value: '{{input:Valor}}', percent: 15, calcType: 'add' } },
    { name: 'Desconto de 20%', logicType: LogicType.PERCENTAGE, fields: { value: '{{input:Valor}}', percent: 20, calcType: 'subtract' } },
    { name: 'Personalizado', logicType: LogicType.PERCENTAGE, fields: { value: '', percent: 10, calcType: 'calculate' } },
  ],
  generate_id: [
    { name: 'UUID completo', logicType: LogicType.GENERATE_ID, fields: { idType: 'uuid', prefix: '' } },
    { name: 'Código curto', logicType: LogicType.GENERATE_ID, fields: { idType: 'short', prefix: '' } },
    { name: 'Protocolo numerado', logicType: LogicType.GENERATE_ID, fields: { idType: 'counter', prefix: 'PROT-' } },
    { name: 'Personalizado', logicType: LogicType.GENERATE_ID, fields: { idType: 'uuid', prefix: '' } },
  ],
  page_info: [
    { name: 'Título da página', logicType: LogicType.PAGE_INFO, fields: { infoType: 'title' } },
    { name: 'URL completa', logicType: LogicType.PAGE_INFO, fields: { infoType: 'url' } },
    { name: 'Texto selecionado', logicType: LogicType.PAGE_INFO, fields: { infoType: 'selection' } },
  ],
  user_data: [
    { name: 'Nome completo', logicType: LogicType.USER_DATA, fields: { dataType: 'name' } },
    { name: 'Email', logicType: LogicType.USER_DATA, fields: { dataType: 'email' } },
    { name: 'Empresa', logicType: LogicType.USER_DATA, fields: { dataType: 'company' } },
  ],
};

const TemplateRegistry = {
  getTemplates(logicType) {
    return TEMPLATES[logicType] || [];
  },
  getTemplate(logicType, name) {
    return this.getTemplates(logicType).find(t => t.name === name) || null;
  },
};

// ============================================================
// 🧙 FormulaWizard
// ============================================================

class FormulaWizard {
  /**
   * Abre o modal do assistente.
   * @param {string} context - 'popup' | 'dashboard'
   */
  static open(context = 'popup') {
    const instance = new FormulaWizard(context);
    instance._render();
    return instance;
  }

  constructor(context = 'popup') {
    this.context = context;
    this.currentStep = 1;
    this.selectedType = null;
    this.fields = {};
    this.generatedCode = null;
    this._modal = null;
    this._previousFocus = document.activeElement;
    this._boundKeydown = this._onKeydown.bind(this);
  }

  // ── Task 2: Modal HTML & navigation ──────────────────────

  _render() {
    // Remove any existing modal
    const existing = document.querySelector('.formula-modal');
    if (existing) existing.remove();

    const modal = document.createElement('div');
    modal.className = 'formula-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-label', 'Fórmula Mágica');
    modal.innerHTML = this._modalHTML();
    document.body.appendChild(modal);
    this._modal = modal;

    // Inject styles once
    if (!document.getElementById('formula-wizard-styles')) {
      const style = document.createElement('style');
      style.id = 'formula-wizard-styles';
      style.textContent = this._css();
      document.head.appendChild(style);
    }

    // Wire close button
    modal.querySelector('.formula-close').addEventListener('click', () => this.close());

    // Close on overlay click (outside panel)
    modal.addEventListener('click', (e) => {
      if (e.target === modal) this.close();
    });

    // Keyboard: Escape + focus trap
    document.addEventListener('keydown', this._boundKeydown);

    // Render step 1 content
    this._renderStep1();
    this.goToStep(1);

    // Move focus to first interactive element
    requestAnimationFrame(() => {
      const first = this._focusableElements()[0];
      if (first) first.focus();
    });
  }

  _modalHTML() {
    return `
<div class="formula-panel">
  <div class="formula-header">
    <span class="formula-title">⚡ Fórmula Mágica</span>
    <div class="formula-steps-indicator">
      <span class="formula-dot" data-step="1"></span>
      <span class="formula-dot" data-step="2"></span>
      <span class="formula-dot" data-step="3"></span>
    </div>
    <button class="formula-close" aria-label="Fechar">×</button>
  </div>
  <div class="formula-body">
    <div class="formula-step-1"></div>
    <div class="formula-step-2" style="display:none"></div>
    <div class="formula-step-3" style="display:none"></div>
  </div>
  <div class="formula-footer">
    <button class="formula-btn-back" style="display:none">← Voltar</button>
    <div class="formula-footer-right">
      <button class="formula-btn-next" style="display:none">Ver Preview →</button>
      <button class="formula-btn-copy" style="display:none">📋 Copiar</button>
      <button class="formula-btn-insert" style="display:none">⚡ Inserir no Editor</button>
    </div>
  </div>
</div>`;
  }

  goToStep(step) {
    this.currentStep = step;
    const body = this._modal.querySelector('.formula-body');
    body.querySelectorAll('[class^="formula-step-"]').forEach(el => {
      el.style.display = 'none';
    });
    const stepEl = this._modal.querySelector(`.formula-step-${step}`);
    if (stepEl) stepEl.style.display = '';

    // Update dots
    this._modal.querySelectorAll('.formula-dot').forEach(dot => {
      const n = parseInt(dot.dataset.step, 10);
      dot.classList.toggle('active', n === step);
      dot.classList.toggle('done', n < step);
    });

    // Footer buttons
    const btnBack = this._modal.querySelector('.formula-btn-back');
    const btnNext = this._modal.querySelector('.formula-btn-next');
    const btnCopy = this._modal.querySelector('.formula-btn-copy');
    const btnInsert = this._modal.querySelector('.formula-btn-insert');

    btnBack.style.display = step > 1 ? '' : 'none';
    btnNext.style.display = step === 2 ? '' : 'none';
    btnCopy.style.display = step === 3 ? '' : 'none';
    btnInsert.style.display = step === 3 ? '' : 'none';

    // Wire back button (clone to avoid duplicate listeners)
    const newBack = btnBack.cloneNode(true);
    btnBack.parentNode.replaceChild(newBack, btnBack);
    newBack.style.display = step > 1 ? '' : 'none';
    newBack.addEventListener('click', () => this.goToStep(step - 1));

    // Wire next button (clone to avoid duplicate listeners)
    const newNext = btnNext.cloneNode(true);
    btnNext.parentNode.replaceChild(newNext, btnNext);
    newNext.style.display = step === 2 ? '' : 'none';
    newNext.addEventListener('click', () => this.goToStep(3));

    if (step === 2) {
      this._renderStep2();
    } else if (step === 3) {
      this._renderStep3();
    }

    // Focus first element in new step
    requestAnimationFrame(() => {
      const first = this._focusableElements()[0];
      if (first) first.focus();
    });
  }

  close() {
    if (this._modal && this._modal.parentNode) {
      this._modal.parentNode.removeChild(this._modal);
    }
    this._modal = null;
    document.removeEventListener('keydown', this._boundKeydown);
    if (this._previousFocus && this._previousFocus.focus) {
      this._previousFocus.focus();
    }
  }

  _onKeydown(e) {
    if (e.key === 'Escape') {
      this.close();
      return;
    }
    if (e.key === 'Tab') {
      const focusable = this._focusableElements();
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first) {
          e.preventDefault();
          last.focus();
        }
      } else {
        if (document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }
  }

  _focusableElements() {
    if (!this._modal) return [];
    return Array.from(this._modal.querySelectorAll(
      'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )).filter(el => !el.closest('[style*="display:none"]') && !el.closest('[style*="display: none"]'));
  }

  // ── Task 3: Step 1 — Logic type selection grid ────────────

  _renderStep1() {
    const types = [
      { type: LogicType.IF, icon: '🔀', name: 'SE/IF', desc: 'Se uma condição for verdadeira, mostra X, senão Y' },
      { type: LogicType.IF_EMPTY, icon: '🔍', name: 'Se Vazio', desc: 'Se uma variável estiver vazia, usa um texto padrão' },
      { type: LogicType.CALC, icon: '🔢', name: 'Cálculo', desc: 'Faz uma conta matemática' },
      { type: LogicType.DATE, icon: '📅', name: 'Data+Prazo', desc: 'Soma ou subtrai dias/meses/anos de uma data' },
      { type: LogicType.COUNTER, icon: '🔢', name: 'Contador', desc: 'Número que aumenta a cada uso' },
      { type: LogicType.RANDOM, icon: '🎲', name: 'Aleatório', desc: 'Sorteia uma opção entre várias' },
      { type: LogicType.FORMAT_TEXT, icon: '🔤', name: 'Formatação', desc: 'Transforma texto em MAIÚSCULAS, minúsculas ou Capitalizado' },
      { type: LogicType.REPLACE_TEXT, icon: '📝', name: 'Substituir', desc: 'Substitui uma palavra/frase por outra no texto' },
      { type: LogicType.EXTRACT_TEXT, icon: '✂️', name: 'Extrair', desc: 'Pega os primeiros/últimos N caracteres ou uma parte específica' },
      { type: LogicType.COMBINE_TEXT, icon: '🔗', name: 'Combinar', desc: 'Junta vários textos com um separador' },
      { type: LogicType.RANDOM_NUMBER, icon: '🎲', name: 'Nº Aleatório', desc: 'Gera um número aleatório entre dois valores' },
      { type: LogicType.ROUND_NUMBER, icon: '🔢', name: 'Arredondar', desc: 'Arredonda um número para cima, baixo ou mais próximo' },
      { type: LogicType.PERCENTAGE, icon: '📊', name: 'Porcentagem', desc: 'Calcula X% de um valor ou acréscimo/desconto percentual' },
      { type: LogicType.GENERATE_ID, icon: '🆔', name: 'Gerar ID', desc: 'Cria um identificador único (UUID, código curto, timestamp)' },
      { type: LogicType.PAGE_INFO, icon: '🌐', name: 'Info Página', desc: 'Captura título, URL ou texto selecionado da página atual' },
      { type: LogicType.USER_DATA, icon: '👤', name: 'Dados Usuário', desc: 'Insere nome, email ou empresa do usuário configurado' },
    ];

    const container = this._modal.querySelector('.formula-step-1');
    container.innerHTML = `
<p class="formula-step-label">Escolha o tipo de lógica:</p>
<div class="formula-type-grid">
${types.map(t => `
  <button class="formula-type-card" data-type="${t.type}" type="button">
    <span class="formula-card-icon">${t.icon}</span>
    <span class="formula-card-name">${t.name}</span>
    <span class="formula-card-desc">${t.desc}</span>
  </button>`).join('')}
</div>`;

    container.querySelectorAll('.formula-type-card').forEach(card => {
      card.addEventListener('click', () => {
        this.selectedType = card.dataset.type;
        this.fields = {};
        this.goToStep(2);
      });
    });
  }

  // ── Task 4: Step 2 — Dynamic form + templates ─────────────

  _renderStep2() {
    const container = this._modal.querySelector('.formula-step-2');
    container.innerHTML = `
<div class="formula-templates-bar"></div>
<div class="formula-form"></div>`;
    this._renderTemplateChips(container.querySelector('.formula-templates-bar'));
    this.loadForm(this.selectedType);
  }

  _renderTemplateChips(bar) {
    const templates = TemplateRegistry.getTemplates(this.selectedType);
    bar.innerHTML = templates.map(t =>
      `<button class="formula-chip" data-name="${t.name}" type="button">${t.name}</button>`
    ).join('');
    bar.querySelectorAll('.formula-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        const tpl = TemplateRegistry.getTemplate(this.selectedType, chip.dataset.name);
        if (tpl) this.applyTemplate(tpl);
        bar.querySelectorAll('.formula-chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
      });
    });
  }

  loadForm(logicType) {
    const form = this._modal.querySelector('.formula-form');
    if (!form) return;
    form.innerHTML = this._formHTML(logicType);
    this._wireFormEvents(form, logicType);
    this.updatePreview();
  }

  _formHTML(type) {
    switch (type) {
      case LogicType.IF:
        return `
<div class="formula-field">
  <label>Variável / Valor</label>
  <input type="text" name="variable" placeholder="ex: {{input:Prioridade?}}" value="${this._esc(this.fields.variable || '')}">
</div>
<div class="formula-field">
  <label>Operador</label>
  <select name="operator">
    ${['==', '!=', '>', '<', '>=', '<='].map(op =>
          `<option value="${op}" ${(this.fields.operator || '==') === op ? 'selected' : ''}>${op}</option>`
        ).join('')}
  </select>
</div>
<div class="formula-field">
  <label>Referência</label>
  <input type="text" name="reference" placeholder="ex: urgente" value="${this._esc(this.fields.reference || '')}">
</div>
<div class="formula-field">
  <label>Se verdadeiro</label>
  <input type="text" name="ifTrue" placeholder="ex: 🔴 URGENTE" value="${this._esc(this.fields.ifTrue || '')}">
</div>
<div class="formula-field">
  <label>Se falso</label>
  <input type="text" name="ifFalse" placeholder="ex: 🟢 Normal" value="${this._esc(this.fields.ifFalse || '')}">
</div>`;

      case LogicType.IF_EMPTY:
        return `
<div class="formula-field">
  <label>Variável</label>
  <input type="text" name="variable" placeholder="ex: nomeDestinatario" value="${this._esc(this.fields.variable || '')}">
</div>
<div class="formula-field">
  <label>Texto padrão</label>
  <input type="text" name="defaultText" placeholder="ex: Prezado(a)" value="${this._esc(this.fields.defaultText || '')}">
</div>`;

      case LogicType.CALC:
        return `
<div class="formula-field">
  <label>Expressão</label>
  <input type="text" name="expression" placeholder="ex: 100*1.1" value="${this._esc(this.fields.expression || '')}">
</div>
<div class="formula-field">
  <label>Prefixo (opcional)</label>
  <input type="text" name="prefix" placeholder="ex: R$ " value="${this._esc(this.fields.prefix || '')}">
</div>
<div class="formula-field">
  <label>Sufixo (opcional)</label>
  <input type="text" name="suffix" placeholder="ex: reais" value="${this._esc(this.fields.suffix || '')}">
</div>`;

      case LogicType.DATE: {
        const showDateInput = (this.fields.base || 'today') === 'input';
        const todayISO = (() => {
          const t = new Date();
          return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
        })();
        return `
<div class="formula-field">
  <label>Data base</label>
  <select name="base">
    <option value="today" ${!showDateInput ? 'selected' : ''}>Hoje (automático)</option>
    <option value="input" ${showDateInput ? 'selected' : ''}>Escolher data</option>
  </select>
</div>
${showDateInput ? `
<div class="formula-field">
  <label>Data base</label>
  <input type="date" name="baseDate" value="${this._esc(this.fields.baseDate || todayISO)}">
</div>` : ''}
<div class="formula-field">
  <label>Operação</label>
  <select name="operation">
    <option value="+" ${(this.fields.operation || '+') === '+' ? 'selected' : ''}>+ Somar</option>
    <option value="-" ${this.fields.operation === '-' ? 'selected' : ''}>− Subtrair</option>
  </select>
</div>
<div class="formula-field">
  <label>Quantidade</label>
  <input type="number" name="amount" min="1" value="${this.fields.amount !== undefined ? this.fields.amount : 1}">
</div>
<div class="formula-field">
  <label>Unidade</label>
  <select name="unit">
    ${['dias', 'semanas', 'meses', 'anos'].map(u =>
          `<option value="${u}" ${(this.fields.unit || 'dias') === u ? 'selected' : ''}>${u}</option>`
        ).join('')}
  </select>
</div>
<div class="formula-date-preview">${this._calcDatePreview(this.fields)}</div>`;
      }

      case LogicType.COUNTER:
        return `
<div class="formula-field">
  <label>Nome do contador</label>
  <input type="text" name="name" placeholder="ex: protocolo" value="${this._esc(this.fields.name || '')}">
</div>`;

      case LogicType.RANDOM: {
        const opts = this.fields.options && this.fields.options.length >= 2
          ? this.fields.options
          : ['', ''];
        return `
<div class="formula-field">
  <label>Opções (mín. 2, máx. 10)</label>
  <div class="formula-random-list">
    ${opts.map((o, i) => this._randomOptionRow(o, i)).join('')}
  </div>
  <button type="button" class="formula-btn-add-option" ${opts.length >= 10 ? 'disabled' : ''}>+ Adicionar opção</button>
</div>`;
      }

      case LogicType.FORMAT_TEXT:
        return `
<div class="formula-field">
  <label>Texto ou variável</label>
  <input type="text" name="text" placeholder="ex: {{input:Nome}}" value="${this._esc(this.fields.text || '')}">
</div>
<div class="formula-field">
  <label>Tipo de formatação</label>
  <select name="formatType">
    <option value="upper" ${(this.fields.formatType || 'upper') === 'upper' ? 'selected' : ''}>MAIÚSCULAS</option>
    <option value="lower" ${this.fields.formatType === 'lower' ? 'selected' : ''}>minúsculas</option>
    <option value="title" ${this.fields.formatType === 'title' ? 'selected' : ''}>Capitalizado</option>
    <option value="initials" ${this.fields.formatType === 'initials' ? 'selected' : ''}>Iniciais</option>
  </select>
</div>`;

      case LogicType.REPLACE_TEXT:
        return `
<div class="formula-field">
  <label>Texto original</label>
  <input type="text" name="text" placeholder="ex: {{input:Texto}}" value="${this._esc(this.fields.text || '')}">
</div>
<div class="formula-field">
  <label>Buscar por</label>
  <input type="text" name="search" placeholder="ex: vírgula" value="${this._esc(this.fields.search || '')}">
</div>
<div class="formula-field">
  <label>Substituir por</label>
  <input type="text" name="replace" placeholder="ex: ponto" value="${this._esc(this.fields.replace || '')}">
</div>`;

      case LogicType.EXTRACT_TEXT: {
        const isSubstring = (this.fields.extractType || 'first') === 'substring';
        return `
<div class="formula-field">
  <label>Texto ou variável</label>
  <input type="text" name="text" placeholder="ex: {{input:Código}}" value="${this._esc(this.fields.text || '')}">
</div>
<div class="formula-field">
  <label>Tipo de extração</label>
  <select name="extractType">
    <option value="first" ${!isSubstring && (this.fields.extractType || 'first') === 'first' ? 'selected' : ''}>Primeiros N caracteres</option>
    <option value="last" ${this.fields.extractType === 'last' ? 'selected' : ''}>Últimos N caracteres</option>
    <option value="substring" ${isSubstring ? 'selected' : ''}>Do caractere X ao Y</option>
  </select>
</div>
${isSubstring ? `
<div class="formula-field">
  <label>Posição inicial (0 = primeiro)</label>
  <input type="number" name="start" min="0" value="${this.fields.start !== undefined ? this.fields.start : 0}">
</div>
<div class="formula-field">
  <label>Posição final</label>
  <input type="number" name="end" min="1" value="${this.fields.end !== undefined ? this.fields.end : 10}">
</div>` : `
<div class="formula-field">
  <label>Quantidade de caracteres</label>
  <input type="number" name="amount" min="1" value="${this.fields.amount !== undefined ? this.fields.amount : 10}">
</div>`}`;
      }

      case LogicType.COMBINE_TEXT:
        return `
<div class="formula-field">
  <label>Texto 1</label>
  <input type="text" name="text1" placeholder="ex: {{input:Nome}}" value="${this._esc(this.fields.text1 || '')}">
</div>
<div class="formula-field">
  <label>Texto 2</label>
  <input type="text" name="text2" placeholder="ex: {{input:Sobrenome}}" value="${this._esc(this.fields.text2 || '')}">
</div>
<div class="formula-field">
  <label>Texto 3 (opcional)</label>
  <input type="text" name="text3" placeholder="opcional" value="${this._esc(this.fields.text3 || '')}">
</div>
<div class="formula-field">
  <label>Texto 4 (opcional)</label>
  <input type="text" name="text4" placeholder="opcional" value="${this._esc(this.fields.text4 || '')}">
</div>
<div class="formula-field">
  <label>Texto 5 (opcional)</label>
  <input type="text" name="text5" placeholder="opcional" value="${this._esc(this.fields.text5 || '')}">
</div>
<div class="formula-field">
  <label>Separador</label>
  <input type="text" name="separator" placeholder="ex: , (vírgula+espaço)" value="${this._esc(this.fields.separator !== undefined ? this.fields.separator : ' ')}">
</div>`;

      case LogicType.RANDOM_NUMBER:
        return `
<div class="formula-field">
  <label>Valor mínimo</label>
  <input type="number" name="min" value="${this.fields.min !== undefined ? this.fields.min : 1}">
</div>
<div class="formula-field">
  <label>Valor máximo</label>
  <input type="number" name="max" value="${this.fields.max !== undefined ? this.fields.max : 100}">
</div>
<div class="formula-field">
  <label>Casas decimais</label>
  <input type="number" name="decimals" min="0" max="4" value="${this.fields.decimals !== undefined ? this.fields.decimals : 0}">
</div>`;

      case LogicType.ROUND_NUMBER:
        return `
<div class="formula-field">
  <label>Número ou expressão</label>
  <input type="text" name="number" placeholder="ex: {{input:Valor}}" value="${this._esc(this.fields.number || '')}">
</div>
<div class="formula-field">
  <label>Tipo de arredondamento</label>
  <select name="roundType">
    <option value="round" ${(this.fields.roundType || 'round') === 'round' ? 'selected' : ''}>Arredondar (mais próximo)</option>
    <option value="ceil" ${this.fields.roundType === 'ceil' ? 'selected' : ''}>Para cima</option>
    <option value="floor" ${this.fields.roundType === 'floor' ? 'selected' : ''}>Para baixo</option>
  </select>
</div>
<div class="formula-field">
  <label>Casas decimais</label>
  <input type="number" name="decimals" min="0" max="4" value="${this.fields.decimals !== undefined ? this.fields.decimals : 0}">
</div>`;

      case LogicType.PERCENTAGE:
        return `
<div class="formula-field">
  <label>Valor base</label>
  <input type="text" name="value" placeholder="ex: {{input:Valor}}" value="${this._esc(this.fields.value || '')}">
</div>
<div class="formula-field">
  <label>Porcentagem (%)</label>
  <input type="number" name="percent" min="0" step="0.01" value="${this.fields.percent !== undefined ? this.fields.percent : 10}">
</div>
<div class="formula-field">
  <label>Tipo de cálculo</label>
  <select name="calcType">
    <option value="calculate" ${(this.fields.calcType || 'calculate') === 'calculate' ? 'selected' : ''}>Calcular X% do valor</option>
    <option value="add" ${this.fields.calcType === 'add' ? 'selected' : ''}>Acrescentar X% ao valor</option>
    <option value="subtract" ${this.fields.calcType === 'subtract' ? 'selected' : ''}>Descontar X% do valor</option>
  </select>
</div>`;

      case LogicType.GENERATE_ID:
        return `
<div class="formula-field">
  <label>Tipo de ID</label>
  <select name="idType">
    <option value="uuid" ${(this.fields.idType || 'uuid') === 'uuid' ? 'selected' : ''}>UUID completo</option>
    <option value="short" ${this.fields.idType === 'short' ? 'selected' : ''}>Código curto (8 chars)</option>
    <option value="timestamp" ${this.fields.idType === 'timestamp' ? 'selected' : ''}>Timestamp</option>
    <option value="counter" ${this.fields.idType === 'counter' ? 'selected' : ''}>Contador sequencial</option>
  </select>
</div>
<div class="formula-field">
  <label>Prefixo (opcional)</label>
  <input type="text" name="prefix" placeholder="ex: PROT-" value="${this._esc(this.fields.prefix || '')}">
</div>`;

      case LogicType.PAGE_INFO:
        return `
<div class="formula-field">
  <label>Tipo de informação</label>
  <select name="infoType">
    <option value="title" ${(this.fields.infoType || 'title') === 'title' ? 'selected' : ''}>Título da página</option>
    <option value="url" ${this.fields.infoType === 'url' ? 'selected' : ''}>URL completa</option>
    <option value="selection" ${this.fields.infoType === 'selection' ? 'selected' : ''}>Texto selecionado/clipboard</option>
  </select>
</div>`;

      case LogicType.USER_DATA:
        return `
<div class="formula-field">
  <label>Tipo de dado</label>
  <select name="dataType">
    <option value="name" ${(this.fields.dataType || 'name') === 'name' ? 'selected' : ''}>Nome completo</option>
    <option value="firstName" ${this.fields.dataType === 'firstName' ? 'selected' : ''}>Primeiro nome</option>
    <option value="email" ${this.fields.dataType === 'email' ? 'selected' : ''}>Email</option>
    <option value="company" ${this.fields.dataType === 'company' ? 'selected' : ''}>Empresa</option>
    <option value="role" ${this.fields.dataType === 'role' ? 'selected' : ''}>Cargo</option>
  </select>
</div>`;

      default:
        return '<p>Tipo desconhecido.</p>';
    }
  }

  _randomOptionRow(value, index) {
    return `<div class="formula-random-row" data-index="${index}">
  <input type="text" class="formula-random-input" placeholder="Opção ${index + 1}" value="${this._esc(value)}">
  <button type="button" class="formula-btn-remove-option" ${index < 2 ? 'disabled' : ''} aria-label="Remover opção">✕</button>
</div>`;
  }

  _wireFormEvents(form, type) {
    // Generic input/change → update fields + preview
    form.addEventListener('input', () => this._collectFields(form, type));
    form.addEventListener('change', (e) => {
      this._collectFields(form, type);
      // Re-renderiza o formulário de data quando muda a base (hoje ↔ escolher data)
      if (type === LogicType.DATE && e.target.name === 'base') {
        this.loadForm(type);
      }
      // Re-renderiza o formulário de extração quando muda o tipo
      if (type === LogicType.EXTRACT_TEXT && e.target.name === 'extractType') {
        this.loadForm(type);
      }
    });

    // Random-specific: add/remove option rows
    if (type === LogicType.RANDOM) {
      form.addEventListener('click', (e) => {
        if (e.target.classList.contains('formula-btn-add-option')) {
          this._collectFields(form, type);
          if ((this.fields.options || []).length < 10) {
            this.fields.options.push('');
            this.loadForm(type);
          }
        }
        if (e.target.classList.contains('formula-btn-remove-option')) {
          const row = e.target.closest('.formula-random-row');
          const idx = parseInt(row.dataset.index, 10);
          this._collectFields(form, type);
          if (this.fields.options.length > 2) {
            this.fields.options.splice(idx, 1);
            this.loadForm(type);
          }
        }
      });
    }
  }

  _collectFields(form, type) {
    if (type === LogicType.RANDOM) {
      this.fields.options = Array.from(form.querySelectorAll('.formula-random-input'))
        .map(i => i.value);
    } else {
      form.querySelectorAll('input, select, textarea').forEach(el => {
        if (el.name) {
          this.fields[el.name] = el.type === 'number' ? (el.value === '' ? '' : Number(el.value)) : el.value;
        }
      });
    }
    // Atualiza preview de data em tempo real
    if (type === LogicType.DATE) {
      const dp = form.querySelector('.formula-date-preview');
      if (dp) dp.textContent = this._calcDatePreview(this.fields);
    }
    this.updatePreview();
  }

  _calcDatePreview(fields) {
    const { base = 'today', operation = '+', amount = 1, unit = 'dias', baseDate = '' } = fields;
    const amt = parseInt(amount, 10) || 1;
    const sign = operation === '-' ? -1 : 1;
    const opLabel = operation === '-' ? '−' : '+';

    let date;
    let baseLabel;

    if (base === 'today') {
      date = new Date();
      baseLabel = 'Hoje';
    } else if (baseDate) {
      const [y, m, d] = baseDate.split('-').map(Number);
      date = new Date(y, m - 1, d);
      const dd = String(d).padStart(2, '0');
      const mm = String(m).padStart(2, '0');
      baseLabel = `${dd}/${mm}/${y}`;
    } else {
      return '📅 Escolha uma data base acima para ver o resultado';
    }

    switch (unit) {
      case 'dias': date.setDate(date.getDate() + sign * amt); break;
      case 'semanas': date.setDate(date.getDate() + sign * amt * 7); break;
      case 'meses': date.setMonth(date.getMonth() + sign * amt); break;
      case 'anos': date.setFullYear(date.getFullYear() + sign * amt); break;
    }
    const d = String(date.getDate()).padStart(2, '0');
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const y = date.getFullYear();
    return `📅 ${baseLabel} ${opLabel} ${amt} ${unit} = ${d}/${m}/${y}`;
  }

  applyTemplate(template) {
    // Deep-copy fields so edits don't mutate the template
    this.fields = JSON.parse(JSON.stringify(template.fields));
    this.loadForm(this.selectedType);
  }

  updatePreview() {
    const code = CodeGenerator.generate(this.selectedType, this.fields);
    this.generatedCode = code;

    // Update preview in step 3 if visible
    const previewEl = this._modal && this._modal.querySelector('.formula-preview-code');
    if (previewEl) {
      previewEl.textContent = code || '';
    }

    // Update insert button state
    this._updateInsertButton();
  }

  // ── Task 5: Step 3 — Preview and insert/copy ─────────────

  _renderStep3() {
    const container = this._modal.querySelector('.formula-step-3');
    const code = this.generatedCode || '';
    container.innerHTML = `
<p class="formula-preview-label">Código gerado:</p>
<pre class="formula-preview-code">${this._esc(code)}</pre>
<div class="formula-error-msg" style="display:none"></div>`;

    // Wire copy button
    const btnCopy = this._modal.querySelector('.formula-btn-copy');
    const newCopy = btnCopy.cloneNode(true);
    btnCopy.parentNode.replaceChild(newCopy, btnCopy);
    newCopy.style.display = '';
    newCopy.addEventListener('click', () => this.copyToClipboard());

    // Wire insert button
    const btnInsert = this._modal.querySelector('.formula-btn-insert');
    const newInsert = btnInsert.cloneNode(true);
    btnInsert.parentNode.replaceChild(newInsert, btnInsert);
    newInsert.style.display = '';
    newInsert.addEventListener('click', () => this.insertIntoEditor());

    this._updateInsertButton();
  }

  _updateInsertButton() {
    if (!this._modal) return;
    const btnInsert = this._modal.querySelector('.formula-btn-insert');
    if (!btnInsert) return;

    const result = CodeGenerator.validate(this.selectedType, this.fields);
    if (result.valid) {
      btnInsert.disabled = false;
      btnInsert.title = '';
    } else {
      btnInsert.disabled = true;
      const labels = {
        variable: 'Variável', operator: 'Operador', reference: 'Referência',
        ifTrue: 'Se verdadeiro', ifFalse: 'Se falso', defaultText: 'Texto padrão',
        expression: 'Expressão', base: 'Data base', operation: 'Operação',
        amount: 'Quantidade', unit: 'Unidade', name: 'Nome', options: 'Opções',
        baseDate: 'Data base (calendário)',
        text: 'Texto', formatType: 'Tipo de formatação', search: 'Buscar por',
        replace: 'Substituir por', extractType: 'Tipo de extração', start: 'Posição inicial',
        end: 'Posição final', text1: 'Texto 1', separator: 'Separador',
        min: 'Valor mínimo', max: 'Valor máximo', decimals: 'Casas decimais',
        number: 'Número', roundType: 'Tipo de arredondamento',
        value: 'Valor base', percent: 'Porcentagem', calcType: 'Tipo de cálculo',
        idType: 'Tipo de ID', prefix: 'Prefixo', infoType: 'Tipo de informação',
        dataType: 'Tipo de dado',
      };
      const missing = result.missingFields.map(f => labels[f] || f).join(', ');
      btnInsert.title = `Campos obrigatórios: ${missing}`;
    }

    // Also update preview text if on step 3
    const previewEl = this._modal.querySelector('.formula-preview-code');
    if (previewEl && this.generatedCode !== null) {
      previewEl.textContent = this.generatedCode;
    }
  }

  insertIntoEditor() {
    const code = this.generatedCode;
    if (!code) return false;

    if (typeof window.insertVar !== 'function') {
      this._showError('window.insertVar não está disponível. Use o botão Copiar para copiar o código.');
      return false;
    }

    try {
      window.insertVar(code);
      this.close();
      return true;
    } catch (e) {
      this._showError('Falha ao inserir. Copie o código manualmente com o botão Copiar.');
      return false;
    }
  }

  copyToClipboard() {
    const code = this.generatedCode;
    if (!code) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code).then(() => {
        const btn = this._modal && this._modal.querySelector('.formula-btn-copy');
        if (btn) {
          const orig = btn.textContent;
          btn.textContent = '✅ Copiado!';
          setTimeout(() => { btn.textContent = orig; }, 1500);
        }
      }).catch(() => {
        this._showError('Não foi possível copiar automaticamente. Selecione e copie manualmente.');
      });
    } else {
      // Fallback
      try {
        const ta = document.createElement('textarea');
        ta.value = code;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      } catch (_) {
        this._showError('Não foi possível copiar automaticamente.');
      }
    }
  }

  _showError(msg) {
    if (!this._modal) return;
    let errEl = this._modal.querySelector('.formula-error-msg');
    if (!errEl) {
      errEl = document.createElement('div');
      errEl.className = 'formula-error-msg';
      const step3 = this._modal.querySelector('.formula-step-3');
      if (step3) step3.appendChild(errEl);
    }
    errEl.textContent = msg;
    errEl.style.display = '';
    setTimeout(() => { errEl.style.display = 'none'; }, 5000);
  }

  // ── Helpers ───────────────────────────────────────────────

  _esc(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  _css() {
    return `
.formula-modal {
  position: fixed;
  inset: 0;
  z-index: 2147483647;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0,0,0,0.45);
  backdrop-filter: blur(4px);
}
.formula-panel {
  background: oklch(22% 0.02 260 / 0.85);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border: 1px solid var(--border, rgba(255,255,255,0.12));
  border-radius: 20px;
  width: min(560px, 96vw);
  max-height: 90vh;
  overflow-y: auto;
  color: var(--text, #f0f0f0);
  font-family: inherit;
  box-shadow: 0 24px 64px rgba(0,0,0,0.5);
  display: flex;
  flex-direction: column;
}
.formula-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 18px 20px 14px;
  border-bottom: 1px solid var(--border, rgba(255,255,255,0.1));
}
.formula-title {
  font-size: 1.1rem;
  font-weight: 700;
  flex: 1;
  color: var(--primary, #a78bfa);
}
.formula-steps-indicator {
  display: flex;
  gap: 6px;
}
.formula-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--border, rgba(255,255,255,0.2));
  transition: background 0.2s ease;
}
.formula-dot.active {
  background: var(--primary, #a78bfa);
}
.formula-dot.done {
  background: oklch(65% 0.15 145);
}
.formula-close {
  background: none;
  border: none;
  color: var(--text-muted, #888);
  font-size: 1.4rem;
  cursor: pointer;
  padding: 0 4px;
  line-height: 1;
  transition: color 0.2s ease;
}
.formula-close:hover { color: var(--text, #f0f0f0); }
.formula-body {
  padding: 20px;
  flex: 1;
}
.formula-step-label {
  margin: 0 0 14px;
  font-size: 0.9rem;
  color: var(--text-muted, #aaa);
}
.formula-type-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
}
@media (max-width: 640px) {
  .formula-type-grid { grid-template-columns: repeat(3, 1fr); }
}
@media (max-width: 480px) {
  .formula-type-grid { grid-template-columns: repeat(2, 1fr); }
}
.formula-type-card {
  background: var(--surface, rgba(255,255,255,0.06));
  border: 1px solid var(--border, rgba(255,255,255,0.1));
  border-radius: 14px;
  padding: 14px 10px;
  cursor: pointer;
  text-align: center;
  transition: border-color 0.2s ease, background 0.2s ease;
  display: flex;
  flex-direction: column;
  gap: 4px;
  color: var(--text, #f0f0f0);
}
.formula-type-card:hover {
  border-color: var(--primary, #a78bfa);
  background: var(--surface, rgba(167,139,250,0.1));
}
.formula-card-icon { font-size: 1.5rem; }
.formula-card-name { font-weight: 600; font-size: 0.85rem; }
.formula-card-desc { font-size: 0.72rem; color: var(--text-muted, #aaa); line-height: 1.3; }
.formula-templates-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 16px;
}
.formula-chip {
  background: var(--surface, rgba(255,255,255,0.07));
  border: 1px solid var(--border, rgba(255,255,255,0.12));
  border-radius: 20px;
  padding: 4px 12px;
  font-size: 0.78rem;
  cursor: pointer;
  color: var(--text, #f0f0f0);
  transition: border-color 0.2s ease, background 0.2s ease;
}
.formula-chip:hover, .formula-chip.active {
  border-color: var(--primary, #a78bfa);
  background: rgba(167,139,250,0.15);
}
.formula-form { display: flex; flex-direction: column; gap: 12px; }
.formula-field { display: flex; flex-direction: column; gap: 4px; }
.formula-field label { font-size: 0.8rem; color: var(--text-muted, #aaa); }
.formula-field input,
.formula-field select,
.formula-field textarea {
  background: var(--bg, rgba(0,0,0,0.3));
  border: 1px solid var(--border, rgba(255,255,255,0.12));
  border-radius: 8px;
  padding: 8px 10px;
  color: var(--text, #f0f0f0);
  font-size: 0.88rem;
  outline: none;
  transition: border-color 0.2s ease;
  width: 100%;
  box-sizing: border-box;
}
.formula-field input:focus,
.formula-field select:focus {
  border-color: var(--primary, #a78bfa);
}
.formula-random-list { display: flex; flex-direction: column; gap: 6px; margin-bottom: 8px; }
.formula-random-row { display: flex; gap: 6px; align-items: center; }
.formula-random-row input { flex: 1; }
.formula-btn-remove-option,
.formula-btn-add-option {
  background: var(--surface, rgba(255,255,255,0.07));
  border: 1px solid var(--border, rgba(255,255,255,0.12));
  border-radius: 8px;
  color: var(--text, #f0f0f0);
  cursor: pointer;
  padding: 6px 10px;
  font-size: 0.8rem;
  transition: background 0.2s ease;
}
.formula-btn-remove-option:hover:not(:disabled),
.formula-btn-add-option:hover:not(:disabled) {
  background: rgba(255,255,255,0.12);
}
.formula-btn-remove-option:disabled,
.formula-btn-add-option:disabled { opacity: 0.4; cursor: not-allowed; }
.formula-date-preview {
  margin-top: 10px;
  padding: 8px 12px;
  background: rgba(167,139,250,0.1);
  border: 1px solid rgba(167,139,250,0.25);
  border-radius: 8px;
  font-size: 0.82rem;
  color: var(--primary, #a78bfa);
  font-weight: 500;
}
.formula-preview-label {
  font-size: 0.85rem;
  color: var(--text-muted, #aaa);
  margin: 0 0 8px;
}
.formula-preview-code {
  background: var(--bg, rgba(0,0,0,0.4));
  border: 1px solid var(--border, rgba(255,255,255,0.12));
  border-radius: 10px;
  padding: 14px 16px;
  font-family: 'Fira Code', 'Cascadia Code', monospace;
  font-size: 0.9rem;
  color: var(--primary, #a78bfa);
  word-break: break-all;
  white-space: pre-wrap;
  margin: 0;
  min-height: 48px;
}
.formula-error-msg {
  margin-top: 10px;
  padding: 8px 12px;
  background: rgba(239,68,68,0.15);
  border: 1px solid rgba(239,68,68,0.4);
  border-radius: 8px;
  font-size: 0.82rem;
  color: #fca5a5;
}
.formula-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 20px 18px;
  border-top: 1px solid var(--border, rgba(255,255,255,0.1));
  gap: 10px;
}
.formula-footer-right { display: flex; gap: 8px; margin-left: auto; }
.formula-btn-back {
  background: none;
  border: 1px solid var(--border, rgba(255,255,255,0.15));
  border-radius: 10px;
  color: var(--text-muted, #aaa);
  padding: 8px 16px;
  cursor: pointer;
  font-size: 0.85rem;
  transition: color 0.2s ease, border-color 0.2s ease;
}
.formula-btn-back:hover { color: var(--text, #f0f0f0); border-color: var(--text, #f0f0f0); }
.formula-btn-copy {
  background: var(--surface, rgba(255,255,255,0.07));
  border: 1px solid var(--border, rgba(255,255,255,0.15));
  border-radius: 10px;
  color: var(--text, #f0f0f0);
  padding: 8px 16px;
  cursor: pointer;
  font-size: 0.85rem;
  transition: background 0.2s ease;
}
.formula-btn-copy:hover { background: rgba(255,255,255,0.12); }
.formula-btn-insert {
  background: var(--primary, #a78bfa);
  border: none;
  border-radius: 10px;
  color: #fff;
  padding: 8px 18px;
  cursor: pointer;
  font-size: 0.85rem;
  font-weight: 600;
  transition: opacity 0.2s ease;
}
.formula-btn-insert:hover:not(:disabled) { opacity: 0.85; }
.formula-btn-insert:disabled { opacity: 0.4; cursor: not-allowed; }
.formula-btn-next {
  background: var(--primary, #a78bfa);
  border: none;
  border-radius: 10px;
  color: #fff;
  padding: 8px 18px;
  cursor: pointer;
  font-size: 0.85rem;
  font-weight: 600;
  transition: opacity 0.2s ease;
}
.formula-btn-next:hover { opacity: 0.85; }`;
  }
}

// ============================================================
// 🌐 Exposição global + Export
// ============================================================

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { FormulaWizard, CodeGenerator, TemplateRegistry };
} else {
  window.openFormulaWizard = function (context) {
    return FormulaWizard.open(context);
  };
  window.FormulaWizard = FormulaWizard;
  window.CodeGenerator = CodeGenerator;
}
