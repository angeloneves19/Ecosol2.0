;(async function() {

let supabase
try {
  const mod = await import('./supabase.js')
  supabase = mod.supabase
} catch(importErr) {
  document.getElementById('emp-hero').innerHTML =
    '<div style="padding:60px 24px;max-width:1100px;margin:0 auto">'
    + '<div class="aviso erro">Erro ao conectar com o banco de dados. Verifique o arquivo supabase.js ('
    + importErr.message + ')</div></div>'
  document.getElementById('emp-infobar').style.display = 'none'
  return
}

try {

const params = new URLSearchParams(window.location.search)
const empId = params.get('id')
if (!empId) { window.location.href = '../index.html'; return }

const barra = document.getElementById('barra-carregando')
requestAnimationFrame(function() { if (barra) barra.classList.add('avancando') })

const { data: emp } = await supabase
  .from('empreendimento')
  .select('id, nome, descricao, foto_url, whatsapp1, whatsapp1_visivel, telefone1, telefone1_visivel, email, email_visivel, categoria_de_empreendimento(nome)')
  .eq('id', empId)
  .eq('id_situacao', 2)
  .maybeSingle()

if (!emp) {
  document.getElementById('emp-hero').innerHTML =
    '<div style="padding:60px 24px;max-width:1100px;margin:0 auto"><div class="aviso erro">Empreendimento não encontrado ou inativo.</div></div>'
  document.getElementById('emp-infobar').style.display = 'none'
  if (barra) { barra.classList.add('completa'); setTimeout(function() { barra.remove() }, 450) }
  return
}

document.title = emp.nome + ' — Trama Viamão'
document.getElementById('emp-nome').textContent = emp.nome
document.getElementById('emp-desc').textContent = emp.descricao || ''
document.getElementById('emp-categoria').textContent = (emp.categoria_de_empreendimento && emp.categoria_de_empreendimento.nome) || 'Empreendimento'
document.getElementById('emp-logo-ini').textContent = (emp.nome || '?')[0].toUpperCase()

if (emp.foto_url) {
  document.getElementById('emp-hero-bg').style.backgroundImage = 'url(' + emp.foto_url + ')'
  document.getElementById('emp-logo').innerHTML = '<img src="' + emp.foto_url + '" alt="' + emp.nome + '">'
}

document.getElementById('emp-hero-conteudo').classList.remove('apagado', 'pulsar')

var chipsEl = document.getElementById('emp-chips')
var sidebarLista = document.getElementById('sidebar-lista')
var temContato = false

var iconWpp   = '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="currentColor" style="color:#16a34a"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z"/></svg>'
var iconTel   = '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--verde)" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 13 19.79 19.79 0 0 1 1.61 4.44 2 2 0 0 1 3.59 2.26h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L7.91 9.91a16 16 0 0 0 6.09 6.09l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>'
var iconEmail = '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="2"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>'

if (emp.whatsapp1_visivel && emp.whatsapp1) {
  var tel = emp.whatsapp1.replace(/\D/g, '')
  var href = 'https://wa.me/55' + tel
  var a = document.createElement('a')
  a.className = 'emp-chip'
  a.href = href; a.target = '_blank'; a.rel = 'noopener'
  a.innerHTML = iconWpp + '<span>WhatsApp</span>'
  chipsEl.appendChild(a)
  sidebarLista.innerHTML += '<a href="' + href + '" target="_blank" rel="noopener" class="emp-contato-item"><div class="emp-contato-icon wpp">' + iconWpp + '</div><div class="emp-contato-info"><span class="emp-contato-label">WhatsApp</span><span class="emp-contato-valor">' + emp.whatsapp1 + '</span></div></a>'
  temContato = true
}
if (emp.telefone1_visivel && emp.telefone1) {
  var aTel = document.createElement('a')
  aTel.className = 'emp-chip'
  aTel.href = 'tel:' + emp.telefone1
  aTel.innerHTML = iconTel + '<span>' + emp.telefone1 + '</span>'
  chipsEl.appendChild(aTel)
  sidebarLista.innerHTML += '<a href="tel:' + emp.telefone1 + '" class="emp-contato-item"><div class="emp-contato-icon tel">' + iconTel + '</div><div class="emp-contato-info"><span class="emp-contato-label">Telefone</span><span class="emp-contato-valor">' + emp.telefone1 + '</span></div></a>'
  temContato = true
}
if (emp.email_visivel && emp.email) {
  var aEmail = document.createElement('a')
  aEmail.className = 'emp-chip'
  aEmail.href = 'mailto:' + emp.email
  aEmail.innerHTML = iconEmail + '<span>' + emp.email + '</span>'
  chipsEl.appendChild(aEmail)
  sidebarLista.innerHTML += '<a href="mailto:' + emp.email + '" class="emp-contato-item"><div class="emp-contato-icon email">' + iconEmail + '</div><div class="emp-contato-info"><span class="emp-contato-label">E-mail</span><span class="emp-contato-valor">' + emp.email + '</span></div></a>'
  temContato = true
}

if (temContato) document.getElementById('sidebar-contato').style.display = ''

var itensRes = await supabase
  .from('item')
  .select('id, nome, preco_atual, preco_atual_visivel, unidade, id_situacao')
  .eq('id_empreendimento', empId)
  .in('id_situacao', [2, 3])
  .order('nome')

var itens = itensRes.data

document.getElementById('emp-body').style.display = ''
document.getElementById('cnt-itens').textContent = (itens || []).filter(function(i) { return i.id_situacao === 2 }).length

var grade = document.getElementById('grade-itens')

if (!itens || !itens.length) {
  grade.style.display = 'none'
  document.getElementById('sem-itens').style.display = ''
  if (barra) { barra.classList.add('completa'); setTimeout(function() { barra.remove() }, 450) }
  return
}

var ids = itens.map(function(i) { return i.id })
var fotosRes  = await supabase.from('foto_item').select('id_item, url_imagem, seq').in('id_item', ids).order('seq')
var tiposRes  = await supabase.from('item_tipo_de_item').select('id_item, tipo_de_item(nome)').in('id_item', ids)
var fotosItens = fotosRes.data || []
var tiposItens = tiposRes.data || []

if (barra) { barra.classList.add('completa'); setTimeout(function() { barra.remove() }, 450) }

grade.innerHTML = itens.map(function(it) {
  var fotos = fotosItens.filter(function(f) { return f.id_item === it.id }).sort(function(a, b) { return a.seq - b.seq })
  var tipos = tiposItens.filter(function(t) { return t.id_item === it.id }).map(function(t) { return t.tipo_de_item && t.tipo_de_item.nome }).filter(Boolean)
  var fotoUrl = fotos.length ? fotos[0].url_imagem : null
  var indisponivel = it.id_situacao === 3

  var fotoHtml = fotoUrl
    ? '<img src="' + fotoUrl + '" alt="' + it.nome + '" loading="lazy">'
    : '<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>'

  var preco = ''
  if (indisponivel) {
    preco = '<div class="emp-item-preco consulta">Indisponível</div>'
  } else if (it.preco_atual_visivel && it.preco_atual) {
    var val = Number(it.preco_atual).toLocaleString('pt-BR', { minimumFractionDigits: 2 })
    preco = '<div class="emp-item-preco">R$ ' + val + (it.unidade ? ' <small style="font-weight:400;color:var(--muted)">/ ' + it.unidade + '</small>' : '') + '</div>'
  } else {
    preco = '<div class="emp-item-preco consulta">Sob consulta</div>'
  }

  return '<a class="emp-item-card" href="item.html?id=' + it.id + '">'
    + '<div class="emp-item-foto">' + fotoHtml + '</div>'
    + '<div class="emp-item-corpo">'
    + '<div class="emp-item-tipo">' + tipos.join(' · ') + '</div>'
    + '<h3 class="emp-item-nome">' + it.nome + '</h3>'
    + preco
    + '</div></a>'
}).join('')

} catch(err) {
  console.error('empreendimento.html erro:', err)
  document.getElementById('emp-hero').innerHTML =
    '<div style="padding:60px 24px;max-width:1100px;margin:0 auto">'
    + '<div class="aviso erro">Erro ao carregar empreendimento: ' + err.message + '</div></div>'
  document.getElementById('emp-infobar').style.display = 'none'
}

})()