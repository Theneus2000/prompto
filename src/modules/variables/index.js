/**
 * 🧩 Variable Plugins — Entry Point
 *
 * Registra todos os plugins de variáveis no VariableRegistry.
 * Carregue este script APÓS VariablePlugin.js para ativar todos os plugins.
 *
 * Exemplo:
 *   <script src="src/modules/variables/VariablePlugin.js"></script>
 *   <script src="src/modules/variables/index.js"></script>
 */

(function () {
    // Auto-registrar plugins disponíveis
    const plugins = [
        DateVariablePlugin,
        CalcVariablePlugin,
        TextVariablePlugin,
        DateSlotPlugin
    ]

    const registry = window.VariableRegistry

    plugins.forEach(PluginClass => {
        if (typeof PluginClass === 'function') {
            try {
                const instance = new PluginClass()
                registry.register(instance)
            } catch (e) {
                console.warn(`Plugin "${PluginClass.name}" não pôde ser registrado:`, e)
            }
        }
    })

    console.log(`🔌 ${registry.getAll().length} plugins de variáveis registrados`)
})()

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        DateVariablePlugin: require('./DateVariablePlugin'),
        CalcVariablePlugin: require('./CalcVariablePlugin'),
        TextVariablePlugin: require('./TextVariablePlugin'),
        DateSlotPlugin: require('./DateSlotPlugin'),
        VariablePlugin: require('./VariablePlugin').VariablePlugin,
        VariableRegistry: require('./VariablePlugin').VariableRegistry
    }
}
