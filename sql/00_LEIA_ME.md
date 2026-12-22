# Guia Completo — Configuração do Banco de Dados
## Projeto Trama Viamão · Rede Solidária Viamão · IFRS Campus Viamão

---

## Visão Geral

Este guia explica **passo a passo** como criar todo o banco de dados do zero no Supabase para colocar o site Trama Viamão no ar. Siga a ordem dos passos — cada etapa depende da anterior.

**Tempo estimado:** 20–30 minutos

---

## Arquivos desta pasta (execute nesta ordem)

| Ordem | Arquivo | O que faz |
|---|---|---|
| 1 | `01_tabelas.sql` | Cria as 13 tabelas do banco |
| 2 | `02_rls.sql` | Regras de segurança (quem pode ver e editar o quê) |
| 3 | `03_funcoes.sql` | Funções do empreendimento: cadastro (grava tudo de uma vez) e pausar/reativar |
| 4 | `04_seed.sql` | Dados iniciais: naturezas, categorias, tipos de item e textos da home |
| 5 | `06_storage.sql` | Bucket `fotos` e as regras de envio de foto |
| 6 | `09_auditoria.sql` | Registro de atividade: guarda quem mudou a situação de empreendimentos, itens e administradores. Só admin ativo lê |
| 7 | `10_validacao_servidor.sql` | Limites no próprio banco: tamanho de texto, preço e estoque sem valor negativo, links sem `javascript:` |
| só se precisar | `05_migration_v2.sql` | **Só para banco que já existia antes desta versão.** Instalação nova não usa |
| só para recomeçar | `RESETAR_DADOS.sql` | **Apaga os dados de teste** (empreendimentos, itens, contas que não são admin, categorias e tipos) e recria os catálogos conforme a especificação. Mantém os administradores. Não desfaz |
| opcional | `seed_demo.sql` | 10 empreendimentos, 30 itens e fotos de exemplo, para demonstração |

> **Banco já criado antes desta versão?** Rode `05_migration_v2.sql`, depois `08_compat_banco_antigo.sql`, `02_rls.sql`, `03_funcoes.sql`, `06_storage.sql`, `09_auditoria.sql` e `10_validacao_servidor.sql` (todos podem ser executados de novo sem problema). O `08` alinha os códigos de situação (pausado, excluído...) em bancos antigos que têm tabelas `situacao_*`; em banco novo ele não faz nada.

---

## PASSO 1 — Criar o projeto no Supabase

1. Acesse [supabase.com](https://supabase.com) e faça login
2. Clique em **"New Project"**
3. Preencha:
   - **Name:** `trama-viam` (ou o nome que preferir)
   - **Database Password:** anote essa senha em lugar seguro
   - **Region:** escolha `South America (São Paulo)`
4. Clique em **"Create new project"**
5. Aguarde ~2 minutos enquanto o projeto é criado

---

## PASSO 2 — Configurar a URL do site (obrigatório para recuperação de senha)

> Sem isto o link de "esqueci minha senha" não funciona.

1. No painel do Supabase, vá em **Authentication → URL Configuration**
2. Em **"Site URL"**, coloque o endereço onde o site está hospedado
   - Testando no computador: `http://127.0.0.1:5500` (ou a porta do seu servidor)
   - Em produção: `https://seusite.com.br`
3. Em **"Redirect URLs"**, clique em **Add URL** e adicione **a página de nova senha**, uma linha para cada endereço que o site usa:
   - `http://127.0.0.1:5500/pages/redefinir-senha.html`
   - `https://seusite.com.br/pages/redefinir-senha.html`

   (se o site fica numa subpasta, como `https://usuario.github.io/Ecosol2.0/`, a linha é `https://usuario.github.io/Ecosol2.0/pages/redefinir-senha.html`). Dá para usar `**` no fim para liberar tudo do site: `https://seusite.com.br/**`.
4. Clique em **"Save"**

**Importante: o e-mail.** O envio de e-mails que vem de fábrica no Supabase **só entrega para e-mails de membros da equipe do projeto** (e com limite muito baixo por hora). Quem não é da equipe não recebe nem o link de "esqueci minha senha" nem o de confirmação de cadastro. Para o site funcionar para o público, configure um SMTP próprio em **Project Settings → Authentication → SMTP Settings** (Resend, Brevo, Gmail com senha de app etc. têm plano gratuito). Para apresentar sem configurar SMTP, teste a recuperação de senha com um e-mail que seja da equipe do projeto.

---

## PASSO 3 — Executar os arquivos SQL (01, 02, 03 e 04, nesta ordem)

### Como executar:

1. No painel do Supabase, clique em **"SQL Editor"** no menu lateral esquerdo
2. Clique em **"New query"** (botão no topo)
3. Copie **todo** o conteúdo do arquivo, cole na caixa de texto
4. Clique em **"Run"** (ou pressione `Ctrl + Enter`)
5. Verifique que aparece a mensagem **"Success. No rows returned"** (ou similar sem erros)
6. Repita para cada arquivo, **na ordem indicada**

---

### PASSO 3.1 — Executar `01_tabelas.sql`

Cria as **13 tabelas** do sistema. Execute primeiro.

Tabelas criadas (em ordem de dependência):
1. `natureza_de_item` — se um item é produto ou serviço
2. `categoria_de_empreendimento` — categorias dos negócios
3. `tipo_de_item` — tipos específicos (ex: Artesanato em Argila)
4. `empreendimento` — os negócios/cooperativas cadastrados na rede
5. `usuario` — perfis dos usuários
6. `usuario_empreendimento` — quem é dono de qual negócio
7. `administrador` — usuários com poderes de admin
8. `item` — produtos e serviços de cada negócio
9. `foto_item` — galeria de fotos de cada item
10. `foto_empreendimento` — galeria de fotos do perfil do empreendimento
11. `item_tipo_de_item` — relação entre itens e seus tipos
12. `endereco` — endereços dos empreendimentos
13. `config_home` — configurações editáveis da página inicial

✅ **Como saber que funcionou:** no menu lateral, clique em "Table Editor" — você verá as 13 tabelas listadas.

---

### PASSO 3.2 — Executar `02_rls.sql`

Configura o **RLS (Row Level Security)** — as regras de segurança que definem:
- Quem pode **ver** cada tabela
- Quem pode **editar/deletar** cada registro

> **Por que o RLS é necessário?**
> O Supabase, por padrão, bloquearia todas as requisições da API. Com o RLS você abre exatamente o que precisa — nem mais, nem menos.

**Regras aplicadas:**
- O visitante **não lê as tabelas** `empreendimento`, `item` e `endereco` (elas têm CPF, CNPJ, telefones). Ele lê as *views* `empreendimento_publico`, `item_publico` e `endereco_publico`, que só trazem empreendimentos **ativos** e entregam `NULL` no lugar de qualquer campo que o dono marcou como "não visível". Assim o dado privado nunca sai do banco, nem pela API
- Fotos e tipos de itens só aparecem para o público quando o item é público; catálogos (tipos, categorias) e a configuração da home são abertos
- Dono e administrador ativo continuam lendo as próprias tabelas completas
- Cada empreendimento só edita os **próprios** dados e itens (nunca os de outro)
- Vínculo usuário ↔ empreendimento, lista de administradores e situação do empreendimento (aprovar, suspender) → só administrador **ativo**
- Dono do empreendimento não consegue se auto-aprovar nem trocar a própria situação
- Dados pessoais → só o próprio usuário (ou admin) vê e edita

> Este arquivo **apaga e recria** todas as policies do schema `public`. Pode ser rodado de novo quando quiser, inclusive num banco que já tem dados.
> **Já tinha rodado uma versão antiga?** Rode esta de novo: a versão antiga fazia as consultas darem erro de "infinite recursion detected in policy".

✅ **Como saber que funcionou:** em "Table Editor", clique numa tabela qualquer → clique em "Policies" → você verá as policies criadas.

---

### PASSO 3.3 — Executar `03_funcoes.sql`

Cria duas funções: **`cadastrar_empreendimento`**, que o formulário de cadastro chama, e **`pausar_meu_empreendimento`**, que o botão "Pausar cadastro" do perfil usa (só alterna entre ativo e pausado; o resto da situação é da administração).

Ela grava, **numa operação só**, o usuário, o empreendimento (com CPF/CNPJ, nome fantasia, até 3 telefones, até 3 WhatsApps, site, redes sociais e o "visível no site" de cada um), o endereço e o vínculo entre o usuário e o empreendimento.

> **Por que uma função e não inserção direta?**
> Se qualquer uma das gravações falhar, todas são desfeitas juntas. Isso se chama **operação atômica**. Sem isso, um erro no meio do caminho deixaria uma conta sem empreendimento. A função também impede cadastro duplicado se a pessoa clicar duas vezes.

✅ **Como saber que funcionou:** em "Database" → "Functions" aparecem `cadastrar_empreendimento` e `pausar_meu_empreendimento`.

---

### PASSO 3.4 — Executar `04_seed.sql`

Insere os **dados iniciais** que o site precisa para funcionar:
- 2 naturezas de item: `produto` (id 1) e `servico` (id 2). **O site depende dessa ordem.**
- 7 categorias de empreendimento: autônomo, pessoa física, pessoa jurídica, microempresa, egresso IFRS, cooperativa e informal
- 16 tipos de item, que o administrador pode renomear, apagar e ampliar depois pela tela "Tipos":
  - **Produto:** Alimento, Bebida, Comida, Roupa, Ferramenta, Artesanato
  - **Serviço:** Avulso, Locação, Assinatura, Reserva, Agendamento, Instalação, Licença, Consultoria, Aula
- Os textos padrão da página inicial

Esses tipos são os que aparecem como filtro na página inicial, depois que o visitante clica em **Produtos** ou **Serviços**.

> Pode ser executado de novo sem problema: ele só insere o que ainda não existe.

✅ **Como saber que funcionou:** rode no SQL Editor `SELECT id, nome FROM natureza_de_item ORDER BY id;`. Tem de aparecer `1 produto` e `2 servico`. Depois abra `categoria_de_empreendimento` e `tipo_de_item` no Table Editor e confira as linhas.

---

## PASSO 4 — Criar o bucket de fotos

O sistema usa **um único bucket**, chamado `fotos`, com duas pastas: `itens/{id_empreendimento}/` (fotos dos itens) e `empreendimentos/{id_empreendimento}/` (logo). Tudo é criado por SQL:

1. No Supabase, abra **SQL Editor → New query**
2. Cole o conteúdo de `06_storage.sql` e clique em **Run** *(rode depois do `02_rls.sql`, ele usa as funções criadas lá)*

O que isso configura: bucket público (qualquer pessoa vê as fotos), limite de 5 MB, só JPEG/PNG/WebP/GIF, e **cada empreendimento só consegue enviar, trocar ou apagar arquivos dentro da própria pasta**. Só administrador ativo mexe fora disso.

✅ **Como saber que funcionou:** em "Storage" aparece o bucket `fotos` marcado como *Public*.

> Não crie policies manuais no painel de Storage: o `06_storage.sql` já apaga as antigas e cria as corretas.

---

## PASSO 5 — Conectar o site ao Supabase

O site precisa de duas informações do teu projeto:

1. No painel do Supabase, abra **Project Settings** (engrenagem) → **API** (ou **API Keys**)
2. Copie:
   - **Project URL**, algo como `https://xyzxyz.supabase.co`
   - A chave **pública**: o campo **anon public** (começa com `eyJ...`) ou **Publishable key** (começa com `sb_publishable_...`)

   > ⚠️ **Nunca** use a chave `service_role` ou `secret`. Ela dá acesso total ao banco e não pode ficar no site.

3. Na pasta `assets/js/` do projeto, **copie** o arquivo `supabase.exemplo.js` e dê à cópia o nome **`supabase.js`**
4. Abra o `supabase.js` e troque os dois valores:
   ```js
   export const SUPABASE_URL      = 'https://SEU_PROJETO.supabase.co'
   export const SUPABASE_ANON_KEY = 'SUA_CHAVE_PUBLICA_AQUI'
   ```

> O arquivo `supabase.js` fica fora do GitHub de propósito (está no `.gitignore`). Sem ele nenhuma página carrega. Quem receber o projeto pelo GitHub precisa criá-lo como descrito acima.

---

## PASSO 6 — Criar o primeiro administrador

O sistema precisa de pelo menos um admin para aprovar os empreendimentos cadastrados e gerenciar os itens.

**Para criar o primeiro admin (NÃO use a página `cadastrar.html`: ela cria um empreendimento, e o administrador não tem empreendimento):**

1. No Supabase: **Authentication → Users → Add user → Create new user**. Informe o e-mail e a senha do admin e marque **Auto Confirm User**.

2. No **SQL Editor**, execute (troque só o e-mail e o nome). Funciona tanto no banco novo quanto no antigo, e pode rodar de novo sem duplicar nada:
   ```sql
   -- 1) cria o usuário ligado à conta do passo 1
   INSERT INTO usuario (nome, email, auth_id)
   SELECT 'Nome do Admin', u.email, u.id
   FROM auth.users u
   WHERE u.email = 'email@do.admin'
     AND NOT EXISTS (SELECT 1 FROM usuario x WHERE x.auth_id = u.id);

   -- 2) SÓ SE o seu banco for o antigo (tem as colunas id_tipo / id_situacao em "usuario"):
   --    o administrador exige tipo 1 e situação 1. Se der erro de coluna inexistente, ignore este bloco.
   UPDATE usuario SET id_tipo = 1, id_situacao = COALESCE(id_situacao, 1)
   WHERE email = 'email@do.admin';

   -- 3) promove a administrador ativo
   INSERT INTO administrador (id_usuario, situacao)
   SELECT us.id, 'ativo'
   FROM usuario us
   WHERE us.email = 'email@do.admin'
     AND NOT EXISTS (SELECT 1 FROM administrador a WHERE a.id_usuario = us.id);
   ```

3. **Verificação:** entre em `pages/entrar.html` com esse e-mail. Quem é administrador ativo cai direto em `pages/admin.html`. Se aparecer uma mensagem de erro com "detalhe técnico", ela diz exatamente o que o banco recusou.

> Uma conta é **ou** administrador **ou** dono de empreendimento. No banco antigo isso é obrigatório (o tipo do usuário é 1 ou 2). Quem precisa dos dois papéis usa dois e-mails diferentes.

> Depois do primeiro, novos administradores são criados dentro do próprio site, em **Administradores**. O SQL acima só é necessário uma vez.

---

## PASSO 6.1 — Configurar o login por e-mail (faça ANTES de apresentar)

No painel do Supabase, em **Authentication**:

1. **Sign In / Providers → Email → "Confirm email"** (em versões antigas do painel: Authentication → Settings)
   - **Desligado** (recomendado para demonstração e testes): a conta vale na hora e o cadastro do empreendimento é criado em seguida.
   - **Ligado** (recomendado em produção): a pessoa recebe um e-mail e precisa clicar no link. O site guarda os dados digitados (sem a senha) e conclui o cadastro no primeiro login depois da confirmação.
2. **URL Configuration → Site URL**: coloque o endereço real do site (não deixe `localhost`). O link do e-mail de confirmação abre esse endereço.
3. **URL Configuration → Redirect URLs**: inclua o endereço da página de nova senha (`.../pages/redefinir-senha.html`), como no Passo 2.
4. O envio de e-mails padrão do Supabase tem um limite baixo por hora. Numa apresentação com várias pessoas criando conta ao mesmo tempo, isso pode bloquear os cadastros com a mensagem "Muitas tentativas". Por isso, para demonstrar, deixe **"Confirm email" desligado**. Em produção, configure um servidor SMTP próprio (Project Settings → Authentication → SMTP).

> O arquivo `assets/js/supabase.js` (com a URL e a chave do projeto) **não vai para o GitHub**. Se o site for hospedado a partir do repositório, esse arquivo precisa ser colocado no servidor à mão, senão nenhuma página funciona.

---

## PASSO 7 — Testar o sistema

Faça estes testes na ordem para confirmar que tudo está funcionando:

### ✅ Teste 1 — Busca pública funciona
- Acesse `index.html` no navegador
- A página deve carregar sem erros no console (F12)

### ✅ Teste 2 — Cadastro de empreendimento funciona
- Acesse `pages/cadastrar.html`
- Preencha o formulário. Ele pede: nome, e-mail, senha (e repetir), nome do empreendimento, categoria, CPF ou CNPJ, nome fantasia, descrição, até 3 telefones, até 3 WhatsApps, site, Facebook, Instagram, endereço completo (o CEP preenche rua, cidade e estado sozinho). Cada dado tem a caixa **"Visível no site"**
- Após o cadastro, você deve ser redirecionado para `status-pendente.html`
- No Supabase → Table Editor → `empreendimento`, o novo registro aparece com `id_situacao = 1`, e em `endereco` aparece o endereço informado

### ✅ Teste 3 — Painel do empreendedor funciona
- Faça login com a conta criada no teste anterior
- Acesse `pages/painel.html`
- O painel deve mostrar o empreendimento (mesmo com situação Pendente)

### ✅ Teste 4 — Aprovação pelo admin funciona
- Faça login com a conta de admin (você cai em `pages/admin.html`)
- O empreendimento de teste aparece na fila de pendentes
- Em **Empreendimentos**, aprove (muda `id_situacao` para 2). Ao **recusar** ou **suspender**, o sistema pede o motivo, e o empreendedor o lê na tela de situação dele
- Acesse `index.html` e busque. O empreendimento aparece nos resultados e também na aba **Empreendimentos**

### ✅ Teste 4.1 — Tipos e filtro por tipo
- Como admin, abra **Tipos** e crie um tipo de produto novo (por exemplo, "Doces")
- Como empreendedor, abra **Novo item**, escolha **Produto**, marque o tipo e salve
- Na página inicial, clique em **Produtos** e depois no tipo. Só os itens daquele tipo aparecem. O mesmo vale para **Serviços**

### ✅ Teste 5 — Recuperação de senha funciona
- Faça logout
- Acesse `pages/entrar.html` → clique em "Esqueci minha senha"
- Digite o e-mail cadastrado
- Verifique o e-mail (pode cair no spam)
- Clique no link recebido — deve abrir `redefinir-senha.html` com o formulário de nova senha

### ✅ Teste 6 — Upload de foto funciona
- Faça login como empreendedor
- Acesse `pages/perfil.html`
- Clique em "Trocar foto" e envie uma imagem
- A foto deve aparecer no perfil

### ✅ Teste 7 — "Visível no site" funciona
- Em `pages/perfil.html`, desmarque "Visível" do WhatsApp e salve
- Abra a página pública do empreendimento: esse WhatsApp não deve aparecer

### ✅ Teste 8 — Pausar e reativar o cadastro
- Com um empreendimento **aprovado**, abra `pages/perfil.html`, role até "Pausar cadastro" e clique no botão
- Você cai na tela "Cadastro pausado" e os itens somem da busca
- Clique em "Reativar cadastro", depois em "Reativar cadastro" de novo no perfil: o painel volta e os itens reaparecem

### ✅ Teste 9 — Trocar a senha e recuperar a senha
- Logado, abra `pages/perfil.html`, bloco "Trocar senha": digite a senha atual errada (deve recusar), depois a certa e uma nova com 8+ caracteres. Os outros aparelhos conectados são desconectados.
- Na tela de login, clique em "Esqueci minha senha", informe um e-mail da equipe do projeto (veja o Passo 2), abra o link recebido e defina a nova senha. Depois dela, entre com a senha nova.

### ✅ Teste 10 — Dados privados não vazam (segurança)
Abra o console do navegador (F12) numa página do site e rode, trocando `URL` e `CHAVE` pelos do seu `supabase.js`:
```js
const r = await fetch('URL/rest/v1/empreendimento?select=cnpj,cpf,telefone1', { headers: { apikey: 'CHAVE' } })
console.log(await r.json())   // deve ser []  (a tabela é fechada)
const v = await fetch('URL/rest/v1/empreendimento_publico?select=nome,cnpj,cpf,telefone1', { headers: { apikey: 'CHAVE' } })
console.log(await v.json())   // cnpj, cpf e telefone1 devem ser null quando o dono marcou "não visível"
```

### ✅ Teste 11 — LGPD: aceite, baixar dados e excluir conta
- Em `cadastrar.html`, tente criar a conta **sem** marcar "Li e aceito os Termos de Uso e a Política de Privacidade": o formulário não deve avançar. Todos os "Visível no site" devem começar **desmarcados**.
- Depois de criar a conta e entrar, no SQL Editor rode `select aceite_termos_em, aceite_versao from usuario order by id desc limit 3;`: a conta nova deve ter data e a versão `1.0`.
- Em **Meu perfil**, clique em "Baixar meus dados": deve baixar um arquivo `.json` com os dados da conta.
- Em **Meu perfil → Zona de risco**, "Excluir minha conta e meus dados" (digite EXCLUIR): a conta, o empreendimento, os itens e as fotos somem, e o login deixa de funcionar. Faça com uma conta de teste, nunca com a de administrador (a função recusa admin).
- Abra `pages/privacidade.html`, `termos.html` e `cookies.html`. Se aparecer um aviso amarelo "faltam dados", abra `assets/js/dados-legais.js` e preencha (veja `LGPD_E_JURIDICO.md`).

---

## Estrutura do Banco de Dados (Resumo Visual)

```
auth.users (Supabase Auth — gerenciado automaticamente)
    │
    └─► usuario (perfil do usuário)
            │
            ├─► usuario_empreendimento ◄─── empreendimento ◄─── categoria_de_empreendimento
            │                                     │
            └─► administrador                     ├─► endereco
                                                  └─► item ◄─── tipo_de_item ◄─── natureza_de_item
                                                          │
                                                          ├─► foto_item
                                                          └─► item_tipo_de_item

config_home (configurações da página inicial — editadas pelo admin)
```

---

## Situações (id_situacao)

### Empreendimentos

| Código | Significado | Aparece na busca? |
|---|---|---|
| 1 | Pendente (aguarda aprovação do admin) | Não |
| 2 | Ativo | **Sim** |
| 3 | Pausado (o próprio dono pausa e reativa pelo perfil) | Não |
| 4 | Suspenso (admin bloqueou, com motivo) | Não |
| 5 | Recusado (admin recusou o cadastro, com motivo) | Não |
| 6 | Excluído | Não |

### Itens (produtos/serviços)

Itens cadastrados pelo empreendedor **já nascem no ar** (`id_situacao = 2`). Não há fila de aprovação para itens, só para o empreendimento. O empreendedor escolhe entre **Disponível** e **Indisponível**. O admin pode suspender ou excluir um item a qualquer momento.

| Código | Significado | Aparece na busca? |
|---|---|---|
| 2 | Disponível (padrão ao criar) | Sim |
| 3 | Indisponível (o dono pausou) | Sim, marcado como indisponível |
| 4 | Suspenso pelo admin | Não |
| 5 | Recusado | Não |
| 6 | Descontinuado (o dono tirou de linha; não volta) | Não |

---

## Problemas Comuns

### "Não consigo fazer login — diz que e-mail não confirmado"
Vá em Supabase → Authentication → Sign In / Providers → Email e desligue **"Confirm email"** durante a demonstração (ou configure um servidor SMTP real).

> **Adicionar administrador pela tela de admin:** a conta é criada num cliente separado, então a sessão de quem está logado não é trocada. Isso depende de o arquivo `assets/js/supabase.js` exportar `SUPABASE_URL` e `SUPABASE_ANON_KEY` (o `supabase.exemplo.js` já exporta). Se não exportar, a tela usa o método antigo, que pode trocar a sessão.

### "A busca não retorna resultados"
Verifique se o empreendimento tem `id_situacao = 2`. Apenas empreendimentos ativos aparecem na busca.

### "Erro ao fazer upload de foto"
Verifique se o bucket `fotos` foi criado como **público** e se as policies de INSERT foram criadas corretamente.

### "Painel de admin não aparece"
Verifique se o usuário está na tabela `administrador` com `situacao = 'ativo'` e se fez logout/login após a inserção. Se o login mostrar "detalhe técnico", esse texto é o erro real do banco (por exemplo, falta de permissão na tabela).

### "Link de recuperação de senha não funciona" / "o e-mail não chega"
1. **O e-mail não chega**: o envio padrão do Supabase só entrega para membros da equipe do projeto e tem limite de poucos e-mails por hora. Configure SMTP próprio (Passo 2). A tela mostra "O envio de e-mails ainda não está liberado" quando o Supabase recusa o destinatário.
2. **O link abre "Link inválido ou expirado"**: o link vale por tempo limitado e só funciona uma vez. Peça outro. Confira também se a página `.../pages/redefinir-senha.html` está em **Redirect URLs** e se a **Site URL** é a do site de verdade.
3. Alguns provedores de e-mail abrem o link automaticamente para checar vírus, o que o "gasta". Se acontecer sempre, peça de novo e abra rápido.

### "A página abre em branco ou aparece erro de módulo"
O site usa módulos JavaScript, que **não funcionam abrindo o `index.html` com duplo clique** (endereço `file://`). Sirva a pasta por HTTP, como no Passo 8. Confira também se o `assets/js/supabase.js` existe (Passo 5).

### A lista "Categoria" do cadastro mostra categorias demais (Alimentação, b, BATATA...)
A especificação v1.4 prevê só: autônomo, pessoa física, pessoa jurídica, microempresa, egresso ifrs, cooperativa e informal. Instalação nova já cria só essas 7. Em banco que já existia, rode **uma vez** o arquivo `07_limpar_categorias.sql`: ele apaga as outras e junta repetidas. Empreendimentos que usavam uma categoria apagada ficam sem categoria até o dono escolher outra no perfil (nada deles é apagado). No fim ele lista as categorias que sobraram: devem ser 7.

### "column id_tipo is in a primary key" ao rodar o ATUALIZAR_SUPABASE_EXISTENTE.sql
Acontece em bancos criados por versões antigas, em que `item_tipo_de_item` tinha as colunas `id_item`, `id_tipo` e `id_natureza`. O `05_migration_v2.sql` atual já resolve: renomeia `id_tipo` para `id_tipo_de_item`, refaz a chave primária e mantém os vínculos que já existiam. Use a versão mais nova do arquivo e rode tudo de novo.

### "O cadastro dá erro citando o nome de uma coluna"
O banco foi criado por uma versão antiga e tem colunas a mais. Rode o `05_migration_v2.sql`, depois `08_compat_banco_antigo.sql`, `02_rls.sql`, `03_funcoes.sql`, `06_storage.sql`, `09_auditoria.sql` e `10_validacao_servidor.sql` (nesta ordem).

### "Produto e serviço aparecem trocados"
Rode `SELECT id, nome FROM natureza_de_item ORDER BY id;`. O correto é `1 produto` e `2 servico`.

---

## PASSO 8 — Colocar o site para funcionar

O site é estático: não precisa de Node nem de build. Só precisa ser servido por HTTP.

**Para testar no computador:**
- No VS Code, instale a extensão **Live Server**, clique com o botão direito no `index.html` e escolha *Open with Live Server*
- Ou, com Python instalado, abra um terminal na pasta do projeto, rode `python -m http.server 8000` e acesse `http://localhost:8000`
- Coloque esse endereço em **Authentication → URL Configuration** (Site URL e Redirect URLs)

**Para publicar:** qualquer hospedagem de site estático serve (Netlify, Vercel, GitHub Pages, servidor do IFRS). Envie a pasta inteira **incluindo o `assets/js/supabase.js`** criado no Passo 5, e coloque o endereço final em **Site URL** e **Redirect URLs**.

> A chave pública (`anon` ou `publishable`) foi feita para ficar no navegador. Quem protege os dados são as regras do `02_rls.sql`, por isso esse arquivo precisa ter sido executado.

---

## Tecnologias Utilizadas

- **Supabase** — Backend as a Service (banco PostgreSQL, autenticação, storage)
- **HTML / CSS / JavaScript** — Frontend estático puro (sem framework)
- **ES Modules** — organização do JavaScript em módulos
- **ViaCEP** — API gratuita para busca de endereço por CEP

---

*Projeto Trama Viamão · IFRS Campus Viamão*
