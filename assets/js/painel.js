import { meuEmpreendimento, ligarBotaoSair } from './sessao.js'
import { supabase } from './supabase.js'
import { escapar } from './util.js'

const mnavSair = document.getElementById('mnav-sair-emp')
if (mnavSair) {
  mnavSair.addEventListener('click', e => {
    e.preventDefault()
    document.getElementById('btn-sair').click()
  })
}

// ─────────────────────────────────────────────────────────────────────────────
// Gate de aprovação
//
// Regras de acesso por id_situacao:
//   1 = Pendente  → permanece no painel, banner visível, ações de escrita bloqueadas
//   2 = Ativo     → acesso total
//   3 = Pausado   → redireciona para status-pausado.html
//   4 = Suspenso  → redireciona para status-suspenso.html
//   5 = Recusado  → redireciona para status-recusado.html
//   6 = Excluído  → redireciona para status-excluido.html
//
// Retorna false quando redireciona (não continua init), true caso contrário.
// ─────────────────────────────────────────────────────────────────────────────
function aplicarGateAprovacao(sit) {
  const redirecionamentos = {
    3: 'status-pausado.html',
    4: 'status-suspenso.html',
    5: 'status-recusado.html',
    6: 'status-excluido.html'
  }

  if (redirecionamentos[sit]) {
    window.location.href = redirecionamentos[sit]
    return false
  }

  if (sit === 1) {
    // Mostra banner de análise
    const banner = document.getElementById('banner-aprovacao')
    if (banner) banner.removeAttribute('hidden')

    // Bloqueia ações que exigem aprovação: cadastrar item e "Novo item" no mobile
    const seletoresBloqueados = [
      '.page-header a[href="item-form.html"]',
      '#mnav-novo'
    ]

    for (const seletor of seletoresBloqueados) {
      const el = document.querySelector(seletor)
      if (!el) continue
      el.classList.add('bloqueado')
      el.setAttribute('aria-disabled', 'true')
      el.setAttribute('title', 'Disponível após aprovação do cadastro')
      el.addEventListener('click', e => e.preventDefault())
    }
  }

  return true
}

async function init() {
  const dados = await meuEmpreendimento()
  if (!dados?.empreendimento) { window.location.href = 'cadastrar.html'; return }

  const { usuario: info, empreendimento: emp } = dados

  // ── Gate de aprovação ─────────────────────────────────────────────────────
  const podeExibir = aplicarGateAprovacao(emp.id_situacao)
  if (!podeExibir) return // foi redirecionado

  // ── Dados do usuário na UI ────────────────────────────────────────────────
  const nome = info.nome || info.email || 'você'
  document.getElementById('painel-saudacao').textContent = `Olá, ${nome.split(' ')[0]}!`
  document.getElementById('topo-nome').textContent = nome
  document.getElementById('sidebar-nome').textContent = nome
  const ini = nome[0].toUpperCase()
  document.getElementById('topo-inicial').textContent = ini
  document.getElementById('sidebar-inicial').textContent = ini

  if (emp?.foto_url) {
    const imgHtml = `<img src="${escapar(emp.foto_url)}" alt="${escapar(emp.nome)}" style="width:100%;height:100%;object-fit:cover;border-radius:inherit">`
    const sbFoto = document.getElementById('sidebar-inicial')?.parentElement
    if (sbFoto) sbFoto.innerHTML = imgHtml
    const topoAv = document.getElementById('topo-inicial')?.parentElement
    if (topoAv) topoAv.innerHTML = imgHtml
  }

  ligarBotaoSair()

  // ── Sidebar: status ───────────────────────────────────────────────────────
  const statusEmp = { 1: 'Pendente', 2: 'Ativo', 3: 'Pausado', 4: 'Suspenso', 5: 'Recusado', 6: 'Excluído' }[emp.id_situacao] || '—'
  document.getElementById('sidebar-status-label').textContent = statusEmp
  if (emp.id_situacao !== 2) {
    document.getElementById('sidebar-status-dot').style.background = 'var(--warn)'
  }

  // ── Stats e conteúdo ──────────────────────────────────────────────────────
  if (emp) {
    const [{ count: total }, { count: disp }, { count: pend }, { count: usuarios }] = await Promise.all([
      supabase.from('item').select('*', { count: 'exact', head: true }).eq('id_empreendimento', emp.id),
      supabase.from('item').select('*', { count: 'exact', head: true }).eq('id_empreendimento', emp.id).eq('id_situacao', 2),
      supabase.from('item').select('*', { count: 'exact', head: true }).eq('id_empreendimento', emp.id).eq('id_situacao', 3),
      supabase.from('usuario_empreendimento').select('*', { count: 'exact', head: true }).eq('id_empreendimento', emp.id)
    ])

    document.getElementById('stat-total').textContent = total ?? 0
    document.getElementById('stat-usuarios').textContent = usuarios ?? 0
    document.getElementById('stat-disponiveis').textContent = disp ?? 0
    document.getElementById('stat-pendentes').textContent = pend ?? 0

    const { data: itens } = await supabase
      .from('item')
      .select('id, nome, id_situacao, foto_item(url_imagem, seq)')
      .eq('id_empreendimento', emp.id)
      .order('criado_em', { ascending: false })
      .limit(4)

    const grid = document.getElementById('itens-recentes')
    if (itens && itens.length) {
      grid.innerHTML = itens.map(it => {
        const sit = { 1: 'warn', 2: 'ok', 3: 'dead', 4: 'off', 5: 'bad' }[it.id_situacao] || 'off'
        const sitNome = { 1: 'Pendente', 2: 'Disponível', 3: 'Indisponível', 4: 'Suspenso', 5: 'Recusado', 6: 'Descontinuado' }[it.id_situacao] || '—'
        const fotos = (it.foto_item || []).sort((a, b) => a.seq - b.seq)
        const fotoUrl = fotos[0]?.url_imagem
        const fotoHtml = fotoUrl
          ? `<img src="${escapar(fotoUrl)}" alt="${escapar(it.nome)}" style="width:100%;height:100%;object-fit:cover;border-radius:6px">`
          : `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>`
        return `<div class="item-card">
          <div class="item-card-foto${fotoUrl ? '' : ' item-card-foto-placeholder'}">
            ${fotoHtml}
          </div>
          <div class="item-card-body">
            <div class="item-card-nome">${escapar(it.nome)}</div>
            <span class="badge ${sit} dot">${sitNome}</span>
          </div>
        </div>`
      }).join('')
    } else {
      grid.innerHTML = '<div class="vazio"><p>Nenhum item ainda.</p></div>'
    }

    const bars = document.getElementById('chart-bars')
    if (bars) {
      const dispVal   = disp   ?? 0
      const pendVal   = pend   ?? 0
      const outrosVal = Math.max(0, (total ?? 0) - dispVal - pendVal)
      const chartData = [
        { label: 'Disponíveis', val: dispVal,   destaque: true  },
        { label: 'Indisponíveis', val: pendVal,   destaque: false },
        { label: 'Outros',      val: outrosVal, destaque: false }
      ]
      const maxVal = Math.max(...chartData.map(d => d.val), 1)
      bars.innerHTML = chartData.map(d => `
        <div class="chart-bar-col">
          <div class="chart-bar-fill${d.destaque ? ' destaque' : ''}" style="height:${Math.round(d.val / maxVal * 120)}px" title="${d.val}"></div>
          <div class="chart-bar-label">${d.label}</div>
        </div>`).join('')
    }
  }
}

init()

import './mnav-ativo.js'