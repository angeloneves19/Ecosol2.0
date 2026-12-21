-- =====================================================================
-- 09 — Registro de atividade (auditoria)
-- Guarda QUEM mudou a situação de empreendimentos, itens e administradores,
-- e QUANDO. Só administrador ativo consegue ler. Ninguém consegue escrever
-- ou apagar direto: o registro nasce de gatilhos (triggers) no banco.
-- Não guarda dado pessoal: só ids e a situação antes/depois.
-- Pode rodar mais de uma vez sem problema.
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.log_atividade (
  id          BIGSERIAL PRIMARY KEY,
  quando      TIMESTAMPTZ NOT NULL DEFAULT now(),
  auth_id     UUID,                 -- quem fez (NULL = SQL Editor ou sistema)
  acao        TEXT NOT NULL,        -- INSERT, UPDATE ou DELETE
  tabela      TEXT NOT NULL,
  registro_id TEXT,
  detalhe     JSONB
);

CREATE INDEX IF NOT EXISTS log_atividade_quando_idx ON public.log_atividade (quando DESC);

ALTER TABLE public.log_atividade ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS log_atividade_admin_le ON public.log_atividade;
CREATE POLICY log_atividade_admin_le ON public.log_atividade
  FOR SELECT TO authenticated USING (public.e_admin_ativo());

-- Ninguém além do administrador (via policy) lê; ninguém escreve pela API
REVOKE ALL ON public.log_atividade FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.log_atividade TO authenticated;
REVOKE ALL ON SEQUENCE public.log_atividade_id_seq FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.registrar_atividade()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cols   text[] := TG_ARGV;   -- colunas observadas, passadas no CREATE TRIGGER
  v_antes  jsonb;
  v_depois jsonb;
  v_det    jsonb := '{}'::jsonb;
  v_k      text;
  v_id     text;
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') THEN v_antes  := to_jsonb(OLD); END IF;
  IF TG_OP IN ('INSERT', 'UPDATE') THEN v_depois := to_jsonb(NEW); END IF;

  -- UPDATE que não mexeu nas colunas observadas não gera registro
  IF TG_OP = 'UPDATE' THEN
    IF NOT EXISTS (
      SELECT 1 FROM unnest(v_cols) AS k WHERE (v_antes -> k) IS DISTINCT FROM (v_depois -> k)
    ) THEN
      RETURN NULL;
    END IF;
  END IF;

  v_id := COALESCE(v_depois ->> 'id', v_antes ->> 'id', v_depois ->> 'id_usuario', v_antes ->> 'id_usuario');

  FOREACH v_k IN ARRAY v_cols LOOP
    v_det := v_det || jsonb_build_object(v_k, jsonb_build_object('antes', v_antes -> v_k, 'depois', v_depois -> v_k));
  END LOOP;

  INSERT INTO public.log_atividade (auth_id, acao, tabela, registro_id, detalhe)
  VALUES (auth.uid(), TG_OP, TG_TABLE_NAME, v_id, v_det);

  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.registrar_atividade() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF to_regclass('public.empreendimento') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS trg_log_empreendimento ON public.empreendimento;
    CREATE TRIGGER trg_log_empreendimento AFTER INSERT OR UPDATE OR DELETE ON public.empreendimento
      FOR EACH ROW EXECUTE FUNCTION public.registrar_atividade('id_situacao');
  END IF;
  IF to_regclass('public.item') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS trg_log_item ON public.item;
    CREATE TRIGGER trg_log_item AFTER INSERT OR UPDATE OR DELETE ON public.item
      FOR EACH ROW EXECUTE FUNCTION public.registrar_atividade('id_situacao');
  END IF;
  IF to_regclass('public.administrador') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS trg_log_administrador ON public.administrador;
    CREATE TRIGGER trg_log_administrador AFTER INSERT OR UPDATE OR DELETE ON public.administrador
      FOR EACH ROW EXECUTE FUNCTION public.registrar_atividade('situacao');
  END IF;
END $$;

-- Para consultar (como administrador, no SQL Editor):
--   SELECT quando, auth_id, acao, tabela, registro_id, detalhe
--   FROM public.log_atividade ORDER BY quando DESC LIMIT 100;
-- Limpeza de registros com mais de 1 ano (rode de vez em quando):
--   DELETE FROM public.log_atividade WHERE quando < now() - interval '1 year';
