-- =============================================================================
-- 08_compat_banco_antigo.sql
-- Para bancos criados por versões antigas do projeto, que têm tabelas de
-- situação com chave estrangeira (situacao_empreendimento, situacao_item).
-- O site usa estes códigos:
--   Empreendimento  1 pendente, 2 ativo, 3 pausado, 4 suspenso, 5 recusado, 6 excluído
--   Item            1 pendente, 2 disponível, 3 indisponível, 4 suspenso, 5 recusado, 6 descontinuado
-- Se a tabela do banco tem outra numeração (por exemplo 3 = excluído), pausar
-- viraria "excluído" e marcar como excluído (6) quebraria a chave estrangeira.
-- Este script alinha as linhas. Pode ser rodado mais de uma vez e não apaga nada.
-- Se já existirem registros usando um código com outro significado, o script
-- NÃO renomeia esse código e avisa (RAISE NOTICE) para você decidir.
-- Em um banco novo (instalado pelo 01_tabelas.sql) não há essas tabelas e nada acontece.
-- =============================================================================
DO $$
DECLARE
  alvo RECORD;
  linha RECORD;
  em_uso BIGINT;
BEGIN
  FOR alvo IN
    SELECT * FROM (VALUES
      ('situacao_empreendimento', 'empreendimento', 'id_situacao',
        '[[1,"pendente"],[2,"ativo"],[3,"pausado"],[4,"suspenso"],[5,"recusado"],[6,"excluído"]]'::jsonb),
      ('situacao_item', 'item', 'id_situacao',
        '[[1,"pendente"],[2,"disponível"],[3,"indisponível"],[4,"suspenso"],[5,"recusado"],[6,"descontinuado"]]'::jsonb)
    ) AS t(tabela_situacao, tabela_dado, coluna, codigos)
  LOOP
    IF to_regclass('public.' || alvo.tabela_situacao) IS NULL THEN
      CONTINUE;
    END IF;

    FOR linha IN SELECT (e->>0)::INT AS id, e->>1 AS nome FROM jsonb_array_elements(alvo.codigos) e LOOP
      BEGIN
        EXECUTE format('SELECT count(*) FROM public.%I WHERE %I = $1', alvo.tabela_dado, alvo.coluna)
          INTO em_uso USING linha.id;

        IF em_uso = 0 THEN
          EXECUTE format(
            'INSERT INTO public.%I (id, nome) VALUES ($1, $2) ON CONFLICT (id) DO UPDATE SET nome = EXCLUDED.nome',
            alvo.tabela_situacao) USING linha.id, linha.nome;
        ELSE
          EXECUTE format(
            'INSERT INTO public.%I (id, nome) VALUES ($1, $2) ON CONFLICT (id) DO NOTHING',
            alvo.tabela_situacao) USING linha.id, linha.nome;
          RAISE NOTICE '% código % tem % registro(s) em uso: nome mantido como está, confira à mão', alvo.tabela_situacao, linha.id, em_uso;
        END IF;
      EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE '% código %: não foi possível ajustar (%)', alvo.tabela_situacao, linha.id, SQLERRM;
      END;
    END LOOP;
  END LOOP;
END $$;
