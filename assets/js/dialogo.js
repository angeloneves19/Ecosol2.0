// Janelas de confirmação do site, no lugar de confirm() e prompt() do navegador.
// As do navegador mostram "127.0.0.1:5500 diz" ou o endereço do site, não seguem o
// tema e não deixam pedir um motivo com contador. Aqui o visual é o do site e o
// teclado funciona: Esc cancela, Tab fica dentro da janela, o foco volta no fim.
//
// confirmar({ titulo, texto, rotuloConfirmar, perigo })  -> Promise<boolean>
// pedirMotivo({ titulo, texto, rotuloConfirmar, obrigatorio, maximo, perigo })
//    -> Promise<string | null>   (null = cancelou; string = motivo já com trim)

let contador = 0

function criar({ titulo, texto, rotuloConfirmar, perigo, campo, semCancelar }) {
  const id = 'dlg' + (++contador)
  const fundo = document.createElement('div')
  fundo.className = 'dlg-fundo'

  const caixa = document.createElement('div')
  caixa.className = 'dlg-caixa'
  caixa.setAttribute('role', 'dialog')
  caixa.setAttribute('aria-modal', 'true')
  caixa.setAttribute('aria-labelledby', id + '-t')
  if (texto) caixa.setAttribute('aria-describedby', id + '-d')

  const h = document.createElement('h2')
  h.className = 'dlg-titulo'
  h.id = id + '-t'
  h.textContent = titulo
  caixa.append(h)

  if (texto) {
    const p = document.createElement('p')
    p.className = 'dlg-texto'
    p.id = id + '-d'
    p.textContent = texto
    caixa.append(p)
  }

  let area = null, cont = null, erro = null
  if (campo) {
    const rot = document.createElement('label')
    rot.className = 'dlg-rotulo'
    rot.htmlFor = id + '-m'
    rot.textContent = campo.rotulo
    area = document.createElement('textarea')
    area.id = id + '-m'
    area.className = 'dlg-area'
    area.rows = 4
    area.maxLength = campo.maximo
    area.placeholder = campo.placeholder || ''
    cont = document.createElement('div')
    cont.className = 'dlg-contador'
    cont.textContent = `0/${campo.maximo}`
    erro = document.createElement('div')
    erro.className = 'dlg-erro'
    erro.setAttribute('role', 'alert')
    erro.hidden = true
    area.addEventListener('input', () => {
      cont.textContent = `${area.value.length}/${campo.maximo}`
      erro.hidden = true
      area.removeAttribute('aria-invalid')
    })
    caixa.append(rot, area, erro, cont)
  }

  const botoes = document.createElement('div')
  botoes.className = 'dlg-botoes'
  const cancelar = document.createElement('button')
  cancelar.type = 'button'
  cancelar.className = 'botao ghost'
  cancelar.textContent = 'Cancelar'
  const ok = document.createElement('button')
  ok.type = 'button'
  ok.className = 'botao ' + (perigo ? 'perigo-solido' : 'primario')
  ok.textContent = rotuloConfirmar || 'Confirmar'
  if (semCancelar) botoes.append(ok)
  else botoes.append(cancelar, ok)
  caixa.append(botoes)

  fundo.append(caixa)
  return { fundo, caixa, area, erro, ok, cancelar }
}

function abrir(cfg, validar) {
  return new Promise((resolve) => {
    const anterior = document.activeElement
    const { fundo, caixa, area, erro, ok, cancelar } = criar(cfg)
    document.body.append(fundo)
    document.body.classList.add('dlg-aberto')

    function fechar(valor) {
      document.removeEventListener('keydown', teclas, true)
      fundo.remove()
      if (!document.querySelector('.dlg-fundo')) document.body.classList.remove('dlg-aberto')
      if (anterior && anterior.focus) anterior.focus()
      resolve(valor)
    }

    function confirmar() {
      if (validar) {
        const msg = validar(area.value)
        if (msg) {
          erro.textContent = msg
          erro.hidden = false
          area.setAttribute('aria-invalid', 'true')
          area.focus()
          return
        }
      }
      fechar(area ? area.value.trim() : true)
    }

    function teclas(e) {
      if (e.key === 'Escape') { e.preventDefault(); fechar(area ? null : false); return }
      if (e.key === 'Tab') {
        const foc = [...caixa.querySelectorAll('textarea, button')]
        const a = foc[0], z = foc[foc.length - 1]
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus() }
        else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus() }
      }
    }

    ok.addEventListener('click', confirmar)
    cancelar.addEventListener('click', () => fechar(area ? null : false))
    fundo.addEventListener('mousedown', (e) => { if (e.target === fundo) fechar(area ? null : false) })
    document.addEventListener('keydown', teclas, true)
    // Sem campo de texto, o foco inicial vai em Cancelar: Enter sem querer não confirma uma ação destrutiva.
    ;(area || (cfg.semCancelar ? ok : cancelar)).focus()
  })
}

export function confirmar({ titulo, texto = '', rotuloConfirmar = 'Confirmar', perigo = false }) {
  return abrir({ titulo, texto, rotuloConfirmar, perigo, campo: null }, null)
}

export function pedirMotivo({
  titulo, texto = '', rotuloConfirmar = 'Confirmar', obrigatorio = true, maximo = 500, perigo = true,
  rotulo = 'Motivo', placeholder = 'Explique em poucas palavras. O empreendedor vai ler esta mensagem.',
}) {
  return abrir(
    { titulo, texto, rotuloConfirmar, perigo, campo: { rotulo, maximo, placeholder } },
    (valor) => (obrigatorio && !valor.trim() ? 'Escreva o motivo para continuar.' : '')
  )
}

// Aviso com um botão só (no lugar de alert()).
export function avisar({ titulo, texto = '', rotulo = 'Entendi' }) {
  return abrir({ titulo, texto, rotuloConfirmar: rotulo, perigo: false, campo: null, semCancelar: true }, null)
}
