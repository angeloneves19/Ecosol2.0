// Aviso informativo de armazenamento local.
// O site NÃO usa cookies de análise, publicidade ou rastreamento: o aviso só informa
// o que é guardado no navegador (sessão, tema, cadastro em andamento) e leva à
// página de Cookies. Por isso tem um botão "Entendi" e não "Aceitar/Recusar".
//
// Se um dia for adicionada qualquer ferramenta não essencial (analytics, pixel, mapa
// de terceiros...), NÃO carregue o script antes de haver consentimento: troque este
// aviso por um com "Aceitar" e "Recusar" de pesos iguais e só injete o script depois
// do "Aceitar" (LGPD, art. 8º e 9º).
const CHAVE = 'trama_aviso_armazenamento'

function jaViu() { try { return localStorage.getItem(CHAVE) === '1' } catch { return false } }
function marcar() { try { localStorage.setItem(CHAVE, '1') } catch {} }

function montar() {
  if (jaViu()) return
  const base = location.pathname.includes('/pages/') ? '' : 'pages/'
  const box = document.createElement('div')
  box.className = 'aviso-armaz'
  box.setAttribute('role', 'region')
  box.setAttribute('aria-label', 'Aviso sobre armazenamento no navegador')
  const p = document.createElement('p')
  p.append('Este site não usa cookies de publicidade nem de análise. Guardamos no seu navegador só o necessário para funcionar (sua sessão, o tema escolhido e o cadastro em andamento). ')
  const a = document.createElement('a')
  a.href = base + 'cookies.html'
  a.textContent = 'Saiba mais'
  p.append(a, ' ou leia a ')
  const b = document.createElement('a')
  b.href = base + 'privacidade.html'
  b.textContent = 'Política de Privacidade'
  p.append(b, '.')
  const btn = document.createElement('button')
  btn.type = 'button'
  btn.className = 'botao'
  btn.textContent = 'Entendi'
  btn.addEventListener('click', () => { marcar(); box.remove() })
  box.append(p, btn)
  document.body.append(box)
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montar)
else montar()
