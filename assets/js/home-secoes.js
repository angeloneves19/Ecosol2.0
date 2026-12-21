// Home: abas "Todos | Produtos | Serviços | Empreendimentos" e filtro por TIPO de item
// (os tipos vêm do banco, configurados pelo administrador: alimento, bebida, roupa...).
import { supabase } from './supabase.js'
import { escapar, urlSegura, mensagemErro } from './util.js'

const norm = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

const abaItens   = document.getElementById('aba-itens')
const abaProd    = document.getElementById('aba-produtos')
const abaServ    = document.getElementById('aba-servicos')
const abaEmps    = document.getElementById('aba-emps')
const gradeItens = document.getElementById('grade')
const gradeEmps  = document.getElementById('grade-emps')
const boxTipos   = document.getElementById('filtro-tipos')
const titulo     = document.querySelector('#secao-resultados h2')
const verTodos   = document.querySelector('#secao-resultados .secao-header .card-link')
const contador   = document.querySelector('[role="status"]')

const TITULOS = {
  itens:   'Produtos e serviços feitos por nossa gente',
  produto: 'Produtos feitos por nossa gente',
  servico: 'Serviços oferecidos por nossa gente',
  emps:    'Empreendimentos da nossa rede'
}

// Natureza escolhida na URL: '' (todos), 'produto' ou 'servico'
function naturezaDaUrl() {
  const n = norm(new URLSearchParams(location.search).get('natureza'))
  return n.startsWith('serv') ? 'servico' : n.startsWith('prod') ? 'produto' : ''
}

// Deixa as abas (e o título) iguais ao que a URL e a aba aberta dizem.
// Só a aba ativa entra na ordem do Tab; as setas ← → trocam de aba.
function sincronizarAbas() {
  const emps = abaAtual === 'emps'
  const nat = naturezaDaUrl()
  const abas = [[abaItens, ''], [abaProd, 'produto'], [abaServ, 'servico']]
  for (const [el, valor] of abas) {
    if (!el) continue
    const on = !emps && nat === valor
    el.classList.toggle('ativa', on)
    el.setAttribute('aria-selected', String(on))
    el.tabIndex = on ? 0 : -1
  }
  if (abaEmps) {
    abaEmps.classList.toggle('ativa', emps)
    abaEmps.setAttribute('aria-selected', String(emps))
    abaEmps.tabIndex = emps ? 0 : -1
  }
  if (titulo) titulo.textContent = emps ? TITULOS.emps : (TITULOS[nat] || TITULOS.itens)
}
let abaAtual = 'itens'
let empsCarregados = false
let textoContadorItens = ''

// ── Abas ────────────────────────────────────────────────────────────────────
function mostrarAba(qual, rolar = false) {
  abaAtual = qual
  const emps = qual === 'emps'
  sincronizarAbas()
  if (gradeItens) gradeItens.hidden = emps
  if (gradeEmps)  gradeEmps.hidden  = !emps
  if (boxTipos)   boxTipos.hidden   = emps || !boxTipos.innerHTML.trim()
  if (verTodos)   verTodos.style.display = emps ? 'none' : ''
  document.getElementById('btn-ver-mais')?.toggleAttribute('hidden', emps)

  if (contador) {
    if (emps) { textoContadorItens = contador.textContent; contador.textContent = '' }
    else if (textoContadorItens) contador.textContent = textoContadorItens
  }
  // Destaque no menu do topo: Produtos ou Empreendimentos, conforme a aba aberta
  const navProd = document.getElementById('nav-produtos')
  const navEmp  = document.getElementById('nav-empreendimentos')
  if (emps) { navProd?.removeAttribute('aria-current'); navEmp?.setAttribute('aria-current', 'page') }
  else      { navEmp?.removeAttribute('aria-current'); navProd?.setAttribute('aria-current', 'page') }
  if (emps && !empsCarregados) carregarEmpreendimentos()
  if (rolar) document.getElementById('secao-resultados')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

// Todos / Produtos / Serviços: mudam a natureza na URL e a busca filtra sem recarregar a página
function escolherNatureza(nat) {
  const p = new URLSearchParams(location.search)
  p.delete('tipoProduto'); p.delete('tipoServico')
  if (nat) p.set('natureza', nat); else p.delete('natureza')
  history.pushState(null, '', location.pathname + (p.toString() ? '?' + p : ''))
  mostrarAba('itens')
  renderTipos()
  window.dispatchEvent(new CustomEvent('filtros:change'))
}
abaItens?.addEventListener('click', () => escolherNatureza(''))
abaProd?.addEventListener('click',  () => escolherNatureza('produto'))
abaServ?.addEventListener('click',  () => escolherNatureza('servico'))
abaEmps?.addEventListener('click',  () => mostrarAba('emps'))

// Teclado: ← → Home End percorrem as abas, como em qualquer lista de abas
const ABAS = [abaItens, abaProd, abaServ, abaEmps].filter(Boolean)
ABAS.forEach(el => el.addEventListener('keydown', e => {
  const i = ABAS.indexOf(el)
  let alvo = null
  if (e.key === 'ArrowRight') alvo = ABAS[(i + 1) % ABAS.length]
  else if (e.key === 'ArrowLeft') alvo = ABAS[(i - 1 + ABAS.length) % ABAS.length]
  else if (e.key === 'Home') alvo = ABAS[0]
  else if (e.key === 'End') alvo = ABAS[ABAS.length - 1]
  if (!alvo) return
  e.preventDefault()
  alvo.focus()
  alvo.click()
}))

// Links "Produtos" e "Empreendimentos" do menu (topo e celular): abrem a aba certa e descem até ela
document.querySelectorAll('a[href$="#empreendimentos"], a[href$="#produtos"]').forEach(a => {
  a.addEventListener('click', e => {
    e.preventDefault()
    const qual = a.getAttribute('href').endsWith('#empreendimentos') ? 'emps' : 'itens'
    document.getElementById('menu-overlay')?.classList.remove('aberto')
    document.body.style.overflow = ''
    history.replaceState(null, '', location.pathname + location.search + (qual === 'emps' ? '#empreendimentos' : '#produtos'))
    if (qual === 'emps') mostrarAba('emps', true)
    else { escolherNatureza('produto'); document.getElementById('secao-resultados')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
  })
})
window.addEventListener('hashchange', () => {
  if (location.hash === '#empreendimentos') mostrarAba('emps', true)
  else if (location.hash === '#produtos') mostrarAba('itens', true)
})

// ── Lista de empreendimentos (clicáveis) ────────────────────────────────────
const texturas = ['textura1', 'textura2', 'textura3', 'textura4', 'textura0']
const cores    = ['#2E7D5B', '#8A3F7C', '#1F6F8B', '#B0771A', '#27337A']

async function carregarEmpreendimentos() {
  gradeEmps.innerHTML = '<p class="apagado" style="padding:2rem">Carregando...</p>'
  const { data, error } = await supabase
    .from('empreendimento_publico')
    .select('id, nome, descricao, foto_url, categoria_nome')
    .eq('id_situacao', 2)
    .order('nome')

  if (error) {
    gradeEmps.innerHTML = '<div class="aviso erro" style="padding:1rem">' +
      escapar(mensagemErro(error, 'Não foi possível carregar os empreendimentos agora.')) + '</div>'
    return
  }
  empsCarregados = true

  const q = norm(new URLSearchParams(location.search).get('q') || '')
  const lista = (data || []).filter(e => !q || norm(e.nome).includes(q) || norm(e.descricao).includes(q))

  if (!lista.length) {
    gradeEmps.innerHTML = q
      ? '<div class="vazio"><h3>Nenhum empreendimento encontrado</h3><p>Tente outra palavra.</p></div>'
      : '<div class="vazio"><h3>Nenhum empreendimento na rede ainda</h3><p>Os empreendimentos aparecem aqui depois de aprovados pela administração.</p></div>'
    return
  }

  gradeEmps.innerHTML = lista.map((e, i) => {
    const img = e.foto_url
      ? `<img src="${escapar(urlSegura(e.foto_url))}" alt="${escapar(e.nome)}" style="width:100%;height:100%;object-fit:cover" loading="lazy">`
      : `<div class="foto-vazia ${texturas[i % 5]}" style="--c1:${cores[i % 5]}" role="img" aria-label="Sem foto"></div>`
    const desc = (e.descricao || '').trim()
    const resumo = desc.length > 120 ? desc.slice(0, 117).trimEnd() + '…' : desc
    return `
      <article class="cartao">
        <a class="cartao-link" href="pages/empreendimento.html?id=${Number(e.id)}">
          <div class="foto-capa" style="aspect-ratio:4/3;overflow:hidden;border-radius:8px 8px 0 0">${img}</div>
          <div class="corpo">
            <span class="etiqueta">${escapar(e.categoria_nome || 'Empreendimento')}</span>
            <h3>${escapar(e.nome)}</h3>
            <div class="origem">${escapar(resumo || 'Toque para conhecer o que este empreendimento oferece.')}</div>
            <span class="card-link" style="margin-top:8px;display:inline-flex">Ver o que oferece →</span>
          </div>
        </a>
      </article>`
  }).join('')
}

// ── Filtro por tipo de item ─────────────────────────────────────────────────
let TIPOS = []   // { nome, nat: 'produto' | 'servico' }

async function carregarTipos() {
  const { data, error } = await supabase
    .from('tipo_de_item')
    .select('nome, natureza_de_item!id_natureza(nome)')
    .order('nome')
  if (error) { console.error('Tipos não carregaram:', error); return }
  TIPOS = (data || []).map(t => ({
    nome: t.nome,
    nat: norm(t.natureza_de_item?.nome).startsWith('serv') ? 'servico' : 'produto'
  }))
  renderTipos()
}

function renderTipos() {
  if (!boxTipos) return
  const p   = new URLSearchParams(location.search)
  const nat = p.get('natureza') || ''
  const ativoProd = norm(p.get('tipoProduto'))
  const ativoServ = norm(p.get('tipoServico'))

  // Mantém as abas e os botões Produtos/Serviços do hero em sincronia com a URL
  sincronizarAbas()
  document.getElementById('tag-produtos')?.classList.toggle('ativa', nat === 'produto')
  document.getElementById('tag-servicos')?.classList.toggle('ativa', nat === 'servico')

  const lista = TIPOS.filter(t => !nat || t.nat === nat)
  if (!lista.length) { boxTipos.innerHTML = ''; boxTipos.hidden = true; return }

  const rotulo = nat === 'produto' ? 'Tipo de produto' : nat === 'servico' ? 'Tipo de serviço' : 'Tipo'
  const chips = lista.map(t => {
    const ativo = norm(t.nome) === (t.nat === 'produto' ? ativoProd : ativoServ)
    return `<button type="button" class="chip-tipo${ativo ? ' ativa' : ''}" data-nome="${escapar(t.nome)}" data-nat="${t.nat}" aria-pressed="${ativo}">${escapar(t.nome)}</button>`
  }).join('')
  boxTipos.innerHTML =
    `<span class="chips-tipos-rotulo">${rotulo}</span>` +
    `<div class="chips-tipos-lista" id="chips-tipos-lista">${chips}</div>` +
    `<button type="button" class="chips-tipos-toggle" id="chips-tipos-toggle" aria-controls="chips-tipos-lista" ` +
      `aria-expanded="false" title="Ver todos os tipos" aria-label="Ver todos os tipos">` +
      `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>` +
    `</button>`
  boxTipos.hidden = abaAtual === 'emps'
  definirTiposAberto(tiposAberto)
  // Se o tipo selecionado ficou escondido fora da primeira linha, abre a lista para ele aparecer
  const marcado = boxTipos.querySelector('.chip-tipo.ativa')
  const listaEl = document.getElementById('chips-tipos-lista')
  if (!tiposAberto && !boxTipos.hidden && marcado && listaEl
      && marcado.getBoundingClientRect().top - listaEl.getBoundingClientRect().top > 2) definirTiposAberto(true)
}

// Lista de tipos: fechada mostra uma linha; a setinha no canto abre todos
let tiposAberto = false
function definirTiposAberto(aberto) {
  tiposAberto = aberto
  const lista = document.getElementById('chips-tipos-lista')
  const btn   = document.getElementById('chips-tipos-toggle')
  if (!lista || !btn) return
  lista.classList.toggle('aberta', aberto)
  btn.classList.toggle('aberta', aberto)
  btn.setAttribute('aria-expanded', String(aberto))
  const txt = aberto ? 'Mostrar menos tipos' : 'Ver todos os tipos'
  btn.title = txt; btn.setAttribute('aria-label', txt)
}

boxTipos?.addEventListener('click', e => {
  if (e.target.closest('#chips-tipos-toggle')) { definirTiposAberto(!tiposAberto); return }
  const b = e.target.closest('.chip-tipo')
  if (!b) return
  const p = new URLSearchParams(location.search)
  const eraAtivo = b.getAttribute('aria-pressed') === 'true'
  p.delete('tipoProduto'); p.delete('tipoServico')
  if (!eraAtivo) {
    p.set(b.dataset.nat === 'servico' ? 'tipoServico' : 'tipoProduto', b.dataset.nome)
    p.set('natureza', b.dataset.nat)
  }
  history.pushState(null, '', location.pathname + (p.toString() ? '?' + p : ''))
  mostrarAba('itens')
  renderTipos()
  window.dispatchEvent(new CustomEvent('filtros:change'))
})

// Produtos/Serviços do hero (ou voltar do navegador) mudam a URL: atualiza os chips
window.addEventListener('filtros:change', () => { if (abaAtual === 'emps') mostrarAba('itens'); renderTipos() })
window.addEventListener('popstate', renderTipos)

// O contador de itens (busca.js) não deve aparecer enquanto a aba Empreendimentos está aberta
if (contador) {
  new MutationObserver(() => {
    if (abaAtual === 'emps' && contador.textContent) { textoContadorItens = contador.textContent; contador.textContent = '' }
  }).observe(contador, { childList: true, characterData: true, subtree: true })
}

// ── Início ──────────────────────────────────────────────────────────────────
sincronizarAbas()
carregarTipos()
if (location.hash === '#empreendimentos') mostrarAba('emps')
