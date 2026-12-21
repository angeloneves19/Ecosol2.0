import { supabase } from './supabase.js'
import { escapar, urlSegura } from './util.js'

;(function interceptarRecuperacao() {
  const hash = new URLSearchParams(window.location.hash.slice(1))
  if (hash.get('type') === 'recovery' && hash.get('access_token')) {
    window.location.replace('pages/redefinir-senha.html?recovery=1')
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
  if (cfg.banner_cta) {
    const el = document.getElementById('banner-cta-link')
    if (el) el.textContent = cfg.banner_cta + ' →'
  }

  const imagens = Array.isArray(cfg.hero_imagens) && cfg.hero_imagens.length
    ? cfg.hero_imagens
    : cfg.hero_imagem ? [cfg.hero_imagem] : []

  // ── Carrega categorias em destaque (usadas no dropdown Categorias do hero) ─
  let catsDest = []
  if (cfg.categorias_destaque && cfg.categorias_destaque.length) {
    const { data } = await supabase
      .from('categoria_de_empreendimento')
      .select('id, nome')
      .in('id', cfg.categorias_destaque)
      .order('nome')
    catsDest = data || []
  }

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

  // ── Tags do hero: active states + dropdowns ───────────────────────────────
  const urlParams  = new URLSearchParams(location.search)
  const natureza   = urlParams.get('natureza') || ''
  const catAtiva   = urlParams.get('empCategoria') || ''
  const bairroAtiv = urlParams.get('bairro') || ''

  const tagProd = document.getElementById('tag-produtos')
  const tagServ = document.getElementById('tag-servicos')
  const tagCats = document.getElementById('tag-categorias')
  const tagLoc  = document.getElementById('tag-resultados')

  const nml = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

  // Helper: atualiza URL sem reload (pushState) e dispara filtros:change
  function navFiltro(chave, valor) {
    const p = new URLSearchParams(location.search)
    if (p.get(chave) === valor) { p.delete(chave) } else { p.set(chave, valor) }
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
    fecharDropdowns()
    navFiltro('natureza', 'produto')
  })
  tagServ.addEventListener('click', e => {
    e.stopPropagation()
    fecharDropdowns()
    navFiltro('natureza', 'servico')
  })

  // ── Dropdown: lógica compartilhada ───────────────────────────────────────
  let _aberto = null

  function posicionar(el, ref) {
    const r  = ref.getBoundingClientRect()
    const vw = window.innerWidth

    el.style.top = (r.bottom + 8) + 'px'

    if (vw <= 768) {
      // Mobile/tablet: painel de largura total com margem lateral
      el.style.left  = '10px'
      el.style.right = '10px'
      el.style.width = ''
    } else {
      // Desktop: âncora abaixo da tag, clampa para não sair da tela à direita
      el.style.right = ''
      el.style.width = ''
      const panelW = 340
      let left = r.left
      if (left + panelW > vw - 12) left = vw - panelW - 12
      if (left < 12) left = 12
      el.style.left = left + 'px'
    }
  }

  function abrirDropdown(el, ref) {
    if (_aberto === el) { fecharDropdowns(); return }
    // fecha outro antes de abrir
    if (_aberto) {
      _aberto.classList.remove('aberto')
      _aberto.setAttribute('hidden', '')
      _aberto = null
    }
    posicionar(el, ref)
    el.removeAttribute('hidden')
    requestAnimationFrame(() => el.classList.add('aberto'))
    _aberto = el
  }

  function fecharDropdowns() {
    document.querySelectorAll('.filtro-dropdown.aberto').forEach(d => {
      d.classList.remove('aberto')
      setTimeout(() => { if (!d.classList.contains('aberto')) d.setAttribute('hidden', '') }, 150)
    })
    _aberto = null
  }

  document.addEventListener('click', e => {
    if (!e.target.closest('.filtro-dropdown') && !e.target.closest('[data-dropdown]')) {
      fecharDropdowns()
    }
  })
  document.addEventListener('keydown', e => { if (e.key === 'Escape') fecharDropdowns() })
  window.addEventListener('scroll', fecharDropdowns, { passive: true })

  // ── Dropdown Categorias ───────────────────────────────────────────────────
  const dCats      = document.getElementById('dropdown-cats')
  const dCatsLista = document.getElementById('dropdown-cats-lista')

  if (dCats && dCatsLista) {
    tagCats.dataset.dropdown = 'cats'
    if (catAtiva) tagCats.classList.add('ativa')

    // Usa só as categorias em destaque (máx 6, escolhidas pelo admin)
    if (catsDest.length) {
      dCatsLista.innerHTML = catsDest.map(c => {
        const ok   = nml(catAtiva) === nml(c.nome)
        const href = (() => {
          const p = new URLSearchParams(location.search)
          if (ok) { p.delete('empCategoria') } else { p.set('empCategoria', c.nome) }
          return 'index.html' + (p.toString() ? '?' + p : '')
        })()
        return `<a class="filtro-dropdown-chip${ok ? ' ativa' : ''}" href="${escapar(href)}">${escapar(c.nome)}${ok ? ' ×' : ''}</a>`
      }).join('')
    } else {
      dCatsLista.innerHTML = '<span style="color:var(--muted);font-size:.82rem">Nenhuma categoria em destaque.</span>'
    }

    tagCats.addEventListener('click', e => { e.stopPropagation(); abrirDropdown(dCats, tagCats) })

    // Intercepta cliques nos chips — usa pushState em vez de navegar
    dCatsLista.addEventListener('click', e => {
      const chip = e.target.closest('a.filtro-dropdown-chip')
      if (!chip) return
      e.preventDefault()
      const destUrl = new URL(chip.href)
      history.pushState(null, '', destUrl.pathname + destUrl.search)
      fecharDropdowns()
      const catNova = new URLSearchParams(location.search).get('empCategoria') || ''
      tagCats.classList.toggle('ativa', !!catNova)
      // Recalcula estado visual de cada chip
      dCatsLista.querySelectorAll('a.filtro-dropdown-chip').forEach(c => {
        const nome = c.textContent.replace(/ ×$/, '').trim()
        const ok = nml(catNova) === nml(nome)
        c.classList.toggle('ativa', ok)
        c.textContent = ok ? nome + ' ×' : nome
        const pp = new URLSearchParams(location.search)
        if (ok) { pp.delete('empCategoria') } else { pp.set('empCategoria', nome) }
        c.href = location.pathname + (pp.toString() ? '?' + pp : '')
      })
      window.dispatchEvent(new CustomEvent('filtros:change'))
    })
  }

  // ── Dropdown Localização ──────────────────────────────────────────────────
  const dLoc      = document.getElementById('dropdown-loc')
  const dLocLista = document.getElementById('dropdown-loc-lista')

  if (dLoc && dLocLista) {
    tagLoc.dataset.dropdown = 'loc'
    if (bairroAtiv) tagLoc.classList.add('ativa')

    const BAIRROS = ['Viamão', 'Centro', 'Estalagem', 'Santa Isabel', 'Águas Claras', 'Passo do Vigário', 'Espigão', 'Itapuã']

    dLocLista.innerHTML = BAIRROS.map(b => {
      const ok   = nml(bairroAtiv) === nml(b)
      const href = (() => {
        const p = new URLSearchParams(location.search)
        if (ok) { p.delete('bairro') } else { p.set('bairro', b) }
        return 'index.html' + (p.toString() ? '?' + p : '')
      })()
      return `<a class="filtro-dropdown-chip${ok ? ' ativa' : ''}" href="${escapar(href)}">${escapar(b)}${ok ? ' ×' : ''}</a>`
    }).join('')

    // Intercepta cliques nos chips de bairro — usa pushState
    dLocLista.addEventListener('click', e => {
      const chip = e.target.closest('a.filtro-dropdown-chip:not(.filtro-dropdown-geo)')
      if (!chip) return
      e.preventDefault()
      const destUrl = new URL(chip.href)
      history.pushState(null, '', destUrl.pathname + destUrl.search)
      fecharDropdowns()
      const bairroNovo = new URLSearchParams(location.search).get('bairro') || ''
      tagLoc.classList.toggle('ativa', !!bairroNovo)
      dLocLista.querySelectorAll('a.filtro-dropdown-chip:not(.filtro-dropdown-geo)').forEach(c => {
        const nome = c.textContent.replace(/ ×$/, '').trim()
        const ok = nml(bairroNovo) === nml(nome)
        c.classList.toggle('ativa', ok)
        c.textContent = ok ? nome + ' ×' : nome
        const pp = new URLSearchParams(location.search)
        if (ok) { pp.delete('bairro') } else { pp.set('bairro', nome) }
        c.href = location.pathname + (pp.toString() ? '?' + pp : '')
      })
      window.dispatchEvent(new CustomEvent('filtros:change'))
    })

    // Botão de geolocalização — salva coords e usa pushState (sem reload)
    if (navigator.geolocation) {
      const btnGeo = document.createElement('a')
      btnGeo.className = 'filtro-dropdown-chip filtro-dropdown-geo'
      btnGeo.href = '#'
      btnGeo.textContent = '📍 Minha localização'
      btnGeo.addEventListener('click', e => {
        e.preventDefault()
        btnGeo.textContent = 'Localizando…'
        navigator.geolocation.getCurrentPosition(
          pos => {
            try {
              sessionStorage.setItem('geo_lat', pos.coords.latitude)
              sessionStorage.setItem('geo_lng', pos.coords.longitude)
            } catch (_) {}
            const p = new URLSearchParams(location.search)
            p.set('raio', '5')
            p.delete('bairro')
            history.pushState(null, '', location.pathname + '?' + p.toString())
            fecharDropdowns()
            tagLoc.classList.remove('ativa')
            btnGeo.textContent = '📍 Minha localização'
            window.dispatchEvent(new CustomEvent('filtros:change'))
          },
          () => { btnGeo.textContent = '📍 Minha localização' },
          { timeout: 8000, maximumAge: 60000 }
        )
      })
      dLocLista.appendChild(btnGeo)
    }

    tagLoc.addEventListener('click', e => { e.stopPropagation(); abrirDropdown(dLoc, tagLoc) })
  }

})()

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
      .from('item')
      .select('id, nome, preco_atual, preco_atual_visivel, unidade, empreendimento(nome)')
      .eq('id_situacao', 2)
      .limit(300)
    _cacheAC = data || []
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
      ? 'R ' + Number(it.preco_atual).toLocaleString('pt-BR', { minimumFractionDigits: 2 })
      : ''
    const emp = it.empreendimento ? it.empreendimento.nome : ''
    return '<div class="busca-sugestao" data-id="' + it.id + '" data-i="' + i + '">'
      + '<div class="busca-sug-info">'
      + '<div class="busca-sug-nome">' + it.nome + '</div>'
      + (emp ? '<div class="busca-sug-emp">' + emp + '</div>' : '')
      + '</div>'
      + (preco ? '<span class="busca-sug-preco">' + preco + '</span>' : '')
      + '</div>'
  }).join('')
  _divAC.classList.add('aberto')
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