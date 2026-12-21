  import { meuEmpreendimento } from './sessao.js'
  import { escapar } from './util.js'
  // Mostra o motivo escrito pelo administrador, quando houver
  try {
    const dados = await meuEmpreendimento()
    const motivo = dados?.empreendimento?.motivo_situacao
    if (motivo) {
      const p = document.createElement('p')
      p.innerHTML = '<strong>Motivo informado pela equipe:</strong> ' + escapar(motivo)
      document.querySelector('.status-card h1').insertAdjacentElement('afterend', p)
    }
  } catch (e) { /* sem login ou sem conexão: a página continua valendo sem o motivo */ }
