import { supabase } from './supabase.js'
import { usuarioLogado, ehAdministrador, ligarBotaoSair } from './sessao.js'
import { escapar } from './util.js'

const u = await usuarioLogado()
if (!u || !(await ehAdministrador(u.id))) {
  window.location.href = 'entrar.html'
  throw new Error('Acesso restrito à administração')
}

document.getElementById('topo-nome').textContent = u.nome || u.email
ligarBotaoSair()

// Stats
const [
  { count: totalEmps },
  { count: pendEmps },
  { count: totalItens },
  { count: suspItens }
] = await Promise.all([
  supabase.from('empreendimento').select('*', { count: 'exact', head: true }),
  supabase.from('empreendimento').select('*', { count: 'exact', head: true }).eq('id_situacao', 1),
  supabase.from('item').select('*', { count: 'exact', head: true }),
  supabase.from('item').select('*', { count: 'exact', head: true }).eq('id_situacao', 4)
])

document.getElementById('stat-emps').textContent = totalEmps ?? 0
document.getElementById('stat-pend-emps').textContent = pendEmps ?? 0
document.getElementById('stat-itens').textContent = totalItens ?? 0
document.getElementById('stat-susp-itens').textContent = suspItens ?? 0

// Fila de análise: empreendimentos pendentes
const { data: filaEmps } = await supabase
  .from('empreendimento')
  .select('id, nome, criado_em')
  .eq('id_situacao', 1)
  .order('criado_em', { ascending: true })
  .limit(5)

const filaDiv = document.getElementById('fila-analise')
if (filaEmps && filaEmps.length) {
  filaDiv.innerHTML = filaEmps.map(e => `
    <div class="fila-item">
      <div class="fila-item-foto">
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>
      </div>
      <div class="fila-item-info">
        <div class="fila-item-nome">${escapar(e.nome)}</div>
        <div class="fila-item-sub">${new Date(e.criado_em).toLocaleDateString('pt-BR')}</div>
      </div>
      <div class="fila-item-acoes">
        <a href="admin-empreendimentos.html?id=${e.id}" class="botao suave pequeno">Analisar</a>
      </div>
    </div>`).join('')
} else {
  filaDiv.innerHTML = '<div class="vazio"><p>Nenhum empreendimento na fila.</p></div>'
}
