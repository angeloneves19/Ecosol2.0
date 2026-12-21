// Funções de segurança compartilhadas pelas telas.
//
// Por que existe: tudo que vem do banco (nome de empreendimento, nome de item,
// e-mail, endereço...) foi digitado por um usuário. Se esse texto entrar em
// innerHTML sem tratamento, alguém pode cadastrar um nome com <script> ou
// <img onerror=...> e executar código no navegador de quem abrir a página
// (inclusive de um administrador). Sempre use escapar() ao montar HTML.

const MAPA = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

// Escapa texto para uso seguro em HTML, inclusive dentro de atributos ("...").
export function escapar(valor) {
  return String(valor ?? '').replace(/[&<>"']/g, (c) => MAPA[c])
}

// Aceita apenas URLs http(s); qualquer outra coisa (javascript:, data:) vira ''.
export function urlSegura(url) {
  try {
    const u = new URL(String(url ?? ''), window.location.href)
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : ''
  } catch {
    return ''
  }
}

// Traduz os erros do Supabase Auth para português claro. Mensagens que não
// conhecemos aparecem com o texto técnico entre parênteses (ajuda a diagnosticar).
export function traduzirErroAuth(erro, padrao = 'Não foi possível concluir. Tente novamente.') {
  if (!erro) return padrao
  const msg = String(erro.message || erro.msg || erro)
  const cod = String(erro.code || erro.error_code || '')
  const txt = (msg + ' ' + cod).toLowerCase()

  if (txt.includes('rate limit') || txt.includes('over_email_send_rate_limit') || erro.status === 429)
    return 'Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente de novo.'
  if (txt.includes('already registered') || txt.includes('user_already_exists'))
    return 'Este e-mail já tem cadastro. Use a opção "Entrar agora".'
  if (txt.includes('email not confirmed') || txt.includes('email_not_confirmed'))
    return 'Você ainda não confirmou o e-mail. Abra a mensagem que enviamos (veja também o spam) e clique no link.'
  if (txt.includes('invalid login') || txt.includes('invalid_credentials'))
    return 'E-mail ou senha incorretos. Verifique e tente novamente.'
  if (txt.includes('password') && (txt.includes('at least') || txt.includes('weak')))
    return 'Senha fraca. Use pelo menos 8 caracteres, misturando letras e números.'
  if (txt.includes('unable to validate email') || txt.includes('email_address_invalid') || txt.includes('invalid format'))
    return 'E-mail inválido. Confira se digitou corretamente.'
  if (txt.includes('signup') && txt.includes('disabled'))
    return 'Novos cadastros estão desativados no momento.'
  if (txt.includes('failed to fetch') || txt.includes('networkerror') || txt.includes('load failed'))
    return 'Sem conexão com o servidor. Verifique sua internet e tente de novo.'
  return padrao + ' (' + msg + ')'
}

// Mensagem em português para QUALQUER erro do Supabase (banco, storage ou login).
// O texto técnico vai para o console (F12); a tela mostra algo que a pessoa entende.
export function mensagemErro(erro, padrao = 'Não foi possível concluir a operação.') {
  if (!erro) return padrao
  console.error('[Trama] erro:', erro)
  let msg = String(erro.message || erro.msg || erro.mensagem || erro)
  msg = msg.replace(/^Erro interno:\s*/i, '')
  const cod = String(erro.code || erro.error_code || '')
  const txt = (msg + ' ' + cod).toLowerCase()

  if (cod === '23505' || txt.includes('duplicate key') || txt.includes('already exists'))
    return 'Já existe um registro igual a este. Confira os dados e tente de novo.'
  if (cod === '23502' || txt.includes('not-null constraint') || txt.includes('null value in column'))
    return 'O servidor recusou os dados porque um campo obrigatório ficou sem valor. Avise a administração (a estrutura do banco precisa ser atualizada).'
  if (cod === '23503' || txt.includes('foreign key'))
    return 'Este registro está ligado a outros e não pode ser alterado ou removido assim.'
  if (cod === '23514' || txt.includes('check constraint'))
    return 'Algum valor informado não é permitido. Confira os campos.'
  if (cod === '42501' || txt.includes('row-level security') || txt.includes('permission denied') || txt.includes('não pode alterar') || txt.includes('somente a administração'))
    return 'Você não tem permissão para fazer isso.'
  if (txt.includes('infinite recursion') || cod === 'PGRST201' || txt.includes('more than one relationship'))
    return 'Erro de configuração do banco de dados. Avise a administração.'
  if (txt.includes('jwt expired') || cod === 'PGRST301' || txt.includes('invalid jwt'))
    return 'Sua sessão expirou. Entre novamente.'
  if (cod === 'PGRST116' || txt.includes('0 rows') || txt.includes('no rows'))
    return 'Registro não encontrado.'
  if (txt.includes('bucket not found'))
    return 'O armazenamento de fotos ainda não foi configurado. Avise a administração.'
  if (txt.includes('exceeded the maximum') || txt.includes('payload too large') || txt.includes('too large'))
    return 'Arquivo grande demais. O limite é de 5 MB por foto.'
  if (txt.includes('mime type') || txt.includes('not supported') && txt.includes('type'))
    return 'Formato de arquivo não aceito. Use JPEG, PNG, WebP ou GIF.'
  if (txt.includes('could not find the') && txt.includes('column'))
    return 'O banco de dados está desatualizado em relação ao site. Avise a administração.'
  return traduzirErroAuth(erro, padrao)
}

// ─────────────────────────────────────────────────────────────────────────────
// Máscaras e normalização de campos do empreendimento (cadastro e perfil)
// ─────────────────────────────────────────────────────────────────────────────
export function apenasDigitos(v) {
  return String(v ?? '').replace(/\D/g, '')
}

// (51) 99999-0000  ou  (51) 3333-0000
export function mascaraTelefone(v) {
  const d = apenasDigitos(v).slice(0, 11)
  if (d.length <= 2) return d.length ? '(' + d : ''
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
}

export function mascaraCep(v) {
  return apenasDigitos(v).slice(0, 8).replace(/^(\d{5})(\d)/, '$1-$2')
}

// Até 11 dígitos = CPF, acima disso = CNPJ
export function mascaraDocumento(v) {
  const d = apenasDigitos(v).slice(0, 14)
  if (d.length <= 11) {
    return d.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1-$2')
  }
  return d.replace(/^(\d{2})(\d)/, '$1.$2').replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
          .replace(/\.(\d{3})(\d)/, '.$1/$2').replace(/(\d{4})(\d)/, '$1-$2')
}

// 'cpf' | 'cnpj' | null (vazio) | 'invalido'
export function tipoDocumento(v) {
  const d = apenasDigitos(v)
  if (!d) return null
  if (d.length === 11) return 'cpf'
  if (d.length === 14) return 'cnpj'
  return 'invalido'
}

// Liga uma máscara a um <input> (também aplica ao valor que já estiver nele)
export function ligarMascara(input, fn) {
  if (!input) return
  input.addEventListener('input', () => { input.value = fn(input.value) })
  if (input.value) input.value = fn(input.value)
}

// Aceita o que o Google Maps entrega ao clicar com o botão direito:
//   "-30.0808, -51.0219"   (também "-30,0808 -51,0219")
// Devolve { lat, lng }, null (campo vazio) ou 'invalido'.
export function lerCoordenadas(texto) {
  const t = String(texto ?? '').trim()
  if (!t) return null
  const nums = t.match(/-?\d+(?:[.,]\d+)?/g)
  if (!nums || nums.length !== 2) return 'invalido'
  const [lat, lng] = nums.map(n => Number(n.replace(',', '.')))
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return 'invalido'
  return { lat, lng }
}

export function formatarCoordenadas(lat, lng) {
  if (lat === null || lat === undefined || lng === null || lng === undefined || lat === '' || lng === '') return ''
  return `${Number(lat)}, ${Number(lng)}`
}

// "www.site.com" → "https://www.site.com"  (vazio continua vazio)
export function normalizarSite(v) {
  const t = String(v ?? '').trim()
  if (!t) return ''
  return /^https?:\/\//i.test(t) ? t : 'https://' + t.replace(/^\/+/, '')
}

// Instagram/Facebook: aceita "@perfil", "perfil" ou o link completo.
export function normalizarRede(v, base) {
  const t = String(v ?? '').trim()
  if (!t) return ''
  if (/^https?:\/\//i.test(t)) return t
  if (/^(www\.)?(instagram|facebook)\.com\//i.test(t)) return 'https://' + t.replace(/^\/+/, '')
  return base + t.replace(/^@/, '').replace(/^\/+/, '')
}

// Descobre os ids de "produto" e "serviço" na tabela natureza_de_item PELO NOME,
// para o site não depender de qual número cada um recebeu na criação do banco.
export async function idsNatureza(supabase) {
  const padrao = { produto: 1, servico: 2 }
  try {
    const { data, error } = await supabase.from('natureza_de_item').select('id, nome')
    if (error || !data) return padrao
    const nome = n => String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    const prod = data.find(n => nome(n.nome).startsWith('prod'))
    const serv = data.find(n => nome(n.nome).startsWith('serv'))
    return { produto: prod ? prod.id : padrao.produto, servico: serv ? serv.id : padrao.servico }
  } catch (e) { return padrao }
}
