// Funções de segurança compartilhadas pelas telas.
//
// Por que existe: tudo que vem do banco (nome de empreendimento, nome de item,
// e-mail, endereço...) foi digitado por um usuário. Se esse texto entrar em
// innerHTML sem tratamento, alguém pode cadastrar um nome com <script> ou
// <img onerror=...> e executar código no navegador de quem abrir a página
// (inclusive de um administrador). Sempre use escapar() ao montar HTML.

const MAPA = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

// Escapa texto para uso seguro em HTML, inclusive dentro de atributos ("...").
export function escapar(valor) {
  return String(valor ?? '').replace(/[&<>"']/g, (c) => MAPA[c])
}

// Aceita apenas URLs http(s); qualquer outra coisa (javascript:, data:) vira ''.
export function urlSegura(url) {
  try {
    const u = new URL(String(url ?? ''), window.location.href)
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : ''
  } catch {
    return ''
  }
}
