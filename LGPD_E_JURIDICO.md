# LGPD e riscos jurídicos: o que está feito e o que falta

> Este documento e os textos legais do site (`pages/privacidade.html`, `termos.html`, `cookies.html`) são **rascunhos técnicos**, escritos por uma IA com base no que o site realmente faz. Não são parecer jurídico. **Antes de publicar, um advogado ou o setor jurídico do IFRS precisa revisar.** Nenhuma ferramenta garante "zero risco de processo".

## 1. Dados que SÓ VOCÊS podem informar (arquivo `assets/js/dados-legais.js`)

Enquanto estiverem vazios, as páginas legais mostram um aviso amarelo e os botões de contato ficam escondidos. Nada é inventado.

| Campo | O que colocar |
|---|---|
| `cnpj` | CNPJ da instituição que responde pelo site (IFRS ou entidade do projeto) |
| `endereco` | Endereço completo com CEP |
| `emailContato` | E-mail para contato geral e denúncias de conteúdo |
| `encarregadoNome` / `encarregadoEmail` | Encarregado de dados (DPO). A LGPD exige indicar. Em órgão público costuma ser definido pela instituição |
| `foro` | Comarca do foro, confirmada com o jurídico |
| `hospedagemSite` | Onde o site fica hospedado (ex.: GitHub Pages) |
| `regiaoBanco` | Região do projeto no Supabase (Settings → General). Se não for no Brasil, há transferência internacional (LGPD, art. 33) |
| `versao` | Mude (ex.: "1.1") sempre que alterar privacidade ou termos |

**Pergunta de fundo para o jurídico:** quem é o "controlador"? O texto atual diz "Projeto Trama, iniciativa de extensão do IFRS Campus Viamão". Se o IFRS (órgão público) é o controlador, as bases legais (art. 7º, III, e art. 23) e o encarregado seguem a política do IFRS. Se for só um projeto de alunos sem CNPJ, quem assina e responde é uma pessoa, e isso muda o texto.

## 2. O que foi feito no código

- **Política de Privacidade, Termos de Uso e Cookies** em páginas próprias, com links no rodapé e no cadastro.
- **Aceite registrado:** o cadastro só funciona com o checkbox marcado. O banco guarda data (do servidor) e versão (`usuario.aceite_termos_em`, `aceite_versao`) e o usuário não consegue alterar essa prova.
- **Minimização:** só o necessário é obrigatório (nome, e-mail, senha, categoria, CPF/CNPJ, telefone principal, endereço). CPF/CNPJ é pedido porque a especificação v1.4 exige, para identificar o empreendimento. Todo o resto é opcional. Os "Visível no site" começam **desmarcados** (nada é publicado sem escolha ativa) e o banco só entrega ao público o que está marcado.
- **Direitos do titular:** em "Meu perfil", botão **Baixar meus dados** (JSON) e **Excluir minha conta e meus dados** (apaga login, empreendimento, itens, endereços e fotos). Cadastro suspenso ou recusado não se exclui sozinho: passa pelo encarregado, para preservar a regra "recusado não refaz cadastro" e a prova da decisão.
- **Cookies e rastreamento:** o site **não tem** Google Analytics, pixel, publicidade nem cookies próprios. Por isso **não há banner de consentimento falso**: só um aviso informativo ("Entendi") sobre o que fica no navegador (sessão, tema, cadastro em andamento). Se alguém adicionar analytics no futuro, precisa de consentimento prévio de verdade (veja `assets/js/aviso-armazenamento.js`).
- **Google Fonts removido:** as fontes Manrope e Inter agora ficam no próprio site (licença OFL, arquivos em `assets/fonts/`). Isso evita enviar o IP do visitante ao Google, o que já gerou condenações na Europa.
- **PDF dos dados do usuário:** o botão "Baixar meus dados em PDF" (Meu perfil) monta o arquivo no navegador, com a biblioteca jsPDF (licença MIT, em `assets/vendor/`, com o texto da licença ao lado). Nenhum dado vai para servidor de terceiros. O JSON continua disponível para portabilidade.
- **Imagens:** o site não tem fotos de terceiros embutidas. A foto do banner da home vinha do Unsplash por link direto (sem controle de licença) e foi trocada por um fundo em gradiente. Fotos de capa passam a ser as que a administração envia.
- **Sem avaliações falsas nem promessas:** não existiam depoimentos nem notas no código. Foram retiradas as frases "leva menos de 5 minutos", "gratuito", "revisão em até 48h" e "visível para toda Viamão", que prometiam o que ninguém garante.
- **Contato inventado removido:** as páginas de cadastro recusado, suspenso e excluído tinham um e-mail que ninguém confirmou que existe. Agora usam `emailContato`.
- **Acessibilidade (WCAG 2.1 AA):** link "Pular para o conteúdo", foco visível em tudo, tema claro/escuro operável por teclado, botões Produtos/Serviços como botões de verdade, contraste corrigido nos temas claro e escuro, rótulos de formulário, landmarks, respeito a "reduzir movimento". Auditado com axe-core nas 25 páginas em claro e escuro: 0 violações. Não há áudio nem vídeo no site, então legenda e transcrição não se aplicam.
- **Reembolso:** a plataforma não vende nem cobra, então **não existe política de reembolso própria** (inventar uma seria promessa falsa). Os Termos, seção 4, explicam que troca, garantia e reembolso são do empreendimento vendedor, com o direito de arrependimento de 7 dias do CDC (art. 49) para compras fora da loja.

## 3. O que ainda é risco e não dá para resolver só com código

1. **Revisão jurídica** dos três textos e definição do controlador/encarregado (seção 1).
2. **Supabase e transferência internacional:** confirme a região. Se for fora do Brasil, mantenha o texto da seção 5 da Política e, se possível, escolha `sa-east-1` (São Paulo) em projeto novo (a região não muda depois de criado).
3. **Biblioteca do Supabase:** já vem junto com o site (`assets/vendor/supabase-js.esm.js`). O site não carrega mais código do `esm.sh` nem de outra CDN, então nenhum terceiro recebe o IP do visitante por causa disso.
4. **ViaCEP:** ao digitar o CEP, ele é enviado ao ViaCEP. Está declarado na Política. Pode remover a função se quiserem zero terceiros.
5. **Fotos enviadas por empreendedores:** o aceite dos Termos declara que eles têm o direito de usar a imagem, mas a plataforma é responsável por **remover rápido** quando avisada (Marco Civil, arts. 19 e 21). Tenham o e-mail de denúncias funcionando e um responsável que o leia.
6. **Cadastros recusados e dados antigos:** defina por quanto tempo guardar e apague depois (rotina manual, p. ex. a cada 6 meses).
7. **Dados de demonstração:** O arquivo `seed_demo.sql`, do pacote do banco, cria empreendimentos e fotos de exemplo. **Não rode em produção** e não apresente como se fossem reais.
8. **WhatsApp:** o botão usa o ícone/verde da marca. Uso como link de contato é comum, mas se virem como risco, troquem por texto.
9. **E-mail do Supabase:** o envio padrão só entrega a membros da equipe e tem limite baixo. Configure SMTP próprio (Passo 2 do guia do banco), senão a confirmação de e-mail e a recuperação de senha não chegam aos usuários.
10. **Incidente de segurança:** tenham um responsável e o prazo de comunicação à ANPD e aos titulares (art. 48). Nunca coloquem a chave `service_role` no site e mantenham `assets/js/supabase.js` fora do Git.
11. **Menores:** o cadastro é para maiores de 18 anos (Termos, seção 2). Não há verificação de idade.
12. **Texto "A equipe do IFRS Campus Viamão revisa o cadastro":** confirmem que é verdade e quem revisa.

11. **Registro de atividade (`log_atividade`):** o `09_auditoria.sql` guarda quem mudou a situação de empreendimentos, itens e administradores (identificador da conta, data e situação antes e depois, sem nome, e-mail nem documento). Só administrador ativo lê. Cite isso na Política de Privacidade (finalidade: segurança e prestação de contas) e defina por quanto tempo guarda (sugestão no próprio arquivo: 1 ano).
