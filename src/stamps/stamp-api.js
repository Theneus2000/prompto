/**
 * 🏢 Stamp API — Consulta CNPJ via BrasilAPI
 * Fallback: retorna null para preenchimento manual
 */
const StampAPI = {
  /**
   * Consulta CNPJ e retorna dados mapeados para carimbo
   * @param {string} cnpj - CNPJ limpo (14 dígitos)
   * @returns {Promise<{cnpj: string, nome: string, endereco: string, bairro: string, cidade: string, uf: string, cep: string} | null>}
   */
  async consultar(cnpj) {
    const clean = (cnpj || '').replace(/\D/g, '');
    if (clean.length !== 14) return null;

    try {
      const res = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${clean}`);
      if (!res.ok) return null;

      const d = await res.json();
      return this._mapear(d, clean);
    } catch (e) {
      console.warn('[StampAPI] Erro na consulta:', e);
      return null;
    }
  },

  /**
   * Mapeia resposta da BrasilAPI para formato do carimbo
   */
  _mapear(d, cnpjClean) {
    const formatCNPJ = (c) =>
      c.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');

    const formatCEP = (c) =>
      c.replace(/(\d{5})(\d{3})/, '$1-$2');

    const logradouro = d.logradouro || '';
    const numero = d.numero || '';
    const complemento = d.complemento || '';
    const enderecoParts = [logradouro, numero, complemento].filter(Boolean);
    const endereco = enderecoParts.join(', ');

    return {
      cnpj: formatCNPJ(cnpjClean),
      nome: d.razao_social || d.nome || '',
      endereco: endereco,
      bairro: d.bairro || '',
      cidade: d.municipio || d.cidade || '',
      uf: d.uf || '',
      cep: d.cep ? formatCEP(d.cep.replace(/\D/g, '')) : ''
    };
  }
};

// Export para uso em context diferentes
if (typeof window !== 'undefined') {
  window.StampAPI = StampAPI;
}
