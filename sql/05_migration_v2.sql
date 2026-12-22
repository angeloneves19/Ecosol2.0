-- =============================================================================
-- TRAMA VIAMÃO: Migration v2 (para bancos que JÁ EXISTEM)
-- Execute UMA vez no SQL Editor. Pode rodar de novo sem problema (IF NOT EXISTS).
--
-- Instalação nova (banco vazio)? NÃO precisa deste arquivo: o 01_tabelas.sql
-- já cria tudo atualizado.
--
-- O que faz:
--   0. Relaxa colunas extras obrigatórias de versões antigas do banco
--      (corrige o erro "null value in column id_tipo" no cadastro).
--   1. Adiciona os campos de contato novos (WhatsApp 2 e 3, visibilidade de
--      cada telefone e WhatsApp, razão social).
--   2. Cadastra as categorias organizacionais (autônomo, cooperativa...).
--      NÃO apaga as categorias antigas (veja o bloco opcional no fim).
--
-- Depois de rodar este arquivo, rode também o 02_rls.sql e o 03_funcoes.sql
-- atualizados (ambos podem ser executados de novo com segurança).
-- =============================================================================

-- ─────────────────────────────────────────────────────────────────────────────
-- 0. COMPATIBILIDADE COM O SEU BANCO ATUAL
--    Bancos criados por versões antigas do projeto podem ter colunas EXTRAS
--    obrigatórias (NOT NULL sem valor padrão), como usuario.id_tipo. O cadastro
--    não preenche essas colunas e quebra com "null value in column ... violates
--    not-null constraint". Este bloco torna opcionais SOMENTE as colunas que
--    não fazem parte do esquema oficial (01_tabelas.sql). Nenhum dado é apagado.
-- ─────────────────────────────────────────────────────────────────────────────
-- 0.1 Tabela item_tipo_de_item de bancos antigos.
--     Versões antigas criaram esta tabela com as colunas id_item, id_tipo e
--     id_natureza (a chave primária incluía id_tipo). O site grava e lê
--     id_item + id_tipo_de_item. Este bloco renomeia id_tipo para
--     id_tipo_de_item, deixa a chave primária só com (id_item, id_tipo_de_item)
--     e torna id_natureza opcional. Os vínculos já gravados são mantidos.
DO $$
DECLARE
  v_pk   TEXT;
  v_cols TEXT;
BEGIN
  IF to_regclass('public.item_tipo_de_item') IS NULL THEN RETURN; END IF;

  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='item_tipo_de_item' AND column_name='id_tipo')
     AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='item_tipo_de_item' AND column_name='id_tipo_de_item') THEN
    ALTER TABLE public.item_tipo_de_item RENAME COLUMN id_tipo TO id_tipo_de_item;
    RAISE NOTICE 'item_tipo_de_item: coluna id_tipo renomeada para id_tipo_de_item';
  ELSIF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='item_tipo_de_item' AND column_name='id_tipo')
     AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='item_tipo_de_item' AND column_name='id_tipo_de_item') THEN
    EXECUTE 'UPDATE public.item_tipo_de_item SET id_tipo_de_item = id_tipo WHERE id_tipo_de_item IS NULL';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='item_tipo_de_item' AND column_name='id_tipo_de_item') THEN
    ALTER TABLE public.item_tipo_de_item ADD COLUMN id_tipo_de_item INT;
  END IF;

  -- A chave primária precisa ser exatamente (id_item, id_tipo_de_item)
  SELECT c.conname,
         (SELECT string_agg(a.attname, ',' ORDER BY a.attname)
            FROM unnest(c.conkey) k JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = k)
    INTO v_pk, v_cols
    FROM pg_constraint c
   WHERE c.conrelid = 'public.item_tipo_de_item'::regclass AND c.contype = 'p';

  IF v_pk IS NULL OR v_cols IS DISTINCT FROM 'id_item,id_tipo_de_item' THEN
    DELETE FROM public.item_tipo_de_item WHERE id_item IS NULL OR id_tipo_de_item IS NULL;
    -- remove repetições (mesmo item com o mesmo tipo)
    DELETE FROM public.item_tipo_de_item a USING public.item_tipo_de_item b
     WHERE a.ctid < b.ctid AND a.id_item = b.id_item AND a.id_tipo_de_item = b.id_tipo_de_item;
    IF v_pk IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.item_tipo_de_item DROP CONSTRAINT %I', v_pk);
    END IF;
    ALTER TABLE public.item_tipo_de_item ADD PRIMARY KEY (id_item, id_tipo_de_item);
    RAISE NOTICE 'item_tipo_de_item: chave primária refeita como (id_item, id_tipo_de_item)';
  END IF;

  -- Colunas extras de versões antigas deixam de ser obrigatórias
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='item_tipo_de_item' AND column_name='id_tipo') THEN
    ALTER TABLE public.item_tipo_de_item ALTER COLUMN id_tipo DROP NOT NULL;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='item_tipo_de_item' AND column_name='id_natureza') THEN
    ALTER TABLE public.item_tipo_de_item ALTER COLUMN id_natureza DROP NOT NULL;
  END IF;

  -- O site busca os tipos de cada item pela ligação com tipo_de_item: precisa existir a chave estrangeira
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey)
     WHERE c.conrelid = 'public.item_tipo_de_item'::regclass AND c.contype = 'f' AND a.attname = 'id_tipo_de_item'
  ) THEN
    DELETE FROM public.item_tipo_de_item WHERE id_tipo_de_item NOT IN (SELECT id FROM public.tipo_de_item);
    ALTER TABLE public.item_tipo_de_item
      ADD CONSTRAINT item_tipo_de_item_id_tipo_de_item_fkey
      FOREIGN KEY (id_tipo_de_item) REFERENCES public.tipo_de_item(id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey)
     WHERE c.conrelid = 'public.item_tipo_de_item'::regclass AND c.contype = 'f' AND a.attname = 'id_item'
  ) THEN
    DELETE FROM public.item_tipo_de_item WHERE id_item NOT IN (SELECT id FROM public.item);
    ALTER TABLE public.item_tipo_de_item
      ADD CONSTRAINT item_tipo_de_item_id_item_fkey
      FOREIGN KEY (id_item) REFERENCES public.item(id) ON DELETE CASCADE;
  END IF;
END $$;

DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN
    SELECT c.table_name, c.column_name
    FROM information_schema.columns c
    WHERE c.table_schema = 'public'
      AND c.is_nullable = 'NO'
      AND c.column_default IS NULL
      AND c.is_identity = 'NO'
      AND NOT EXISTS (
        SELECT 1 FROM pg_index i JOIN pg_attribute pa ON pa.attrelid = i.indrelid AND pa.attnum = ANY(i.indkey)
         WHERE i.indisprimary AND i.indrelid = format('public.%I', c.table_name)::regclass AND pa.attname = c.column_name
      )
      AND c.table_name IN ('administrador', 'categoria_de_empreendimento', 'config_home', 'empreendimento', 'endereco', 'foto_empreendimento', 'foto_item', 'item', 'item_tipo_de_item', 'natureza_de_item', 'tipo_de_item', 'usuario', 'usuario_empreendimento')
      AND (c.table_name, c.column_name) NOT IN (VALUES
      ('administrador','id'),
      ('administrador','id_usuario'),
      ('administrador','situacao'),
      ('administrador','fone'),
      ('categoria_de_empreendimento','id'),
      ('categoria_de_empreendimento','nome'),
      ('config_home','id'),
      ('config_home','hero_titulo'),
      ('config_home','hero_subtitulo'),
      ('config_home','hero_imagem'),
      ('config_home','hero_imagens'),
      ('config_home','banner_texto'),
      ('config_home','banner_cta'),
      ('config_home','sobre_texto'),
      ('config_home','categorias_destaque'),
      ('config_home','atualizado_em'),
      ('config_home','atualizado_por'),
      ('empreendimento','id'),
      ('empreendimento','nome'),
      ('empreendimento','descricao'),
      ('empreendimento','email'),
      ('empreendimento','email_visivel'),
      ('empreendimento','id_situacao'),
      ('empreendimento','telefone1'),
      ('empreendimento','telefone1_visivel'),
      ('empreendimento','telefone2'),
      ('empreendimento','telefone2_visivel'),
      ('empreendimento','telefone3'),
      ('empreendimento','telefone3_visivel'),
      ('empreendimento','whatsapp1'),
      ('empreendimento','whatsapp1_visivel'),
      ('empreendimento','whatsapp2'),
      ('empreendimento','whatsapp2_visivel'),
      ('empreendimento','whatsapp3'),
      ('empreendimento','whatsapp3_visivel'),
      ('empreendimento','cpf'),
      ('empreendimento','cpf_visivel'),
      ('empreendimento','cnpj'),
      ('empreendimento','cnpj_visivel'),
      ('empreendimento','nome_fantasia'),
      ('empreendimento','nome_fantasia_visivel'),
      ('empreendimento','razao_social'),
      ('empreendimento','razao_social_visivel'),
      ('empreendimento','site'),
      ('empreendimento','site_visivel'),
      ('empreendimento','facebook'),
      ('empreendimento','facebook_visivel'),
      ('empreendimento','instagram'),
      ('empreendimento','instagram_visivel'),
      ('empreendimento','foto_url'),
      ('empreendimento','id_categoria'),
      ('empreendimento','motivo_situacao'),
      ('empreendimento','criado_em'),
      ('endereco','id'),
      ('endereco','id_empreendimento'),
      ('endereco','rua'),
      ('endereco','numero'),
      ('endereco','complemento'),
      ('endereco','bairro'),
      ('endereco','cidade'),
      ('endereco','uf'),
      ('endereco','cep'),
      ('endereco','latitude'),
      ('endereco','longitude'),
      ('endereco','coordenadas_visivel'),
      ('endereco','seq'),
      ('endereco','visivel'),
      ('foto_empreendimento','id'),
      ('foto_empreendimento','id_empreendimento'),
      ('foto_empreendimento','url_imagem'),
      ('foto_empreendimento','descricao'),
      ('foto_empreendimento','seq'),
      ('foto_item','id'),
      ('foto_item','id_item'),
      ('foto_item','url_imagem'),
      ('foto_item','seq'),
      ('item','id'),
      ('item','id_empreendimento'),
      ('item','nome'),
      ('item','descricao'),
      ('item','preco_atual'),
      ('item','preco_atual_visivel'),
      ('item','estoque'),
      ('item','estoque_visivel'),
      ('item','id_situacao'),
      ('item','foto_url'),
      ('item','id_tipo'),
      ('item','id_natureza'),
      ('item','unidade'),
      ('item','criado_em'),
      ('item_tipo_de_item','id_item'),
      ('item_tipo_de_item','id_tipo_de_item'),
      ('natureza_de_item','id'),
      ('natureza_de_item','nome'),
      ('tipo_de_item','id'),
      ('tipo_de_item','nome'),
      ('tipo_de_item','id_natureza'),
      ('usuario','id'),
      ('usuario','nome'),
      ('usuario','email'),
      ('usuario','auth_id'),
      ('usuario','aceite_termos_em'),
      ('usuario','aceite_versao'),
      ('usuario_empreendimento','id'),
      ('usuario_empreendimento','id_usuario'),
      ('usuario_empreendimento','id_empreendimento')
      )
  LOOP
    EXECUTE format('ALTER TABLE public.%I ALTER COLUMN %I DROP NOT NULL', r.table_name, r.column_name);
    RAISE NOTICE 'Coluna % .% agora é opcional', r.table_name, r.column_name;
  END LOOP;
END $$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 0.9 Prova do aceite dos Termos e da Política de Privacidade (LGPD).
--     Contas antigas ficam com NULL (aceitaram antes de existirem os textos).
-- ─────────────────────────────────────────────────────────────────────────────
ALTER TABLE usuario
  ADD COLUMN IF NOT EXISTS aceite_termos_em TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS aceite_versao    TEXT;

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. Novos campos de contato em empreendimento
-- ─────────────────────────────────────────────────────────────────────────────
ALTER TABLE empreendimento
  ADD COLUMN IF NOT EXISTS whatsapp2            TEXT    NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS whatsapp2_visivel    BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS whatsapp3            TEXT    NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS whatsapp3_visivel    BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS telefone2_visivel    BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS telefone3_visivel    BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS razao_social         TEXT    NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS razao_social_visivel BOOLEAN NOT NULL DEFAULT false;

-- 1b. Motivo da suspensão de item (escrito pelo administrador, lido pelo dono)
ALTER TABLE item
  ADD COLUMN IF NOT EXISTS motivo_situacao TEXT NOT NULL DEFAULT '';

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. Categorias organizacionais (conforme a especificação)
-- ─────────────────────────────────────────────────────────────────────────────
INSERT INTO categoria_de_empreendimento (nome)
SELECT v.nome
FROM (VALUES
  ('autônomo'), ('pessoa física'), ('pessoa jurídica'), ('microempresa'),
  ('egresso ifrs'), ('cooperativa'), ('informal')
) AS v(nome)
WHERE NOT EXISTS (
  SELECT 1 FROM categoria_de_empreendimento WHERE lower(nome) = lower(v.nome)
);

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. OPCIONAL: remover as categorias antigas por setor (Alimentação, Artesanato...)
--    e as sobras de teste. Use o arquivo 07_limpar_categorias.sql (roda à parte).
-- ─────────────────────────────────────────────────────────────────────────────


-- ─────────────────────────────────────────────────────────────────────────
-- 6. CONFERÊNCIA: o site assume natureza 1 = produto e natureza 2 = serviço
--    (formulário de item e tela de Tipos). Se não for o caso, avisa aqui.
-- ─────────────────────────────────────────────────────────────────────────
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM natureza_de_item WHERE id = 1 AND lower(nome) LIKE 'prod%')
  OR NOT EXISTS (SELECT 1 FROM natureza_de_item WHERE id = 2 AND lower(nome) LIKE 'serv%') THEN
    RAISE WARNING 'ATENÇÃO: natureza_de_item deveria ter id 1 = produto e id 2 = serviço. Confira com: SELECT * FROM natureza_de_item;';
  END IF;
END $$;
