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
//
// Uso: npm run build   (ou: node scripts/build.mjs)
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(raiz, 'dist')

function parar(msg) { console.error('\nERRO no build: ' + msg + '\n'); process.exit(1) }

const url = (process.env.SUPABASE_URL || '').trim()
const chave = (process.env.SUPABASE_ANON_KEY || '').trim()

if (!url || !chave) parar('faltam as variáveis SUPABASE_URL e SUPABASE_ANON_KEY (na hospedagem: Environment variables).')
if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(url)) parar('SUPABASE_URL deve ser algo como https://SEU-PROJETO.supabase.co')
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

const conteudo = `// Gerado no build (scripts/build.mjs). Não vai para o GitHub.
import { createClient } from '../vendor/supabase-js.esm.js'

export const SUPABASE_URL = '${url.replace(/\/$/, '')}'
export const SUPABASE_ANON_KEY = '${chave}'

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
`
writeFileSync(join(dist, 'assets/js/supabase.js'), conteudo)
console.log('Build ok: pasta dist pronta (supabase.js gerado a partir das variáveis de ambiente).')
