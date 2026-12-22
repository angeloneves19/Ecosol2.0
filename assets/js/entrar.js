import { supabase } from './supabase.js'
import { traduzirErroAuth } from './util.js'
import { concluirCadastroPendente } from './sessao.js'

// Mostra o motivo na própria tela de login. Antes, qualquer falha de leitura
// mandava a pessoa para "criar conta" sem explicar nada.
function falhaLeitura(o_que, erro) {
  const msgDiv = document.getElementById('msg-erro')
  const msgTxt = document.getElementById('msg-erro-texto')
  const detalhe = erro ? ' (detalhe técnico: ' + [erro.code, erro.message].filter(Boolean).join(' ') + ')' : ''
  msgTxt.textContent = 'A senha está certa, mas não consegui ler ' + o_que + '.' + detalhe +
    ' Tente de novo e, se continuar, avise a administração.'
  msgDiv.style.display = 'flex'
  return false
}

// Devolve true quando redirecionou; false quando parou aqui e já mostrou o motivo.
async function redirecionarAposLogin() {
  const { data: { session } } = await supabase.auth.getSession()
  const user = session?.user
  if (!user) return false

  // limit(1) em vez de maybeSingle(): se por algum motivo houver linha repetida,
  // não vira erro e não manda a pessoa para o cadastro à toa.
  const buscarUsuario = () => supabase.from('usuario').select('id').eq('auth_id', user.id).limit(1)

  let r = await buscarUsuario()
  if (r.error) return falhaLeitura('o teu cadastro', r.error)
  let u = r.data?.[0]

  // Primeiro acesso depois de confirmar o e-mail: conclui o cadastro guardado
  if (!u && await concluirCadastroPendente(session)) {
    r = await buscarUsuario()
    if (r.error) return falhaLeitura('o teu cadastro', r.error)
    u = r.data?.[0]
  }
  if (!u) { window.location.href = 'cadastrar.html'; return true }

  // Administrador: confere pela função do banco (não depende de leitura da tabela)
  // e, se ela não confirmar, olha a própria linha para dar uma resposta clara.
  const eAdm = await supabase.rpc('e_admin_ativo')
  if (eAdm.data === true) { window.location.href = 'admin.html'; return true }

  const ra = await supabase.from('administrador').select('id_usuario, situacao').eq('id_usuario', u.id).limit(1)
  if (ra.error) return falhaLeitura('o teu perfil de administrador', ra.error)
  const adm = ra.data?.[0]
  if (adm) {
    if (adm.situacao === 'ativo') { window.location.href = 'admin.html'; return true }
    const msgDiv = document.getElementById('msg-erro')
    document.getElementById('msg-erro-texto').textContent = 'Esta conta de administrador está inativa. Fale com outro administrador.'
    msgDiv.style.display = 'flex'
    return false
  }

  const rv = await supabase
    .from('usuario_empreendimento')
    .select('id_empreendimento')
    .eq('id_usuario', u.id)
    .limit(1)
  if (rv.error) return falhaLeitura('o teu empreendimento', rv.error)
  const vinculo = rv.data?.[0]

  if (!vinculo) { window.location.href = 'cadastrar.html'; return true }

  const { data: emp } = await supabase
    .from('empreendimento')
    .select('id_situacao')
    .eq('id', vinculo.id_empreendimento)
    .maybeSingle()

  const paginaPorSit = {
    1: 'status-pendente.html',
    2: 'painel.html',
    3: 'status-pausado.html',
    4: 'status-suspenso.html',
    5: 'status-recusado.html',
    6: 'status-excluido.html'
  }
  window.location.href = paginaPorSit[emp?.id_situacao] ?? 'status-pendente.html'
  return true
}

async function carregarNumeros() {
  const [{ count: emps }, { count: itens }] = await Promise.all([
    supabase.from('empreendimento_publico').select('*', { count: 'exact', head: true }),
    supabase.from('item_publico').select('*', { count: 'exact', head: true }).eq('id_situacao', 2)
  ])
  const elEmps = document.getElementById('stat-emps')
  const elItens = document.getElementById('stat-itens-pub')
  if (elEmps) elEmps.textContent = emps ?? '-'
  if (elItens) elItens.textContent = itens ?? '-'
}

function init() {
  // O formulário é ligado ANTES de qualquer consulta de rede. Se o usuário clicasse
  // em "Entrar" antes disso, o navegador enviaria o formulário (e-mail e senha na URL).
  const form   = document.getElementById('form-entrar')
  const btn    = document.getElementById('btn-entrar')
  const msgDiv = document.getElementById('msg-erro')
  const msgTxt = document.getElementById('msg-erro-texto')

  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    const email = document.getElementById('campo-email').value.trim()
    const senha = document.getElementById('campo-senha').value
    if (!email || !senha) return

    btn.disabled = true
    btn.textContent = 'Entrando...'
    msgDiv.style.display = 'none'

    const { error } = await supabase.auth.signInWithPassword({ email, password: senha })
    if (error) {
      msgTxt.textContent = traduzirErroAuth(error, 'Não foi possível entrar.')
      msgDiv.style.display = 'flex'
      btn.disabled = false
      btn.textContent = 'Entrar na conta'
      return
    }

    const foi = await redirecionarAposLogin()
    if (!foi) { btn.disabled = false; btn.textContent = 'Entrar na conta' }
  })

  carregarNumeros()
}

init()