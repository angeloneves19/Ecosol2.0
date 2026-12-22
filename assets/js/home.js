import { supabase } from './supabase.js'
import { escapar, urlSegura } from './util.js'

;(function interceptarRecuperacao() {
  const hash = new URLSearchParams(window.location.hash.slice(1))
  if ((hash.get('type') === 'recovery' && hash.get('access_token')) || hash.get('error_code') === 'otp_expired') {
    window.location.replace('pages/redefinir-senha.html' + window.location.hash)
  }
})()

;(async () => {
  const { data: cfg } = await supabase
    .from('config_home')
    .select('*')
    .order('id', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (!cfg) return

  if (cfg.hero_titulo) {
    const h1 = document.querySelector('.hero-texto h1')
    if (h1) h1.textContent = cfg.hero_titulo
  }
  if (cfg.hero_subtitulo) {
    const p = document.querySelector('.hero-texto > p:not(.hero-eyebrow)')
    if (p) p.textContent = cfg.hero_subtitulo
  }

  if (cfg.banner_texto) {
    const el = document.getElementById('banner-p')
    if (el) el.textContent = cfg.banner_texto
  }
  if (cfg.sobre_texto) {
    const el = document.getElementById('contato-texto')
    if (el) el.textContent = cfg.sobre_texto
  }
  if (cfg.banner_cta) {
    const el = document.getElementById('banner-cta-link')
    if (el) el.textContent = cfg.banner_cta + ' →'
  }

  const imagens = Array.isArray(cfg.hero_imagens) && cfg.hero_imagens.length
    ? cfg.hero_imagens
    : cfg.hero_imagem ? [cfg.hero_imagem] : []

  // ── Carrossel ──────────────────────────────────────────────────────────────
  if (imagens.length) {
    const carrossel = document.getElementById('hero-carrossel')
    const dotsDiv   = document.getElementById('hero-dots')
    if (carrossel) {
      carrossel.innerHTML = imagens.map((url, i) =>
        `<div class="hero-slide${i === 0 ? ' ativo' : ''}" style="background-image:url('${escapar(urlSegura(url))}')"></div>`
      ).join('')

      if (imagens.length >= 2) {
        if (dotsDiv) {
          dotsDiv.innerHTML = imagens.map((_, i) =>
            `<button class="hero-dot${i === 0 ? ' ativo' : ''}" data-i="${i}" aria-label="Ir para imagem ${i + 1}"></button>`
          ).join('')
        }

        let atual = 0
        const slides = carrossel.querySelectorAll('.hero-slide')
        const dots   = dotsDiv ? dotsDiv.querySelectorAll('.hero-dot') : []

        function irPara(idx) {
          slides[atual].classList.remove('ativo')
          if (dots[atual]) dots[atual].classList.remove('ativo')
          atual = idx
          slides[atual].classList.add('ativo')
          if (dots[atual]) dots[atual].classList.add('ativo')
        }

        dots.forEach(dot => {
          dot.addEventListener('click', () => {
            clearInterval(timer)
            irPara(parseInt(dot.dataset.i))
            timer = setInterval(avancar, 4500)
          })
        })

        function avancar() { irPara((atual + 1) % imagens.length) }
        let timer = setInterval(avancar, 4500)
      }
    }
  }

})()

// ── Produtos / Serviços (fora do bloco de config: funcionam mesmo sem config_home) ──
// ── Tags do hero: Produtos e Serviços (active state) ───────────────────────────────
const urlParams  = new URLSearchParams(location.search)
const natureza   = urlParams.get('natureza') || ''

const tagProd = document.getElementById('tag-produtos')
const tagServ = document.getElementById('tag-servicos')

// Estado dos botões Produtos/Serviços para leitor de tela (aria-pressed acompanha a classe 'ativa')
;[tagProd, tagServ].forEach(t => {
  const sync = () => t.setAttribute('aria-pressed', String(t.classList.contains('ativa')))
  sync()
  new MutationObserver(sync).observe(t, { attributes: true, attributeFilter: ['class'] })
})

const nml = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

// Helper: atualiza URL sem reload (pushState) e dispara filtros:change
function navFiltro(chave, valor) {
  const p = new URLSearchParams(location.search)
  if (p.get(chave) === valor) { p.delete(chave) } else { p.set(chave, valor) }
  p.delete('tipoProduto'); p.delete('tipoServico')
  history.pushState(null, '', location.pathname + (p.toString() ? '?' + p : ''))
  // Atualiza active state das tags hero
  const nat = p.get('natureza') || ''
  tagProd.classList.toggle('ativa', nat === 'produto')
  tagServ.classList.toggle('ativa', nat === 'servico')
  // Busca re-filtra sem reload
  window.dispatchEvent(new CustomEvent('filtros:change'))
}

// ── Produtos / Serviços: toggle com active state ──────────────────────────
if (natureza === 'produto') tagProd.classList.add('ativa')
if (natureza === 'servico') tagServ.classList.add('ativa')

tagProd.addEventListener('click', e => {
  e.stopPropagation()
  navFiltro('natureza', 'produto')
})
tagServ.addEventListener('click', e => {
  e.stopPropagation()
  navFiltro('natureza', 'servico')
})


function buscarDaHome() {
  const q = document.getElementById('hero-busca-input').value.trim()
  if (q) window.location.href = 'index.html?q=' + encodeURIComponent(q)
}

document.getElementById('hero-busca-input').addEventListener('keydown', e => {
  if (e.key === 'Enter') buscarDaHome()
})
document.getElementById('btn-buscar-home').addEventListener('click', buscarDaHome)

const overlay = document.getElementById('menu-overlay')

function fecharMenu() {
  overlay.classList.remove('aberto')
  document.body.style.overflow = ''
}

document.getElementById('btn-menu').addEventListener('click', () => {
  overlay.classList.add('aberto')
  document.body.style.overflow = 'hidden'
})
document.getElementById('btn-fechar-menu').addEventListener('click', fecharMenu)
overlay.addEventListener('click', e => { if (e.target === overlay) fecharMenu() })
document.addEventListener('keydown', e => { if (e.key === 'Escape') fecharMenu() })

// ── Autocomplete ──────────────────────────────────────────────
let _cacheAC = null

function _normaliz(s) {
  return (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/\s+/g, ' ')
}

async function _carregarCache() {
  if (_cacheAC) return _cacheAC
  try {
    const { data } = await supabase
      .from('item_publico')
      .select('id, id_empreendimento, nome, preco_atual, preco_atual_visivel, unidade')
      .eq('id_situacao', 2)
      .limit(300)
    const lista = data || []
    const ids = [...new Set(lista.map(i => i.id_empreendimento))]
    const nomes = {}
    if (ids.length) {
      const { data: emps } = await supabase.from('empreendimento_publico').select('id, nome').in('id', ids.slice(0, 300))
      for (const e of (emps || [])) nomes[e.id] = e.nome
    }
    _cacheAC = lista.map(i => ({ ...i, empreendimento: { nome: nomes[i.id_empreendimento] || '' } }))
  } catch (_) {
    _cacheAC = []
  }
  return _cacheAC
}

const _inAC  = document.getElementById('hero-busca-input')
const _divAC = document.getElementById('busca-sugestoes')
let _timerAC = null
let _idxAC   = -1
let _listAC  = []

function _fecharAC() {
  _divAC.innerHTML = ''
  _divAC.classList.remove('aberto')
  _idxAC = -1
  _listAC = []
}

function _irItem(id) {
  window.location.href = 'pages/item.html?id=' + id
}

function _renderAC(itens) {
  _listAC = itens
  _idxAC = -1
  if (!itens.length) { _fecharAC(); return }
  _divAC.innerHTML = itens.map(function(it, i) {
    const preco = (it.preco_atual_visivel && it.preco_atual)
      ? 'R$ ' + Number(it.preco_atual).toLocaleString('pt-BR', { minimumFractionDigits: 2 })
      : ''
    const emp = it.empreendimento ? it.empreendimento.nome : ''
    return '<div class="busca-sugestao" data-id="' + Number(it.id) + '" data-i="' + i + '">'
      + '<div class="busca-sug-info">'
      + '<div class="busca-sug-nome">' + escapar(it.nome) + '</div>'
      + (emp ? '<div class="busca-sug-emp">' + escapar(emp) + '</div>' : '')
      + '</div>'
      + (preco ? '<span class="busca-sug-preco">' + preco + '</span>' : '')
      + '</div>'
  }).join('')
  _divAC.classList.add('aberto')
  // Se a lista passa do pé da tela, rola a página só o necessário para ela aparecer inteira
  try { _divAC.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) } catch (e) { /* navegador antigo */ }
  _divAC.querySelectorAll('.busca-sugestao').forEach(function(el) {
    el.addEventListener('click', function() { _irItem(this.dataset.id) })
    el.addEventListener('mouseenter', function() {
      _divAC.querySelectorAll('.busca-sugestao').forEach(function(e) { e.classList.remove('ativo') })
      el.classList.add('ativo')
      _idxAC = parseInt(el.dataset.i)
    })
  })
}

_inAC.addEventListener('input', function() {
  clearTimeout(_timerAC)
  const val = this.value.trim()
  if (val.length < 2) { _fecharAC(); return }
  _timerAC = setTimeout(async function() {
    const itens = await _carregarCache()
    const q = _normaliz(val)
    const matches = itens.filter(function(it) {
      const hay = _normaliz(it.nome) + ' ' + _normaliz(it.empreendimento ? it.empreendimento.nome : '')
      return hay.includes(q)
    }).slice(0, 7)
    _renderAC(matches)
  }, 180)
})

_inAC.addEventListener('keydown', function(e) {
  const els = _divAC.querySelectorAll('.busca-sugestao')
  if (!els.length) return
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    _idxAC = (_idxAC + 1) % els.length
    els.forEach(function(el, i) { el.classList.toggle('ativo', i === _idxAC) })
  } else if (e.key === 'ArrowUp') {
    e.preventDefault()
    _idxAC = (_idxAC - 1 + els.length) % els.length
    els.forEach(function(el, i) { el.classList.toggle('ativo', i === _idxAC) })
  } else if (e.key === 'Enter' && _idxAC >= 0) {
    e.preventDefault()
    _irItem(_listAC[_idxAC].id)
  } else if (e.key === 'Escape') {
    _fecharAC()
  }
})

document.addEventListener('click', function(e) {
  if (!_inAC.contains(e.target) && !_divAC.contains(e.target)) _fecharAC()
})