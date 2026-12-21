-- =============================================================================
-- TRAMA VIAMÃO — ARQUIVO 6: STORAGE (fotos) COM SEGURANÇA
-- Execute DEPOIS do 02_rls.sql (usa as funções e_admin_ativo e sou_dono_emp).
-- Pode ser executado de novo com segurança.
--
-- O que faz:
--   - Cria o bucket público `fotos` (limite de 5 MB, só imagens jpeg/png/webp/gif;
--     SVG fica de fora de propósito, pois pode conter script)
--   - Cada empreendimento só consegue enviar, trocar e apagar arquivos DENTRO da
--     própria pasta:
--         itens/{id_do_empreendimento}/...            (fotos dos itens)
--         empreendimentos/{id_do_empreendimento}/...  (logo do empreendimento)
--   - A pasta config/ (imagens da home) é só para administrador ativo
--   - Leitura é pública (as fotos aparecem no site para qualquer pessoa)
--
-- Sem isto, qualquer usuário logado poderia apagar ou sobrescrever a foto de
-- outro empreendimento.
-- =============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('fotos', 'fotos', true, 5242880,
        ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
ON CONFLICT (id) DO UPDATE
  SET public = true,
      file_size_limit = 5242880,
      allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

-- Limpa policies antigas deste bucket (inclusive as permissivas do guia antigo)
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN SELECT policyname FROM pg_policies
           WHERE schemaname = 'storage' AND tablename = 'objects'
             AND (policyname ILIKE '%foto%')
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON storage.objects', r.policyname);
  END LOOP;
END $$;

-- Pode mexer neste caminho? (admin ativo em qualquer lugar; dono só na própria pasta)
CREATE OR REPLACE FUNCTION public.pode_mexer_em_foto(p_nome TEXT)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT
    public.e_admin_ativo()
    OR (
      split_part(p_nome, '/', 1) IN ('itens', 'empreendimentos')
      AND split_part(p_nome, '/', 2) ~ '^[0-9]{1,9}$'
      AND split_part(p_nome, '/', 3) <> ''
      AND public.sou_dono_emp(split_part(p_nome, '/', 2)::INT)
    )
$$;
GRANT EXECUTE ON FUNCTION public.pode_mexer_em_foto(TEXT) TO anon, authenticated;

CREATE POLICY "fotos: leitura publica"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'fotos');

CREATE POLICY "fotos: envio na propria pasta"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'fotos' AND public.pode_mexer_em_foto(name));

CREATE POLICY "fotos: troca na propria pasta"
  ON storage.objects FOR UPDATE TO authenticated
  USING      (bucket_id = 'fotos' AND public.pode_mexer_em_foto(name))
  WITH CHECK (bucket_id = 'fotos' AND public.pode_mexer_em_foto(name));

CREATE POLICY "fotos: exclusao na propria pasta"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'fotos' AND public.pode_mexer_em_foto(name));
