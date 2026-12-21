import { supabase } from './supabase.js'
import { meuEmpreendimento, ligarBotaoSair, SITUACOES } from './sessao.js'
import {
  escapar, mensagemErro, apenasDigitos, mascaraTelefone, mascaraCep, mascaraDocumento, tipoDocumento,
  ligarMascara, normalizarSite, normalizarRede
} from './util.js'

const mnavSair = document.getElementById('mnav-sair-emp')
if (mnavSair) {
  mnavSair.addEventListener('click', e => {
    e.preventDefault()
    document.getElementById('btn-sair').click()
  })
}

const formatarCep = mascaraCep

// ── Endereços (vários, cada um com "visível") ───────────────────────────────
const listaEnd = document.getElementById('lista-enderecos')
let idsEnderecosCarregados = []

function criarCartaoEndereco(end) {
  const card = document.createElement('div')
  card.className = 'form-grupo end-card'
  card.style.cssText = 'border:1px solid var(--borda,#ddd);border-radius:8px;padding:12px;margin-bottom:10px'
  if (end && end.id) card.dataset.id = end.id
  // Template estático: nenhum dado do usuário entra aqui, os valores vão por .value
  card.innerHTML = `
    <div class="form-grid">
      <div class="campo"><label>CEP</label>
        <input type="text" class="end-cep" placeholder="00000-000" maxlength="9" inputmode="numeric" autocomplete="postal-code"></div>
      <div class="campo"><label>Cidade</label>
        <input type="text" class="end-cidade" placeholder="Viamão"></div>
    </div>
    <div class="form-grid" style="grid-template-columns:2fr 1fr">
      <div class="campo"><label>Rua</label>
        <input type="text" class="end-rua" placeholder="Nome da rua"></div>
      <div class="campo"><label>Número</label>
        <input type="text" class="end-numero" placeholder="123"></div>
    </div>
    <div class="form-grid">
      <div class="campo"><label>Complemento</label>
        <input type="text" class="end-complemento" placeholder="Apto, bloco, sala…"></div>
      <div class="campo"><label>Bairro</label>
        <input type="text" class="end-bairro" placeholder="Bairro"></div>
    </div>
    <div class="form-grid" style="grid-template-columns:1fr 1fr auto;align-items:end;gap:8px">
      <div class="campo"><label>UF</label>
        <input type="text" class="end-uf" placeholder="RS" maxlength="2" style="text-transform:uppercase"></div>
      <label class="campo-check" title="Exibir este endereço no site">
        <input type="checkbox" class="end-visivel"><span>Visível no site</span>
      </label>
      <button type="button" class="botao perigo pequeno end-remover">Remover</button>
    </div>`
  const q = s => card.querySelector(s)
  q('.end-cep').value         = end?.cep ? formatarCep(end.cep) : ''
  q('.end-cidade').value      = end?.cidade || ''
  q('.end-rua').value         = end?.rua || ''
  q('.end-numero').value      = end?.numero || ''
  q('.end-complemento').value = end?.complemento || ''
  q('.end-bairro').value      = end?.bairro || ''
  q('.end-uf').value          = end?.uf || ''
  q('.end-visivel').checked   = end ? end.visivel !== false : true

  q('.end-cep').addEventListener('input', e => { e.target.value = formatarCep(e.target.value) })
  q('.end-cep').addEventListener('blur', async e => {
    const limpo = e.target.value.replace(/\D/g, '')
    if (limpo.length !== 8) return
    try {
      const r = await fetch(`https://viacep.com.br/ws/${limpo}/json/`)
      const d = await r.json()
      if (d.erro) return
      q('.end-rua').value    = d.logradouro || ''
      q('.end-bairro').value = d.bairro     || ''
      q('.end-cidade').value = d.localidade || ''
      q('.end-uf').value     = d.uf         || ''
      q('.end-numero').focus()
    } catch {}
  })
  q('.end-remover').addEventListener('click', () => card.remove())
  return card
}

function preencherEnderecos(lista) {
  listaEnd.innerHTML = ''
  ;(lista || []).forEach(e => listaEnd.appendChild(criarCartaoEndereco(e)))
  if (!(lista || []).length) listaEnd.appendChild(criarCartaoEndereco(null))
  idsEnderecosCarregados = (lista || []).map(e => e.id)
}

document.getElementById('btn-add-endereco').addEventListener('click', () => {
  const c = criarCartaoEndereco(null)
  listaEnd.appendChild(c)
  c.querySelector('.end-cep').focus()
})

function lerEnderecos(empId) {
  const lista = []
  listaEnd.querySelectorAll('.end-card').forEach(card => {
    const q = s => card.querySelector(s)
    const cep = q('.end-cep').value.replace(/\D/g, '') || null
    const rua = q('.end-rua').value.trim() || null
    if (!rua && !cep) return // cartão vazio é ignorado
    lista.push({
      id: card.dataset.id ? Number(card.dataset.id) : null,
      dados: {
        id_empreendimento: empId,
        cep, rua,
        numero:      q('.end-numero').value.trim() || null,
        complemento: q('.end-complemento').value.trim() || null,
        bairro:      q('.end-bairro').value.trim() || null,
        cidade:      q('.end-cidade').value.trim() || null,
        uf:          q('.end-uf').value.trim().toUpperCase().slice(0, 2) || null,
        visivel:     q('.end-visivel').checked,
        // O site não pede mais coordenadas: ao salvar, apaga as que existiam de antes
        latitude:    null,
        longitude:   null,
        coordenadas_visivel: false
      }
    })
  })
  return lista
}

// Sincroniza com o banco: atualiza os existentes, cria os novos, apaga os removidos
async function salvarEnderecos(empId, novos) {
  const idsMantidos = novos.filter(n => n.id).map(n => n.id)
  const erros = []

  for (const id of idsEnderecosCarregados.filter(id => !idsMantidos.includes(id))) {
    const { error } = await supabase.from('endereco').delete().eq('id', id).eq('id_empreendimento', empId)
    if (error) erros.push(mensagemErro(error, 'Endereço'))
  }
  for (let i = 0; i < novos.length; i++) {
    const payload = { ...novos[i].dados, seq: i + 1 }
    const { error } = novos[i].id
      ? await supabase.from('endereco').update(payload).eq('id', novos[i].id).eq('id_empreendimento', empId)
      : await supabase.from('endereco').insert(payload)
    if (error) erros.push(mensagemErro(error, 'Endereço'))
  }

  const { data: refeitos } = await supabase
    .from('endereco').select('*').eq('id_empreendimento', empId).order('seq')
  preencherEnderecos(refeitos)
  return erros
}

async function init() {
  const dados = await meuEmpreendimento()
  if (!dados?.empreendimento) {
    window.location.href = dados ? 'cadastrar.html' : 'entrar.html'
    return
  }

  const { usuario: info, empreendimento: emp } = dados

  // Suspenso, recusado ou excluído não edita o perfil (pausado pode, para reativar)
  if ([4, 5, 6].includes(emp.id_situacao)) { window.location.href = SITUACOES[emp.id_situacao].pagina; return }

  const nome = info?.nome || info?.email || '?'
  document.getElementById('topo-nome').textContent = nome
  document.getElementById('sidebar-nome').textContent = nome
  const ini = nome[0].toUpperCase()
  document.getElementById('topo-inicial').textContent = ini
  document.getElementById('sidebar-inicial').textContent = ini
  document.getElementById('campo-nome').value = info?.nome || ''
  document.getElementById('campo-email').value = info?.email || ''
  ligarBotaoSair()

  // Barra lateral e topo: guardamos os círculos de antemão, porque ao trocar a
  // inicial por uma foto o elemento da inicial deixa de existir.
  const circuloLateral = document.getElementById('sidebar-inicial')?.parentElement
  const circuloTopo = document.getElementById('topo-inicial')?.parentElement
  let temFotoNoCirculo = false

  // Atualiza na hora o nome (e a inicial) mostrados no topo e na lateral
  function mostrarNomeNoPainel(novoNome) {
    const n = novoNome || info?.email || '?'
    document.getElementById('topo-nome').textContent = n
    document.getElementById('sidebar-nome').textContent = n
    if (!temFotoNoCirculo) {
      const i = n[0].toUpperCase()
      const a = document.getElementById('topo-inicial'); if (a) a.textContent = i
      const b = document.getElementById('sidebar-inicial'); if (b) b.textContent = i
    }
  }

  // Atualiza na hora a foto mostrada no topo e na lateral
  function mostrarFotoNoPainel(url, texto) {
    const imgHtml = `<img src="${escapar(url)}" alt="${escapar(texto || '')}" style="width:100%;height:100%;object-fit:cover;border-radius:inherit">`
    if (circuloLateral) circuloLateral.innerHTML = imgHtml
    if (circuloTopo) circuloTopo.innerHTML = imgHtml
    temFotoNoCirculo = true
  }

  if (emp?.foto_url) mostrarFotoNoPainel(emp.foto_url, emp.nome)

  const { data: cats } = await supabase.from('categoria_de_empreendimento').select('id, nome').order('nome')
  const sel = document.getElementById('emp-categoria')
  if (cats) cats.forEach(c => {
    const opt = document.createElement('option')
    opt.value = c.id
    opt.textContent = c.nome
    sel.appendChild(opt)
  })

  const empId = emp?.id || null
  if (emp) {
    document.getElementById('emp-nome').value = emp.nome || ''
    document.getElementById('emp-descricao').value = emp.descricao || ''
    if (emp.id_categoria) sel.value = emp.id_categoria
    if (emp.foto_url) {
      document.getElementById('emp-foto-preview').innerHTML =
        `<img src="${escapar(emp.foto_url)}" alt="Foto do empreendimento" style="width:100%;height:100%;object-fit:cover;border-radius:inherit">`
    }
    // Contatos
    document.getElementById('emp-whatsapp1').value     = emp.whatsapp1  || ''
    document.getElementById('emp-whatsapp1-vis').checked = !!emp.whatsapp1_visivel
    document.getElementById('emp-whatsapp2').value     = emp.whatsapp2  || ''
    document.getElementById('emp-whatsapp2-vis').checked = !!emp.whatsapp2_visivel
    document.getElementById('emp-whatsapp3').value     = emp.whatsapp3  || ''
    document.getElementById('emp-whatsapp3-vis').checked = !!emp.whatsapp3_visivel
    document.getElementById('emp-telefone').value      = emp.telefone1  || ''
    document.getElementById('emp-telefone1-vis').checked = !!emp.telefone1_visivel
    document.getElementById('emp-telefone2').value     = emp.telefone2  || ''
    document.getElementById('emp-telefone2-vis').checked = !!emp.telefone2_visivel
    document.getElementById('emp-telefone3').value     = emp.telefone3  || ''
    document.getElementById('emp-telefone3-vis').checked = !!emp.telefone3_visivel
    document.getElementById('emp-razao-social').value  = emp.razao_social || ''
    document.getElementById('emp-razao-social-vis').checked = !!emp.razao_social_visivel
    document.getElementById('emp-email').value         = emp.email || ''
    document.getElementById('emp-email-vis').checked   = !!emp.email_visivel
    // CPF/CNPJ podem vir com espaços à direita (coluna de tamanho fixo): tira antes de usar
    const cpfSalvo = (emp.cpf || '').trim(), cnpjSalvo = (emp.cnpj || '').trim()
    document.getElementById('emp-documento').value     = mascaraDocumento(cpfSalvo || cnpjSalvo)
    document.getElementById('emp-documento-vis').checked = cpfSalvo ? !!emp.cpf_visivel : !!emp.cnpj_visivel
    document.getElementById('emp-fantasia').value      = emp.nome_fantasia || ''
    document.getElementById('emp-fantasia-vis').checked = !!emp.nome_fantasia_visivel
    document.getElementById('emp-site').value          = emp.site || ''
    document.getElementById('emp-site-vis').checked    = !!emp.site_visivel
    document.getElementById('emp-facebook').value      = emp.facebook || ''
    document.getElementById('emp-facebook-vis').checked = !!emp.facebook_visivel
    document.getElementById('emp-instagram').value     = emp.instagram || ''
    document.getElementById('emp-instagram-vis').checked = !!emp.instagram_visivel
  }

  // Máscaras (aplicadas também ao que já veio do banco)
  ;['emp-whatsapp1', 'emp-whatsapp2', 'emp-whatsapp3', 'emp-telefone', 'emp-telefone2', 'emp-telefone3']
    .forEach(id => ligarMascara(document.getElementById(id), mascaraTelefone))
  ligarMascara(document.getElementById('emp-documento'), mascaraDocumento)

  if (empId) {
    const { data: ends, error: erroEnd } = await supabase
      .from('endereco')
      .select('*')
      .eq('id_empreendimento', empId)
      .order('seq')
    if (erroEnd) console.error('Erro ao carregar endereços:', erroEnd)
    preencherEnderecos(ends)
  }

  // ── Pausar / reativar o cadastro (só quando está ativo ou pausado) ─────────
  const blocoPausa = document.getElementById('bloco-pausa')
  const btnPausa = document.getElementById('btn-pausa')
  let situacaoAtual = emp?.id_situacao
  function desenharPausa() {
    if (situacaoAtual !== 2 && situacaoAtual !== 3) { blocoPausa.style.display = 'none'; return }
    blocoPausa.style.display = ''
    const pausado = situacaoAtual === 3
    document.getElementById('pausa-texto').textContent = pausado
      ? 'Seu cadastro está pausado: os itens não aparecem na busca. Nada foi apagado.'
      : 'Use em férias ou períodos sem produção. Os itens somem da busca até você reativar. Nada é apagado.'
    btnPausa.textContent = pausado ? 'Reativar cadastro' : 'Pausar cadastro'
  }
  if (empId) {
    desenharPausa()
    btnPausa.addEventListener('click', async () => {
      const pausar = situacaoAtual === 2
      if (pausar && !confirm('Pausar o cadastro? Seus itens deixam de aparecer na busca até você reativar.')) return
      btnPausa.disabled = true
      const { data, error } = await supabase.rpc('pausar_meu_empreendimento', { p_pausar: pausar })
      btnPausa.disabled = false
      if (error || !data?.ok) {
        alert(error ? mensagemErro(error, 'Não foi possível alterar o cadastro.') : data.mensagem)
        return
      }
      situacaoAtual = data.id_situacao
      // Pausou: a área do empreendedor passa a mostrar só a tela de pausa
      window.location.href = pausar ? 'status-pausado.html' : 'painel.html'
    })
  }

  document.getElementById('btn-trocar-foto').addEventListener('click', () =>
    document.getElementById('input-foto').click()
  )
  document.getElementById('input-foto').addEventListener('change', async (e) => {
    const file = e.target.files[0]
    if (!file || !empId) return
    const ext = file.name.split('.').pop()
    const path = `empreendimentos/${empId}/logo.${ext}`
    const { error } = await supabase.storage.from('fotos').upload(path, file, { upsert: true })
    if (error) { alert(mensagemErro(error, 'Não foi possível enviar a foto.')); return }
    const { data: { publicUrl: urlBase } } = supabase.storage.from('fotos').getPublicUrl(path)
    // A foto nova usa o mesmo endereço da antiga. O ?v= obriga o navegador a buscar a nova.
    const publicUrl = urlBase + '?v=' + Date.now()
    const { error: errFoto } = await supabase.from('empreendimento').update({ foto_url: publicUrl }).eq('id', empId)
    if (errFoto) { alert(mensagemErro(errFoto, 'A foto foi enviada, mas não foi possível salvar.')); return }
    document.getElementById('emp-foto-preview').innerHTML =
      `<img src="${escapar(publicUrl)}" alt="Foto" style="width:100%;height:100%;object-fit:cover;border-radius:inherit">`
    mostrarFotoNoPainel(publicUrl, document.getElementById('emp-nome')?.value)
  })

  document.getElementById('btn-salvar').addEventListener('click', async () => {
    const btn = document.getElementById('btn-salvar')
    btn.disabled = true
    btn.textContent = 'Salvando…'

    const novoNome = document.getElementById('campo-nome').value.trim()
    const { error: eu } = await supabase.from('usuario').update({ nome: novoNome }).eq('id', info.id)

    let enderecosLidos = []
    let docTipo = null
    if (empId) {
      // Valida tudo ANTES de gravar qualquer coisa
      const valor = id => document.getElementById(id).value.trim()
      try {
        docTipo = tipoDocumento(valor('emp-documento'))
        if (docTipo === 'invalido') throw new Error('O CPF deve ter 11 números e o CNPJ, 14.')
        for (const id of ['emp-whatsapp1', 'emp-whatsapp2', 'emp-whatsapp3', 'emp-telefone', 'emp-telefone2', 'emp-telefone3']) {
          const n = apenasDigitos(valor(id)).length
          if (n && (n < 10 || n > 11)) throw new Error('Confira o telefone: use DDD + número, por exemplo (51) 99999-0000.')
        }
        if (!valor('emp-nome')) throw new Error('O nome do empreendimento não pode ficar vazio.')
        enderecosLidos = lerEnderecos(empId)
      } catch (err) {
        alert(err.message)
        btn.disabled = false
        btn.textContent = 'Salvar alterações'
        return
      }
    }

    if (empId) {
      const { error: ee } = await supabase.from('empreendimento').update({
        nome:                 document.getElementById('emp-nome').value.trim(),
        descricao:            document.getElementById('emp-descricao').value.trim() || null,
        id_categoria:         document.getElementById('emp-categoria').value || null,
        whatsapp1:            document.getElementById('emp-whatsapp1').value.trim(),
        whatsapp1_visivel:    document.getElementById('emp-whatsapp1-vis').checked,
        whatsapp2:            document.getElementById('emp-whatsapp2').value.trim(),
        whatsapp2_visivel:    document.getElementById('emp-whatsapp2-vis').checked,
        whatsapp3:            document.getElementById('emp-whatsapp3').value.trim(),
        whatsapp3_visivel:    document.getElementById('emp-whatsapp3-vis').checked,
        telefone1:            document.getElementById('emp-telefone').value.trim(),
        telefone1_visivel:    document.getElementById('emp-telefone1-vis').checked,
        telefone2:            document.getElementById('emp-telefone2').value.trim(),
        telefone2_visivel:    document.getElementById('emp-telefone2-vis').checked,
        telefone3:            document.getElementById('emp-telefone3').value.trim(),
        telefone3_visivel:    document.getElementById('emp-telefone3-vis').checked,
        razao_social:         document.getElementById('emp-razao-social').value.trim(),
        razao_social_visivel: document.getElementById('emp-razao-social-vis').checked,
        email:                document.getElementById('emp-email').value.trim(),
        email_visivel:        document.getElementById('emp-email-vis').checked,
        cpf:                  docTipo === 'cpf'  ? apenasDigitos(document.getElementById('emp-documento').value) : '',
        cnpj:                 docTipo === 'cnpj' ? apenasDigitos(document.getElementById('emp-documento').value) : '',
        cpf_visivel:          docTipo === 'cpf'  ? document.getElementById('emp-documento-vis').checked : false,
        cnpj_visivel:         docTipo === 'cnpj' ? document.getElementById('emp-documento-vis').checked : false,
        nome_fantasia:        document.getElementById('emp-fantasia').value.trim(),
        nome_fantasia_visivel: document.getElementById('emp-fantasia-vis').checked,
        site:                 normalizarSite(document.getElementById('emp-site').value),
        site_visivel:         document.getElementById('emp-site-vis').checked,
        facebook:             normalizarRede(document.getElementById('emp-facebook').value, 'https://facebook.com/'),
        facebook_visivel:     document.getElementById('emp-facebook-vis').checked,
        instagram:            normalizarRede(document.getElementById('emp-instagram').value, 'https://instagram.com/'),
        instagram_visivel:    document.getElementById('emp-instagram-vis').checked
      }).eq('id', empId)

      if (ee) {
        alert(mensagemErro(ee, 'Não foi possível salvar o empreendimento.'))
        btn.disabled = false
        btn.textContent = 'Salvar alterações'
        return
      }

      const errosEnd = await salvarEnderecos(empId, enderecosLidos)
      if (errosEnd.length) alert('Alguns endereços não foram salvos: ' + errosEnd.join('; '))
    }

    if (eu) {
      alert(mensagemErro(eu, 'Não foi possível salvar o perfil.'))
    } else {
      mostrarNomeNoPainel(novoNome)
      const msgDiv = document.getElementById('msg-topo')
      msgDiv.innerHTML = '<div class="aviso ok"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg> Perfil atualizado com sucesso!</div>'
      msgDiv.style.display = 'block'
      setTimeout(() => msgDiv.style.display = 'none', 3000)
    }
    btn.disabled = false
    btn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg> Salvar alterações'
  })
}

// ── LGPD: baixar meus dados (art. 18, II e V) ────────────────────────────────
function avisoTopo(html, tipo = 'warn') {
  const msgDiv = document.getElementById('msg-topo')
  msgDiv.innerHTML = ''
  const d = document.createElement('div')
  d.className = 'aviso ' + tipo
  d.setAttribute('role', tipo === 'ok' ? 'status' : 'alert')
  d.textContent = html
  msgDiv.append(d)
  msgDiv.style.display = 'block'
  msgDiv.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
}

// Junta tudo que a plataforma guarda da pessoa. Serve para o PDF e para o JSON.
async function coletarPacote() {
  const dados = await meuEmpreendimento()
  if (!dados) throw new Error('Faça login de novo.')
  const emp = dados.empreendimento
  const pacote = {
    gerado_em: new Date().toISOString(),
    observacao: 'Cópia dos dados da tua conta na Rede Solidária Viamão (LGPD, art. 18). A senha não é guardada por nós em texto: fica criptografada no serviço de login.',
    usuario: dados.usuario,
    empreendimento: emp,
    enderecos: [], itens: [], fotos_dos_itens: []
  }
  const extras = { categoria: emp?.categoria_de_empreendimento?.nome || '', tipos: {}, tiposDoItem: {} }
  if (emp) {
    const { data: ends } = await supabase.from('endereco').select('*').eq('id_empreendimento', emp.id)
    const { data: itens } = await supabase.from('item').select('*').eq('id_empreendimento', emp.id)
    pacote.enderecos = ends || []
    pacote.itens = itens || []
    const ids = pacote.itens.map(i => i.id)
    if (ids.length) {
      const { data: fotos } = await supabase.from('foto_item').select('*').in('id_item', ids)
      pacote.fotos_dos_itens = fotos || []
      const { data: ligacoes } = await supabase.from('item_tipo_de_item').select('id_item, id_tipo_de_item').in('id_item', ids)
      ;(ligacoes || []).forEach(l => { (extras.tiposDoItem[l.id_item] ||= []).push(l.id_tipo_de_item) })
      const { data: tipos } = await supabase.from('tipo_de_item').select('id, nome')
      ;(tipos || []).forEach(t => { extras.tipos[t.id] = t.nome })
    }
  }
  return { pacote, extras }
}

function baixarArquivo(blob, nome) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// PDF: legível para qualquer pessoa
document.getElementById('btn-baixar-pdf')?.addEventListener('click', async () => {
  const btn = document.getElementById('btn-baixar-pdf')
  const rotulo = btn.textContent
  btn.disabled = true
  btn.textContent = 'Gerando o PDF...'
  try {
    const { pacote, extras } = await coletarPacote()
    const { baixarPdfMeusDados } = await import('./exportar-pdf.js')
    await baixarPdfMeusDados(pacote, extras)
    avisoTopo('PDF gerado. Confira a pasta de downloads.', 'ok')
  } catch (e) {
    avisoTopo(mensagemErro(e, 'Não foi possível gerar o PDF.'))
  } finally {
    btn.disabled = false
    btn.textContent = rotulo
  }
})

// JSON: formato de máquina, para levar os dados para outro sistema (portabilidade)
document.getElementById('btn-baixar-dados')?.addEventListener('click', async () => {
  const btn = document.getElementById('btn-baixar-dados')
  btn.disabled = true
  try {
    const { pacote } = await coletarPacote()
    baixarArquivo(new Blob([JSON.stringify(pacote, null, 2)], { type: 'application/json' }), 'meus-dados-rede-solidaria-viamao.json')
    avisoTopo('Arquivo gerado. Confira a pasta de downloads.', 'ok')
  } catch (e) {
    avisoTopo(mensagemErro(e, 'Não foi possível gerar o arquivo.'))
  } finally {
    btn.disabled = false
  }
})

// ── LGPD: excluir minha conta e meus dados (art. 18, VI) ────────────────────
const painelExcluir = document.getElementById('painel-excluir')
const btnExcluir = document.getElementById('btn-excluir-conta')

function abrirPainelExcluir(abrir) {
  painelExcluir.hidden = !abrir
  painelExcluir.style.display = abrir ? 'flex' : 'none'
  btnExcluir.setAttribute('aria-expanded', String(abrir))
  if (abrir) document.getElementById('confirma-excluir').focus()
  else btnExcluir.focus()
}
btnExcluir?.addEventListener('click', () => abrirPainelExcluir(painelExcluir.hidden))
document.getElementById('btn-excluir-cancelar')?.addEventListener('click', () => abrirPainelExcluir(false))

// Apaga do Storage tudo que está nas pastas do empreendimento. O Supabase proíbe
// apagar arquivos por SQL, então isso é feito aqui, ANTES da função do banco.
async function apagarArquivosDoEmpreendimento(empId) {
  const bucket = supabase.storage.from('fotos')
  for (const pasta of [`itens/${empId}`, `empreendimentos/${empId}`]) {
    for (let rodada = 0; rodada < 50; rodada++) {
      const { data, error } = await bucket.list(pasta, { limit: 100 })
      if (error || !data || !data.length) break
      const caminhos = data.filter(o => o.id).map(o => `${pasta}/${o.name}`)
      if (!caminhos.length) break
      const { error: errRem } = await bucket.remove(caminhos)
      if (errRem) throw errRem
    }
  }
}

document.getElementById('btn-excluir-confirmar')?.addEventListener('click', async () => {
  const campo = document.getElementById('confirma-excluir')
  if (campo.value.trim().toUpperCase() !== 'EXCLUIR') {
    avisoTopo('Digite EXCLUIR (em maiúsculas) para confirmar.')
    campo.focus()
    return
  }
  const btn = document.getElementById('btn-excluir-confirmar')
  btn.disabled = true
  try {
    const dados = await meuEmpreendimento()
    const emp = dados?.empreendimento
    // Suspenso (4) ou recusado (5): a exclusão passa pela administração.
    // Conferimos ANTES de apagar as fotos; o banco confere de novo (é ele quem manda).
    if (emp && [4, 5].includes(emp.id_situacao)) {
      avisoTopo('Este cadastro está suspenso ou recusado. Para excluir os teus dados, escreve ao encarregado de dados (veja a Política de Privacidade).')
      return
    }
    if (emp) await apagarArquivosDoEmpreendimento(emp.id)
    const { data, error } = await supabase.rpc('excluir_minha_conta')
    if (error) throw error
    if (!data?.ok) { avisoTopo(data?.mensagem || 'Não foi possível excluir a conta.'); return }
    try { await supabase.auth.signOut({ scope: 'local' }) } catch (_) {}
    window.location.href = '../index.html?conta=excluida'
  } catch (e) {
    avisoTopo(mensagemErro(e, 'Não foi possível excluir a conta. Nada foi perdido além, talvez, de algumas fotos. Tente de novo.'))
  } finally {
    btn.disabled = false
  }
})

// "Mostrar as senhas" mostra ou esconde os três campos de uma vez
document.getElementById('senhas-mostrar')?.addEventListener('change', e => {
  ;['senha-atual', 'senha-nova', 'senha-nova2'].forEach(id => {
    const campo = document.getElementById(id)
    if (campo) campo.type = e.target.checked ? 'text' : 'password'
  })
})

// ── Trocar senha (logado) ───────────────────────────────────────────────────
// Pede a senha ATUAL e confere de verdade antes de trocar: se alguém pegar um
// computador deixado logado, não consegue trancar o dono para fora da conta.
document.getElementById('btn-trocar-senha')?.addEventListener('click', async () => {
  const btn = document.getElementById('btn-trocar-senha')
  const msg = document.getElementById('msg-senha')
  const atual = document.getElementById('senha-atual').value
  const nova  = document.getElementById('senha-nova').value
  const nova2 = document.getElementById('senha-nova2').value
  const mostrar = (texto, tipo) => {
    msg.innerHTML = ''
    const d = document.createElement('div')
    d.className = 'aviso ' + tipo
    d.textContent = texto
    msg.appendChild(d)
    msg.style.display = 'block'
  }

  if (!atual) return mostrar('Digite a senha atual.', 'bad')
  if (nova.length < 8) return mostrar('A nova senha precisa ter pelo menos 8 caracteres.', 'bad')
  if (nova !== nova2) return mostrar('As senhas novas não coincidem.', 'bad')
  if (nova === atual) return mostrar('A nova senha precisa ser diferente da atual.', 'bad')

  btn.disabled = true
  btn.textContent = 'Trocando…'
  try {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user?.email) return mostrar('Sessão expirada. Entre de novo e tente outra vez.', 'bad')

    const { error: erroAtual } = await supabase.auth.signInWithPassword({ email: user.email, password: atual })
    if (erroAtual) return mostrar('A senha atual não confere.', 'bad')

    const { error } = await supabase.auth.updateUser({ password: nova })
    if (error) {
      console.error(error)
      return mostrar(/weak|short|least/i.test(error.message || '')
        ? 'Essa senha é fraca demais. Misture letras e números.'
        : 'Não foi possível trocar a senha agora. Tente de novo em instantes.', 'bad')
    }
    // Encerra as OUTRAS sessões desta conta (outros aparelhos/navegadores)
    await supabase.auth.signOut({ scope: 'others' }).catch(() => {})
    document.getElementById('senha-atual').value = ''
    document.getElementById('senha-nova').value = ''
    document.getElementById('senha-nova2').value = ''
    mostrar('Senha trocada. Os outros aparelhos conectados foram desconectados.', 'ok')
  } finally {
    btn.disabled = false
    btn.textContent = 'Trocar senha'
  }
})

init()

import './mnav-ativo.js'
