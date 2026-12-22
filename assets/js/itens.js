import { supabase } from './supabase.js'
import { meuEmpreendimento, ligarBotaoSair, SITUACOES } from './sessao.js'
import { escapar } from './util.js'

const mnavSair = document.getElementById('mnav-sair-emp')
if (mnavSair) {
  mnavSair.addEventListener('click', e => {
    e.preventDefault()
    document.getElementById('btn-sair').click()
  })
}

let todosItens = []
let filtroAtual = 'todos'

function renderTabela(itens) {
  const tbody = document.getElementById('tabela-itens')
  const q = document.getElementById('busca-meus-itens').value.toLowerCase()
  const filtrados = itens.filter(it => {
    const passaSit = filtroAtual === 'todos' || String(it.id_situacao) === filtroAtual
    const passaBusca = !q || it.nome.toLowerCase().includes(q)
    return passaSit && passaBusca
  })

  if (!filtrados.length) {
    tbody.innerHTML = '<tr><td colspan="6"><div class="vazio"><p>Nenhum item encontrado.</p></div></td></tr>'
    return
  }

  const sitMap = { 1: ['warn', 'Pendente'], 2: ['ok', 'Disponível'], 3: ['dead', 'Indisponível'], 4: ['off', 'Suspenso'], 5: ['bad', 'Recusado'], 6: ['dead', 'Descontinuado'] }

  tbody.innerHTML = filtrados.map(it => {
    const [cls, label] = sitMap[it.id_situacao] || ['off', '-']
    const fotos = (it.foto_item || []).sort((a, b) => a.seq - b.seq)
    const fotoUrl = fotos[0]?.url_imagem
    return `<tr>
      <td>
        <div style="width:36px;height:36px;background:var(--surface2);border-radius:6px;overflow:hidden;display:flex;align-items:center;justify-content:center;color:var(--muted)">
          ${fotoUrl
            ? `<img src="${escapar(fotoUrl)}" alt="${escapar(it.nome)}" style="width:100%;height:100%;object-fit:cover">`
            : `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>`
          }
        </div>
      </td>
      <td><strong>${escapar(it.nome)}</strong></td>
      <td><span style="font-size:.82rem;color:var(--muted)">${escapar((it.item_tipo_de_item || []).map(r => r.tipo_de_item?.nome).filter(Boolean).join(', ') || '-')}</span></td>
      <td><span class="badge ${cls} dot">${label}</span>${it.id_situacao === 4 && it.motivo_situacao ? `<div class="motivo-item"><strong>Motivo:</strong> ${escapar(it.motivo_situacao)}</div>` : ''}</td>
      <td><span style="font-size:.82rem;color:var(--muted)">${new Date(it.criado_em).toLocaleDateString('pt-BR')}</span></td>
      <td>
        <div class="acoes-tabela">
          <a href="item-form.html?id=${Number(it.id)}" class="botao vazado pequeno">Editar</a>
          <a href="item.html?id=${Number(it.id)}" class="botao ghost pequeno">Ver</a>
        </div>
      </td>
    </tr>`
  }).join('')
}

async function init() {
  const dados = await meuEmpreendimento()
  if (!dados?.empreendimento) { window.location.href = 'cadastrar.html'; return }

  const { usuario: info, empreendimento: empData } = dados

  // Pausado, suspenso, recusado ou excluído: vai para a tela de status correspondente
  if ([3, 4, 5, 6].includes(empData.id_situacao)) { window.location.href = SITUACOES[empData.id_situacao].pagina; return }

  const nome = info?.nome || info?.email || '?'
  document.getElementById('topo-nome').textContent = nome
  document.getElementById('sidebar-nome').textContent = nome
  const ini = nome[0].toUpperCase()
  document.getElementById('topo-inicial').textContent = ini
  document.getElementById('sidebar-inicial').textContent = ini
  ligarBotaoSair()

  if (empData) {
    const { data: itens } = await supabase
      .from('item')
      .select('*, item_tipo_de_item(tipo_de_item(nome)), foto_item(url_imagem, seq)')
      .eq('id_empreendimento', empData.id)
      .order('criado_em', { ascending: false })

    todosItens = itens || []

    const contagens = { 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 }
    todosItens.forEach(it => { if (contagens[it.id_situacao] !== undefined) contagens[it.id_situacao]++ })
    document.getElementById('cnt-todos').textContent = todosItens.length
    document.getElementById('cnt-disp').textContent = contagens[2]
    document.getElementById('cnt-pend').textContent = contagens[3]
    document.getElementById('cnt-susp').textContent = contagens[4]
    const cd = document.getElementById('cnt-desc'); if (cd) cd.textContent = contagens[6]
    document.getElementById('cnt-rec').textContent = contagens[5]

    renderTabela(todosItens)
  }

  document.getElementById('abas-itens').addEventListener('click', e => {
    const a = e.target.closest('[data-sit]')
    if (!a) return
    e.preventDefault()
    document.querySelectorAll('#abas-itens [data-sit]').forEach(x => x.removeAttribute('aria-current'))
    a.setAttribute('aria-current', 'page')
    filtroAtual = a.dataset.sit
    renderTabela(todosItens)
  })

  document.getElementById('busca-meus-itens').addEventListener('input', () => renderTabela(todosItens))
}

init()

import './mnav-ativo.js'