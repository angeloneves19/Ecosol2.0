import { supabase } from './supabase.js'
import { usuarioLogado, ehAdministrador, ligarBotaoSair } from './sessao.js'
import { escapar, mensagemErro } from './util.js'

const u = await usuarioLogado()
if (!u || !(await ehAdministrador(u.id))) {
  window.location.href = 'entrar.html'
  throw new Error('Acesso restrito à administração')
}
document.getElementById('topo-nome').textContent = u.nome || u.email
document.getElementById('topo-inicial').textContent = (u.nome || u.email)[0].toUpperCase()
ligarBotaoSair()

// ── Carrega config atual ────────────────────────────────────
let cfg = null
const { data } = await supabase
  .from('config_home')
  .select('*')
  .order('id', { ascending: false })
  .limit(1)
  .maybeSingle()
cfg = data

if (cfg) {
  if (cfg.hero_titulo)    document.getElementById('hero-titulo').value = cfg.hero_titulo
  if (cfg.hero_subtitulo) document.getElementById('hero-subtitulo').value = cfg.hero_subtitulo
  if (cfg.banner_texto)   document.getElementById('banner-texto').value = cfg.banner_texto
  if (cfg.banner_cta)     document.getElementById('banner-cta').value = cfg.banner_cta
  if (cfg.sobre_texto)    document.getElementById('sobre-texto').value = cfg.sobre_texto
}

// ── Carrossel de imagens (até 6 slots) ─────────────────────
const imagensIniciais = (() => {
  if (cfg?.hero_imagens && Array.isArray(cfg.hero_imagens))
    return [...cfg.hero_imagens, null, null, null, null, null, null].slice(0, 6)
  if (cfg?.hero_imagem)
    return [cfg.hero_imagem, null, null, null, null, null]
  return [null, null, null, null, null, null]
})()

const imagens = [...imagensIniciais] // estado mutável em memória

const slotsDiv = document.getElementById('carrossel-slots')

function renderSlots() {
  slotsDiv.innerHTML = imagens.map((url, idx) => `
    <div data-idx="${idx}" style="display:flex;flex-direction:column;align-items:center;gap:8px">
      <div style="
        width:100%;aspect-ratio:16/5;border-radius:8px;overflow:hidden;
        border:2px dashed ${url ? 'var(--destaque)' : 'var(--borda)'};
        background:var(--fundo-secundario);
        display:flex;align-items:center;justify-content:center;
        position:relative;cursor:pointer;
      " class="slot-preview" data-idx="${idx}">
        ${url
          ? `<img src="${escapar(url)}" alt="Foto ${idx+1}" style="width:100%;height:100%;object-fit:cover">`
          : `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--muted)" stroke-width="1.5">
               <rect x="3" y="3" width="18" height="18" rx="2"/>
               <circle cx="8.5" cy="8.5" r="1.5"/>
               <polyline points="21 15 16 10 5 21"/>
             </svg>`}
        <div style="
          position:absolute;bottom:0;left:0;right:0;text-align:center;
          font-size:.65rem;font-weight:600;color:white;
          background:rgba(0,0,0,.78);padding:3px 0;
        ">${idx + 1}ª foto</div>
      </div>
      <div style="display:flex;gap:6px">
        <button type="button" class="botao ghost pequeno btn-slot-upload" data-idx="${idx}">
          ${url ? 'Trocar' : 'Enviar'}
        </button>
        ${url ? `<button type="button" class="botao ghost pequeno btn-slot-remover" data-idx="${idx}" style="color:var(--erro,#c0392b)">✕</button>` : ''}
      </div>
      <input type="file" accept="image/*" style="display:none" class="input-slot-file" data-idx="${idx}">
    </div>
  `).join('')

  // Upload
  slotsDiv.querySelectorAll('.btn-slot-upload').forEach(btn => {
    btn.addEventListener('click', () => {
      slotsDiv.querySelector(`.input-slot-file[data-idx="${btn.dataset.idx}"]`).click()
    })
  })

  slotsDiv.querySelectorAll('.slot-preview').forEach(div => {
    div.addEventListener('click', () => {
      slotsDiv.querySelector(`.input-slot-file[data-idx="${div.dataset.idx}"]`).click()
    })
  })

  slotsDiv.querySelectorAll('.input-slot-file').forEach(input => {
    input.addEventListener('change', async e => {
      const file = e.target.files[0]
      if (!file) return
      const idx = parseInt(input.dataset.idx)
      const ext = file.name.split('.').pop().toLowerCase()
      const path = `config/hero-${idx + 1}-${Date.now()}.${ext}`
      const btn = slotsDiv.querySelector(`.btn-slot-upload[data-idx="${idx}"]`)
      btn.textContent = 'Enviando…'; btn.disabled = true
      const { error } = await supabase.storage.from('fotos').upload(path, file, { upsert: true })
      if (error) { alert(mensagemErro(error, 'Não foi possível enviar a imagem.')); btn.textContent = 'Enviar'; btn.disabled = false; return }
      const { data: { publicUrl } } = supabase.storage.from('fotos').getPublicUrl(path)
      imagens[idx] = publicUrl
      renderSlots()
    })
  })

  // Remover
  slotsDiv.querySelectorAll('.btn-slot-remover').forEach(btn => {
    btn.addEventListener('click', () => {
      imagens[parseInt(btn.dataset.idx)] = null
      renderSlots()
    })
  })
}

renderSlots()

// ── Salvar ──────────────────────────────────────────────────
document.getElementById('btn-salvar').addEventListener('click', async () => {
  const btn = document.getElementById('btn-salvar')
  btn.disabled = true; btn.textContent = 'Salvando…'

  const imagensSalvas = imagens.filter(Boolean)

  const payload = {
    hero_titulo:         document.getElementById('hero-titulo').value.trim() || null,
    hero_subtitulo:      document.getElementById('hero-subtitulo').value.trim() || null,
    hero_imagem:         imagensSalvas[0] || null,       // legado: sempre a 1ª imagem
    hero_imagens:        imagensSalvas.length ? imagensSalvas : null,
    banner_texto:        document.getElementById('banner-texto').value.trim() || null,
    banner_cta:          document.getElementById('banner-cta').value.trim() || null,
    sobre_texto:         document.getElementById('sobre-texto').value.trim() || null,
    atualizado_em:       new Date().toISOString()
  }

  let err
  if (cfg) {
    const { error } = await supabase.from('config_home').update(payload).eq('id', cfg.id)
    err = error
  } else {
    const { error } = await supabase.from('config_home').insert(payload)
    err = error
  }

  if (err) {
    alert(mensagemErro(err, 'Não foi possível salvar.'))
  } else {
    cfg = { ...cfg, ...payload }
    const msgDiv = document.getElementById('msg-topo')
    msgDiv.innerHTML = '<div class="aviso ok"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg> Configurações salvas. <a href="../index.html" target="_blank">Ver homepage</a></div>'
    msgDiv.style.display = 'block'
    setTimeout(() => msgDiv.style.display = 'none', 4000)
  }

  btn.disabled = false
  btn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg> Salvar'
})
