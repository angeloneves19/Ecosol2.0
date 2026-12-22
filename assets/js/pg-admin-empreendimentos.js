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

let todosEmps = []
let filtroAtual = 'todos'

const { data: emps } = await supabase
  .from('empreendimento')
  .select('id, nome, id_situacao, criado_em')
  .order('criado_em', { ascending: false })

todosEmps = emps || []

// Contagens
const conts = { 2: 0, 1: 0, 4: 0, 5: 0 }
todosEmps.forEach(e => { if (conts[e.id_situacao] !== undefined) conts[e.id_situacao]++ })
document.getElementById('cnt-todos').textContent = todosEmps.length
document.getElementById('cnt-ativo').textContent = conts[2]
document.getElementById('cnt-pend').textContent = conts[1]
document.getElementById('cnt-susp').textContent = conts[4]
document.getElementById('cnt-rec').textContent = conts[5]

renderTabela()

function renderTabela() {
  const q = document.getElementById('busca-emps').value.toLowerCase()
  const filtrados = todosEmps.filter(e => {
    const passaSit = filtroAtual === 'todos' || String(e.id_situacao) === filtroAtual
    const passaBusca = !q || e.nome.toLowerCase().includes(q)
    return passaSit && passaBusca
  })

  const tbody = document.getElementById('tabela-emps')
  if (!filtrados.length) {
    tbody.innerHTML = '<tr><td colspan="5"><div class="vazio"><p>Nenhum empreendimento encontrado.</p></div></td></tr>'
    return
  }

  const sitMap = { 1: ['warn','Pendente'], 2: ['ok','Ativo'], 6: ['dead','Excluído'], 4: ['off','Suspenso'], 5: ['bad','Recusado'] }

  tbody.innerHTML = filtrados.map(e => {
    const [cls, label] = sitMap[e.id_situacao] || ['off','-']
    return `<tr>
      <td><strong>${escapar(e.nome)}</strong></td>
      <td><span class="badge ${cls} dot">${label}</span></td>
      <td><span class="apagado" style="font-size:.82rem">-</span></td>
      <td><span style="font-size:.82rem;color:var(--muted)">${new Date(e.criado_em).toLocaleDateString('pt-BR')}</span></td>
      <td>
        <div class="acoes-tabela">
          ${e.id_situacao === 1 ? `
            <button class="botao pequeno" data-acao="aprovar" data-id="${Number(e.id)}">Aprovar</button>
            <button class="botao perigo pequeno" data-acao="recusar" data-id="${Number(e.id)}">Recusar</button>
          ` : ''}
          ${e.id_situacao === 2 ? `<button class="botao ghost pequeno" data-acao="suspender" data-id="${Number(e.id)}">Suspender</button>` : ''}
          ${e.id_situacao === 4 ? `<button class="botao suave pequeno" data-acao="reativar" data-id="${Number(e.id)}">Reativar</button>` : ''}
          <a href="empreendimento.html?id=${e.id}" class="botao ghost pequeno">Ver</a>
        </div>
      </td>
    </tr>`
  }).join('')
}

// Abas
document.querySelector('.abas').addEventListener('click', e => {
  const a = e.target.closest('[data-sit]')
  if (!a) return
  e.preventDefault()
  document.querySelectorAll('.abas [data-sit]').forEach(x => x.removeAttribute('aria-current'))
  a.setAttribute('aria-current', 'page')
  filtroAtual = a.dataset.sit
  renderTabela()
})
document.getElementById('busca-emps').addEventListener('input', renderTabela)

async function mudarSituacao(id, novaSit, motivo = '') {
  // O motivo só vale para recusa/suspensão; ao aprovar ou reativar ele é apagado.
  const { error } = await supabase.from('empreendimento').update({ id_situacao: novaSit, motivo_situacao: motivo }).eq('id', id)
  if (error) { await avisar({ titulo: 'Não foi possível alterar a situação', texto: mensagemErro(error, 'Tente de novo em instantes.') }); return false }
  const idx = todosEmps.findIndex(e => e.id === id)
  if (idx >= 0) todosEmps[idx].id_situacao = novaSit
  // recalc
  const conts2 = { 2: 0, 1: 0, 4: 0, 5: 0 }
  todosEmps.forEach(e => { if (conts2[e.id_situacao] !== undefined) conts2[e.id_situacao]++ })
  document.getElementById('cnt-todos').textContent = todosEmps.length
  document.getElementById('cnt-ativo').textContent = conts2[2]
  document.getElementById('cnt-pend').textContent = conts2[1]
  document.getElementById('cnt-susp').textContent = conts2[4]
  document.getElementById('cnt-rec').textContent = conts2[5]
  renderTabela()
  return true
}

const aprovarEmp = (id) => mudarSituacao(id, 2)
const nomeDe = (id) => todosEmps.find(e => e.id === id)?.nome || ''
async function recusarEmp(id) {
  const n = nomeDe(id)
  const motivo = await pedirMotivo({
    titulo: 'Recusar empreendimento',
    texto: n ? `"${n}" não será publicado. O empreendedor vai ler o motivo abaixo.` : 'O empreendedor vai ler o motivo abaixo.',
    rotulo: 'Motivo da recusa',
    rotuloConfirmar: 'Recusar',
  })
  if (motivo === null) return
  mudarSituacao(id, 5, motivo)
}
async function suspenderEmp(id) {
  const n = nomeDe(id)
  const motivo = await pedirMotivo({
    titulo: 'Suspender empreendimento',
    texto: n ? `"${n}" e os itens dele saem da busca pública até a reativação. O empreendedor vai ler o motivo abaixo.` : 'O empreendedor vai ler o motivo abaixo.',
    rotulo: 'Motivo da suspensão',
    rotuloConfirmar: 'Suspender',
  })
  if (motivo === null) return
  mudarSituacao(id, 4, motivo)
}
const reativarEmp = (id) => mudarSituacao(id, 2)

// Botões da tabela (sem onclick inline, por causa da CSP)
const ACOES_EMP = { aprovar: aprovarEmp, recusar: recusarEmp, suspender: suspenderEmp, reativar: reativarEmp }
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-acao]')
  if (!b) return
  const fn = ACOES_EMP[b.dataset.acao]
  if (fn) fn(Number(b.dataset.id))
})
document.getElementById('modal-fechar')?.addEventListener('click', () => {
  document.getElementById('modal-emp').style.display = 'none'
})

// Verifica parâmetro na URL para filtro inicial
const params = new URLSearchParams(window.location.search)
if (params.get('filtro') === 'pendente') {
  document.querySelector('[data-sit="1"]').click()
}
