import { supabase } from './supabase.js'
import { usuarioLogado, ehAdministrador, ligarBotaoSair } from './sessao.js'
import { escapar, mensagemErro } from './util.js'
import { pedirMotivo, avisar } from './dialogo.js'

const u = await usuarioLogado()
if (!u || !(await ehAdministrador(u.id))) {
  window.location.href = 'entrar.html'
  throw new Error('Acesso restrito à administração')
}
document.getElementById('topo-nome').textContent = u.nome || u.email
ligarBotaoSair()

let todosItens = []
let filtroAtual = 'todos'

const { data: itens } = await supabase
  .from('item')
  .select('*, empreendimento(nome), item_tipo_de_item(tipo_de_item(nome))')
  .order('criado_em', { ascending: false })

todosItens = itens || []

const conts = { 2: 0, 4: 0 }
todosItens.forEach(it => { if (conts[it.id_situacao] !== undefined) conts[it.id_situacao]++ })
document.getElementById('cnt-todos').textContent = todosItens.length
document.getElementById('cnt-disp').textContent = conts[2]
document.getElementById('cnt-susp').textContent = conts[4]

renderTabela()

function renderTabela() {
  const q = document.getElementById('busca-itens').value.toLowerCase()
  const filtrados = todosItens.filter(it => {
    const passaSit = filtroAtual === 'todos' || String(it.id_situacao) === filtroAtual
    const passaBusca = !q || it.nome.toLowerCase().includes(q)
    return passaSit && passaBusca
  })

  const tbody = document.getElementById('tabela-itens')
  if (!filtrados.length) {
    tbody.innerHTML = '<tr><td colspan="6"><div class="vazio"><p>Nenhum item encontrado.</p></div></td></tr>'
    return
  }

  const sitMap = { 1: ['warn','Pendente'], 2: ['ok','Disponível'], 4: ['off','Suspenso'], 5: ['bad','Recusado'], 6: ['dead','Descontinuado'] }

  tbody.innerHTML = filtrados.map(it => {
    const [cls, label] = sitMap[it.id_situacao] || ['off','-']
    return `<tr>
      <td><strong>${escapar(it.nome)}</strong></td>
      <td style="font-size:.82rem">${escapar(it.empreendimento?.nome || '-')}</td>
      <td><span style="font-size:.78rem;color:var(--muted)">${escapar((it.item_tipo_de_item || []).map(r => r.tipo_de_item?.nome).filter(Boolean).join(', ') || '-')}</span></td>
      <td><span class="badge ${cls} dot">${label}</span>${it.id_situacao === 4 && it.motivo_situacao ? `<div class="motivo-item"><strong>Motivo:</strong> ${escapar(it.motivo_situacao)}</div>` : ''}</td>
      <td><span style="font-size:.82rem;color:var(--muted)">${new Date(it.criado_em).toLocaleDateString('pt-BR')}</span></td>
      <td>
        <div class="acoes-tabela">
          ${it.id_situacao === 2 ? `<button class="botao ghost pequeno" data-acao="suspender" data-id="${Number(it.id)}">Suspender</button>` : ''}
          ${[1, 4, 5].includes(it.id_situacao) ? `<button class="botao suave pequeno" data-acao="reativar" data-id="${Number(it.id)}">Reativar</button>` : ''}
          <a href="item.html?id=${it.id}" class="botao ghost pequeno">Ver</a>
        </div>
      </td>
    </tr>`
  }).join('')
}

document.querySelector('.abas').addEventListener('click', e => {
  const a = e.target.closest('[data-sit]')
  if (!a) return
  e.preventDefault()
  document.querySelectorAll('.abas [data-sit]').forEach(x => x.removeAttribute('aria-current'))
  a.setAttribute('aria-current', 'page')
  filtroAtual = a.dataset.sit
  renderTabela()
})
document.getElementById('busca-itens').addEventListener('input', renderTabela)

async function mudarSituacaoItem(id, novaSit, motivo = '') {
  // O motivo só vale para suspensão; ao reativar ele é apagado.
  let { error } = await supabase.from('item').update({ id_situacao: novaSit, motivo_situacao: motivo }).eq('id', id)
  // Banco ainda sem a coluna motivo_situacao em item (falta rodar o SQL de atualização):
  // muda a situação mesmo assim e avisa que o motivo não foi gravado.
  let semColuna = false
  if (error && /motivo_situacao|column|schema cache/i.test(error.message || '')) {
    semColuna = true
    ;({ error } = await supabase.from('item').update({ id_situacao: novaSit }).eq('id', id))
  }
  if (error) { await avisar({ titulo: 'Não foi possível alterar o item', texto: mensagemErro(error, 'Tente de novo em instantes.') }); return }
  const idx = todosItens.findIndex(it => it.id === id)
  if (idx >= 0) { todosItens[idx].id_situacao = novaSit; todosItens[idx].motivo_situacao = semColuna ? '' : motivo }
  const c = { 2: 0, 4: 0 }
  todosItens.forEach(it => { if (c[it.id_situacao] !== undefined) c[it.id_situacao]++ })
  document.getElementById('cnt-disp').textContent = c[2]
  document.getElementById('cnt-susp').textContent = c[4]
  renderTabela()
  if (semColuna) await avisar({ titulo: 'Item alterado, mas sem motivo', texto: 'O banco ainda não tem a coluna do motivo. O banco precisa ser atualizado com a versão atual dos arquivos SQL (01_tabelas.sql) para o dono do item conseguir ler o motivo.' })
}

const reativarItem = (id) => mudarSituacaoItem(id, 2)
async function suspenderItem(id) {
  const item = todosItens.find(it => it.id === id)
  const motivo = await pedirMotivo({
    titulo: 'Suspender item',
    texto: item ? `"${item.nome}" deixa de aparecer na busca pública até ser reativado.` : 'O item deixa de aparecer na busca pública até ser reativado.',
    rotulo: 'Motivo da suspensão',
    rotuloConfirmar: 'Suspender item',
  })
  if (motivo === null) return
  mudarSituacaoItem(id, 4, motivo)
}

// Botões da tabela (sem onclick inline, por causa da CSP)
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-acao]')
  if (!b) return
  if (b.dataset.acao === 'suspender') suspenderItem(Number(b.dataset.id))
  if (b.dataset.acao === 'reativar') reativarItem(Number(b.dataset.id))
})
