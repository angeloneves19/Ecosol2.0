// Monta a pasta "dist", que é o site pronto para publicar em QUALQUER hospedagem
// (Netlify, Cloudflare Pages, Vercel, servidor próprio...).
//   1. Copia SÓ o que o site precisa (HTML, CSS, JS, imagens). Ficam de fora sql/, scripts/,
//      .github/, guias .md e outros arquivos que não têm por que estar na internet.
//   2. Gera assets/js/supabase.js com a URL e a chave PUBLICÁVEL (anon) do projeto, lidas das
//      variáveis de ambiente da hospedagem. Esse arquivo nunca vai para o GitHub (está no .gitignore).
//
// Variáveis de ambiente (em cada hospedagem fica em "Environment variables"):
//   SUPABASE_URL        https://SEU-PROJETO.supabase.co
//   SUPABASE_ANON_KEY   a chave "anon" ou "publishable". NUNCA a service_role / secret.
//   SUPABASE_PROPRIO    (opcional) coloque 1 se o Supabase estiver instalado em servidor próprio
//                       (por exemplo, no IFRS). Aí SUPABASE_URL pode ser o endereço desse servidor,
//                       como https://banco.exemplo.edu.br, e o build ajusta a política de segurança
//                       (CSP) das páginas para permitir falar com ele.
//
// Uso: npm run build   (ou: node scripts/build.mjs)
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(raiz, 'dist')

function parar(msg) { console.error('\nERRO no build: ' + msg + '\n'); process.exit(1) }

const url = (process.env.SUPABASE_URL || '').trim()
const chave = (process.env.SUPABASE_ANON_KEY || '').trim()

if (!url || !chave) parar('faltam as variáveis SUPABASE_URL e SUPABASE_ANON_KEY (na hospedagem: Environment variables).')
const proprio = (process.env.SUPABASE_PROPRIO || '').trim() === '1'
if (proprio) {
  if (!/^https?:\/\/[a-z0-9.-]+(:\d{1,5})?\/?$/i.test(url)) parar('SUPABASE_URL do servidor próprio deve ser só o endereço, como https://banco.exemplo.edu.br (sem caminho no final)')
} else if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(url)) {
  parar('SUPABASE_URL deve ser algo como https://SEU-PROJETO.supabase.co (para um servidor próprio, defina também SUPABASE_PROPRIO=1)')
}
if (/^sb_secret_/i.test(chave)) parar('essa é a chave SECRETA do Supabase. Use a publicável (sb_publishable_...) ou a anon.')
const partes = chave.split('.')
if (partes.length === 3) {
  try {
    const papel = JSON.parse(Buffer.from(partes[1], 'base64url').toString('utf8')).role
    if (papel && papel !== 'anon') parar(`essa chave tem o papel "${papel}". Só a chave "anon" pode ir para o site.`)
  } catch { parar('SUPABASE_ANON_KEY parece um JWT inválido.') }
}
if (/[\s'"`\\]/.test(chave) || /[\s'"`\\]/.test(url)) parar('URL ou chave com espaço ou aspas. Cole só o valor, sem aspas.')

rmSync(dist, { recursive: true, force: true })
mkdirSync(dist, { recursive: true })

const publicos = ['index.html', '404.html', 'favicon.ico', 'robots.txt', 'sitemap.xml', '_headers', 'assets', 'pages']
for (const item of publicos) {
  const de = join(raiz, item)
  if (existsSync(de)) cpSync(de, join(dist, item), { recursive: true })
}
// o exemplo com placeholders não precisa ir para o ar
rmSync(join(dist, 'assets/js/supabase.exemplo.js'), { force: true })

// Servidor próprio: a política de segurança (CSP) das páginas só deixa o site falar com
// *.supabase.co. Troca esse trecho pelo endereço do servidor próprio, em todas as páginas e no _headers.
if (proprio) {
  const origem = new URL(url).origin
  const origemWs = origem.replace(/^http/, 'ws')
  const trecho = 'https://*.supabase.co wss://*.supabase.co'
  const arquivos = ['index.html', '404.html', '_headers']
  const pastaPages = join(dist, 'pages')
  if (existsSync(pastaPages)) for (const f of readdirSync(pastaPages)) if (f.endsWith('.html')) arquivos.push('pages/' + f)
  let trocados = 0
  for (const rel of arquivos) {
    const caminho = join(dist, rel)
    if (!existsSync(caminho)) continue
    let texto = readFileSync(caminho, 'utf8')
    if (!texto.includes(trecho)) continue
    texto = texto.split(trecho).join(origem + ' ' + origemWs)
    if (origem.startsWith('http:')) {
      texto = texto.replace(/;\s*upgrade-insecure-requests/g, '')
      // sem HTTPS, as fotos do servidor próprio (http) também precisam ser liberadas
      texto = texto.split("img-src 'self' data: blob: https:").join("img-src 'self' data: blob: https: " + origem)
    }
    writeFileSync(caminho, texto)
    trocados++
  }
  console.log(`Servidor próprio: CSP ajustada em ${trocados} arquivos para ${origem}.`)
  if (origem.startsWith('http:')) console.warn('AVISO: o endereço usa http (sem HTTPS). Serve para testar numa rede interna, mas em produção use HTTPS.')
}

const conteudo = `// Gerado no build (scripts/build.mjs). Não vai para o GitHub.
import { createClient } from '../vendor/supabase-js.esm.js'

export const SUPABASE_URL = '${url.replace(/\/$/, '')}'
export const SUPABASE_ANON_KEY = '${chave}'

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
`
writeFileSync(join(dist, 'assets/js/supabase.js'), conteudo)
console.log('Build ok: pasta dist pronta (supabase.js gerado a partir das variáveis de ambiente).')
