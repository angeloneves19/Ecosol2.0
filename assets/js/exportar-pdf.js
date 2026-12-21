// =============================================================================
// Gera o PDF "Meus dados" (LGPD, art. 18) direto no navegador.
// Nada é enviado para outro lugar: a biblioteca jsPDF (licença MIT) fica no
// próprio site, em assets/vendor/, e só é carregada quando a pessoa clica no botão.
// =============================================================================
import { LEGAL } from './dados-legais.js'

const SITUACAO_EMP = { 1: 'Pendente de aprovação', 2: 'Ativo', 3: 'Pausado', 4: 'Suspenso', 5: 'Recusado', 6: 'Excluído' }
const SITUACAO_ITEM = { 1: 'Pendente de aprovação', 2: 'Disponível', 3: 'Indisponível', 4: 'Suspenso', 5: 'Recusado', 6: 'Descontinuado' }

const VERDE = [23, 104, 73]
const TEXTO = [30, 38, 34]
const CINZA = [95, 107, 101]
const LINHA = [218, 225, 221]

// ── Biblioteca ───────────────────────────────────────────────────────────────
let promessaLib = null
function carregarJsPdf() {
  if (window.jspdf?.jsPDF) return Promise.resolve(window.jspdf.jsPDF)
  if (promessaLib) return promessaLib
  promessaLib = new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = new URL('../vendor/jspdf.umd.min.js', import.meta.url).href
    s.onload = () => (window.jspdf?.jsPDF ? resolve(window.jspdf.jsPDF) : reject(new Error('Biblioteca de PDF não carregou.')))
    s.onerror = () => { promessaLib = null; reject(new Error('Não foi possível carregar o gerador de PDF.')) }
    document.head.append(s)
  })
  return promessaLib
}

// ── Texto ────────────────────────────────────────────────────────────────────
// A fonte padrão do PDF cobre o português (acentos e cedilha). Aspas e travessões
// "bonitos" e emojis não: troca os parecidos e tira o resto.
function limpar(v) {
  return String(v ?? '')
    .replace(/[\u2018\u2019\u201A]/g, "'").replace(/[\u201C\u201D\u201E]/g, '"')
    .replace(/[\u2013\u2014\u2212]/g, '-').replace(/\u2022/g, '-').replace(/\u2026/g, '...')
    .replace(/[\u00A0\u2007\u202F]/g, ' ').replace(/\t/g, ' ')
    .replace(/[^\n\x20-\x7E\u00A1-\u00FF]/g, '')
    .replace(/[ ]+\n/g, '\n').replace(/ {2,}/g, ' ').trim()
}

const soDigitos = v => String(v ?? '').replace(/\D/g, '')
function fmtDoc(cpf, cnpj) {
  const c = soDigitos(cpf), j = soDigitos(cnpj)
  if (c.length === 11) return { rotulo: 'CPF', valor: c.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4'), vis: 'cpf_visivel' }
  if (j.length === 14) return { rotulo: 'CNPJ', valor: j.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5'), vis: 'cnpj_visivel' }
  const bruto = String(cpf || cnpj || '').trim()
  return bruto ? { rotulo: 'CPF ou CNPJ', valor: bruto, vis: cpf ? 'cpf_visivel' : 'cnpj_visivel' } : null
}
const fmtCep = v => { const d = soDigitos(v); return d.length === 8 ? d.replace(/(\d{5})(\d{3})/, '$1-$2') : String(v ?? '').trim() }
const fmtData = v => {
  if (!v) return ''
  const d = new Date(v)
  return isNaN(d) ? String(v) : d.toLocaleDateString('pt-BR') + ' às ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}
const fmtPreco = v => (v === null || v === undefined || v === '') ? '' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

// ── Geração ──────────────────────────────────────────────────────────────────
// pacote = o mesmo objeto do arquivo JSON; extras = nomes para trocar códigos por texto
export async function baixarPdfMeusDados(pacote, extras = {}) {
  const JsPDF = await carregarJsPdf()
  const doc = new JsPDF({ unit: 'mm', format: 'a4', compress: true })
  const L = 18, R = 192, LARG = R - L, TOPO = 20, BASE = 278
  const emissao = new Date()
  let y = TOPO

  const cor = c => doc.setTextColor(c[0], c[1], c[2])
  const fonte = (estilo, tam) => { doc.setFont('helvetica', estilo); doc.setFontSize(tam) }
  const garantir = h => { if (y + h > BASE) { doc.addPage(); y = TOPO } }

  function secao(texto) {
    garantir(16)
    y += 5
    fonte('bold', 13); cor(VERDE)
    doc.text(limpar(texto), L, y)
    doc.setDrawColor(...VERDE); doc.setLineWidth(0.5); doc.line(L, y + 2, R, y + 2)
    y += 8
  }
  function subtitulo(texto) {
    garantir(14)
    y += 3
    doc.setFillColor(238, 244, 240); doc.rect(L, y - 4.5, LARG, 7, 'F')
    fonte('bold', 10.5); cor(TEXTO)
    let t = limpar(texto)
    while (t.length > 3 && doc.getTextWidth(t) > LARG - 4) t = t.slice(0, -2)
    doc.text(t === limpar(texto) ? t : t.trimEnd() + '...', L + 2, y)
    y += 6
  }
  function paragrafo(texto, tam = 9.5, c = CINZA) {
    fonte('normal', tam); cor(c)
    const linhas = doc.splitTextToSize(limpar(texto), LARG)
    for (const l of linhas) { garantir(5); doc.text(l, L, y); y += 4.7 }
    y += 1.5
  }
  // Uma linha "rótulo | valor | visibilidade"
  function linha(rotulo, valor, vis) {
    const txt = limpar(valor)
    if (!txt) return
    fonte('normal', 9.5)
    const linhas = doc.splitTextToSize(txt, 88)
    const h = Math.max(linhas.length * 4.0, 4.0) + 3
    garantir(h)
    fonte('bold', 9); cor(CINZA)
    doc.text(limpar(rotulo), L + 1, y)
    fonte('normal', 9.5); cor(TEXTO)
    doc.text(linhas, L + 52, y)
    if (vis !== undefined && vis !== null) {
      fonte('normal', 8.5)
      if (vis) { cor(VERDE); doc.text('Visível no site', R, y, { align: 'right' }) }
      else { cor(CINZA); doc.text('Só interno', R, y, { align: 'right' }) }
    }
    y += h - 1
    doc.setDrawColor(...LINHA); doc.setLineWidth(0.2); doc.line(L, y, R, y)
    y += 3.6
  }

  // ── Cabeçalho ──
  doc.setFillColor(...VERDE); doc.rect(0, 0, 210, 34, 'F')
  fonte('bold', 20); doc.setTextColor(255, 255, 255)
  doc.text(limpar(LEGAL.nomeSite || 'Rede Solidária Viamão'), L, 16)
  fonte('normal', 11.5)
  doc.text('Cópia dos teus dados pessoais', L, 24)
  fonte('normal', 9)
  doc.text('Gerado em ' + emissao.toLocaleDateString('pt-BR') + ' às ' + emissao.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }), L, 30)
  y = 44

  paragrafo('Este documento reúne os dados que a plataforma guarda sobre a tua conta, o teu empreendimento e os teus itens, como previsto no art. 18 da Lei Geral de Proteção de Dados (LGPD). Ele foi montado agora, no teu navegador, e não foi enviado para nenhum outro lugar. Campos em branco no cadastro não aparecem aqui. Tua senha também não aparece: ela fica criptografada no serviço de login e nem a equipe consegue lê-la.', 9.5, TEXTO)

  // ── Conta ──
  const u = pacote.usuario || {}
  secao('1. Tua conta')
  linha('Nome', u.nome)
  linha('E-mail de acesso', u.email)
  if (u.aceite_termos_em) linha('Termos aceitos em', fmtData(u.aceite_termos_em) + (u.aceite_versao ? '  (versão ' + u.aceite_versao + ')' : ''))

  // ── Empreendimento ──
  const e = pacote.empreendimento
  if (e) {
    secao('2. Teu empreendimento')
    linha('Nome', e.nome)
    linha('Categoria', extras.categoria || e.categoria_de_empreendimento?.nome)
    linha('Situação do cadastro', SITUACAO_EMP[e.id_situacao] || '')
    linha('Motivo informado pela administração', e.motivo_situacao)
    linha('Descrição', e.descricao)
    linha('Nome fantasia', e.nome_fantasia, e.nome_fantasia_visivel)
    linha('Razão social', e.razao_social, e.razao_social_visivel)
    const doc_ = fmtDoc(e.cpf, e.cnpj)
    if (doc_) linha(doc_.rotulo, doc_.valor, e[doc_.vis])
    linha('E-mail de contato', e.email, e.email_visivel)
    for (const n of [1, 2, 3]) linha('Telefone ' + n, e['telefone' + n], e['telefone' + n + '_visivel'])
    for (const n of [1, 2, 3]) linha('WhatsApp ' + n, e['whatsapp' + n], e['whatsapp' + n + '_visivel'])
    linha('Site', e.site, e.site_visivel)
    linha('Facebook', e.facebook, e.facebook_visivel)
    linha('Instagram', e.instagram, e.instagram_visivel)
    if (e.foto_url) linha('Foto de capa', 'Enviada (está guardada no site)')
    linha('Cadastrado em', fmtData(e.criado_em))
  } else {
    secao('2. Teu empreendimento')
    paragrafo('Nenhum empreendimento está ligado à tua conta.')
  }

  // ── Endereços ──
  const ends = pacote.enderecos || []
  if (ends.length) {
    secao('3. Endereços')
    ends.forEach((a, i) => {
      garantir(45)
      subtitulo('Endereço ' + (i + 1))
      const rua = [a.rua, a.numero, a.complemento].map(x => String(x ?? '').trim()).filter(Boolean).join(', ')
      linha('Logradouro', rua, a.visivel)
      linha('Bairro', a.bairro, a.visivel)
      linha('Cidade / UF', [String(a.cidade ?? '').trim(), String(a.uf ?? '').trim().toUpperCase()].filter(Boolean).join(' / '), a.visivel)
      linha('CEP', fmtCep(a.cep), a.visivel)
      if (a.latitude !== null && a.latitude !== undefined && a.longitude !== null && a.longitude !== undefined) {
        linha('Coordenadas', a.latitude + ', ' + a.longitude, a.coordenadas_visivel)
      }
    })
  }

  // ── Itens ──
  const itens = pacote.itens || []
  secao((ends.length ? '4' : '3') + '. Itens cadastrados (' + itens.length + ')')
  if (!itens.length) paragrafo('Nenhum item cadastrado.')
  itens.forEach((it, i) => {
    garantir(45) // mantém o título do item junto com as primeiras linhas
    subtitulo('Item ' + (i + 1) + ': ' + (it.nome || 'sem nome'))
    linha('Situação', SITUACAO_ITEM[it.id_situacao] || '')
    const ids = new Set([it.id_tipo, ...((extras.tiposDoItem || {})[it.id] || [])].filter(Boolean))
    linha('Tipo', [...ids].map(id => (extras.tipos || {})[id]).filter(Boolean).join(', '))
    linha('Descrição', it.descricao)
    linha('Preço', fmtPreco(it.preco_atual), it.preco_atual_visivel)
    if (it.estoque !== null && it.estoque !== undefined && it.estoque !== '') {
      linha('Estoque', it.estoque + (it.unidade ? ' ' + it.unidade : ''), it.estoque_visivel)
    }
    const nFotos = (pacote.fotos_dos_itens || []).filter(f => f.id_item === it.id).length + (it.foto_url ? 1 : 0)
    if (nFotos) linha('Fotos', nFotos + (nFotos === 1 ? ' foto' : ' fotos'))
    linha('Cadastrado em', fmtData(it.criado_em))
  })

  // ── Direitos ──
  secao('Como corrigir ou apagar')
  paragrafo('Para corrigir qualquer dado, entre em Meu perfil e edite. Para apagar a conta e todos os dados que estão ligados a ela, use a Zona de risco, no final da mesma página. Mais detalhes na Política de Privacidade do site.', 9.5, TEXTO)
  if (LEGAL.emailContato) paragrafo('Dúvidas sobre os teus dados: ' + LEGAL.emailContato, 9.5, TEXTO)
  if (LEGAL.encarregadoEmail) paragrafo('Encarregado de proteção de dados: ' + [LEGAL.encarregadoNome, LEGAL.encarregadoEmail].filter(Boolean).join(', '), 9.5, TEXTO)

  // ── Rodapé em todas as páginas ──
  const total = doc.getNumberOfPages()
  for (let p = 1; p <= total; p++) {
    doc.setPage(p)
    doc.setDrawColor(...LINHA); doc.setLineWidth(0.2); doc.line(L, 285, R, 285)
    fonte('normal', 8); cor(CINZA)
    doc.text(limpar((LEGAL.nomeSite || 'Rede Solidária Viamão') + ' | Cópia dos dados pessoais'), L, 290)
    doc.text('Página ' + p + ' de ' + total, R, 290, { align: 'right' })
  }

  doc.setProperties({ title: 'Meus dados | ' + (LEGAL.nomeSite || 'Rede Solidária Viamão'), author: LEGAL.nomeSite || 'Rede Solidária Viamão', subject: 'Cópia dos dados pessoais (LGPD, art. 18)' })

  const blob = doc.output('blob')
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'meus-dados-rede-solidaria-viamao.pdf'
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}
