import { supabase } from './supabase.js'

const btnEnviar = document.getElementById('btn-enviar')
const campoEmail = document.getElementById('campo-email')
const aviso = document.getElementById('aviso')
const formRecuperar = document.getElementById('form-recuperar')
const formSucesso = document.getElementById('form-sucesso')

function mostrarErro(msg) {
  aviso.textContent = msg
  aviso.className = 'aviso bad'
  aviso.style.display = ''
}

btnEnviar.addEventListener('click', async () => {
  const email = campoEmail.value.trim()
  if (!email) { mostrarErro('Informe seu e-mail.'); campoEmail.focus(); return }

  btnEnviar.disabled = true
  btnEnviar.textContent = 'Enviando…'
  aviso.style.display = 'none'

  // O link do e-mail leva direto para a página de nova senha deste mesmo site.
  // IMPORTANTE: esta URL precisa estar em Authentication > URL Configuration >
  // Redirect URLs no painel do Supabase (veja sql/00_LEIA_ME.md). Se não estiver,
  // o Supabase cai na Site URL e o index.html repassa o link para cá.
  const redirectTo = new URL('redefinir-senha.html', location.href).href
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo })

  btnEnviar.disabled = false
  btnEnviar.textContent = 'Enviar link de recuperação'

  if (error) {
    console.error(error)
    const limite = error.status === 429 || /rate|limit/i.test(error.code || error.message || '')
    const semSmtp = /not authorized|not_authorized/i.test((error.code || '') + ' ' + (error.message || ''))
    mostrarErro(semSmtp
      ? 'O envio de e-mails ainda não está liberado neste ambiente. Avise a administração da plataforma.'
      : limite
      ? 'Muitos pedidos em pouco tempo. Espere alguns minutos e tente de novo.'
      : 'Não foi possível enviar o e-mail agora. Confira o endereço e tente de novo em instantes.')
    return
  }

  // Exibe tela de sucesso mesmo que o e-mail não exista (evita enumeração de usuários)
  formRecuperar.style.display = 'none'
  document.querySelector('.auth-titulo').style.display = 'none'
  document.querySelector('.auth-link').style.display = 'none'
  formSucesso.style.display = ''
})

campoEmail.addEventListener('keydown', e => { if (e.key === 'Enter') btnEnviar.click() })
