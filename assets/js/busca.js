import { supabase } from './supabase.js'
import { escapar, urlSegura, mensagemErro } from './util.js'

const grade = document.getElementById('grade') || document.querySelector('.grade')
const contador = document.querySelector('[role="status"]')
const form = document.querySelector('.formulario-filtros')
const selectOrdem = document.querySelector('[name="ordem"]')

grade.innerHTML = '<p class="apagado" style="padding:2rem">Carregando...</p>'

const BAIRROS = {
  'Viamão':          { lat: -30.0808, lng: -51.0219 },
  'Centro':          { lat: -30.0809, lng: -51.0219 },
  'Estalagem':       { lat: -30.0960, lng: -51.0130 },
  'Santa Isabel':    { lat: -30.0631, lng: -51.0580 },
  'Águas Claras':    { lat: -30.1200, lng: -51.0300 },
  'Passo do Vigário':{ lat: -30.0700, lng: -51.0800 },
  'Espigão':         { lat: -30.1030, lng: -50.9970 },
  'Itapuã':          { lat: -30.1500, lng: -51.0700 }
}

// Declarações globais — DEVEM vir antes de qualquer IIFE que as use
const POR_PAGINA = 12
let params = new URLSearchParams(location.search)
let minhaLocalizacao = null
let itensFiltrados = []

// Lê coords do sessionStorage quando home.js fez geo e navegou com ?raio=5
// (evita pedir permissão duas vezes ao navegador)
function lerGeoSessionStorage() {
  if (!params.get('raio') || params.get('ref')) return
  try {
    const lat = sessionStorage.getItem('geo_lat')
    const lng = sessionStorage.getItem('geo_lng')
    if (lat && lng) {
      minhaLocalizacao = { lat: parseFloat(lat), lng: parseFloat(lng) }
      sessionStorage.removeItem('geo_lat')
      sessionStorage.removeItem('geo_lng')
    }
  } catch (_) {}
}
lerGeoSessionStorage()

// Re-filtra sem reload quando home.js usa pushState
function recarregar() {
  params = new URLSearchParams(location.search)
  lerGeoSessionStorage()
  carregar()
}
window.addEventListener('filtros:change', recarregar)
window.addEventListener('popstate', recarregar)

const texturas = ['textura1', 'textura2', 'textura3', 'textura4', 'textura0']
const cores    = ['#2E7D5B', '#8A3F7C', '#1F6F8B', '#B0771A', '#27337A']

function normalizar(texto) {
  return (texto || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ')
}

function haversine(lat1, lng1, lat2, lng2) {
  const R = 6371
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLng = (lng2 - lng1) * Math.PI / 180
  const a = Math.sin(dLat/2)**2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng/2)**2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

function distanciaItem(item) {
  const origem = minhaLocalizacao
  if (!origem) return null
  const end = (item.empreendimento?.endereco || []).find(e => e.visivel && e.latitude)
  if (!end) return null
  return haversine(origem.lat, origem.lng, end.latitude, end.longitude)
}

function cartao(item, indice) {
  const emp = item.empreendimento
  const end = (emp?.endereco || []).find(e => e.visivel)
  const local = end ? `${end.bairro ? end.bairro + ', ' : ''}${end.cidade || 'Viamão'}` : 'Viamão'
  const temPreco = item.preco_atual_visivel && item.preco_atual !== null && item.preco_atual !== undefined && Number(item.preco_atual) > 0
  const preco = temPreco
    ? `R$ ${Number(item.preco_atual).toFixed(2).replace('.', ',')}`
    : 'Preço sob consulta'
  const natureza = item.natureza_de_item?.nome || ''
  const tipos = (item.tipos || []).join(', ')
  const etiqueta = tipos ? `${natureza} · ${tipos}` : natureza
  const fotos = (item.foto_item || []).sort((a, b) => a.seq - b.seq)
  const fotoUrl = fotos[0]?.url_imagem
  const zap = emp
    ? [emp.whatsapp1_visivel && emp.whatsapp1, emp.telefone1_visivel && emp.telefone1].find(Boolean)
    : null
  const zapNum = zap ? zap.replace(/\D/g, '') : null
  const texto = encodeURIComponent(`Olá! Vi "${item.nome}" na Trama Viamão.`)
  let contato = ''
  if (zapNum) contato += `<a class="botao zap pequeno" href="https://wa.me/55${zapNum}?text=${texto}" target="_blank" rel="noopener">WhatsApp</a>`
  if (emp?.email_visivel) contato += `<a class="botao vazado pequeno" href="mailto:${escapar(emp.email)}?subject=Interesse em: ${encodeURIComponent(item.nome)}">E-mail</a>`
  const imgHtml = fotoUrl
    ? `<img src="${escapar(urlSegura(fotoUrl))}" loading="lazy" alt="${escapar(item.nome)}" style="width:100%;height:100%;object-fit:cover">`
    : `<div class="foto-vazia ${texturas[indice % 5]}" style="--c1:${cores[indice % 5]}" role="img" aria-label="Sem foto"></div>`
  const dist = distanciaItem(item)
  const distTexto = dist !== null ? ` · ${dist.toFixed(1)} km` : ''
  const indisponivel = item.id_situacao === 3
  return `
    <article class="cartao">
      <a class="cartao-link" href="pages/item.html?id=${Number(item.id)}">
        <div class="foto-capa" style="aspect-ratio:4/3;overflow:hidden;border-radius:8px 8px 0 0">${imgHtml}</div>
        <div class="corpo">
          <span class="etiqueta">${escapar(etiqueta)}</span>
          ${indisponivel ? '<span class="selo sit-indisponivel">Indisponível</span>' : ''}
          <h3>${escapar(item.nome)}</h3>
          <div class="preco${!temPreco ? ' preco-oculto' : ''}">${preco}</div>
          <div class="origem">${escapar(emp?.nome || '')}<br>${escapar(local)}${distTexto}</div>
        </div>
      </a>
      ${contato ? `<div class="cartao-contato">${contato}</div>` : ''}
    </article>`
}

function lerFiltros() {
  return {
    nome:        normalizar(params.get('q') || params.get('nome') || ''),
    desc:        normalizar(params.get('desc') || ''),
    natureza:    normalizar(params.get('natureza') || ''),
    tipoProduto: normalizar(params.get('tipoProduto') || ''),
    tipoServico: normalizar(params.get('tipoServico') || ''),
    precoMin:    params.get('precoMin') ? Number(params.get('precoMin')) : null,
    precoMax:    params.get('precoMax') ? Number(params.get('precoMax')) : null,
    empNome:     normalizar(params.get('empNome') || ''),
    empDoc:      (params.get('empDoc') || '').replace(/\D/g, ''),
    empTelefone: normalizar(params.get('empTelefone') || ''),
    empEmail:    normalizar(params.get('empEmail') || ''),
    empRede:     normalizar(params.get('empRede') || ''),
    empCategoria:normalizar(params.get('empCategoria') || ''),
    rua:         normalizar(params.get('rua') || ''),
    bairro:      normalizar(params.get('bairro') || ''),
    cidade:      normalizar(params.get('cidade') || ''),
    uf:          normalizar(params.get('uf') || ''),
    raio:        params.get('raio') ? Number(params.get('raio')) : null,
    ref:         params.get('ref') || '',
    modo:        params.get('modo') || 'E'
  }
}

function temValor(v) { return v !== '' && v !== null }

function filtrar(itens, f) {
  return itens.filter(item => {
    const emp = item.empreendimento
    const end = (emp?.endereco || []).find(e => e.visivel)
    const testes = []
    if (temValor(f.nome)) {
      const palavras = f.nome.split(/\s+/).filter(Boolean)
      const haystack = [
        normalizar(item.nome),
        normalizar(item.descricao || ''),
        ...(item.tipos || []).map(normalizar),
        normalizar(emp?.nome || ''),
        normalizar(emp?.nome_fantasia || '')
      ].join(' ')
      testes.push(palavras.every(p => haystack.includes(p)))
    }
    if (temValor(f.desc)) testes.push(normalizar(item.descricao || '').includes(f.desc))
    // startsWith para cobrir singular ("produto") e plural ("produtos") que o DB pode retornar
    if (temValor(f.natureza)) testes.push(normalizar(item.natureza_de_item?.nome || '').startsWith(f.natureza))
    if (temValor(f.tipoProduto)) testes.push((item.tipos || []).some(t => normalizar(t) === f.tipoProduto))
    if (temValor(f.tipoServico)) testes.push((item.tipos || []).some(t => normalizar(t) === f.tipoServico))
    if (f.precoMin !== null && item.preco_atual_visivel) testes.push(Number(item.preco_atual) >= f.precoMin)
    if (f.precoMax !== null && item.preco_atual_visivel) testes.push(Number(item.preco_atual) <= f.precoMax)
    if (temValor(f.empNome)) {
      const nomes = [emp?.nome, emp?.nome_fantasia_visivel && emp?.nome_fantasia].filter(Boolean).map(normalizar)
      testes.push(nomes.some(n => n.includes(f.empNome)))
    }
    if (temValor(f.empDoc)) {
      const doc = [(emp?.cpf_visivel && emp?.cpf), (emp?.cnpj_visivel && emp?.cnpj)].filter(Boolean).join('').replace(/\D/g, '')
      testes.push(doc.includes(f.empDoc))
    }
    if (temValor(f.empTelefone)) {
      const tels = [emp?.telefone1_visivel && emp?.telefone1, emp?.telefone2_visivel && emp?.telefone2, emp?.telefone3_visivel && emp?.telefone3].filter(Boolean).map(normalizar).join(' ')
      testes.push(tels.includes(f.empTelefone))
    }
    if (temValor(f.empEmail)) testes.push(Boolean(emp?.email_visivel && normalizar(emp?.email || '').includes(f.empEmail)))
    if (temValor(f.empRede)) {
      const redes = [emp?.site_visivel && emp?.site, emp?.facebook_visivel && emp?.facebook, emp?.instagram_visivel && emp?.instagram]
        .filter(Boolean).map(normalizar).join(' ')
      testes.push(redes.includes(f.empRede))
    }
    if (temValor(f.empCategoria)) testes.push(normalizar(emp?.categoria_nome || '') === f.empCategoria)
    if (temValor(f.rua))    testes.push(normalizar(end?.rua    || '').includes(f.rua))
    if (temValor(f.bairro)) testes.push(normalizar(end?.bairro || '').includes(f.bairro))
    if (temValor(f.cidade)) testes.push(normalizar(end?.cidade || '').includes(f.cidade))
    if (temValor(f.uf))     testes.push(normalizar(end?.uf     || '') === f.uf)
    if (f.raio) {
      const origem = minhaLocalizacao || BAIRROS[f.ref] || null
      if (origem) {
        if (end?.latitude) {
          // Tem coordenadas: filtra por distância exata
          testes.push(haversine(origem.lat, origem.lng, end.latitude, end.longitude) <= f.raio)
        } else {
          // Sem coordenadas: tenta estimar pelo bairro cadastrado
          const bairroCoords = end?.bairro ? BAIRROS[end.bairro] : null
          if (bairroCoords) {
            testes.push(haversine(origem.lat, origem.lng, bairroCoords.lat, bairroCoords.lng) <= f.raio)
          } else {
            // Fallback: inclui qualquer item de Viamão (município inteiro)
            const cidadeItem = normalizar(end?.cidade || '')
            testes.push(!cidadeItem || cidadeItem.includes('viamao'))
          }
        }
      }
    }
    if (!testes.length) return true
    return f.modo === 'OU' ? testes.some(Boolean) : testes.every(Boolean)
  })
}

function ordenar(itens) {
  const ordem = selectOrdem?.value || 'Nome'
  return [...itens].sort((a, b) => {
    if (ordem === 'Menor preço') return Number(a.preco_atual) - Number(b.preco_atual)
    if (ordem === 'Maior preço') return Number(b.preco_atual) - Number(a.preco_atual)
    if (ordem === 'Mais perto') return (distanciaItem(a) ?? Infinity) - (distanciaItem(b) ?? Infinity)
    return normalizar(a.nome).localeCompare(normalizar(b.nome))
  })
}

// Busca em lote: PostgREST limita a URL, então ids grandes vão em blocos
async function emBlocos(ids, consulta, tamanho = 150) {
  const out = []
  for (let i = 0; i < ids.length; i += tamanho) {
    const { data, error } = await consulta(ids.slice(i, i + tamanho))
    if (error) return { data: null, error }
    out.push(...(data || []))
  }
  return { data: out, error: null }
}

async function carregar() {
  grade.innerHTML = '<p class="apagado" style="padding:2rem">Carregando...</p>'

  // O público lê as VIEWS (item_publico, empreendimento_publico, endereco_publico):
  // o banco já entrega NULL nos campos que o empreendedor marcou como não visíveis.
  // Sem embeds entre elas: duas consultas simples e o encaixe é feito aqui.
  const { data: itensData, error: erroItens } = await supabase
    .from('item_publico')
    .select('id, id_empreendimento, nome, descricao, preco_atual, preco_atual_visivel, id_situacao, id_natureza, id_tipo')

  if (erroItens) {
    grade.innerHTML = `<div class="aviso erro" style="padding:1rem">Erro ao carregar: ${escapar(mensagemErro(erroItens, 'Não foi possível carregar os itens agora.'))}</div>`
    console.error('Erro busca:', erroItens)
    return
  }

  const idsItens = (itensData || []).map(i => i.id)
  const idsEmps = [...new Set((itensData || []).map(i => i.id_empreendimento))]
  const empPorId = {}
  const endsPorEmp = {}
  let tiposPorItem = {}
  let naturezaPorItem = {}
  let fotosPorItem = {}

  if (idsItens.length) {
    const [empsRes, endsRes, ligRes, tiposCat, natCat, fotosRes] = await Promise.all([
      emBlocos(idsEmps, ids => supabase.from('empreendimento_publico').select('*').in('id', ids)),
      emBlocos(idsEmps, ids => supabase.from('endereco_publico')
        .select('id_empreendimento, cidade, bairro, uf, rua, latitude, longitude, seq, visivel').in('id_empreendimento', ids)),
      emBlocos(idsItens, ids => supabase.from('item_tipo_de_item').select('id_item, id_tipo_de_item').in('id_item', ids)),
      supabase.from('tipo_de_item').select('id, nome, id_natureza'),
      supabase.from('natureza_de_item').select('id, nome'),
      emBlocos(idsItens, ids => supabase.from('foto_item').select('id_item, url_imagem, seq').in('id_item', ids).order('seq'))
    ])

    // Erros aparecem no console: antes eram engolidos e o filtro por tipo "sumia" sem explicação.
    for (const [nome, r] of [['empreendimentos', empsRes], ['endereços', endsRes], ['tipos dos itens', ligRes], ['tipos', tiposCat], ['naturezas', natCat], ['fotos', fotosRes]]) {
      if (r.error) console.error('Busca: falha ao carregar ' + nome, r.error)
    }

    for (const e of (empsRes.data || [])) empPorId[e.id] = e
    for (const a of (endsRes.data || [])) (endsPorEmp[a.id_empreendimento] ||= []).push(a)

    const naturezaNome = {}
    for (const n of (natCat.data || [])) naturezaNome[n.id] = n.nome
    const tipoPorId = {}
    for (const t of (tiposCat.data || [])) tipoPorId[t.id] = t

    for (const linha of (ligRes.data || [])) {
      const t = tipoPorId[linha.id_tipo_de_item]
      if (!t) continue
      ;(tiposPorItem[linha.id_item] ||= []).push(t.nome)
      if (!naturezaPorItem[linha.id_item] && naturezaNome[t.id_natureza]) {
        naturezaPorItem[linha.id_item] = naturezaNome[t.id_natureza]
      }
    }
    for (const it of itensData) {
      // Itens antigos (ou salvos só com o tipo principal) guardam o tipo direto em item.id_tipo
      const direto = it.id_tipo ? tipoPorId[it.id_tipo] : null
      if (direto && !(tiposPorItem[it.id] || []).includes(direto.nome)) {
        ;(tiposPorItem[it.id] ||= []).push(direto.nome)
        if (!naturezaPorItem[it.id] && naturezaNome[direto.id_natureza]) naturezaPorItem[it.id] = naturezaNome[direto.id_natureza]
      }
      if (!naturezaPorItem[it.id] && it.id_natureza && naturezaNome[it.id_natureza]) {
        it._naturezaDireta = naturezaNome[it.id_natureza]
      }
    }

    for (const foto of (fotosRes.data || [])) {
      if (!fotosPorItem[foto.id_item]) fotosPorItem[foto.id_item] = []
      fotosPorItem[foto.id_item].push(foto)
    }
  }

  const f = lerFiltros()

  let itens = (itensData || [])
    .filter(i => empPorId[i.id_empreendimento])
    .map(item => ({
      ...item,
      empreendimento: { ...empPorId[item.id_empreendimento], endereco: endsPorEmp[item.id_empreendimento] || [] },
      tipos: tiposPorItem[item.id] || [],
      // tipo ligado ao item tem prioridade; fallback: item.id_natureza (itens sem tipo)
      natureza_de_item: naturezaPorItem[item.id]
        ? { nome: naturezaPorItem[item.id] }
        : (item._naturezaDireta ? { nome: item._naturezaDireta } : null),
      foto_item: (fotosPorItem[item.id] || []).sort((a, b) => a.seq - b.seq)
    }))

  itens = filtrar(itens, f)
  itens = ordenar(itens)

  if (contador) {
    contador.textContent = `${itens.length} ${itens.length === 1 ? 'item encontrado' : 'itens encontrados'}`
  }

  if (!itens.length) {
    const temFiltro = [...params.keys()].filter(k => k !== 'modo').length > 0
    grade.innerHTML = temFiltro
      ? '<div class="vazio"><h3>Nenhum item encontrado</h3><p>Tente remover alguns filtros.</p></div>'
      : '<div class="vazio"><h3>Nenhum item disponível ainda</h3><p>Assim que os empreendimentos cadastrarem itens, eles aparecem aqui.</p></div>'
    document.getElementById('btn-ver-mais')?.remove()
    return
  }

  itensFiltrados = itens
  mostrar(0)
}

function mostrar(pagina) {
  const ate = (pagina + 1) * POR_PAGINA
  const fatia = itensFiltrados.slice(0, ate)

  grade.innerHTML = fatia.map(cartao).join('')

  let btn = document.getElementById('btn-ver-mais')
  if (itensFiltrados.length > ate) {
    const restam = itensFiltrados.length - ate
    if (!btn) {
      btn = document.createElement('button')
      btn.id = 'btn-ver-mais'
      btn.className = 'botao vazado'
      btn.style.cssText = 'display:block;margin:2rem auto;min-width:200px'
      grade.after(btn)
    }
    btn.textContent = `Ver mais (${restam} restante${restam === 1 ? '' : 's'})`
    btn.onclick = () => mostrar(pagina + 1)
  } else {
    btn?.remove()
  }
}

function preencherForm() {
  for (const [chave, valor] of params) {
    for (const campo of form.querySelectorAll(`[name="${chave}"]`)) {
      if (campo.type === 'radio') { if (campo.value === valor) campo.checked = true }
      else campo.value = valor
    }
  }
  const buscaRapida = document.querySelector('.busca-rapida [name="nome"]')
  if (buscaRapida && params.get('nome')) buscaRapida.value = params.get('nome')
}

const botaoGeo = form?.querySelector('button[type="button"]')
if (botaoGeo) {
  botaoGeo.addEventListener('click', () => {
    botaoGeo.textContent = 'Obtendo localização...'
    botaoGeo.disabled = true
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        minhaLocalizacao = { lat: pos.coords.latitude, lng: pos.coords.longitude }
        botaoGeo.textContent = '📍 Localização obtida'
        carregar()
      },
      () => {
        botaoGeo.textContent = 'Usar minha localização'
        botaoGeo.disabled = false
        alert('Não consegui sua localização. Escolha um bairro de referência.')
      }
    )
  })
}

if (selectOrdem) selectOrdem.addEventListener('change', carregar)
if (form) preencherForm()
carregar()