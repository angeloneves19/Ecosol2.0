// =============================================================================
// DADOS LEGAIS DO SITE: preencha ANTES de publicar.
// =============================================================================
// Estes são os dados de quem responde legalmente pelo site (o "controlador" da
// LGPD). Eles aparecem na Política de Privacidade, nos Termos de Uso, na página de
// Cookies e nos botões "Entrar em contato". Enquanto algum campo estiver vazio,
// as páginas legais mostram um aviso amarelo de "faltam dados" e o botão de
// contato fica oculto: assim ninguém publica o site com informação inventada.
//
// NÃO invente valores. Peça à direção/ao setor jurídico do IFRS Campus Viamão
// (ou ao responsável legal do Projeto Trama) os dados oficiais.
// =============================================================================
export const LEGAL = {
  // Versão dos textos. Mude quando alterar a política ou os termos (o cadastro
  // grava a versão que a pessoa aceitou).
  versao: '1.0',
  atualizadoEm: '21 de dezembro de 2026',

  // Quem opera e responde pelo site
  nomeSite: 'Rede Solidária Viamão',
  projeto: 'Projeto Trama',
  instituicao: 'Instituto Federal de Educação, Ciência e Tecnologia do Rio Grande do Sul (IFRS), Campus Viamão',

  // PREENCHER (deixe '' se ainda não souber; não coloque valor de teste)
  cnpj: '10.637.926/0017-03',   // IFRS Campus Viamão (informado pelo responsável; consta em editais do campus)
  endereco: 'Avenida Senador Salgado Filho, 7000, bairro São Lucas, Viamão/RS, CEP 94440-000', // CONFIRMAR com a direção do campus
  telefone: '(51) 3320-7100',                   // central do IFRS Campus Viamão (informado pelo responsável)
  emailContato: 'central@viamao.ifrs.edu.br',   // central do campus (informado pelo responsável)
  encarregadoNome: 'IFRS Campus Viamão',        // CONFIRMAR: se o campus tiver encarregado de dados (DPO) próprio, troque pelo nome/setor dele
  encarregadoEmail: 'central@viamao.ifrs.edu.br', // CONFIRMAR: idem; hoje usa o e-mail da central, o único informado
  foro: '',               // comarca do foro, ex.: Viamão/RS (confirmar com o jurídico)
  hospedagemSite: 'Netlify',  // TROQUE se publicar em outro lugar (Cloudflare Pages, Vercel, GitHub Pages...)
  regiaoBanco: ''         // região do projeto Supabase, ex.: São Paulo (sa-east-1)
}

const ROTULOS = {
  cnpj: 'CNPJ', endereco: 'endereço', telefone: 'telefone', emailContato: 'e-mail de contato',
  encarregadoNome: 'nome do encarregado de dados', encarregadoEmail: 'e-mail do encarregado',
  foro: 'foro', hospedagemSite: 'hospedagem do site', regiaoBanco: 'região do banco de dados'
}

export function camposFaltando() {
  return Object.keys(ROTULOS).filter(k => !String(LEGAL[k] || '').trim())
}

function preencher() {
  // Texto: <span data-legal="cnpj"></span>
  document.querySelectorAll('[data-legal]').forEach(el => {
    const k = el.getAttribute('data-legal')
    const v = String(LEGAL[k] ?? '').trim()
    if (v) { el.textContent = v; return }
    el.textContent = '[a preencher: ' + (ROTULOS[k] || k) + ']'
    el.classList.add('legal-pendente')
  })
  // Link de e-mail: <a data-legal-mailto="emailContato">. Sem e-mail, o link some.
  document.querySelectorAll('[data-legal-mailto]').forEach(el => {
    const v = String(LEGAL[el.getAttribute('data-legal-mailto')] || '').trim()
    if (v) { el.href = 'mailto:' + v; if (el.hasAttribute('data-legal-texto')) el.textContent = v }
    else el.style.display = 'none'
  })
  // Quando o link some, mostra a explicação alternativa
  const semEmail = !String(LEGAL.emailContato || '').trim()
  document.querySelectorAll('[data-legal-sem-contato]').forEach(el => { el.hidden = !semEmail })
  // Aviso para a administração
  const falta = camposFaltando()
  const aviso = document.getElementById('legal-aviso')
  if (aviso && falta.length) {
    aviso.hidden = false
    aviso.textContent = 'Atenção, administração do site: este texto ainda não pode ser publicado. Preencha em assets/js/dados-legais.js: ' + falta.map(k => ROTULOS[k]).join(', ') + '.'
  }
  document.querySelectorAll('[data-legal-versao]').forEach(el => { el.textContent = LEGAL.versao })
  document.querySelectorAll('[data-legal-data]').forEach(el => { el.textContent = LEGAL.atualizadoEm })
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', preencher)
else preencher()
