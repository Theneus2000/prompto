/**
 * 🎨 Catálogo de Ícones SVG — Proicons (profissionais)
 * SVGs mono-color para uso em canvas e picker
 */
const IconCatalog = {
  medico: {
    label: 'Médico',
    svg: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M7 4V8C7 10.7614 9.23858 13 12 13C14.7614 13 17 10.7614 17 8V4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 13V17C12 18.6569 13.3431 20 15 20H17" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="18" cy="20" r="2" fill="currentColor" opacity="0.4" stroke="currentColor" stroke-width="2"/><circle cx="7" cy="4" r="1" fill="currentColor"/><circle cx="17" cy="4" r="1" fill="currentColor"/><path d="M12 4V8M10 6H14" stroke="currentColor" stroke-width="2" stroke-linecap="round" opacity="0.4"/></svg>`
  },
  advogado: {
    label: 'Advogado',
    svg: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 3V19M8 21H16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M5 7H19" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M5 7L2 13C2 14.5 3.3 15 5 15C6.7 15 8 14.5 8 13L5 7Z" fill="currentColor" opacity="0.4" stroke="currentColor" stroke-width="2"/><path d="M19 7L16 13C16 14.5 17.3 15 19 15C20.7 15 22 14.5 22 13L19 7Z" fill="currentColor" opacity="0.4" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="4" r="1.5" fill="currentColor"/></svg>`
  },
  dentista: {
    label: 'Dentista',
    svg: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 3C8.5 3 6 5.5 6 9C6 13 7.5 15.5 8.5 18.5C9.2 20.6 10.1 21 11.2 21C12 21 12 19 12 17C12 19 12 21 12.8 21C13.9 21 14.8 20.6 15.5 18.5C16.5 15.5 18 13 18 9C18 5.5 15.5 3 12 3Z" fill="currentColor" opacity="0.4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M18 4L19 2L20 4L22 5L20 6L19 8L18 6L16 5L18 4Z" fill="currentColor"/></svg>`
  },
  farmaceutico: {
    label: 'Farmacêutico',
    svg: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="8" y="2" width="8" height="5" rx="1" stroke="currentColor" stroke-width="2" fill="currentColor" opacity="0.4"/><rect x="6" y="7" width="12" height="15" rx="2" stroke="currentColor" stroke-width="2" fill="currentColor" opacity="0.4"/><path d="M10 11H14M12 9V13" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`
  },
  veterinario: {
    label: 'Veterinário',
    svg: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 11.5C9.5 11.5 7.5 13.5 7.5 16C7.5 18.5 9 20.5 12 20.5C15 20.5 16.5 18.5 16.5 16C16.5 13.5 14.5 11.5 12 11.5Z" fill="currentColor" opacity="0.4" stroke="currentColor" stroke-width="2"/><ellipse cx="6.5" cy="10" rx="1.5" ry="2.2" fill="currentColor"/><ellipse cx="10" cy="6.5" rx="1.5" ry="2.2" fill="currentColor"/><ellipse cx="14" cy="6.5" rx="1.5" ry="2.2" fill="currentColor"/><ellipse cx="17.5" cy="10" rx="1.5" ry="2.2" fill="currentColor"/><path d="M12 14.5V17.5M10.5 16H13.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`
  },
  nutricionista: {
    label: 'Nutricionista',
    svg: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 7C10.5 5.5 8 5.5 6.5 7C5 8.5 5 12 6.5 15.5C8 19 10 21 12 21C14 21 16 19 17.5 15.5C19 12 19 8.5 17.5 7C16 5.5 13.5 5.5 12 7Z" fill="currentColor" opacity="0.4" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 7V3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M12 4C14 2 17 3 17 3C17 3 16.5 6 13.5 6" fill="currentColor"/></svg>`
  },
  psicologo: {
    label: 'Psicólogo',
    svg: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 3V21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M6 5V10C6 13.3137 8.68629 16 12 16C15.3137 16 18 13.3137 18 10V5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M8 21H16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="11" r="8" stroke="currentColor" stroke-width="2" stroke-dasharray="3 3" fill="none" opacity="0.4"/></svg>`
  },
  engenheiro: {
    label: 'Engenheiro',
    svg: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M4 14C4 9.58172 7.58172 6 12 6C16.4183 6 20 9.58172 20 14V15H4V14Z" fill="currentColor" opacity="0.4" stroke="currentColor" stroke-width="2"/><path d="M2 15H22" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M10 6V10M14 6V10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="18" r="3" fill="currentColor" opacity="0.4" stroke="currentColor" stroke-width="2"/></svg>`
  },
  contador: {
    label: 'Contador',
    svg: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="4" y="3" width="16" height="18" rx="2" stroke="currentColor" stroke-width="2" fill="currentColor" opacity="0.4"/><rect x="7" y="6" width="10" height="3" rx="1" fill="currentColor"/><circle cx="8" cy="12" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="16" cy="12" r="1" fill="currentColor"/><circle cx="8" cy="16" r="1" fill="currentColor"/><circle cx="12" cy="16" r="1" fill="currentColor"/><circle cx="16" cy="16" r="1" fill="currentColor"/></svg>`
  },
  arquiteto: {
    label: 'Arquiteto',
    svg: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 3V6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="6" r="1.5" fill="currentColor"/><path d="M12 6L6 20" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M12 6L18 20" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M8.5 12H15.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" opacity="0.4"/><circle cx="6" cy="20" r="1" fill="currentColor"/><circle cx="18" cy="20" r="1" fill="currentColor"/></svg>`
  },
  professor: {
    label: 'Professor',
    svg: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 3L2 8L12 13L22 8L12 3Z" stroke="currentColor" stroke-width="2" fill="currentColor" opacity="0.4" stroke-linejoin="round"/><path d="M6 10.5V16C6 18 8.5 19.5 12 19.5C15.5 19.5 18 18 18 16V10.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M20 9.5V16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="20" cy="17" r="1" fill="currentColor"/></svg>`
  },
  enfermeiro: {
    label: 'Enfermeiro',
    svg: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 4C9.23858 4 7 6.23858 7 9C7 11.7614 9.23858 14 12 14C14.7614 14 17 11.7614 17 9C17 6.23858 14.7614 4 12 4Z" stroke="currentColor" stroke-width="2" fill="currentColor" opacity="0.4"/><path d="M5 21C5 17.134 8.13401 14 12 14C15.866 14 19 17.134 19 21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M12 7V11M10 9H14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`
  },
  desenvolvedor: {
    label: 'Desenvolvedor',
    svg: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="3" y="4" width="18" height="12" rx="2" stroke="currentColor" stroke-width="2" fill="currentColor" opacity="0.4"/><path d="M2 20H22M9 16V20M15 16V20" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M8 8L6 10L8 12" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M16 8L18 10L16 12" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M13 7L11 13" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`
  },
  designer: {
    label: 'Designer',
    svg: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 3C7.02944 3 3 7.02944 3 12C3 16.9706 7.02944 21 12 21C13.5 21 14.5 19.8 14.5 18.5C14.5 17.8 14.2 17.2 13.8 16.7C13.4 16.2 13.2 15.6 13.2 15C13.2 13.8 14.2 12.8 15.4 12.8H17C19.2 12.8 21 11 21 8.8C21 5.6 17 3 12 3Z" stroke="currentColor" stroke-width="2" fill="currentColor" opacity="0.4"/><circle cx="7.5" cy="9.5" r="1.5" fill="currentColor"/><circle cx="12" cy="7.5" r="1.5" fill="currentColor"/><circle cx="16.5" cy="9.5" r="1.5" fill="currentColor"/><circle cx="8.5" cy="14.5" r="1.5" fill="currentColor"/></svg>`
  },
  fotografo: {
    label: 'Fotógrafo',
    svg: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="3" y="6" width="18" height="14" rx="3" stroke="currentColor" stroke-width="2" fill="currentColor" opacity="0.4"/><path d="M8 6L9 3H15L16 6" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="12" cy="13" r="4" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="12" cy="13" r="2" fill="currentColor"/></svg>`
  },
  chef: {
    label: 'Chef',
    svg: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M6 14H18V18H6V14Z" stroke="currentColor" stroke-width="2" fill="currentColor"/><path d="M6 14C4 14 3 12 3 10C3 7.5 5 6.5 7 7C8 5 10 4 12 4C14.5 4 16.5 5.5 17 7C19 6.5 21 8 21 10C21 12 20 14 18 14" stroke="currentColor" stroke-width="2" fill="currentColor" opacity="0.4" stroke-linejoin="round"/><path d="M6 20H18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`
  },
  corretor: {
    label: 'Corretor',
    svg: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M3 10.5L12 3L21 10.5V19.5C21 20.1 20.5 20.5 20 20.5H4C3.4 20.5 3 20.1 3 19.5V10.5Z" stroke="currentColor" stroke-width="2" fill="currentColor" opacity="0.4" stroke-linejoin="round"/><rect x="9" y="13" width="6" height="7.5" rx="1" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="12" cy="16" r="1" fill="currentColor"/></svg>`
  },
  dados: {
    label: 'Analista de Dados',
    svg: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="3" y="3" width="18" height="18" rx="3" stroke="currentColor" stroke-width="2" fill="none"/><rect x="6" y="12" width="2.5" height="5" rx="0.5" fill="currentColor" opacity="0.4" stroke="currentColor" stroke-width="1"/><rect x="10.7" y="9" width="2.5" height="8" rx="0.5" fill="currentColor" opacity="0.4" stroke="currentColor" stroke-width="1"/><rect x="15.5" y="6" width="2.5" height="11" rx="0.5" fill="currentColor"/><path d="M6 10L10 7L17 4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`
  }
};

if (typeof window !== 'undefined') {
  window.IconCatalog = IconCatalog;
}
