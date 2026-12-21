;(function marcarAbaAtiva() {
  const pagina = window.location.pathname.split('/').pop() || 'index.html'
  const mapa = {
    'painel.html':    'mnav-painel',
    'perfil.html':    'mnav-perfil',
    'itens.html':     'mnav-itens',
    'item-form.html': 'mnav-novo'
  }
  const id = mapa[pagina]
  if (!id) return
  const el = document.getElementById(id)
  if (el) {
    el.setAttribute('aria-current', 'page')
    document.querySelectorAll('.mobile-nav-item').forEach(a => {
      if (a.id !== id) a.removeAttribute('aria-current')
    })
  }
})()
