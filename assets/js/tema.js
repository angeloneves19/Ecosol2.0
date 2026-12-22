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

// Imagem que não carrega (link quebrado, serviço fora do ar, sem internet):
// troca a figura quebrada por um bloco neutro, em vez de mostrar o texto alternativo.
function trocarPorBloco(img) {
  if (img.dataset.falhou) return
  img.dataset.falhou = '1'
  const bloco = document.createElement('div')
  bloco.className = 'foto-vazia'
  bloco.setAttribute('role', 'img')
  bloco.setAttribute('aria-label', 'Imagem indisponível')
  img.replaceWith(bloco)
}
// O evento "error" não sobe pela página, por isso o ouvinte usa a fase de captura.
document.addEventListener('error', (e) => {
  if (e.target instanceof HTMLImageElement) trocarPorBloco(e.target)
}, true)
// Imagens que já tinham falhado antes deste script carregar.
window.addEventListener('load', () => {
  document.querySelectorAll('img').forEach((img) => {
    if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) trocarPorBloco(img)
  })
})
