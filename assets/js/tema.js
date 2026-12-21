(function () {
  const CHAVE = 'trama-tema'
  function aplicar(tema) {
    const radio = document.getElementById('tema-' + tema)
    if (radio) radio.checked = true
  }
  // localStorage pode estar bloqueado (aba anônima, política do navegador): nunca deve quebrar a página
  let salvo = null
  try { salvo = localStorage.getItem(CHAVE) } catch (_) {}
  if (salvo) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => aplicar(salvo))
    } else {
      aplicar(salvo)
    }
  }
  document.addEventListener('change', (e) => {
    const input = e.target
    if (input.name === 'tema') {
      try { localStorage.setItem(CHAVE, input.id.replace('tema-', '')) } catch (_) {}
    }
  })
})()
