import { supabase } from './supabase.js'
import { meuEmpreendimento, ligarBotaoSair, SITUACOES } from './sessao.js'
import { escapar, mensagemErro, idsNatureza } from './util.js'

const mnavSair = document.getElementById('mnav-sair-emp')
if (mnavSair) {
  mnavSair.addEventListener('click', e => {
    e.preventDefault()
    document.getElementById('btn-sair').click()
  })
}

let tipos = []
let naturezaSelecionada = null

let fotosExistentes = []
let fotosNovas      = []
let fotosRemover    = []
let situacaoAtualItem = null

function mostrarMensagem(msg, tipo = 'erro', persistente = false) {
  const el = document.getElementById('msg-topo')
  if (!el) return
  el.className = `aviso ${tipo}`
  el.textContent = msg
  el.style.display = ''
  el.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  if (!persistente) setTimeout(() => { el.style.display = 'none' }, 5000)
}

function renderFotos() {
  const galeria = document.getElementById('fotos-galeria')
  galeria.innerHTML = ''

  const totalExistentes = fotosExistentes.length
  const total = totalExistentes + fotosNovas.length
  if (!total) return

  fotosExistentes.forEach((f, i) => {
    const div = document.createElement('div')
    div.className = 'foto-mini'
    div.innerHTML = `
      <img src="${escapar(f.url_imagem)}" alt="Foto">
      ${i === 0 ? '<span class="foto-mini-label">Capa</span>' : ''}
      <button type="button" class="foto-mini-remover" aria-label="Remover foto">✕</button>
    `
    div.querySelector('.foto-mini-remover').addEventListener('click', () => {
      fotosRemover.push(f.id)
      fotosExistentes = fotosExistentes.filter(x => x.id !== f.id)
      renderFotos()
    })
    galeria.appendChild(div)
  })

  fotosNovas.forEach((f, i) => {
    const eCapa = totalExistentes === 0 && i === 0
    const div = document.createElement('div')
    div.className = 'foto-mini'
    div.innerHTML = `
      <img src="${f.preview}" alt="Nova foto">
      ${eCapa ? '<span class="foto-mini-label">Capa</span>' : ''}
      <button type="button" class="foto-mini-remover" aria-label="Remover foto">✕</button>
    `
    div.querySelector('.foto-mini-remover').addEventListener('click', () => {
      URL.revokeObjectURL(f.preview)
      fotosNovas.splice(i, 1)
      renderFotos()
    })
    galeria.appendChild(div)
  })
}

function adicionarArquivos(files) {
  for (const file of files) {
    if (!file.type.startsWith('image/')) {
      mostrarMensagem(`"${file.name}" não é uma imagem válida.`)
      continue
    }
    if (file.size > 5 * 1024 * 1024) {
      mostrarMensagem(`"${file.name}" passa de 5 MB — reduza e tente de novo.`)
      continue
    }
    fotosNovas.push({ file, preview: URL.createObjectURL(file) })
  }
  renderFotos()
}

function renderTipos(idNatureza, tiposPreSelecionados = []) {
  const grid = document.getElementById('tipos-grid')
  grid.innerHTML = ''
  tipos
    .filter(t => t.id_natureza === idNatureza)
    .forEach(t => {
      const label = document.createElement('label')
      label.className = 'tipo-chip'

      const cb = document.createElement('input')
      cb.type = 'checkbox'
      cb.value = t.id
      cb.checked = tiposPreSelecionados.includes(t.id)
      if (cb.checked) label.classList.add('marcado')

      cb.addEventListener('change', () => label.classList.toggle('marcado', cb.checked))

      label.appendChild(cb)
      label.appendChild(document.createTextNode(t.nome))
      grid.appendChild(label)
    })
  document.getElementById('campo-tipos').style.display = ''
}

function selecionarNatureza(idNatureza, tiposPreSelecionados = []) {
  naturezaSelecionada = idNatureza
  document.querySelectorAll('.natureza-btn').forEach(btn => {
    btn.classList.toggle('ativo', parseInt(btn.dataset.natureza) === idNatureza)
  })
  renderTipos(idNatureza, tiposPreSelecionados)
}

function getTiposSelecionados() {
  return Array.from(document.querySelectorAll('#tipos-grid input:checked'))
    .map(cb => parseInt(cb.value))
}

async function sincronizarTipos(idItem, tiposIds) {
  const falhas = []
  const { error: delErr } = await supabase.from('item_tipo_de_item').delete().eq('id_item', idItem)
  if (delErr) { console.warn('Erro ao limpar tipos:', delErr.message); falhas.push('tipos: ' + delErr.message) }

  if (tiposIds.length > 0) {
    const rows = tiposIds.map(id_tipo => ({ id_item: idItem, id_tipo_de_item: id_tipo }))
    const { error: insErr } = await supabase.from('item_tipo_de_item').insert(rows)
    if (insErr) { console.warn('Erro ao inserir tipos:', insErr.message); falhas.push('tipos: ' + insErr.message) }
  }
  return falhas
}

async function sincronizarFotos(idItem, empId) {
  const falhas = []
  for (const idFoto of fotosRemover) {
    const { data: fotoRow } = await supabase
      .from('foto_item').select('url_imagem').eq('id', idFoto).single()

    if (fotoRow?.url_imagem) {
      try {
        const url = new URL(fotoRow.url_imagem)
        const path = decodeURIComponent(url.pathname).split('/fotos/').pop()
        if (path) await supabase.storage.from('fotos').remove([path])
      } catch (_) {}
    }
    await supabase.from('foto_item').delete().eq('id', idFoto)
  }

  const seqBase = fotosExistentes.length
    ? Math.max(...fotosExistentes.map(f => f.seq)) + 1
    : 1

  for (let i = 0; i < fotosNovas.length; i++) {
    const { file } = fotosNovas[i]
    const rawExt = file.name.split('.').pop().toLowerCase()
    const ext = /^(jpg|jpeg|png|webp|gif)$/.test(rawExt) ? rawExt : 'jpg'
    const path = `itens/${empId}/${Date.now()}-${i}.${ext}`
    const { error: upErr } = await supabase.storage
      .from('fotos').upload(path, file, { upsert: true })
    if (upErr) { console.warn('Erro upload foto:', upErr.message); falhas.push(file.name + ': ' + upErr.message); continue }
    const { data: { publicUrl } } = supabase.storage.from('fotos').getPublicUrl(path)
    const { error: fotoErr } = await supabase.from('foto_item').insert({ id_item: idItem, url_imagem: publicUrl, seq: seqBase + i })
    if (fotoErr) { console.warn('Erro ao registrar foto:', fotoErr.message); falhas.push(file.name + ': ' + fotoErr.message) }
  }
  return falhas
}

async function init() {
  const dados = await meuEmpreendimento()
  if (!dados?.empreendimento) { window.location.href = 'cadastrar.html'; return }

  const { usuario: info, empreendimento: empDados } = dados
  const empId = empDados?.id

  // Pausado, suspenso, recusado ou excluído: vai para a tela de status correspondente
  if ([3, 4, 5, 6].includes(empDados?.id_situacao)) { window.location.href = SITUACOES[empDados.id_situacao].pagina; return }

  if (!empId) {
    document.querySelector('.app-content').innerHTML =
      '<div class="aviso warn" style="margin:32px">Você não possui um empreendimento vinculado. <a href="perfil.html">Configure o seu perfil</a>.</div>'
    return
  }

  const nome = info?.nome || info?.email || '?'
  document.getElementById('topo-nome').textContent = nome
  document.getElementById('sidebar-nome').textContent = nome
  const ini = nome[0].toUpperCase()
  document.getElementById('topo-inicial').textContent = ini
  document.getElementById('sidebar-inicial').textContent = ini
  ligarBotaoSair()

  if (empDados?.foto_url) {
    const imgHtml = `<img src="${escapar(empDados.foto_url)}" alt="${escapar(empDados.nome)}" style="width:100%;height:100%;object-fit:cover;border-radius:inherit">`
    const sbFoto = document.getElementById('sidebar-inicial')?.parentElement
    if (sbFoto) sbFoto.innerHTML = imgHtml
    const topoAv = document.getElementById('topo-inicial')?.parentElement
    if (topoAv) topoAv.innerHTML = imgHtml
  }

  const { data: tiposData } = await supabase
    .from('tipo_de_item').select('id, nome, id_natureza').order('id')
  tipos = tiposData || []

  // data-natureza="1" é o botão Produto e "2" o botão Serviço. Troca pelos ids reais do banco.
  const idsNat = await idsNatureza(supabase)
  document.querySelectorAll('.natureza-btn').forEach(btn => {
    btn.dataset.natureza = String(btn.dataset.natureza === '2' ? idsNat.servico : idsNat.produto)
    btn.addEventListener('click', () => selecionarNatureza(parseInt(btn.dataset.natureza)))
  })

  const params = new URLSearchParams(window.location.search)
  const itemId = params.get('id')

  if (itemId) {
    document.getElementById('titulo-pagina').textContent = 'Editar item'
    document.getElementById('subtitulo-pagina').textContent = 'Atualize as informações deste item.'

    const { data: item } = await supabase
      .from('item')
      .select('id, nome, descricao, preco_atual, preco_atual_visivel, estoque, estoque_visivel, unidade, id_tipo, id_empreendimento, id_situacao')
      .eq('id', itemId)
      .single()

    if (!item || item.id_empreendimento !== empId) {
      mostrarMensagem('Item não encontrado ou sem permissão de acesso.', 'erro', true)
      setTimeout(() => window.location.href = 'itens.html', 2000)
      return
    }

    document.getElementById('item-nome').value = item.nome || ''
    document.getElementById('item-descricao').value = item.descricao || ''
    document.getElementById('item-preco').value = item.preco_atual || ''
    const selUnd = document.getElementById('item-unidade')
    const und = item.unidade || 'na'
    // Valor antigo digitado à mão (ex.: "hora"): mantém como opção para não perder
    if (![...selUnd.options].some(o => o.value === und)) selUnd.add(new Option(und, und))
    selUnd.value = und
    document.getElementById('item-preco-vis').checked = item.preco_atual_visivel !== false
    document.getElementById('item-estoque').value = item.estoque ?? ''
    document.getElementById('item-estoque-vis').checked = !!item.estoque_visivel
    situacaoAtualItem = item.id_situacao
    const selSit = document.getElementById('item-situacao')
    if ([2, 3, 6].includes(item.id_situacao)) {
      selSit.value = String(item.id_situacao)
    } else {
      // Suspenso/recusado pela administração: o dono não altera o status
      selSit.disabled = true
      const aviso = document.getElementById('item-situacao-aviso')
      aviso.textContent = 'Este item foi suspenso ou recusado pela administração. Entre em contato com a equipe da plataforma.'
      aviso.style.display = ''
    }

    const { data: fotosDB } = await supabase
      .from('foto_item').select('id, url_imagem, seq').eq('id_item', itemId).order('seq')
    fotosExistentes = fotosDB || []
    renderFotos()

    const { data: itemTipos } = await supabase
      .from('item_tipo_de_item').select('id_tipo_de_item').eq('id_item', itemId)
    const tiposExistentes = (itemTipos || []).map(r => r.id_tipo_de_item)

    if (tiposExistentes.length > 0) {
      const primTipo = tipos.find(t => t.id === tiposExistentes[0])
      if (primTipo) selecionarNatureza(primTipo.id_natureza, tiposExistentes)
    } else if (item.id_tipo) {
      const tipo = tipos.find(t => t.id === item.id_tipo)
      if (tipo) selecionarNatureza(tipo.id_natureza, [item.id_tipo])
    }
  }

  const uploadArea = document.getElementById('upload-area')
  const inputFoto  = document.getElementById('input-foto')

  document.getElementById('btn-escolher-foto').addEventListener('click', () => inputFoto.click())

  uploadArea.addEventListener('dragover',  e => { e.preventDefault(); uploadArea.classList.add('drag-over') })
  uploadArea.addEventListener('dragleave', () => uploadArea.classList.remove('drag-over'))
  uploadArea.addEventListener('drop', e => {
    e.preventDefault()
    uploadArea.classList.remove('drag-over')
    adicionarArquivos(e.dataTransfer.files)
  })
  inputFoto.addEventListener('change', e => {
    adicionarArquivos(e.target.files)
    e.target.value = ''
  })

  document.getElementById('btn-salvar').addEventListener('click', async () => {
    const btn = document.getElementById('btn-salvar')
    const nomeVal = document.getElementById('item-nome').value.trim()
    const tiposIds = getTiposSelecionados()

    if (!nomeVal) {
      mostrarMensagem('Informe o nome do item antes de salvar.')
      return
    }
    if (!naturezaSelecionada) {
      mostrarMensagem('Selecione se é Produto ou Serviço.')
      return
    }
    if (tiposIds.length === 0) {
      mostrarMensagem('Marque pelo menos um tipo para este item.')
      return
    }

    btn.disabled = true
    btn.textContent = 'Salvando…'

    const precoVal = parseFloat(document.getElementById('item-preco').value) || 0

    const payload = {
      nome:                nomeVal,
      descricao:           document.getElementById('item-descricao').value.trim() || null,
      preco_atual:         precoVal,
      preco_atual_visivel: precoVal > 0 && document.getElementById('item-preco-vis').checked,
      estoque:             Math.max(0, parseInt(document.getElementById('item-estoque').value, 10) || 0),
      estoque_visivel:     document.getElementById('item-estoque-vis').checked,
      unidade:             document.getElementById('item-unidade').value.trim() || 'na',
      id_tipo:             tiposIds[0],
      id_natureza:         naturezaSelecionada,
      id_empreendimento:   empId
    }

    // Só o status que o dono controla (Disponível/Indisponível) vai no envio
    if (!itemId || [2, 3].includes(situacaoAtualItem)) {
      payload.id_situacao = parseInt(document.getElementById('item-situacao').value, 10)
    }

    let err = null
    let idItemSalvo = itemId ? parseInt(itemId) : null

    if (itemId) {
      const { error } = await supabase.from('item').update(payload).eq('id', itemId).eq('id_empreendimento', empId)
      err = error
    } else {
      const { data: novoItem, error } = await supabase.from('item').insert(payload).select('id').single()
      err = error
      if (!err) idItemSalvo = novoItem.id
    }

    if (err) {
      mostrarMensagem(mensagemErro(err, 'Não foi possível salvar o item.'), 'erro', true)
      btn.disabled = false
      btn.textContent = 'Salvar item'
      return
    }

    const falhasTipos = await sincronizarTipos(idItemSalvo, tiposIds)
    const falhasFotos = await sincronizarFotos(idItemSalvo, empId)
    const falhas = [...falhasTipos, ...falhasFotos]

    // O item já foi salvo. Se algo secundário falhou, avisa antes de sair (nada some em silêncio).
    if (falhas.length) {
      alert('O item foi salvo, mas houve problema em: \n- ' + falhas.join('\n- ') + '\n\nAbra o item para editar e tentar de novo.')
    }

    window.location.href = 'itens.html'
  })
}

init()

import './mnav-ativo.js'