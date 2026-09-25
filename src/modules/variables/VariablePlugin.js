/**
 * VariablePlugin — Classe base para plugins de variáveis do Prompto.
 *
 * Como criar um plugin:
 * 1. Estenda VariablePlugin
 * 2. Implemente constructor(), getDefinitions(), handles(), process()
 * 3. Registre com VariableRegistry.register(plugin)
 *
 * @version 1.0.0
 */
class VariablePlugin {
    constructor(id, name, version) {
        this.id = id
        this.name = name
        this.version = version
    }

    /**
     * Retorna definições de variáveis para autocomplete/sugestões.
     * @returns {Array<{text: string, description: string, category: string}>}
     */
    getDefinitions() {
        return []
    }

    /**
     * Processa um template substituindo variáveis por valores.
     * @param {string} template - Texto com variáveis a processar
     * @param {Object} context - Contexto adicional
     * @param {Function} resolve - Para resolver variáveis aninhadas
     * @returns {string} Template processado
     */
    process(template, context = {}, resolve) {
        return template
    }

    /**
     * Verifica se este plugin lida com uma variável específica.
     * @param {string} variableName - Nome da variável (sem {{ }})
     * @returns {boolean}
     */
    handles(variableName) {
        return false
    }
}

/**
 * VariableRegistry — Registro central de plugins de variáveis.
 * Singleton exposto como window.VariableRegistry.
 */
class VariableRegistry {
    constructor() {
        this._plugins = new Map()
    }

    register(plugin) {
        if (!(plugin instanceof VariablePlugin)) {
            throw new Error(`Plugin "${plugin.id}" deve estender VariablePlugin`)
        }
        this._plugins.set(plugin.id, plugin)
        console.log(`📦 Plugin "${plugin.name}" (${plugin.id} v${plugin.version}) registrado`)
    }

    getAll() {
        return Array.from(this._plugins.values())
    }

    findHandler(variableName) {
        for (const plugin of this._plugins.values()) {
            if (plugin.handles(variableName)) return plugin
        }
        return null
    }

    processAll(template, context = {}) {
        let result = template
        for (const plugin of this._plugins.values()) {
            result = plugin.process(result, context)
        }
        return result
    }

    getAllDefinitions() {
        const defs = []
        for (const plugin of this._plugins.values()) {
            defs.push(...plugin.getDefinitions())
        }
        return defs
    }
}

// Expor globalmente
if (typeof window !== 'undefined') {
    window.VariablePlugin = VariablePlugin
    window.VariableRegistry = window.VariableRegistry || new VariableRegistry()
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { VariablePlugin, VariableRegistry }
}
