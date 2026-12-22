-- =====================================================================
-- 10: Validação no servidor (limites de tamanho, preço, estoque e links)
-- Sem isto, quem chamar a API direto (sem passar pelo site) poderia gravar
-- textos gigantes ou valores sem sentido. As regras abaixo valem no banco,
-- não importa por onde o dado chegue.
-- São criadas como NOT VALID: não mexem no que já está gravado, só barram
-- dados novos ou alterados. Pode rodar mais de uma vez.
-- =====================================================================
DO $$
DECLARE
  r   RECORD;
  v_n TEXT;
BEGIN
  -- 1) Tamanho máximo de texto
  FOR r IN
    SELECT * FROM (VALUES
      ('empreendimento','nome',120),('empreendimento','nome_fantasia',120),('empreendimento','razao_social',120),
      ('empreendimento','descricao',2000),('empreendimento','email',254),
      ('empreendimento','telefone1',20),('empreendimento','telefone2',20),('empreendimento','telefone3',20),
      ('empreendimento','whatsapp1',20),('empreendimento','whatsapp2',20),('empreendimento','whatsapp3',20),
      ('empreendimento','site',200),('empreendimento','instagram',200),('empreendimento','facebook',200),
      ('empreendimento','foto_url',600),('empreendimento','motivo_situacao',500),
      ('endereco','rua',150),('endereco','numero',20),('endereco','complemento',80),
      ('endereco','bairro',80),('endereco','cidade',80),('endereco','uf',2),('endereco','cep',9),
      ('item','nome',120),('item','motivo_situacao',500),('item','descricao',2000),('item','unidade',20),
      ('usuario','nome',120),('usuario','email',254)
    ) AS t(tabela, coluna, max)
  LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.columns c
      WHERE c.table_schema='public' AND c.table_name=r.tabela AND c.column_name=r.coluna
        AND c.data_type IN ('text','character varying','character')
    ) THEN
      v_n := format('ck_%s_%s_tam', r.tabela, r.coluna);
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = v_n AND conrelid = format('public.%I', r.tabela)::regclass) THEN
        EXECUTE format('ALTER TABLE public.%I ADD CONSTRAINT %I CHECK (char_length(%I) <= %s) NOT VALID',
                       r.tabela, v_n, r.coluna, r.max);
      END IF;
    END IF;
  END LOOP;

  -- 2) Links não podem usar esquemas perigosos (javascript:, data:, vbscript:).
  --    Proposital: não exige "https://", para não travar cadastros antigos
  --    que guardaram só o @ do Instagram (uma UPDATE qualquer, como aprovar, falharia).
  FOR r IN
    SELECT * FROM (VALUES
      ('empreendimento','site'),('empreendimento','instagram'),('empreendimento','facebook'),('empreendimento','foto_url')
    ) AS t(tabela, coluna)
  LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.columns c
      WHERE c.table_schema='public' AND c.table_name=r.tabela AND c.column_name=r.coluna
        AND c.data_type IN ('text','character varying')
    ) THEN
      v_n := format('ck_%s_%s_esquema', r.tabela, r.coluna);
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = v_n AND conrelid = format('public.%I', r.tabela)::regclass) THEN
        EXECUTE format('ALTER TABLE public.%I ADD CONSTRAINT %I CHECK (%I IS NULL OR %I !~* ''^\s*(javascript|data|vbscript):'') NOT VALID',
                       r.tabela, v_n, r.coluna, r.coluna);
      END IF;
    END IF;
  END LOOP;

  -- 3) Preço e estoque
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='item' AND column_name='preco_atual')
     AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='ck_item_preco_faixa' AND conrelid='public.item'::regclass) THEN
    ALTER TABLE public.item ADD CONSTRAINT ck_item_preco_faixa CHECK (preco_atual IS NULL OR (preco_atual >= 0 AND preco_atual < 100000000)) NOT VALID;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='item' AND column_name='estoque')
     AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='ck_item_estoque_faixa' AND conrelid='public.item'::regclass) THEN
    ALTER TABLE public.item ADD CONSTRAINT ck_item_estoque_faixa CHECK (estoque IS NULL OR (estoque >= 0 AND estoque < 1000000000)) NOT VALID;
  END IF;
END $$;
