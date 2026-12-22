import { supabase } from './supabase.js'
import * as configSupabase from './supabase.js'
import { ehAdministrador } from './sessao.js'
import { escapar, traduzirErroAuth, mensagemErro } from './util.js'
import { confirmar, avisar } from './dialogo.js'

function aviso(elId, msg, tipo) {
  const el = document.getElementById(elId)
  if (!el) return
  el.textContent = msg
  el.className = 'aviso ' + tipo
  el.hidden = false
  el.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
}

function esconderAviso(elId) {
  const el = document.getElementById(elId)
  if (el) el.hidden = true
}

function iniciais(nome = '') {
  return nome.trim().split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase() || '?'
}

function corAvatar(nome = '') {
  const cores = ['#176849','#2D6A4F','#40916C','#1B4332','#52796F','#C77C50','#6B705C']
  let hash = 0
  for (const c of nome) hash = c.charCodeAt(0) + ((hash << 5) - hash)
  return cores[Math.abs(hash) % cores.length]
}

let usuarioAtual = null

async function carregarEquipe() {
  const { data, error } = await supabase
    .from('administrador')
    .select('id_usuario, situacao, fone, usuario(id, nome, email)')
    .order('id_usuario')

  const lista = document.getElementById('lista-equipe')
  if (error) {
    lista.innerHTML = `<p class="aviso bad">Erro ao carregar equipe: ${escapar(mensagemErro(error, 'Não foi possível carregar a equipe.'))}</p>`
    return
  }

  lista.innerHTML = ''
  for (const adm of data ?? []) {
    const u = adm.usuario ?? {}
    const ehEu = u.id === usuarioAtual?.id
    const ativo = adm.situacao === 'ativo'
    const cor = corAvatar(u.nome)
    const ini = iniciais(u.nome)

    const item = document.createElement('div')
    item.className = 'equipe-item'
    item.dataset.idUsuario = u.id
    item.innerHTML = `
      <div class="equipe-avatar" style="background:${escapar(cor)}">${escapar(ini)}</div>
      <div class="equipe-info">
        <div class="equipe-nome">
          ${escapar(u.nome || '-')}
          ${ehEu ? '<span class="badge-voce">Você</span>' : ''}
        </div>
        <div class="equipe-sub">${escapar(u.email || '')}${adm.fone ? ' · ' + escapar(adm.fone) : ''}</div>
      </div>
      <span class="adm-status ${ativo ? 'ativo' : 'inativo'}">${ativo ? 'Ativo' : 'Inativo'}</span>
      ${ehEu ? '' : `
        <div class="equipe-acoes">
          <button class="botao ghost pequeno btn-toggle" data-id="${escapar(String(u.id))}" data-sit="${escapar(String(adm.situacao))}">
            ${ativo ? 'Inativar' : 'Reativar'}
          </button>
          <button class="botao danger pequeno btn-remover" data-id="${escapar(String(u.id))}" data-nome="${escapar(u.nome)}">
            Remover
          </button>
        </div>
      `}
    `
    lista.appendChild(item)
  }

  for (const btn of lista.querySelectorAll('.btn-toggle')) {
    btn.addEventListener('click', () => toggleSituacao(btn.dataset.id, btn.dataset.sit))
  }
  for (const btn of lista.querySelectorAll('.btn-remover')) {
    btn.addEventListener('click', () => removerAdmin(btn.dataset.id, btn.dataset.nome))
  }
}

async function toggleSituacao(idUsuario, situacaoAtual) {
  const nova = situacaoAtual === 'ativo' ? 'inativo' : 'ativo'
  const { error } = await supabase
    .from('administrador')
    .update({ situacao: nova })
    .eq('id_usuario', idUsuario)

  if (error) {
    await avisar({ titulo: 'Não foi possível concluir', texto: mensagemErro(error, 'Tente de novo em instantes.') })
    return
  }
  carregarEquipe()
}

async function removerAdmin(idUsuario, nome) {
  const ok = await confirmar({
    titulo: 'Remover da equipe',
    texto: `"${nome}" perde o acesso ao painel de administração. A conta de login continua existindo.`,
    rotuloConfirmar: 'Remover',
    perigo: true,
  })
  if (!ok) return

  const { error } = await supabase
    .from('administrador')
    .delete()
    .eq('id_usuario', idUsuario)

  if (error) {
    await avisar({ titulo: 'Não foi possível concluir', texto: mensagemErro(error, 'Tente de novo em instantes.') })
    return
  }
  carregarEquipe()
}

function carregarMeusDados() {
  if (!usuarioAtual) return
  document.getElementById('meus-nome').value = usuarioAtual.nome ?? ''
  document.getElementById('meus-email').value = usuarioAtual.email ?? ''
  document.getElementById('meus-telefone').value = usuarioAtual.fone ?? ''
}

document.getElementById('form-meus-dados')?.addEventListener('submit', async (e) => {
  e.preventDefault()
  esconderAviso('aviso-meus-dados')

  const nome = document.getElementById('meus-nome').value.trim()
  const email = document.getElementById('meus-email').value.trim()
  const fone = document.getElementById('meus-telefone').value.trim()
  const senha = document.getElementById('meus-senha').value
  const senhaConfirma = document.getElementById('meus-senha-confirma').value

  if (!nome || !email) return aviso('aviso-meus-dados', 'Nome e e-mail são obrigatórios.', 'bad')
  if (senha && senha.length < 8) return aviso('aviso-meus-dados', 'A senha precisa ter pelo menos 8 caracteres.', 'bad')
  if (senha && senha !== senhaConfirma) return aviso('aviso-meus-dados', 'As senhas não conferem.', 'bad')

  // Trocar senha ou e-mail do login exige a senha ATUAL (confirmada de verdade)
  const senhaAtual = document.getElementById('meus-senha-atual').value
  if (senha || email !== usuarioAtual.email) {
    if (!senhaAtual) return aviso('aviso-meus-dados', 'Para trocar a senha ou o e-mail, digite a senha atual.', 'bad')
    const { error: errConf } = await supabase.auth.signInWithPassword({ email: usuarioAtual.email, password: senhaAtual })
    if (errConf) return aviso('aviso-meus-dados', 'A senha atual não confere.', 'bad')
  }

  const btn = e.target.querySelector('button[type="submit"]')
  btn.disabled = true
  btn.textContent = 'Salvando...'

  const { error: errU } = await supabase
    .from('usuario')
    .update({ nome })
    .eq('id', usuarioAtual.id)

  if (errU) {
    aviso('aviso-meus-dados', mensagemErro(errU, 'Não foi possível salvar os dados.'), 'bad')
    btn.disabled = false
    btn.textContent = 'Salvar meus dados'
    return
  }

  const { error: errF } = await supabase
    .from('administrador')
    .update({ fone })
    .eq('id_usuario', usuarioAtual.id)

  if (errF) {
    aviso('aviso-meus-dados', mensagemErro(errF, 'Não foi possível salvar o telefone.'), 'bad')
    btn.disabled = false
    btn.textContent = 'Salvar meus dados'
    return
  }

  const authUpdate = {}
  if (email !== usuarioAtual.email) authUpdate.email = email
  if (senha) authUpdate.password = senha

  if (Object.keys(authUpdate).length > 0) {
    const { error: errA } = await supabase.auth.updateUser(authUpdate)
    if (errA) {
      aviso('aviso-meus-dados', 'Dados salvos, mas o login não foi atualizado. ' + mensagemErro(errA, 'Tente de novo.'), 'warn')
      btn.disabled = false
      btn.textContent = 'Salvar meus dados'
      return
    }
    if (authUpdate.email) {
      await supabase.from('usuario').update({ email }).eq('id', usuarioAtual.id)
    }
  }

  usuarioAtual.nome = nome
  usuarioAtual.email = email
  usuarioAtual.fone = fone
  document.getElementById('meus-senha').value = ''
  document.getElementById('meus-senha-confirma').value = ''
  document.getElementById('meus-senha-atual').value = ''
  if (authUpdate.password) await supabase.auth.signOut({ scope: 'others' }).catch(() => {})

  aviso('aviso-meus-dados', 'Dados salvos com sucesso!', 'ok')
  carregarEquipe()

  btn.disabled = false
  btn.textContent = 'Salvar meus dados'
})

// Cria a conta de login SEM trocar a sessão de quem está logado. Se usássemos o
// mesmo cliente, o signUp (com confirmação de e-mail desligada) entraria na conta
// nova e o administrador atual perderia o acesso no meio da operação.
async function criarContaIsolada(email, password, nome) {
  const url = configSupabase.SUPABASE_URL
  const chave = configSupabase.SUPABASE_ANON_KEY
  if (!url || !chave) return supabase.auth.signUp({ email, password, options: { data: { nome } } })
  const { createClient } = await import('../vendor/supabase-js.esm.js')
  const isolado = createClient(url, chave, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'trama-criacao-admin' }
  })
  return isolado.auth.signUp({ email, password, options: { data: { nome } } })
}

document.getElementById('form-add-admin')?.addEventListener('submit', async (e) => {
  e.preventDefault()
  esconderAviso('aviso-add-admin')

  const nome = document.getElementById('add-nome').value.trim()
  const email = document.getElementById('add-email').value.trim().toLowerCase()
  const fone = document.getElementById('add-telefone').value.trim()
  const senha = document.getElementById('add-senha').value
  const senhaConfirma = document.getElementById('add-senha-confirma').value

  if (!nome || !email || !senha) return aviso('aviso-add-admin', 'Nome, e-mail e senha são obrigatórios.', 'bad')
  if (senha.length < 6) return aviso('aviso-add-admin', 'A senha precisa ter pelo menos 6 caracteres.', 'bad')
  if (senha !== senhaConfirma) return aviso('aviso-add-admin', 'As senhas não conferem.', 'bad')

  const btn = e.target.querySelector('button[type="submit"]')
  btn.disabled = true
  btn.textContent = 'Adicionando...'

  const { data: authData, error: errAuth } = await criarContaIsolada(email, senha, nome)

  if (errAuth || !authData?.user) {
    aviso('aviso-add-admin', traduzirErroAuth(errAuth, 'Erro ao criar conta.'), 'bad')
    btn.disabled = false
    btn.textContent = '+ Adicionar administrador'
    return
  }
  // O Supabase devolve "sucesso" sem identidades quando o e-mail já existe
  if (authData.user.identities && authData.user.identities.length === 0) {
    aviso('aviso-add-admin', 'Este e-mail já tem cadastro na plataforma.', 'bad')
    btn.disabled = false
    btn.textContent = '+ Adicionar administrador'
    return
  }

  // Banco antigo: o administrador exige usuario.id_tipo = 1 e id_situacao = 1 (chave
  // composta). Sem isso o usuário nascia sem tipo e NÃO virava administrador: no login
  // ele caía em "criar empreendimento". No banco novo essas colunas não existem, então
  // tentamos com elas e, se o banco disser que a coluna não existe, repetimos sem elas.
  const base = { nome, email, auth_id: authData.user.id }
  let { data: novoUsuario, error: errU } = await supabase
    .from('usuario')
    .insert({ ...base, id_tipo: 1, id_situacao: 1 })
    .select('id')
    .maybeSingle()
  if (errU && /id_tipo|id_situacao|column|schema cache/i.test((errU.message || '') + ' ' + (errU.code || ''))) {
    ;({ data: novoUsuario, error: errU } = await supabase
      .from('usuario')
      .insert(base)
      .select('id')
      .maybeSingle())
  }

  if (errU) {
    aviso('aviso-add-admin', 'A conta foi criada, mas não foi possível salvar o usuário. ' + mensagemErro(errU, 'Tente de novo.'), 'warn')
    btn.disabled = false
    btn.textContent = '+ Adicionar administrador'
    return
  }

  const { error: errAdm } = await supabase
    .from('administrador')
    .insert({ id_usuario: novoUsuario.id, situacao: 'ativo', fone: fone || null })

  if (errAdm) {
    aviso('aviso-add-admin', 'O usuário foi criado, mas não foi possível torná-lo administrador. ' + mensagemErro(errAdm, 'Tente de novo.'), 'warn')
    btn.disabled = false
    btn.textContent = '+ Adicionar administrador'
    return
  }

  aviso('aviso-add-admin', `${nome} adicionado(a) com sucesso! Ele(a) precisará confirmar o e-mail antes de entrar.`, 'ok')
  e.target.reset()
  btn.disabled = false
  btn.textContent = '+ Adicionar administrador'
  carregarEquipe()
})

document.getElementById('btn-sair')?.addEventListener('click', async (e) => {
  e.preventDefault()
  await supabase.auth.signOut()
  window.location.href = '../index.html'
})

;(async () => {
  const sessao = await supabase.auth.getSession()
  if (!sessao.data.session) {
    window.location.href = 'entrar.html'
    return
  }

  const { data: u } = await supabase
    .from('usuario')
    .select('id, nome, email')
    .eq('auth_id', sessao.data.session.user.id)
    .maybeSingle()

  if (!u) { window.location.href = 'entrar.html'; return }

  const isAdm = await ehAdministrador(u.id)
  if (!isAdm) { window.location.href = 'entrar.html'; return }

  const { data: admDados } = await supabase
    .from('administrador')
    .select('fone')
    .eq('id_usuario', u.id)
    .maybeSingle()

  usuarioAtual = { ...u, fone: admDados?.fone ?? '' }

  const topoNome = document.getElementById('topo-nome')
  const topoInicial = document.getElementById('topo-inicial')
  if (topoNome) topoNome.textContent = u.nome
  if (topoInicial) topoInicial.textContent = iniciais(u.nome)

  const sbFoto = document.getElementById('sidebar-foto')
  if (sbFoto) {
    sbFoto.innerHTML = `<span style="font-size:1.1rem;font-weight:700;color:#fff">${escapar(iniciais(u.nome))}</span>`
    sbFoto.style.background = corAvatar(u.nome)
  }
  const sbNome = document.querySelector('.sidebar-nome')
  if (sbNome) sbNome.textContent = u.nome

  carregarMeusDados()
  await carregarEquipe()
})()