// Gera o sitemap.xml com o endereço real do site.
// Uso: node scripts/gerar-sitemap.mjs https://seu-endereco.com
import { writeFileSync } from 'node:fs'

const base = (process.argv[2] || '').replace(/\/+$/, '')
if (!/^https:\/\/[^/\s]+/.test(base)) {
  console.error('Informe o endereço do site com https. Exemplo: node scripts/gerar-sitemap.mjs https://trama.netlify.app')
  process.exit(1)
}

// Só páginas públicas e fixas. Empreendimentos e itens usam ?id=, não entram aqui.
const paginas = ['', 'pages/cadastrar.html', 'pages/privacidade.html', 'pages/termos.html', 'pages/cookies.html']
const hoje = new Date().toISOString().slice(0, 10)
const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  paginas.map(p => `  <url><loc>${base}/${p}</loc><lastmod>${hoje}</lastmod></url>`).join('\n') + '\n</urlset>\n'
writeFileSync(new URL('../sitemap.xml', import.meta.url), xml)
console.log('sitemap.xml gerado para', base)
