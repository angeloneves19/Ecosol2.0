import { supabase } from './supabase.js'

export const SITUACOES = {
  1: { nome: 'Pendente',  classe: 'sit-pendente',  pagina: 'status-pendente.html'  },
  2: { nome: 'Ativo',     classe: 'sit-ativo',     pagina: 'painel.html'            },
  3: { nome: 'Pausado',   classe: 'sit-suspenso',  pagina: 'status-pausado.html'   },
  4: { nome: 'Suspenso',  classe: 'sit-suspenso',  pagina: 'status-suspenso.html'  },
  5: { nome: 'Recusado',  classe: 'sit-recusado',  pagina: 'status-recusado.html'  },
  6: { nome: 'Excluído',  classe: 'sit-excluido',  pagina: 'status-excluido.html'  }
}

// ── Cadastro pendente ────────────────────────────────────────────────────────
// Quando o projeto exige confirmar o e-mail, o signUp não devolve sessão e o
// empreendimento ainda não pode ser criado (precisa estar logado). Guardamos os
// dados digitados (NUNCA a senha) e concluímos no primeiro acesso confirmado.
const CHAVE_PENDENTE = 'trama_cadastro_pendente'

export function salvarCadastroPendente(dados) {
  try { localStorage.setItem(CHAVE_PENDENTE, JSON.stringify(dados)) } catch {}
}

export function temCadastroPendente() {
  try { return Boolean(localStorage.getItem(CHAVE_PENDENTE)) } catch { return false }
}

let _concluindo = null
export function concluirCadastroPendente(sessao) {
  if (_concluindo) return _concluindo
  _concluindo = (async () => {
    let p
    try { p = JSON.parse(localStorage.getItem(CHAVE_PENDENTE) || 'null') } catch { p = null }
    if (!p || !sessao?.user) return false
    if ((sessao.user.email || '').toLowerCase() !== String(p.email_usuario || '').toLowerCase()) return false

    const { data, error } = await supabase.rpc('cadastrar_empreendimento', { dados: p })
    if (error || !data?.ok) {
      console.error('Não foi possível concluir o cadastro pendente:', error || data)
      return false
    }
    try { localStorage.removeItem(CHAVE_PENDENTE) } catch {}
    return true
  })().finally(() => { _concluindo = null })
  return _concluindo
}

export async function sessaoAtual() {
  const { data } = await supabase.auth.getSession()
  return data.session
}

export async function usuarioLogado() {
  const sessao = await sessaoAtual()
  if (!sessao) return null

  const consulta = () => supabase
    .from('usuario')
    .select('id, nome, email')
    .eq('auth_id', sessao.user.id)
    .maybeSingle()

  let { data } = await consulta()

  // Confirmou o e-mail e entrou, mas o cadastro do empreendimento ficou pendente
  if (!data && temCadastroPendente() && await concluirCadastroPendente(sessao)) {
    ;({ data } = await consulta())
  }

  return data
}

export async function ehAdministrador(idUsuario) {
  // A função do banco confere "admin ATIVO" sem depender de leitura da tabela
  const viaFuncao = await supabase.rpc('e_admin_ativo')
  if (viaFuncao.data === true) return true

  const { data } = await supabase
    .from('administrador')
    .select('id_usuario')
    .eq('id_usuario', idUsuario)
    .eq('situacao', 'ativo')
    .limit(1)

  return Boolean(data?.length)
}

export async function meuEmpreendimento() {
  const usuario = await usuarioLogado()
  if (!usuario) return null

  const { data: vinculo } = await supabase
    .from('usuario_empreendimento')
    .select('id_empreendimento')
    .eq('id_usuario', usuario.id)
    .maybeSingle()

  if (!vinculo) return { usuario, empreendimento: null }

  const { data: empreendimento } = await supabase
    .from('empreendimento')
    .select('*, categoria_de_empreendimento(nome)')
    .eq('id', vinculo.id_empreendimento)
    .maybeSingle()

  return { usuario, empreendimento }
}

export async function exigirEmpreendimento() {
  const dados = await meuEmpreendimento()

  if (!dados || !dados.empreendimento) {
    window.location.href = 'cadastrar.html'
    return null
  }

  return dados
}

export async function protegerPagina() {
  const sessao = await sessaoAtual()
  if (!sessao) {
    window.location.href = 'entrar.html'
    return false
  }
  return true
}

export async function sair() {
  await supabase.auth.signOut()
  window.location.href = '../index.html'
}

export function ligarBotaoSair() {
  const btnSair = document.getElementById('btn-sair')
  if (btnSair) {
    btnSair.addEventListener('click', async (evento) => {
      evento.preventDefault()
      await sair()
    })
  }

  for (const link of document.querySelectorAll('.menu .botao')) {
    if (link.textContent.trim() !== 'Sair') continue
    link.addEventListener('click', async (evento) => {
      evento.preventDefault()
      await sair()
    })
  }
}