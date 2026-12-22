# Publicar o site (qualquer hospedagem)

O site é estático. O que muda de uma hospedagem para outra é só onde se cola estes três dados.

| Dado | Valor |
|---|---|
| Comando de build | `npm run build` |
| Pasta de saída (publish) | `dist` |
| Variáveis de ambiente | `SUPABASE_URL` e `SUPABASE_ANON_KEY` |

`SUPABASE_URL` é o endereço do projeto (`https://SEU-PROJETO.supabase.co`).

**Supabase instalado em servidor próprio (por exemplo, no IFRS).** Defina também `SUPABASE_PROPRIO=1` e use em `SUPABASE_URL` o endereço do servidor, só o endereço, como `https://banco.exemplo.edu.br`. O build então ajusta a política de segurança (CSP) das páginas para permitir falar com esse servidor. Sem `SUPABASE_PROPRIO=1`, o build só aceita endereços `*.supabase.co`, de propósito, para evitar apontar o site para o lugar errado por engano. Use HTTPS em produção.
`SUPABASE_ANON_KEY` é a chave **publicável** ou **anon**. Nunca use a `service_role` nem a `secret`: o build recusa.

O build copia só o necessário para a pasta `dist` e cria o `assets/js/supabase.js` com esses dados. Esse arquivo não vai para o GitHub.

## Onde colar

| Hospedagem | Observação |
|---|---|
| Netlify | O `netlify.toml` já traz comando e pasta. Falta só criar as variáveis. Cabeçalhos de segurança: `_headers`. |
| Cloudflare Pages | Build command `npm run build`, output `dist`. Cabeçalhos: `_headers`. |
| Vercel | Build command `npm run build`, output `dist`. Os cabeçalhos do `_headers` precisam ser recriados num `vercel.json` (o formato é outro). |
| Servidor próprio | Rode `SUPABASE_URL=... SUPABASE_ANON_KEY=... npm run build` e envie a pasta `dist`. Configure os cabeçalhos do `_headers` no servidor. |
| GitHub Pages | Não gera o `supabase.js` sozinho e não aceita cabeçalhos. Use um workflow do GitHub Actions que rode o build com as chaves em Secrets e publique `dist`. Não recomendado. |

## Ao mudar de endereço

1. Supabase, Authentication, URL Configuration: atualizar **Site URL** e **Redirect URLs**.
2. `assets/js/dados-legais.js`: atualizar `hospedagemSite`.
3. `npm run sitemap -- https://novo-endereco` para refazer o `sitemap.xml`.

## Antes de publicar

- Rodar `npm run verificar` (tem que dar "Tudo certo").
- Rodar os SQLs do Supabase, na ordem do guia do banco (pacote entregue à parte).
- Limpar os dados de teste, se tiverem sido carregados (o pacote do banco explica como).
