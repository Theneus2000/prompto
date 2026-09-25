/**
 * 💾 Stamp Storage — Gerencia histórico de carimbos no chrome.storage.local
 */
const StampStorage = {
  MAX_STAMPS: 100,
  STORAGE_KEY: 'stamps',

  /**
   * Salva um carimbo no histórico
   * @param {Object} stamp - { cnpj, dados, imagemBase64 }
   * @returns {Promise<Object>} stamp com id e criadoEm adicionados
   */
  async salvar(stamp) {
    const registro = {
      id: `stamp_${Date.now()}`,
      modelo: stamp.modelo,
      cnpj: stamp.cnpj,
      dados: stamp.dados,
      imagemBase64: stamp.imagemBase64,
      criadoEm: new Date().toISOString()
    };

    const lista = await this.listar();
    lista.unshift(registro);

    // Limitar a MAX_STAMPS
    if (lista.length > this.MAX_STAMPS) {
      lista.length = this.MAX_STAMPS;
    }

    await chrome.storage.local.set({ [this.STORAGE_KEY]: lista });
    return registro;
  },

  /**
   * Lista todos os carimbos salvos (mais recentes primeiro)
   * @returns {Promise<Array>}
   */
  async listar() {
    const data = await chrome.storage.local.get([this.STORAGE_KEY]);
    return data[this.STORAGE_KEY] || [];
  },

  /**
   * Busca carimbos por CNPJ ou nome
   * @param {string} termo
   * @returns {Promise<Array>}
   */
  async buscar(termo) {
    const lista = await this.listar();
    if (!termo) return lista;

    const t = termo.toLowerCase();
    return lista.filter(s =>
      s.cnpj.includes(t) ||
      (s.dados.nome || '').toLowerCase().includes(t)
    );
  },

  /**
   * Exclui um carimbo por ID
   * @param {string} id
   */
  async excluir(id) {
    const lista = await this.listar();
    const filtrada = lista.filter(s => s.id !== id);
    await chrome.storage.local.set({ [this.STORAGE_KEY]: filtrada });
  },

  /**
   * Limpa todo o histórico
   */
  async limparTudo() {
    await chrome.storage.local.set({ [this.STORAGE_KEY]: [] });
  }
};

if (typeof window !== 'undefined') {
  window.StampStorage = StampStorage;
}
