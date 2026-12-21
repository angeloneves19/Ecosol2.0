import { supabase } from './supabase.js'
import {
  traduzirErroAuth, mensagemErro, apenasDigitos, mascaraTelefone, mascaraCep, mascaraDocumento,
  tipoDocumento, ligarMascara, lerCoordenadas, normalizarSite, normalizarRede
} from './util.js'
import { salvarCadastroPendente } from './sessao.js'
import { LEGAL } from './dados-legais.js'

const form      = document.getElementById('form-cadastrar')
const btn       = document.getElementById('btn-cadastrar')
const msgErr    = document.getElementById('msg-erro')
const msgErrTxt = document.getElementById('msg-erro-texto')
const msgOk     = document.getElementById('msg-ok')

function mostrarErro(txt) {
  msgErrTxt.textContent = txt
  msgErr.style.display = 'flex'
  msgOk.style.display  = 'none'
}

function resetBtn() {
  btn.disabled = false
  btn.textContent = 'Criar minha conta'
}

async function carregarCategorias() {
  const { data: cats, error } = await supabase.from('categoria_de_empreendimento').select('id, nome').order('nome')
  const sel = document.getElementById('campo-categoria')
  if (error || !cats || !cats.length) {
    console.error('Erro ao carregar categorias:', error)
    mostrarErro(error
      ? 'Não consegui carregar as categorias. ' + mensagemErro(error, 'Recarregue a página.')
      : 'Nenhuma categoria cadastrada ainda. Avise a administração.')
    return
  }
  if (cats) cats.forEach(c => {
    const opt = document.createElement('option')
    opt.value = c.id
    opt.textContent = c.nome
    sel.appendChild(opt)
  })
}


const $ = id => document.getElementById(id)
const val = id => $(id).value.trim()
const vis = id => $(id + '-vis').checked

// Máscaras e preenchimento automático do endereço pelo CEP
;['campo-telefone', 'campo-telefone2', 'campo-telefone3', 'campo-whatsapp1', 'campo-whatsapp2', 'campo-whatsapp3']
  .forEach(id => ligarMascara($(id), mascaraTelefone))
ligarMascara($('campo-documento'), mascaraDocumento)
ligarMascara($('campo-cep'), mascaraCep)
$('campo-uf').addEventListener('input', e => { e.target.value = e.target.value.replace(/[^a-zA-Z]/g, '').toUpperCase() })
$('campo-cep').addEventListener('blur', async e => {
  const limpo = apenasDigitos(e.target.value)
  if (limpo.length !== 8) return
  try {
    const r = await fetch(`https://viacep.com.br/ws/${limpo}/json/`)
    const d = await r.json()
    if (d.erro) return
    if (d.logradouro) $('campo-rua').value    = d.logradouro
    if (d.bairro)     $('campo-bairro').value = d.bairro
    if (d.localidade) $('campo-cidade').value = d.localidade
    if (d.uf)         $('campo-uf').value     = d.uf
    $('campo-numero').focus()
  } catch { /* sem internet para o ViaCEP: a pessoa digita à mão */ }
})

// Lê o formulário, valida e devolve { dados } ou { erro }
function coletarFormulario() {
  const obrigatorios = [
    ['campo-nome', 'o teu nome'], ['campo-email', 'o e-mail'], ['campo-emp-nome', 'o nome do empreendimento'],
    ['campo-categoria', 'a categoria'], ['campo-documento', 'o CPF ou CNPJ'], ['campo-telefone', 'o telefone principal'],
    ['campo-cep', 'o CEP'], ['campo-rua', 'a rua'], ['campo-numero', 'o número do endereço'],
    ['campo-cidade', 'a cidade'], ['campo-uf', 'o estado (UF)']
  ]
  for (const [id, rotulo] of obrigatorios) {
    if (!val(id)) { $(id).focus(); return { erro: `Preencha ${rotulo}.` } }
  }
  if (!$('campo-senha').value) { $('campo-senha').focus(); return { erro: 'Escolha uma senha.' } }

  const email = val('campo-email').toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { $('campo-email').focus(); return { erro: 'Digite um e-mail válido.' } }
  if ($('campo-senha').value.length < 8) { $('campo-senha').focus(); return { erro: 'A senha deve ter pelo menos 8 caracteres.' } }
  if ($('campo-senha').value !== $('campo-senha2').value) { $('campo-senha2').focus(); return { erro: 'As senhas não coincidem.' } }

  const tipoDoc = tipoDocumento(val('campo-documento'))
  if (tipoDoc !== 'cpf' && tipoDoc !== 'cnpj') {
    $('campo-documento').focus()
    return { erro: 'O CPF deve ter 11 números e o CNPJ, 14.' }
  }
  for (const id of ['campo-telefone', 'campo-telefone2', 'campo-telefone3', 'campo-whatsapp1', 'campo-whatsapp2', 'campo-whatsapp3']) {
    const n = apenasDigitos(val(id)).length
    if (n && (n < 10 || n > 11)) { $(id).focus(); return { erro: 'Confira o telefone: use DDD + número, por exemplo (51) 99999-0000.' } }
  }
  if (apenasDigitos(val('campo-cep')).length !== 8) { $('campo-cep').focus(); return { erro: 'O CEP deve ter 8 números.' } }
  if (val('campo-uf').length !== 2) { $('campo-uf').focus(); return { erro: 'Use a sigla do estado com 2 letras, por exemplo RS.' } }

  const coord = lerCoordenadas(val('campo-coord'))
  if (coord === 'invalido') {
    $('campo-coord').focus()
    return { erro: 'Não entendi as coordenadas. Copie do Google Maps no formato -30.0808, -51.0219.' }
  }
  if (!$('campo-termos').checked) return { erro: 'Para continuar, aceite os Termos de Uso e a Política de Privacidade.' }

  const doc = val('campo-documento')
  const dados = {
    aceite_termos:       true,
    aceite_versao:       LEGAL.versao,
    nome_usuario:        val('campo-nome'),
    email_usuario:       email,
    email_visivel:       vis('campo-email'),
    nome_empreendimento: val('campo-emp-nome'),
    id_categoria:        parseInt(val('campo-categoria')),
    descricao:           val('campo-descricao'),
    // Só os números: no banco CPF tem 11 e CNPJ 14 posições, a máscara é só da tela
    cpf:                 tipoDoc === 'cpf'  ? apenasDigitos(doc) : '',
    cnpj:                tipoDoc === 'cnpj' ? apenasDigitos(doc) : '',
    cpf_visivel:         tipoDoc === 'cpf'  ? vis('campo-documento') : false,
    cnpj_visivel:        tipoDoc === 'cnpj' ? vis('campo-documento') : false,
    nome_fantasia:       val('campo-fantasia'),
    nome_fantasia_visivel: vis('campo-fantasia'),
    telefone1: val('campo-telefone'),  telefone1_visivel: vis('campo-telefone'),
    telefone2: val('campo-telefone2'), telefone2_visivel: vis('campo-telefone2'),
    telefone3: val('campo-telefone3'), telefone3_visivel: vis('campo-telefone3'),
    whatsapp1: val('campo-whatsapp1'), whatsapp1_visivel: vis('campo-whatsapp1'),
    whatsapp2: val('campo-whatsapp2'), whatsapp2_visivel: vis('campo-whatsapp2'),
    whatsapp3: val('campo-whatsapp3'), whatsapp3_visivel: vis('campo-whatsapp3'),
    site:      normalizarSite(val('campo-site')),                                   site_visivel:      vis('campo-site'),
    facebook:  normalizarRede(val('campo-facebook'),  'https://facebook.com/'),     facebook_visivel:  vis('campo-facebook'),
    instagram: normalizarRede(val('campo-instagram'), 'https://instagram.com/'),    instagram_visivel: vis('campo-instagram'),
    endereco: {
      cep:         apenasDigitos(val('campo-cep')),
      rua:         val('campo-rua'),
      numero:      val('campo-numero'),
      complemento: val('campo-complemento'),
      bairro:      val('campo-bairro'),
      cidade:      val('campo-cidade'),
      uf:          val('campo-uf').toUpperCase(),
      visivel:     $('campo-end-vis').checked,
      latitude:    coord ? coord.lat : null,
      longitude:   coord ? coord.lng : null,
      coordenadas_visivel: vis('campo-coord')
    }
  }
  return { dados, email, senha: $('campo-senha').value }
}

form.addEventListener('submit', async (e) => {
  e.preventDefault()
  msgErr.style.display = 'none'
  msgOk.style.display  = 'none'

  const lido = coletarFormulario()
  document.querySelectorAll('.invalido').forEach(el => el.classList.remove('invalido'))
  if (lido.erro) {
    // coletarFormulario() já deu foco no campo com problema: marca ele em vermelho
    const campoRuim = document.activeElement
    if (campoRuim && form.contains(campoRuim) && campoRuim.matches('input, select, textarea')) {
      campoRuim.classList.add('invalido')
      campoRuim.addEventListener('input', () => campoRuim.classList.remove('invalido'), { once: true })
    }
    return mostrarErro(lido.erro)
  }
  const { dados, email, senha } = lido

  btn.disabled = true
  btn.textContent = 'Criando conta...'

  // ── 1. Tenta criar no Auth ────────────────────────────────────────────────
  const { data: signUpData, error: errAuth } = await supabase.auth.signUp({ email, password: senha })

  let ehUsuarioFantasma = false // auth existe mas sem registro em `usuario`

  if (errAuth) {
    const msg = errAuth.message || ''
    const jaExiste = msg.includes('already registered') || msg.includes('User already registered')

    if (!jaExiste) {
      mostrarErro(traduzirErroAuth(errAuth, 'Erro ao criar conta.'))
      return resetBtn()
    }

    // E-mail já existe no Auth — tenta entrar para ver se é usuário fantasma
    const { error: errLogin } = await supabase.auth.signInWithPassword({ email, password: senha })
    if (errLogin) {
      const naoConfirmado = String(errLogin.message + ' ' + (errLogin.code || '')).toLowerCase().includes('not confirmed')
      mostrarErro(naoConfirmado
        ? traduzirErroAuth(errLogin)
        : 'Este e-mail já tem cadastro. Use a opção "Entrar agora" abaixo.')
      return resetBtn()
    }
    ehUsuarioFantasma = true
  } else {
    // Supabase às vezes retorna sucesso mas com identities vazio (e-mail já existia)
    if (signUpData?.user?.identities?.length === 0) {
      const { error: errLogin } = await supabase.auth.signInWithPassword({ email, password: senha })
      if (errLogin) {
        mostrarErro('Este e-mail já tem cadastro. Use a opção "Entrar agora" abaixo.')
        return resetBtn()
      }
      ehUsuarioFantasma = true
    }
  }

  // ── 1b. Projeto exige confirmar o e-mail: não há sessão ainda ─────────────
  // Sem sessão não dá para criar o empreendimento (a função exige usuário logado).
  // Guardamos os dados (sem a senha) e concluímos no primeiro acesso confirmado.
  if (!ehUsuarioFantasma && !signUpData?.session) {
    salvarCadastroPendente(dados)
    msgErr.style.display = 'none'
    msgOk.innerHTML = 'Conta criada! Enviamos uma mensagem de confirmação para <b></b>. ' +
      'Clique no link do e-mail (veja também o spam) e depois <a href="entrar.html">entre com a sua senha</a>: ' +
      'o cadastro do empreendimento é concluído no primeiro acesso.'
    msgOk.querySelector('b').textContent = email
    msgOk.style.display = 'flex'
    btn.textContent = 'Conta criada'
    return
  }

  // ── 2. Se já tinha auth, verifica se o registro em `usuario` existe ───────
  if (ehUsuarioFantasma) {
    const { data: { user } } = await supabase.auth.getUser()
    if (user) {
      const { data: u } = await supabase.from('usuario').select('id').eq('auth_id', user.id).maybeSingle()
      if (u) {
        // Cadastro completo — só precisa entrar
        mostrarErro('Esta conta já está completa. Clique em "Entrar agora" para acessar.')
        return resetBtn()
      }
    }
    // Sem registro em `usuario` → usuário fantasma, segue para o RPC
  }

  // ── 3. Cria empreendimento + usuário via RPC ──────────────────────────────
  const { data: resCad, error: errCad } = await supabase.rpc('cadastrar_empreendimento', {
    dados
  })

  if (errCad || !resCad?.ok) {
    console.error('Erro no cadastro do empreendimento:', errCad || resCad)
    mostrarErro(
      (errCad ? traduzirErroAuth(errCad, 'Conta criada, mas não foi possível registrar o empreendimento.') : null) ||
      (resCad?.mensagem ? mensagemErro({ message: resCad.mensagem }, resCad.mensagem) : null) ||
      'Conta criada, mas houve erro ao registrar o empreendimento. Tente novamente.'
    )
    return resetBtn()
  }

  window.location.href = 'status-pendente.html'
})

carregarCategorias()