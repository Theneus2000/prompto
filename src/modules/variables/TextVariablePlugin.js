/**
 * TextVariablePlugin — Plugin de variáveis de transformação de texto.
 *
 * Manipula:
 *  - {{uppercase:texto}} → TEXTO
 *  - {{lowercase:TEXTO}} → texto
 *  - {{capitalize:texto}} → Texto
 *  - {{trim: texto }} → texto
 *  - {{repeat:texto|3}} → textotextotexto
 *  - {{replace:Hello|Hello|Oi}} → Oi
 */
const _VariablePlugin4 = (typeof VariablePlugin !== 'undefined' ? VariablePlugin : require('./VariablePlugin').VariablePlugin)
class TextVariablePlugin extends _VariablePlugin4 {
    constructor() {
        super('text', 'Transformação de Texto', '1.0.0')
    }

    getDefinitions() {
        return [
            { text: '{{uppercase:texto}}', description: 'Converte para MAIÚSCULAS', category: 'Texto' },
            { text: '{{lowercase:TEXTO}}', description: 'Converte para minúsculas', category: 'Texto' },
            { text: '{{capitalize:texto}}', description: 'Primeira letra maiúscula', category: 'Texto' },
            { text: '{{trim: texto }}', description: 'Remove espaços extras', category: 'Texto' },
            { text: '{{repeat:texto|3}}', description: 'Repete texto N vezes', category: 'Texto' },
            { text: '{{replace:Hello|Hello|Oi}}', description: 'Substitui texto', category: 'Texto' }
        ]
    }

    handles(variableName) {
        return ['uppercase', 'lowercase', 'capitalize', 'trim', 'repeat', 'replace'].includes(variableName)
    }

    process(template, context = {}, resolve) {
        return template
            .replace(/\{\{uppercase:([^}]+)\}\}/g, (_, t) => t.toUpperCase())
            .replace(/\{\{lowercase:([^}]+)\}\}/g, (_, t) => t.toLowerCase())
            .replace(/\{\{capitalize:([^}]+)\}\}/g, (_, t) => t.charAt(0).toUpperCase() + t.slice(1).toLowerCase())
            .replace(/\{\{trim:([^}]+)\}\}/g, (_, t) => t.trim())
            .replace(/\{\{repeat:([^|]+)\|(\d+)\}\}/g, (_, text, count) => text.repeat(parseInt(count, 10)))
            .replace(/\{\{replace:([^|]+)\|([^|]+)\|([^}]+)\}\}/g, (_, text, search, replace) =>
                text.split(search).join(replace))
    }
}

if (typeof window !== 'undefined') {
    window.TextVariablePlugin = TextVariablePlugin
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = TextVariablePlugin
}
