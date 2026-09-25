/**
 * DateSlotPlugin — Plugin de variáveis de data personalizada.
 *
 * Manipula:
 *  - {{primeira_data}} → seletor de data "Primeira Data"
 *  - {{segunda_data}} → seletor de data "Segunda Data"
 *  - {{terceira_data}} → seletor de data "Terceira Data"
 *
 * Uso: inserir em snippets que precisam de 3 datas diferentes preenchidas pelo usuário.
 */
const _VariablePlugin5 = (typeof VariablePlugin !== 'undefined' ? VariablePlugin : require('./VariablePlugin').VariablePlugin)
class DateSlotPlugin extends _VariablePlugin5 {
    constructor() {
        super('dateslot', 'Datas Personalizadas', '1.0.0')
    }

    getDefinitions() {
        return [
            { text: '{{primeira_data}}', description: 'Seletor de data: Primeira Data', category: 'Data' },
            { text: '{{segunda_data}}', description: 'Seletor de data: Segunda Data', category: 'Data' },
            { text: '{{terceira_data}}', description: 'Seletor de data: Terceira Data', category: 'Data' }
        ]
    }

    handles(variableName) {
        return ['primeira_data', 'segunda_data', 'terceira_data'].includes(variableName)
    }

    process(template, context = {}, resolve) {
        return template
            .replace(/\{\{primeira_data\}\}/g, () => {
                return `<input type="date" placeholder="Primeira Data">`
            })
            .replace(/\{\{segunda_data\}\}/g, () => {
                return `<input type="date" placeholder="Segunda Data">`
            })
            .replace(/\{\{terceira_data\}\}/g, () => {
                return `<input type="date" placeholder="Terceira Data">`
            })
    }
}

if (typeof window !== 'undefined') {
    window.DateSlotPlugin = DateSlotPlugin
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = DateSlotPlugin
}
