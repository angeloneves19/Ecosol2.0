-- =============================================================================
-- TRAMA VIAMÃO — Rede Solidária Viamão
-- IFRS Campus Viamão
-- =============================================================================
-- ARQUIVO 3: FUNÇÕES (Stored Procedures / RPC)
-- Execute DEPOIS do 02_rls.sql.
--
-- Por que usar SECURITY DEFINER?
--   Com SECURITY DEFINER a função roda com os poderes do dono (geralmente
--   o próprio Supabase/postgres), não com as permissões do usuário que chama.
--   Isso permite que a função insira em tabelas que o usuário não poderia
--   inserir diretamente, garantindo que o cadastro seja atômico e seguro.
-- =============================================================================


-- ─────────────────────────────────────────────────────────────────────────────
-- FUNÇÃO: cadastrar_empreendimento
--
-- O que faz:
--   Em uma única operação atômica (tudo junto ou nada):
--   1. Cria ou atualiza o registro do usuário na tabela `usuario`
--   2. Cria o empreendimento na tabela `empreendimento` (situação = 1 / Pendente)
--   3. Vincula o usuário ao empreendimento em `usuario_empreendimento`
--
-- Por que é necessária:
--   O cadastro precisa criar registros em 3 tabelas ao mesmo tempo.
--   Se uma falhar, as outras devem ser desfeitas (rollback automático).
--   Isso não seria possível de forma segura pelo frontend.
--
-- Chamada pelo frontend (cadastro.js):
--   supabase.rpc('cadastrar_empreendimento', {
--     dados: {
--       nome_empreendimento: '...',
--       nome_usuario:        '...',
--       email_usuario:       '...',
--       id_categoria:        123,
--       telefone1:           '...',  (+ cpf, cnpj, nome_fantasia, telefone2/3, whatsapp1/2/3,
--                                      site, facebook, instagram, cada um com "<campo>_visivel",
--                                      e endereco: { cep, rua, numero, ..., latitude, longitude })
--     }
--   })
--
-- Retorno:
--   { ok: true,  mensagem: '...', id_empreendimento: 42 }  → sucesso
--   { ok: false, mensagem: '...' }                         → erro
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION cadastrar_empreendimento(dados JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_auth_id    UUID;
  v_usuario_id INT;
  v_emp_id     INT;
  v_tipo       INT;
BEGIN
  -- 1. Pega o ID do usuário autenticado (fornecido automaticamente pelo Supabase)
  v_auth_id := auth.uid();

  IF v_auth_id IS NULL THEN
    RETURN jsonb_build_object(
      'ok', false,
      'mensagem', 'Usuário não autenticado. Faça login antes de cadastrar.'
    );
  END IF;

  -- Trava por usuário: duas chamadas ao mesmo tempo (duplo clique, duas abas)
  -- esperam uma pela outra em vez de criarem dois empreendimentos.
  PERFORM pg_advisory_xact_lock(hashtext('cadastrar_empreendimento:' || v_auth_id::text));

  -- 2. Verifica se o usuário já existe na tabela `usuario`
  SELECT id INTO v_usuario_id
  FROM usuario
  WHERE auth_id = v_auth_id;

  -- Se já tem empreendimento vinculado, devolve o existente (não duplica)
  IF v_usuario_id IS NOT NULL THEN
    SELECT id_empreendimento INTO v_emp_id
    FROM usuario_empreendimento
    WHERE id_usuario = v_usuario_id
    LIMIT 1;

    IF v_emp_id IS NOT NULL THEN
      RETURN jsonb_build_object(
        'ok', true,
        'mensagem', 'Você já tem um empreendimento cadastrado.',
        'id_empreendimento', v_emp_id
      );
    END IF;
  END IF;

  -- Validação mínima no servidor (o formulário já valida, mas a API é pública)
  IF COALESCE(btrim(dados->>'nome_empreendimento'), '') = '' THEN
    RETURN jsonb_build_object('ok', false, 'mensagem', 'Informe o nome do empreendimento.');
  END IF;
  IF COALESCE(btrim(dados->>'nome_usuario'), '') = '' THEN
    RETURN jsonb_build_object('ok', false, 'mensagem', 'Informe o seu nome.');
  END IF;

  -- CPF e CNPJ são guardados só com números (11 e 14), o que cabe tanto em
  -- colunas TEXT quanto em CHAR(11)/CHAR(14) de bancos criados por versões antigas.
  IF length(regexp_replace(COALESCE(dados->>'cpf', ''), '\D', '', 'g')) NOT IN (0, 11) THEN
    RETURN jsonb_build_object('ok', false, 'mensagem', 'O CPF deve ter 11 números.');
  END IF;
  IF length(regexp_replace(COALESCE(dados->>'cnpj', ''), '\D', '', 'g')) NOT IN (0, 14) THEN
    RETURN jsonb_build_object('ok', false, 'mensagem', 'O CNPJ deve ter 14 números.');
  END IF;

  -- LGPD: sem aceite dos Termos e da Política de Privacidade não há cadastro.
  -- A data vem do servidor (now()); só a versão do texto vem do formulário.
  IF COALESCE(dados->>'aceite_termos', '') <> 'true' THEN
    RETURN jsonb_build_object('ok', false,
      'mensagem', 'É preciso aceitar os Termos de Uso e a Política de Privacidade. Recarregue a página (Ctrl+F5) e tente de novo.');
  END IF;

  -- 3. Se não existe, cria o registro do usuário
  IF v_usuario_id IS NULL THEN
    INSERT INTO usuario (nome, email, auth_id, aceite_termos_em, aceite_versao)
    VALUES (
      dados->>'nome_usuario',
      dados->>'email_usuario',
      v_auth_id,
      now(),
      left(COALESCE(dados->>'aceite_versao', ''), 20)
    )
    RETURNING id INTO v_usuario_id;
  ELSE
    -- Atualiza o nome caso já exista
    UPDATE usuario
    SET nome = dados->>'nome_usuario',
        aceite_termos_em = now(),
        aceite_versao = left(COALESCE(dados->>'aceite_versao', ''), 20)
    WHERE id = v_usuario_id;
  END IF;

  -- 4. Cria o empreendimento com situação 1 (Pendente — aguarda aprovação do admin)
  --    Todos os campos do cadastro (especificação v1.4) chegam em `dados`.
  --    Para cada dado existe um "..._visivel": se o formulário não mandar,
  --    vale o padrão seguro (CPF/CNPJ escondidos, o resto visível).
  INSERT INTO empreendimento (
    nome, descricao, email, id_situacao, id_categoria,
    email_visivel,
    cpf, cpf_visivel, cnpj, cnpj_visivel,
    nome_fantasia, nome_fantasia_visivel,
    telefone1, telefone1_visivel, telefone2, telefone2_visivel, telefone3, telefone3_visivel,
    whatsapp1, whatsapp1_visivel, whatsapp2, whatsapp2_visivel, whatsapp3, whatsapp3_visivel,
    site, site_visivel, facebook, facebook_visivel, instagram, instagram_visivel
  )
  VALUES (
    btrim(dados->>'nome_empreendimento'),
    COALESCE(dados->>'descricao', ''),
    COALESCE(dados->>'email_usuario', ''),
    1,
    NULLIF(dados->>'id_categoria', '')::INT,
    COALESCE((dados->>'email_visivel')::BOOLEAN, true),
    regexp_replace(COALESCE(dados->>'cpf', ''),  '\D', '', 'g'), COALESCE((dados->>'cpf_visivel')::BOOLEAN, false),
    regexp_replace(COALESCE(dados->>'cnpj', ''), '\D', '', 'g'), COALESCE((dados->>'cnpj_visivel')::BOOLEAN, false),
    COALESCE(dados->>'nome_fantasia', ''), COALESCE((dados->>'nome_fantasia_visivel')::BOOLEAN, true),
    COALESCE(dados->>'telefone1', ''), COALESCE((dados->>'telefone1_visivel')::BOOLEAN, true),
    COALESCE(dados->>'telefone2', ''), COALESCE((dados->>'telefone2_visivel')::BOOLEAN, false),
    COALESCE(dados->>'telefone3', ''), COALESCE((dados->>'telefone3_visivel')::BOOLEAN, false),
    COALESCE(dados->>'whatsapp1', ''), COALESCE((dados->>'whatsapp1_visivel')::BOOLEAN, true),
    COALESCE(dados->>'whatsapp2', ''), COALESCE((dados->>'whatsapp2_visivel')::BOOLEAN, false),
    COALESCE(dados->>'whatsapp3', ''), COALESCE((dados->>'whatsapp3_visivel')::BOOLEAN, false),
    COALESCE(dados->>'site', ''),      COALESCE((dados->>'site_visivel')::BOOLEAN, true),
    COALESCE(dados->>'facebook', ''),  COALESCE((dados->>'facebook_visivel')::BOOLEAN, true),
    COALESCE(dados->>'instagram', ''), COALESCE((dados->>'instagram_visivel')::BOOLEAN, true)
  )
  RETURNING id INTO v_emp_id;

  -- 4b. Endereço físico (seq 1). Só cria se veio rua ou CEP.
  IF jsonb_typeof(dados->'endereco') = 'object'
     AND (COALESCE(btrim(dados->'endereco'->>'rua'), '') <> ''
          OR COALESCE(btrim(dados->'endereco'->>'cep'), '') <> '') THEN
    INSERT INTO endereco (
      id_empreendimento, cep, rua, numero, complemento, bairro, cidade, uf,
      latitude, longitude, coordenadas_visivel, visivel, seq
    )
    VALUES (
      v_emp_id,
      NULLIF(btrim(dados->'endereco'->>'cep'), ''),
      NULLIF(btrim(dados->'endereco'->>'rua'), ''),
      NULLIF(btrim(dados->'endereco'->>'numero'), ''),
      NULLIF(btrim(dados->'endereco'->>'complemento'), ''),
      NULLIF(btrim(dados->'endereco'->>'bairro'), ''),
      NULLIF(btrim(dados->'endereco'->>'cidade'), ''),
      NULLIF(upper(left(btrim(dados->'endereco'->>'uf'), 2)), ''),
      NULLIF(dados->'endereco'->>'latitude', '')::DOUBLE PRECISION,
      NULLIF(dados->'endereco'->>'longitude', '')::DOUBLE PRECISION,
      COALESCE((dados->'endereco'->>'coordenadas_visivel')::BOOLEAN, false),
      COALESCE((dados->'endereco'->>'visivel')::BOOLEAN, true),
      1
    );
  END IF;

  -- 5. Vincula o usuário ao empreendimento criado.
  --    Bancos criados por versões antigas têm usuario.id_tipo / usuario.id_situacao
  --    (tabelas tipo_usuario e situacao_usuario) e uma chave composta
  --    (id_usuario, id_tipo) em usuario_empreendimento, com id_tipo padrão 2
  --    ("empreendimento"). Sem preencher o tipo do usuário, o vínculo é recusado
  --    ("Este registro está ligado a outros..."). Só mexe nisso se essas colunas existirem.
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'usuario' AND column_name = 'id_tipo') THEN
    v_tipo := 2;
    IF to_regclass('public.tipo_usuario') IS NOT NULL THEN
      EXECUTE 'SELECT id FROM public.tipo_usuario WHERE lower(nome) = ''empreendimento'' LIMIT 1' INTO v_tipo;
      v_tipo := COALESCE(v_tipo, 2);
    END IF;
    EXECUTE 'UPDATE public.usuario SET id_tipo = COALESCE(id_tipo, $2) WHERE id = $1'
      USING v_usuario_id, v_tipo;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'usuario' AND column_name = 'id_situacao') THEN
    EXECUTE 'UPDATE public.usuario SET id_situacao = COALESCE(id_situacao, 1) WHERE id = $1'
      USING v_usuario_id;
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'usuario_empreendimento' AND column_name = 'id_tipo')
     AND EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'usuario' AND column_name = 'id_tipo') THEN
    -- o vínculo repete o tipo do próprio usuário, que é o que a chave composta exige
    EXECUTE 'INSERT INTO public.usuario_empreendimento (id_usuario, id_empreendimento, id_tipo) '
         || 'SELECT id, $2, id_tipo FROM public.usuario WHERE id = $1'
      USING v_usuario_id, v_emp_id;
  ELSE
    INSERT INTO usuario_empreendimento (id_usuario, id_empreendimento)
    VALUES (v_usuario_id, v_emp_id);
  END IF;

  -- Retorna sucesso com o ID do novo empreendimento
  RETURN jsonb_build_object(
    'ok', true,
    'mensagem', 'Empreendimento cadastrado com sucesso! Aguarde a aprovação do administrador.',
    'id_empreendimento', v_emp_id
  );

EXCEPTION WHEN OTHERS THEN
  -- Se qualquer erro ocorrer, o PostgreSQL faz rollback automático
  RETURN jsonb_build_object(
    'ok', false,
    'mensagem', 'Erro interno: ' || SQLERRM
  );
END;
$$;

-- Só quem está logado chama esta função. Visitante (anon) não: ela exige
-- auth.uid() de qualquer jeito, e assim nem chega a executar.
REVOKE ALL ON FUNCTION cadastrar_empreendimento(JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION cadastrar_empreendimento(JSONB) TO authenticated;


-- =============================================================================
-- pausar_meu_empreendimento(p_pausar)
-- O dono pausa (ativo -> pausado) ou reativa (pausado -> ativo) o PRÓPRIO
-- empreendimento. É a única forma de o dono mexer na situação: o trigger
-- proteger_campos_empreendimento bloqueia UPDATE direto. Cadastro pendente,
-- suspenso, recusado ou excluído NÃO pode ser alterado por aqui (isso é da
-- administração).
-- Uso: supabase.rpc('pausar_meu_empreendimento', { p_pausar: true })
-- =============================================================================
CREATE OR REPLACE FUNCTION pausar_meu_empreendimento(p_pausar BOOLEAN)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_emp_id INT;
  v_sit    INT;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'mensagem', 'Faça login para continuar.');
  END IF;

  SELECT e.id, e.id_situacao INTO v_emp_id, v_sit
  FROM empreendimento e
  JOIN usuario_empreendimento ue ON ue.id_empreendimento = e.id
  JOIN usuario u ON u.id = ue.id_usuario
  WHERE u.auth_id = auth.uid()
  ORDER BY e.id
  LIMIT 1;

  IF v_emp_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'mensagem', 'Nenhum empreendimento encontrado para a sua conta.');
  END IF;

  IF p_pausar AND v_sit = 2 THEN
    UPDATE empreendimento SET id_situacao = 3 WHERE id = v_emp_id;
    RETURN jsonb_build_object('ok', true, 'id_situacao', 3);
  ELSIF NOT p_pausar AND v_sit = 3 THEN
    UPDATE empreendimento SET id_situacao = 2 WHERE id = v_emp_id;
    RETURN jsonb_build_object('ok', true, 'id_situacao', 2);
  END IF;

  RETURN jsonb_build_object('ok', false,
    'mensagem', 'A situação atual do cadastro não permite essa ação. Fale com a administração.');
END;
$$;

REVOKE ALL ON FUNCTION pausar_meu_empreendimento(BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION pausar_meu_empreendimento(BOOLEAN) TO authenticated;


-- =============================================================================
-- excluir_minha_conta()
-- LGPD, art. 18, VI: o titular pode pedir a eliminação dos seus dados.
-- Apaga, em uma transação: o vínculo com o empreendimento, o(s) empreendimento(s)
-- que ficarem sem nenhum dono (com itens, fotos e endereços, por cascata), o
-- registro de usuário e a conta de login (auth.users).
-- Recusas (devolvem ok=false, nada é apagado):
--   - conta de administração (para não deixar a plataforma sem admin);
--   - empreendimento suspenso (4) ou recusado (5): a exclusão passa pela
--     administração, porque a regra "cadastro recusado não pode ser refeito"
--     e a prova da decisão precisam ser preservadas (LGPD, art. 16, I e art. 7º, VI).
-- Os ARQUIVOS de foto no Storage NÃO são apagados por SQL (o Supabase proíbe).
-- O site os remove pelo navegador ANTES de chamar esta função (perfil.js).
-- Uso: supabase.rpc('excluir_minha_conta')
-- =============================================================================
CREATE OR REPLACE FUNCTION excluir_minha_conta()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_auth    UUID := auth.uid();
  v_usuario INT;
  v_orfaos  INT[];
BEGIN
  IF v_auth IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'mensagem', 'Faça login para continuar.');
  END IF;

  SELECT id INTO v_usuario FROM usuario WHERE auth_id = v_auth;

  IF v_usuario IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM administrador WHERE id_usuario = v_usuario) THEN
      RETURN jsonb_build_object('ok', false,
        'mensagem', 'Contas de administração não podem ser excluídas por aqui. Peça a outro administrador.');
    END IF;

    -- Empreendimentos em que este usuário é o ÚNICO dono
    SELECT array_agg(ue.id_empreendimento) INTO v_orfaos
    FROM usuario_empreendimento ue
    WHERE ue.id_usuario = v_usuario
      AND NOT EXISTS (
        SELECT 1 FROM usuario_empreendimento o
        WHERE o.id_empreendimento = ue.id_empreendimento AND o.id_usuario <> v_usuario
      );

    IF v_orfaos IS NOT NULL AND EXISTS (
         SELECT 1 FROM empreendimento WHERE id = ANY(v_orfaos) AND id_situacao IN (4, 5)
       ) THEN
      RETURN jsonb_build_object('ok', false,
        'mensagem', 'Este cadastro está suspenso ou recusado. Para excluir os seus dados, escreva ao encarregado de dados (veja a Política de Privacidade).');
    END IF;

    DELETE FROM usuario_empreendimento WHERE id_usuario = v_usuario;
    IF v_orfaos IS NOT NULL THEN
      DELETE FROM empreendimento WHERE id = ANY(v_orfaos);
    END IF;
    DELETE FROM usuario WHERE id = v_usuario;
  END IF;

  DELETE FROM auth.users WHERE id = v_auth;

  RETURN jsonb_build_object('ok', true);
END;
$$;

REVOKE ALL ON FUNCTION excluir_minha_conta() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION excluir_minha_conta() TO authenticated;
