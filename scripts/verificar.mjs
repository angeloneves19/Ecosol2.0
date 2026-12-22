// Verificação automática do repositório (roda no GitHub Actions e na sua máquina):
//   node scripts/verificar.mjs
// Não precisa instalar nada. Falha (código 1) se encontrar problema.
import { readFileSync, readdirSync, statSync, existsSync, mkdtempSync, copyFileSync } from 'node:fs'
import { join, relative, dirname, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { execFileSync } from 'node:child_process'

const raiz = resolve(dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..')
const erros = []
const falha = (m) => erros.push(m)

function listar(dir, filtro, saida = []) {
  for (const nome of readdirSync(dir)) {
    if (['node_modules', '.git', 'vendor'].includes(nome)) continue
    const p = join(dir, nome)
    statSync(p).isDirectory() ? listar(p, filtro, saida) : filtro(p) && saida.push(p)
  }
  return saida
}
const rel = (p) => relative(raiz, p).replace(/\\/g, '/')

// 1. Sintaxe de todos os scripts do site
const tmp = mkdtempSync(join(tmpdir(), 'trama-'))
const jsFiles = listar(join(raiz, 'assets/js'), p => p.endsWith('.js'))
jsFiles.forEach((f, i) => {
  const copia = join(tmp, `${i}.mjs`)
  copyFileSync(f, copia)
  try { execFileSync(process.execPath, ['--check', copia], { stdio: 'pipe' }) }
  catch (e) { falha(`Erro de sintaxe em ${rel(f)}: ${String(e.stderr).split('\n').slice(0, 4).join(' ')}`) }
})

// 2. Páginas HTML: segurança e estrutura
const htmls = [join(raiz, 'index.html'), join(raiz, '404.html'), ...listar(join(raiz, 'pages'), p => p.endsWith('.html'))].filter(existsSync)
for (const f of htmls) {
  const h = readFileSync(f, 'utf8'), r = rel(f)
  const csp = h.match(/Content-Security-Policy"\s+content="([^"]*)"/)
  if (!csp) falha(`${r}: sem Content-Security-Policy`)
  else {
    const script = (csp[1].match(/script-src([^;]*)/) || [, ''])[1]
    if (/unsafe-inline|unsafe-eval|https?:/.test(script)) falha(`${r}: script-src permite script inline ou de fora (${script.trim()})`)
  }
  if (/<script(?![^>]*\ssrc=)[^>]*>/i.test(h)) falha(`${r}: tem <script> inline (a CSP bloqueia)`)
  if (/\son(click|load|error|submit|change|input)\s*=/i.test(h)) falha(`${r}: tem manipulador inline (onclick etc.)`)
  if (!/<html[^>]*\slang=/.test(h)) falha(`${r}: <html> sem lang`)
  if (!/<title>[^<]+<\/title>/.test(h)) falha(`${r}: sem <title>`)
  // arquivos locais referenciados existem?
  for (const m of h.matchAll(/\s(?:src|href)="([^"#?]+)(?:[?#][^"]*)?"/g)) {
    const alvo = m[1]
    if (/^(https?:|mailto:|tel:|data:|javascript:|\/)/.test(alvo)) continue
    if (!existsSync(resolve(dirname(f), alvo))) falha(`${r}: aponta para "${alvo}", que não existe`)
  }
}

// 3. Segredos e arquivos que nunca podem ir para o repositório
let versionados = null
try { versionados = execFileSync('git', ['ls-files'], { cwd: raiz, encoding: 'utf8' }).split('\n').filter(Boolean) } catch {}
if (versionados) {
  for (const proibido of ['assets/js/supabase.js']) if (versionados.includes(proibido)) falha(`${proibido} está no Git: ele guarda a chave do projeto`)
  for (const f of versionados) if (/(^|\/)\.env(\.|$)/.test(f)) falha(`${f} está no Git`)
}
const padroesSegredo = [/service_role/i, /sb_secret_[A-Za-z0-9_-]{10,}/, /eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}/, /postgres(ql)?:\/\/[^\s'"]+:[^\s'"]+@/]
const textos = (versionados || listar(raiz, p => /\.(js|html|css|json|md|sql|txt)$/.test(p)).map(rel))
  .filter(f => /\.(js|html|css|json|md|sql|txt)$/.test(f) && !f.startsWith('assets/vendor/') && f !== 'scripts/verificar.mjs')
for (const f of textos) {
  if (!existsSync(join(raiz, f))) continue
  const c = readFileSync(join(raiz, f), 'utf8')
  for (const p of padroesSegredo) {
    // "service_role" só é aceito em texto explicando para NÃO usar
    if (p.source === 'service_role' && /\.(md|sql)$/.test(f)) continue
    if (p.test(c)) falha(`${f}: parece conter um segredo (${p})`)
  }
}

// 4. Arquivos esperados
for (const f of ['_headers', 'vercel.json', 'netlify.toml', 'package.json', 'scripts/build.mjs', 'robots.txt', '404.html', 'assets/js/supabase.exemplo.js', 'assets/vendor/supabase-js.esm.js', 'sql/09_auditoria.sql', 'sql/10_validacao_servidor.sql'])
  if (!existsSync(join(raiz, f))) falha(`arquivo esperado não existe: ${f}`)

// 5. Gitignore protege a chave
const gi = existsSync(join(raiz, '.gitignore')) ? readFileSync(join(raiz, '.gitignore'), 'utf8') : ''
for (const l of ['assets/js/supabase.js', '.env']) if (!gi.split(/\r?\n/).includes(l)) falha(`.gitignore não tem a linha "${l}"`)

console.log(`Verificados ${jsFiles.length} scripts e ${htmls.length} páginas.`)
if (erros.length) { console.error('\nProblemas encontrados:\n- ' + erros.join('\n- ')); process.exit(1) }
console.log('Tudo certo.')
