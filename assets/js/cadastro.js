import { supabase } from './supabase.js'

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
  const { data: cats } = await supabase.from('categoria_de_empreendimento').select('id, nome').order('nome')
  const sel = document.getElementById('campo-categoria')
  if (cats) cats.forEach(c => {
    const opt = document.createElement('option')
    opt.value = c.id
    opt.textContent = c.nome
    sel.appendChild(opt)
  })
}

form.addEventListener('submit', async (e) => {
  e.preventDefault()
  msgErr.style.display = 'none'
  msgOk.style.display  = 'none'

  const nome        = document.getElementById('campo-nome').value.trim()
  const email       = document.getElementById('campo-email').value.trim().toLowerCase()
  const empNome     = document.getElementById('campo-emp-nome').value.trim()
  const categoriaId = document.getElementById('campo-categoria').value
  const telefone    = document.getElementById('campo-telefone').value.trim()
  const senha       = document.getElementById('campo-senha').value
  const senha2      = document.getElementById('campo-senha2').value
  const termos      = document.getElementById('campo-termos').checked

  if (!nome || !email || !empNome || !categoriaId || !telefone || !senha)
    return mostrarErro('Preencha todos os campos obrigatórios.')
  if (senha !== senha2)   return mostrarErro('As senhas não coincidem.')
  if (senha.length < 8)   return mostrarErro('A senha deve ter pelo menos 8 caracteres.')
  if (!termos)            return mostrarErro('Aceite os termos de uso para continuar.')

  btn.disabled = true
  btn.textContent = 'Criando conta...'

  // ── 1. Tenta criar no Auth ────────────────────────────────────────────────
  const { data: signUpData, error: errAuth } = await supabase.auth.signUp({ email, password: senha })

  let ehUsuarioFantasma = false // auth existe mas sem registro em `usuario`

  if (errAuth) {
    const msg = errAuth.message || ''
    const jaExiste = msg.includes('already registered') || msg.includes('User already registered')

    if (!jaExiste) {
      mostrarErro(msg || 'Erro ao criar conta. Tente novamente.')
      return resetBtn()
    }

    // E-mail já existe no Auth — tenta entrar para ver se é usuário fantasma
    const { error: errLogin } = await supabase.auth.signInWithPassword({ email, password: senha })
    if (errLogin) {
      // Senha errada → conta real de outra pessoa
      mostrarErro('Este e-mail já tem cadastro. Use a opção "Entrar agora" abaixo.')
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
    dados: {
      nome_empreendimento: empNome,
      nome_usuario:        nome,
      email_usuario:       email,
      id_categoria:        parseInt(categoriaId),
      telefone1:           telefone
    }
  })

  if (errCad || !resCad?.ok) {
    mostrarErro(
      errCad?.message  ||
      resCad?.mensagem ||
      'Conta criada, mas houve erro ao registrar o empreendimento. Tente novamente.'
    )
    return resetBtn()
  }

  window.location.href = 'status-pendente.html'
})

carregarCategorias()
