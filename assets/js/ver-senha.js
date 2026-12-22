// Botão "olhinho" em todo campo de senha: mostra/oculta o que foi digitado.
// Script clássico (sem módulo), compatível com a CSP script-src 'self'.
(function () {
  const OLHO = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>'
  const OLHO_CORTADO = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a18.5 18.5 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>'

  function ligar(input) {
    if (input.dataset.verSenha) return
    input.dataset.verSenha = '1'

    const envolt = document.createElement('div')
    envolt.className = 'senha-wrap'
    input.parentNode.insertBefore(envolt, input)
    envolt.appendChild(input)

    const botao = document.createElement('button')
    botao.type = 'button'
    botao.className = 'senha-olho'
    botao.setAttribute('aria-label', 'Mostrar senha')
    botao.setAttribute('aria-pressed', 'false')
    botao.innerHTML = OLHO
    envolt.appendChild(botao)

    botao.addEventListener('click', () => {
      const mostrar = input.type === 'password'
      input.type = mostrar ? 'text' : 'password'
      botao.innerHTML = mostrar ? OLHO_CORTADO : OLHO
      botao.setAttribute('aria-label', mostrar ? 'Ocultar senha' : 'Mostrar senha')
      botao.setAttribute('aria-pressed', mostrar ? 'true' : 'false')
      input.focus()
    })
  }

  function iniciar() {
    document.querySelectorAll('input[type="password"]').forEach(ligar)
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar)
  else iniciar()
})()
