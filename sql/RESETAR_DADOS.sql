-- =============================================================================
-- TRAMA VIAMÃO — RESETAR DADOS (começar do zero)
-- =============================================================================
-- Apaga TODOS os dados de teste e recria só o que a especificação pede.
-- Rode UMA vez no SQL Editor do Supabase. NÃO desfaz: use só se for começar de novo.
--
-- O QUE APAGA
--   - todos os empreendimentos, endereços, fotos, itens e vínculos
--   - todas as contas de login que NÃO são de administrador
--   - todas as categorias de empreendimento e todos os tipos de item
--
-- O QUE MANTÉM
--   - as contas dos ADMINISTRADORES (você continua entrando no painel)
--   - a estrutura do banco, as regras de segurança e as funções
--   - os textos e imagens da página inicial (tabela config_home)
--
-- O QUE RECRIA (conforme a especificação v1.4)
--   - naturezas: produto e serviço
--   - categorias: autônomo, pessoa física, pessoa jurídica, microempresa,
--     egresso ifrs, cooperativa, informal
--   - tipos de produto: alimento, bebida, comida, roupa, ferramenta, artesanato
--   - tipos de serviço: avulso, locação, assinatura, reserva, agendamento,
--     instalação, licença, consultoria, aula
--
-- DEPOIS DE RODAR: esvazie as fotos antigas no painel do Supabase
--   (Storage -> bucket "fotos" -> pastas "itens" e "empreendimentos" -> selecionar tudo -> Delete).
--   Não apague a pasta "config" (imagens da home). O SQL não consegue apagar
--   arquivos do Storage: o Supabase só permite isso pelo painel/API.
-- =============================================================================

-- Trava de segurança: sem administrador ATIVO, o reset trancaria você para fora.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM administrador WHERE situacao = 'ativo') THEN
    RAISE EXCEPTION 'Nenhum administrador ativo encontrado. Crie o primeiro administrador (Passo 6 do LEIA-ME) antes de resetar.';
  END IF;
END $$;

-- 1. Dados de empreendimentos e itens (TRUNCATE já zera a numeração dos ids)
TRUNCATE TABLE
  foto_item, item_tipo_de_item, item,
  foto_empreendimento, endereco, usuario_empreendimento, empreendimento
  RESTART IDENTITY CASCADE;

-- 2. Contas de login que não são de administrador
--    (apagar em auth.users remove também a linha de `usuario`, por cascata)
DELETE FROM auth.users
WHERE id NOT IN (
  SELECT u.auth_id
  FROM usuario u
  JOIN administrador a ON a.id_usuario = u.id
  WHERE u.auth_id IS NOT NULL
);
-- usuário sem conta de login e sem ser admin (resto de teste)
DELETE FROM usuario
WHERE id NOT IN (SELECT id_usuario FROM administrador);

-- 3. Catálogos: apaga e recria do zero
TRUNCATE TABLE categoria_de_empreendimento, tipo_de_item RESTART IDENTITY CASCADE;

-- 4. Recria catálogos conforme a especificação (mesmo conteúdo do 04_seed.sql)
-- ─────────────────────────────────────────────────────────────────────────────
-- 1. NATUREZA DE ITEM
-- ─────────────────────────────────────────────────────────────────────────────
-- Dois INSERTs separados, nesta ordem: numa instalação nova, produto recebe o id 1 e serviço o id 2.
INSERT INTO natureza_de_item (nome)
SELECT 'produto' WHERE NOT EXISTS (SELECT 1 FROM natureza_de_item WHERE lower(nome) = 'produto');

INSERT INTO natureza_de_item (nome)
SELECT 'servico' WHERE NOT EXISTS (SELECT 1 FROM natureza_de_item WHERE lower(nome) = 'servico');


-- ─────────────────────────────────────────────────────────────────────────────
-- 2. CATEGORIAS DE EMPREENDIMENTO
--    Tipos organizacionais, configuráveis pelos administradores da plataforma.
-- ─────────────────────────────────────────────────────────────────────────────
INSERT INTO categoria_de_empreendimento (nome)
SELECT v.nome
FROM (VALUES
  ('autônomo'),
  ('pessoa física'),
  ('pessoa jurídica'),
  ('microempresa'),
  ('egresso ifrs'),
  ('cooperativa'),
  ('informal')
) AS v(nome)
WHERE NOT EXISTS (
  SELECT 1 FROM categoria_de_empreendimento WHERE lower(nome) = lower(v.nome)
);


-- ─────────────────────────────────────────────────────────────────────────────
-- 3. TIPOS DE ITEM
--    Referencia a natureza pelo nome (não pelo ID), então funciona
--    independente de quais IDs foram gerados para natureza_de_item.
-- ─────────────────────────────────────────────────────────────────────────────
INSERT INTO tipo_de_item (nome, id_natureza)
SELECT v.nome, n.id
FROM (VALUES
  -- Produto
  ('Alimento',          'produto'),
  ('Bebida',            'produto'),
  ('Comida',            'produto'),
  ('Roupa',             'produto'),
  ('Ferramenta',        'produto'),
  ('Artesanato',        'produto'),
  -- Serviço
  ('Avulso',      'servico'),
  ('Locação',     'servico'),
  ('Assinatura',  'servico'),
  ('Reserva',     'servico'),
  ('Agendamento', 'servico'),
  ('Instalação',  'servico'),
  ('Licença',     'servico'),
  ('Consultoria', 'servico'),
  ('Aula',        'servico')
) AS v(nome, natureza)
JOIN natureza_de_item n ON n.nome = v.natureza
WHERE NOT EXISTS (
  SELECT 1 FROM tipo_de_item WHERE lower(nome) = lower(v.nome)
);


-- ─────────────────────────────────────────────────────────────────────────────
-- 4. CONFIGURAÇÃO INICIAL DA PÁGINA INICIAL
--    Insere apenas se a tabela estiver vazia (singleton).
-- ─────────────────────────────────────────────────────────────────────────────
INSERT INTO config_home (
  hero_titulo,
  hero_subtitulo,
  banner_texto,
  banner_cta,
  sobre_texto
)
SELECT
  'Encontre produtos e serviços locais',
  'Apoie a economia solidária de Viamão — RS',
  'Faça parte da rede solidária de Viamão. Cadastre seu empreendimento e alcance mais pessoas.',
  'Cadastrar meu empreendimento',
  'A Rede Solidária Viamão é uma iniciativa do Projeto Trama — IFRS Campus Viamão — para fortalecer a economia solidária e o comércio justo na região.'
WHERE NOT EXISTS (SELECT 1 FROM config_home);


-- 5. Conferência: deve listar 2 naturezas, 7 categorias, 6 tipos de produto e 9 de serviço
SELECT 'naturezas' AS o_que, count(*) AS total FROM natureza_de_item
UNION ALL SELECT 'categorias', count(*) FROM categoria_de_empreendimento
UNION ALL SELECT 'tipos de produto', count(*) FROM tipo_de_item t JOIN natureza_de_item n ON n.id = t.id_natureza WHERE n.nome = 'produto'
UNION ALL SELECT 'tipos de servico', count(*) FROM tipo_de_item t JOIN natureza_de_item n ON n.id = t.id_natureza WHERE n.nome = 'servico'
UNION ALL SELECT 'empreendimentos', count(*) FROM empreendimento
UNION ALL SELECT 'itens', count(*) FROM item
UNION ALL SELECT 'administradores', count(*) FROM administrador;
