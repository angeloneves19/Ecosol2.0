;(async function() {

let supabase
try {
  const mod = await import('./supabase.js')
  supabase = mod.supabase
} catch (importErr) {
  document.querySelector('.item-wrap').innerHTML =
    '<div class="aviso erro" style="margin-top:40px">Erro ao conectar com o banco de dados. Verifique o arquivo supabase.js ('
    + importErr.message + ')</div>'
  return
}

try {

const params = new URLSearchParams(window.location.search)
const itemId = params.get('id')
if (!itemId) { window.location.href = '../index.html'; return }

const barra = document.getElementById('barra-carregando')
requestAnimationFrame(function() { if (barra) barra.classList.add('avancando') })

// O público lê as VIEWS: o banco já devolve NULL no preço, estoque e contatos
// que o empreendedor marcou como não visíveis, e só mostra empreendimentos ativos.
// Consultas simples, sem embeds: cada uma falha (ou não) por si só.
const { data: item } = await supabase
  .from('item_publico')
  .select('id, id_empreendimento, nome, descricao, preco_atual, preco_atual_visivel, estoque, estoque_visivel, unidade, id_situacao, id_tipo')
  .eq('id', itemId)
  .maybeSingle()

// Item: 2 = disponível, 3 = indisponível (o dono marcou, mas a página continua valendo).
// Empreendimento pausado, suspenso ou ainda pendente: a view não devolve nada,
// então o item não abre nem pelo link direto.
if (!item || (item.id_situacao !== 2 && item.id_situacao !== 3)) {
  document.querySelector('.item-wrap').innerHTML =
    '<div class="aviso erro" style="margin-top:40px">Item não encontrado ou indisponível.</div>'
  if (barra) { barra.classList.add('completa'); setTimeout(function() { barra.remove() }, 450) }
  return
}

const [empRes, fotosRes, ligRes] = await Promise.all([
  supabase.from('empreendimento_publico')
    .select('id, nome, foto_url, id_situacao, whatsapp1, whatsapp1_visivel, telefone1, telefone1_visivel')
    .eq('id', item.id_empreendimento).maybeSingle(),
  supabase.from('foto_item').select('url_imagem, seq').eq('id_item', item.id).order('seq'),
  supabase.from('item_tipo_de_item').select('id_tipo_de_item').eq('id_item', item.id)
])
if (empRes.error) console.error('Item: empreendimento', empRes.error)
if (fotosRes.error) console.error('Item: fotos', fotosRes.error)
if (ligRes.error) console.error('Item: tipos', ligRes.error)

item.empreendimento = empRes.data
const fotosData = fotosRes.data

if (!item.empreendimento) {
  document.querySelector('.item-wrap').innerHTML =
    '<div class="aviso erro" style="margin-top:40px">Item não encontrado ou indisponível.</div>'
  if (barra) { barra.classList.add('completa'); setTimeout(function() { barra.remove() }, 450) }
  return
}

// Nomes dos tipos: catálogo lido à parte e encaixado aqui
item.item_tipo_de_item = []
var idsTipos = (ligRes.data || []).map(function(r) { return r.id_tipo_de_item }).filter(Boolean)
if (!idsTipos.length && item.id_tipo) idsTipos = [item.id_tipo]
if (idsTipos.length) {
  const tiposRes = await supabase.from('tipo_de_item').select('id, nome').in('id', idsTipos)
  if (tiposRes.error) console.error('Item: catálogo de tipos', tiposRes.error)
  item.item_tipo_de_item = (tiposRes.data || []).map(function(t) { return { tipo_de_item: { nome: t.nome } } })
}

const empId = item.empreendimento.id

// Foto do empreendimento (ainda query separada, pois não é FK direta do item)
const fotosEmpRes = empId
  ? await supabase.from('foto_empreendimento').select('url_imagem').eq('id_empreendimento', empId).order('seq').limit(1)
  : { data: null }

if (barra) { barra.classList.add('completa'); setTimeout(function() { barra.remove() }, 450) }

document.title = item.nome + ' | Trama Viamão'
if (item.id_situacao === 3) {
  const av = document.createElement('div')
  av.className = 'aviso'
  av.style.marginBottom = '12px'
  av.textContent = 'Este item está indisponível no momento. Fale com o empreendimento para saber quando volta.'
  document.getElementById('item-info').insertAdjacentElement('beforebegin', av)
}

const infoEl = document.getElementById('item-info')
infoEl.classList.remove('apagado', 'pulsar')

// ── Galeria de fotos ─────────────────────────────────────────────────────────
var fotos = (fotosData || [])
var principal = document.getElementById('foto-principal')
var thumbsEl  = document.getElementById('item-thumbs')

function trocarFoto(url, thumbEl) {
  var img = document.createElement('img')
  img.src = url
  img.alt = item.nome
  principal.innerHTML = ''
  principal.appendChild(img)
  document.querySelectorAll('.item-thumb').forEach(function(t) { t.classList.remove('ativa') })
  if (thumbEl) thumbEl.classList.add('ativa')
}

if (fotos.length) {
  trocarFoto(fotos[0].url_imagem, null)
  if (fotos.length > 1) {
    fotos.forEach(function(f, i) {
      var div = document.createElement('div')
      div.className = 'item-thumb' + (i === 0 ? ' ativa' : '')
      var img = document.createElement('img')
      img.src = f.url_imagem
      img.alt = 'Foto ' + (i + 1)
      div.appendChild(img)
      ;(function(url, el) {
        div.addEventListener('click', function() { trocarFoto(url, el) })
      }(f.url_imagem, div))
      thumbsEl.appendChild(div)
    })
  }
}

// ── Badge de tipo ────────────────────────────────────────────────────────────
var tipos = (item.item_tipo_de_item || [])
  .map(function(r) { return r.tipo_de_item ? r.tipo_de_item.nome : null })
  .filter(Boolean)
var badgeEl = document.getElementById('item-tipo')
if (tipos.length) {
  badgeEl.innerHTML =
    '<svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">'
    + '<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/>'
    + '<line x1="7" y1="7" x2="7.01" y2="7"/></svg> '
    + tipos.map(function(t) { var d = document.createElement('div'); d.textContent = t; return d.innerHTML }).join(' · ')
} else {
  badgeEl.style.display = 'none'
}

// ── Dados do item ────────────────────────────────────────────────────────────
document.getElementById('item-nome').textContent = item.nome
document.getElementById('item-desc').textContent = item.descricao || ''

var precoNum = document.getElementById('item-preco-num')
var precoUnd = document.getElementById('item-preco-und')
if (item.preco_atual_visivel && item.preco_atual) {
  precoNum.textContent = 'R$ ' + Number(item.preco_atual).toLocaleString('pt-BR', { minimumFractionDigits: 2 })
  if (item.unidade && item.unidade !== 'na') precoUnd.textContent = '/ ' + item.unidade
} else {
  precoNum.textContent = 'Preço sob consulta'
  precoNum.style.cssText = 'font-size:1.1rem;font-weight:500;color:var(--muted)'
}
// Estoque só aparece se o empreendimento marcou "mostrar estoque"
if (item.estoque_visivel && item.estoque !== null && item.estoque !== undefined && item.estoque > 0) {
  precoUnd.textContent = (precoUnd.textContent ? precoUnd.textContent + ' · ' : '') + item.estoque + ' em estoque'
}

// ── Dados do empreendimento ──────────────────────────────────────────────────
var emp = item.empreendimento
if (emp) {
  document.getElementById('bc-emp-txt').textContent = emp.nome
  document.getElementById('item-vendedor-nome').textContent = emp.nome
  var empUrl = 'empreendimento.html?id=' + emp.id
  document.getElementById('item-vendedor-link').href = empUrl
  document.getElementById('item-vendedor').style.display = 'flex'
  document.getElementById('item-vendedor').onclick = function() { window.location.href = empUrl }

  var fotoEmpUrl = (fotosEmpRes.data && fotosEmpRes.data[0] ? fotosEmpRes.data[0].url_imagem : null) || emp.foto_url
  if (fotoEmpUrl) {
    var imgEmp = document.createElement('img')
    imgEmp.src = fotoEmpUrl
    imgEmp.alt = emp.nome
    document.getElementById('item-vendedor-foto').innerHTML = ''
    document.getElementById('item-vendedor-foto').appendChild(imgEmp)
  }

  var zapNum = (emp.whatsapp1_visivel && emp.whatsapp1) || (emp.telefone1_visivel && emp.telefone1)
  if (zapNum) {
    var tel = zapNum.replace(/\D/g, '')
    var btn = document.getElementById('btn-wpp')
    btn.href = 'https://wa.me/55' + tel + '?text=Ol%C3%A1!%20Vi%20o%20item%20'
      + encodeURIComponent('"' + item.nome + '"')
      + '%20na%20Rede%20Solid%C3%A1ria%20Viam%C3%A3o%20e%20tenho%20interesse.'
    btn.style.display = 'flex'
  }
}

} catch (err) {
  console.error('item.html erro:', err)
  document.querySelector('.item-wrap').innerHTML =
    '<div class="aviso erro" style="margin-top:40px">Não foi possível carregar este item agora. Tente novamente em instantes.' + '</div>'
}

})()