/**
 * DateVariablePlugin — Plugin de variáveis de data/hora.
 *
 * Manipula:
 *  - {{data}} → data atual formatada
 *  - {{hora}} → hora atual formatada
 *  - {{data:+N_dias:FORMATO}} → data futura/passada
 *  - {{hora:+N_horas:FORMATO}} → hora futura/passada
 *  - {{datecalc:input|+N|dias}} → transformação de data específica
 */
const _VariablePlugin2 = (typeof VariablePlugin !== 'undefined' ? VariablePlugin : require('./VariablePlugin').VariablePlugin)
class DateVariablePlugin extends _VariablePlugin2 {
    constructor() {
        super('date', 'Data e Hora', '1.0.0')
        this._locale = 'pt-BR'
    }

    getDefinitions() {
        return [
            { text: '{{data}}', description: 'Data atual (ex: 05/06/2026)', category: 'Data' },
            { text: '{{hora}}', description: 'Hora atual (ex: 14:30)', category: 'Hora' },
            { text: '{{data:+7_dias:DD/MM/YYYY}}', description: 'Data atual + 7 dias', category: 'Data' },
            { text: '{{data:-1_mes:DD/MM/YYYY}}', description: 'Data atual - 1 mês', category: 'Data' },
            { text: '{{hora:+2_horas:HH:mm}}', description: 'Hora atual + 2 horas', category: 'Hora' },
            { text: '{{datecalc:input|+14|dias}}', description: 'Data informada + 14 dias', category: 'Data' },
            { text: '{{datecalc:input|+1|meses}}', description: 'Data informada + 1 mês', category: 'Data' },
            { text: '{{datecalc:input|-7|dias}}', description: 'Data informada - 7 dias', category: 'Data' },
            { text: '{{calendario:Escolha a Data}}', description: 'Seletor de data (interativo)', category: 'Data' }
        ]
    }

    handles(variableName) {
        return ['data', 'hora', 'datecalc', 'calendario'].includes(variableName)
    }

    process(template, context = {}, resolve) {
        return template
            .replace(/\{\{data(?::([^}]+))?\}\}/g, (match, args) => this._processDate(args))
            .replace(/\{\{hora(?::([^}]+))?\}\}/g, (match, args) => this._processTime(args))
            .replace(/\{\{datecalc:([^}]+)\}\}/g, (match, inner) => this._processDateCalc(inner))
            .replace(/\{\{calendario:([^}]*)\}\}/g, (match, label) => {
                return `<input type="date" placeholder="${label || 'Selecione a data'}">`
            })
    }

    _processDate(args) {
        const now = new Date()
        if (!args) {
            return now.toLocaleDateString(this._locale)
        }
        const parts = args.split(':').map(s => s.trim())
        const format = parts[1] || 'DD/MM/YYYY'
        let date = now

        if (parts[0]) {
            const match = parts[0].match(/^([+-]\d+)_(dias?|mes(es)?|anos?)$/)
            if (match) {
                const amount = parseInt(match[1], 10)
                const unit = match[2].replace(/s$/, '')
                if (unit === 'dia') date.setDate(date.getDate() + amount)
                else if (unit === 'mes') date.setMonth(date.getMonth() + amount)
                else if (unit === 'ano') date.setFullYear(date.getFullYear() + amount)
            }
        }

        return this._formatDate(date, format)
    }

    _processTime(args) {
        const now = new Date()
        if (!args) {
            return now.toLocaleTimeString(this._locale, { hour: '2-digit', minute: '2-digit' })
        }
        const parts = args.split(':').map(s => s.trim())
        const format = parts[1] || 'HH:mm'
        let date = now

        if (parts[0]) {
            const match = parts[0].match(/^([+-]\d+)_(horas?|minutos?)$/)
            if (match) {
                const amount = parseInt(match[1], 10)
                const unit = match[2].replace(/s$/, '')
                if (unit === 'hora') date.setHours(date.getHours() + amount)
                else if (unit === 'minuto') date.setMinutes(date.getMinutes() + amount)
            }
        }

        return this._formatDate(date, format)
    }

    _processDateCalc(inner) {
        const parts = inner.split('|').map(s => s.trim())
        if (parts.length < 3) return inner

        const inputDateStr = parts[0]
        const modifier = parts[1]
        const unit = parts[2].toLowerCase()

        const dateMatch = inputDateStr.match(/(\d{2})\/(\d{2})\/(\d{4})/)
        if (!dateMatch) return inner

        const date = new Date(parseInt(dateMatch[3], 10), parseInt(dateMatch[2], 10) - 1, parseInt(dateMatch[1], 10))
        const amount = parseInt(modifier, 10)

        if (unit.startsWith('dia')) date.setDate(date.getDate() + amount)
        else if (unit.startsWith('mes')) date.setMonth(date.getMonth() + amount)
        else if (unit.startsWith('ano')) date.setFullYear(date.getFullYear() + amount)

        return this._formatDate(date, 'DD/MM/YYYY')
    }

    _formatDate(date, format) {
        const pad = (n) => String(n).padStart(2, '0')
        const d = date.getDate()
        const m = date.getMonth() + 1
        const y = date.getFullYear()
        const h = date.getHours()
        const min = date.getMinutes()
        const s = date.getSeconds()

        return format
            .replace(/DD/g, pad(d))
            .replace(/MM/g, pad(m))
            .replace(/YYYY/g, y)
            .replace(/YY/g, String(y).slice(-2))
            .replace(/HH/g, pad(h))
            .replace(/mm/g, pad(min))
            .replace(/ss/g, pad(s))
    }
}

if (typeof window !== 'undefined') {
    window.DateVariablePlugin = DateVariablePlugin
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = DateVariablePlugin
}
