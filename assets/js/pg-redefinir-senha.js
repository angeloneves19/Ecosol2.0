import { supabase } from './supabase.js'

const aguardando   = document.getElementById('estado-aguardando')
const formNovaSenha = document.getElementById('form-nova-senha')
const formSucesso  = document.getElementById('form-sucesso')
const estadoErro   = document.getElementById('estado-erro')
const aviso        = document.getElementById('aviso')
const btnSalvar    = document.getElementById('btn-salvar')
const campoSenha   = document.getElementById('campo-senha')
const campoSenha2  = document.getElementById('campo-senha2')

function mostrarErro(msg) {
  aviso.textContent = msg
  aviso.className = 'aviso bad'
  aviso.style.display = ''
}

// O link do e-mail traz a sessão de recuperação na URL (#access_token=...&type=recovery,
// ou ?code=... no fluxo PKCE). O cliente do Supabase lê isso sozinho ao carregar
// e dispara PASSWORD_RECOVERY. Se o link venceu, vem #error=...&error_code=otp_expired.
const hashUrl  = new URLSearchParams(location.hash.slice(1))
const queryUrl = new URLSearchParams(location.search)
const linkComErro = hashUrl.get('error') || hashUrl.get('error_code') || queryUrl.get('error')
const parecerLinkDeRecuperacao = hashUrl.get('type') === 'recovery' || queryUrl.has('code') || queryUrl.get('recovery') === '1'

let formularioAberto = false
function abrirFormulario() {
  if (formularioAberto) return
  formularioAberto = true
  aguardando.style.display = 'none'
  estadoErro.style.display = 'none'
  formNovaSenha.style.display = ''
  campoSenha.focus()
}
function abrirErro() {
  if (formularioAberto) return
  aguardando.style.display = 'none'
  estadoErro.style.display = ''
}

if (linkComErro || !parecerLinkDeRecuperacao) {
  // Link vencido/usado, ou a página foi aberta sem link (digitando o endereço)
  abrirErro()
} else {
  supabase.auth.onAuthStateChange((event) => {
    if (event === 'PASSWORD_RECOVERY') abrirFormulario()
  })
  // Rede de segurança: se o evento passou antes de ligarmos o ouvinte, a sessão já existe.
  // Confere algumas vezes antes de desistir (leitura do link + troca do código levam um instante).
  let tentativas = 0
  const conferir = async () => {
    if (formularioAberto) return
    const { data } = await supabase.auth.getSession()
    if (data.session) { abrirFormulario(); return }
    if (++tentativas >= 8) { abrirErro(); return }
    setTimeout(conferir, 500)
  }
  setTimeout(conferir, 300)
}

btnSalvar.addEventListener('click', async () => {
  const senha  = campoSenha.value
  const senha2 = campoSenha2.value
  aviso.style.display = 'none'

  if (senha.length < 8) { mostrarErro('A senha precisa ter pelo menos 8 caracteres.'); return }
  if (senha !== senha2)  { mostrarErro('As senhas não coincidem.'); return }

  btnSalvar.disabled = true
  btnSalvar.textContent = 'Salvando…'

  const { error } = await supabase.auth.updateUser({ password: senha })

  btnSalvar.disabled = false
  btnSalvar.textContent = 'Salvar nova senha'

  if (error) {
    mostrarErro(/same|different|igual/i.test(error.message || '')
      ? 'A nova senha precisa ser diferente da atual.'
      : /weak|short|least/i.test(error.message || '')
        ? 'Essa senha é fraca demais. Use pelo menos 8 caracteres, misturando letras e números.'
        : 'Não foi possível salvar a senha. O link pode ter vencido. Peça um novo e tente de novo.')
    console.error(error)
    return
  }

  // A sessão de recuperação não deve ficar aberta: encerra todas as sessões desta
  // conta (inclusive de quem tivesse a senha antiga) e a pessoa entra com a nova.
  try { await supabase.auth.signOut({ scope: 'global' }) } catch (_) { await supabase.auth.signOut().catch(() => {}) }

  formNovaSenha.style.display = 'none'
  formSucesso.style.display = ''
})
