/**
 * CalcVariablePlugin — Plugin de variáveis de cálculo.
 *
 * Manipula:
 *  - {{calc:expressão}} → resultado matemático
 *
 * Exemplos:
 *  - {{calc:10+5}} → 15
 *  - {{calc:round(3.14*2)}} → 6.28
 *  - {{calc:min(100, 200)}} → 100
 */
const _VariablePlugin3 = (typeof VariablePlugin !== 'undefined' ? VariablePlugin : require('./VariablePlugin').VariablePlugin)
class CalcVariablePlugin extends _VariablePlugin3 {
    constructor() {
        super('calc', 'Calculadora', '1.0.0')
    }

    getDefinitions() {
        return [
            { text: '{{calc:10+5}}', description: 'Calculadora: 10+5 = 15', category: 'Cálculo' },
            { text: '{{calc:round(3.14*2)}}', description: 'Calculadora: arredondar', category: 'Cálculo' },
            { text: '{{calc:min(100, 200)}}', description: 'Calculadora: valor mínimo', category: 'Cálculo' },
            { text: '{{calc:max(100, 200)}}', description: 'Calculadora: valor máximo', category: 'Cálculo' }
        ]
    }

    handles(variableName) {
        return variableName === 'calc'
    }

    process(template, context = {}, resolve) {
        return template.replace(/\{\{calc:([^}]+)\}\}/g, (match, expression) => {
            try {
                const sanitized = expression.replace(/[^0-9+\-*/().,%\s]/g, '').trim()
                if (!sanitized) return match
                const result = new Function(`return (${sanitized})`)()
                return Number.isFinite(result) ? String(Math.round(result * 100) / 100) : match
            } catch {
                return match
            }
        })
    }
}

if (typeof window !== 'undefined') {
    window.CalcVariablePlugin = CalcVariablePlugin
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = CalcVariablePlugin
}
