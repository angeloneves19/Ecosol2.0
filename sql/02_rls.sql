-- =============================================================================
-- TRAMA VIAMÃO: Rede Solidária Viamão
-- IFRS Campus Viamão
-- =============================================================================
-- ARQUIVO 2: RLS, ROW LEVEL SECURITY (Segurança por linha)
-- Execute DEPOIS do 01_tabelas.sql.
--
-- Este arquivo pode ser executado mais de uma vez: ele apaga as policies
-- antigas do schema public e recria todas.
--
-- O que é RLS?
--   Por padrão o Supabase bloqueia TUDO via API. Com RLS você define
--   regras do tipo: "quem pode ver/editar o quê?".
--
-- Regras gerais deste projeto:
--   - Dados públicos (empreendimento, item, etc.) → qualquer pessoa vê
--   - Cada empreendedor só altera os dados do PRÓPRIO empreendimento
--   - Só admin ATIVO altera situação (aprovar/recusar/suspender), catálogos,
--     configuração da home e a equipe de administradores
--
-- Por que existem as funções auxiliares (e_admin_ativo, sou_dono_emp, ...)?
--   Uma policy da tabela `administrador` que consulta a própria tabela
--   `administrador` causa "infinite recursion detected in policy" no
--   PostgreSQL e derruba TODAS as consultas. As funções abaixo usam
--   SECURITY DEFINER (rodam sem passar pela RLS), o que evita a recursão e
--   deixa cada policy curta e legível.
-- =============================================================================


-- ─────────────────────────────────────────────────────────────────────────────
-- 0. Limpeza: remove TODAS as policies antigas do schema public
-- ─────────────────────────────────────────────────────────────────────────────
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN SELECT schemaname, tablename, policyname
           FROM pg_policies WHERE schemaname = 'public'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I',
                   r.policyname, r.schemaname, r.tablename);
  END LOOP;
END $$;


-- ─────────────────────────────────────────────────────────────────────────────
-- 1. FUNÇÕES AUXILIARES (SECURITY DEFINER, somente leitura)
-- ─────────────────────────────────────────────────────────────────────────────

-- id (tabela usuario) de quem está logado; NULL se ninguém logado
CREATE OR REPLACE FUNCTION public.meu_usuario_id()
RETURNS INT
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT id FROM usuario WHERE auth_id = auth.uid()
$$;

-- Quem está logado é administrador ATIVO?
CREATE OR REPLACE FUNCTION public.e_admin_ativo()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1
    FROM administrador a
    JOIN usuario u ON u.id = a.id_usuario
    WHERE u.auth_id = auth.uid()
      AND a.situacao = 'ativo'
  )
$$;

-- Quem está logado é dono deste empreendimento?
CREATE OR REPLACE FUNCTION public.sou_dono_emp(p_emp INT)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1
    FROM usuario_empreendimento ue
    JOIN usuario u ON u.id = ue.id_usuario
    WHERE ue.id_empreendimento = p_emp
      AND u.auth_id = auth.uid()
  )
$$;

-- Quem está logado é dono do empreendimento deste item?
CREATE OR REPLACE FUNCTION public.sou_dono_item(p_item INT)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1
    FROM item i
    JOIN usuario_empreendimento ue ON ue.id_empreendimento = i.id_empreendimento
    JOIN usuario u ON u.id = ue.id_usuario
    WHERE i.id = p_item
      AND u.auth_id = auth.uid()
  )
$$;

-- O empreendimento está ATIVO (aprovado e visível ao público)?
CREATE OR REPLACE FUNCTION public.emp_ativo(p_emp INT)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM empreendimento WHERE id = p_emp AND id_situacao = 2)
$$;

-- Este item aparece para o público? (item Disponível/Indisponível E empreendimento ativo)
CREATE OR REPLACE FUNCTION public.item_e_publico(p_item INT)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1
    FROM item i
    JOIN empreendimento e ON e.id = i.id_empreendimento
    WHERE i.id = p_item
      AND i.id_situacao IN (2, 3)
      AND e.id_situacao = 2
  )
$$;

GRANT EXECUTE ON FUNCTION public.meu_usuario_id()    TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.e_admin_ativo()     TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sou_dono_emp(INT)   TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sou_dono_item(INT)  TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.emp_ativo(INT)      TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.item_e_publico(INT)   TO anon, authenticated;


-- ─────────────────────────────────────────────────────────────────────────────
-- 2. TABELAS DE CATÁLOGO
--    natureza_de_item, categoria_de_empreendimento, tipo_de_item
--    Leitura pública; escrita só para admin ativo.
-- ─────────────────────────────────────────────────────────────────────────────
ALTER TABLE natureza_de_item ENABLE ROW LEVEL SECURITY;
CREATE POLICY "natureza_de_item: leitura pública"
  ON natureza_de_item FOR SELECT USING (true);
CREATE POLICY "natureza_de_item: admin gerencia"
  ON natureza_de_item FOR ALL
  USING (public.e_admin_ativo()) WITH CHECK (public.e_admin_ativo());

ALTER TABLE categoria_de_empreendimento ENABLE ROW LEVEL SECURITY;
CREATE POLICY "categoria_de_empreendimento: leitura pública"
  ON categoria_de_empreendimento FOR SELECT USING (true);
CREATE POLICY "categoria_de_empreendimento: admin gerencia"
  ON categoria_de_empreendimento FOR ALL
  USING (public.e_admin_ativo()) WITH CHECK (public.e_admin_ativo());

ALTER TABLE tipo_de_item ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tipo_de_item: leitura pública"
  ON tipo_de_item FOR SELECT USING (true);
CREATE POLICY "tipo_de_item: admin gerencia"
  ON tipo_de_item FOR ALL
  USING (public.e_admin_ativo()) WITH CHECK (public.e_admin_ativo());


-- ─────────────────────────────────────────────────────────────────────────────
-- 3. EMPREENDIMENTO
--    - A TABELA só é legível pelo dono e pelo admin (tem CPF, CNPJ, telefones...).
--      O público lê pela VIEW `empreendimento_publico` (seção 11), que só traz
--      empreendimentos ativos e esconde cada campo marcado como "não visível".
--    - Dono edita o próprio; admin edita qualquer um
--    - Criar: só pela função cadastrar_empreendimento (ou admin)
--    - Excluir: só admin
-- ─────────────────────────────────────────────────────────────────────────────
ALTER TABLE empreendimento ENABLE ROW LEVEL SECURITY;

CREATE POLICY "empreendimento: dono ou admin le"
  ON empreendimento FOR SELECT
  USING (public.sou_dono_emp(id) OR public.e_admin_ativo());

CREATE POLICY "empreendimento: dono ou admin edita"
  ON empreendimento FOR UPDATE
  USING      (public.sou_dono_emp(id) OR public.e_admin_ativo())
  WITH CHECK (public.sou_dono_emp(id) OR public.e_admin_ativo());

CREATE POLICY "empreendimento: admin cria"
  ON empreendimento FOR INSERT WITH CHECK (public.e_admin_ativo());

CREATE POLICY "empreendimento: admin exclui"
  ON empreendimento FOR DELETE USING (public.e_admin_ativo());

-- O dono NÃO pode mudar a situação (senão ele mesmo se aprovaria) nem o motivo.
CREATE OR REPLACE FUNCTION public.proteger_campos_empreendimento()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated') AND NOT public.e_admin_ativo() THEN
    IF NEW.id_situacao     IS DISTINCT FROM OLD.id_situacao
    OR NEW.motivo_situacao IS DISTINCT FROM OLD.motivo_situacao THEN
      RAISE EXCEPTION 'Somente a administração pode alterar a situação do empreendimento.'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_proteger_empreendimento ON empreendimento;
CREATE TRIGGER trg_proteger_empreendimento
  BEFORE UPDATE ON empreendimento
  FOR EACH ROW EXECUTE FUNCTION public.proteger_campos_empreendimento();


-- ─────────────────────────────────────────────────────────────────────────────
-- 4. USUARIO
--    - Cada um vê e edita só o próprio perfil; admin ativo vê/edita todos
--    - Quem se cadastra só consegue criar o próprio registro (auth_id = quem está logado)
-- ─────────────────────────────────────────────────────────────────────────────
ALTER TABLE usuario ENABLE ROW LEVEL SECURITY;

CREATE POLICY "usuario: vê o próprio ou admin vê todos"
  ON usuario FOR SELECT
  USING (auth_id = auth.uid() OR public.e_admin_ativo());

CREATE POLICY "usuario: edita o próprio ou admin edita"
  ON usuario FOR UPDATE
  USING      (auth_id = auth.uid() OR public.e_admin_ativo())
  WITH CHECK (auth_id = auth.uid() OR public.e_admin_ativo());

CREATE POLICY "usuario: cria o próprio ou admin cria"
  ON usuario FOR INSERT
  WITH CHECK (auth_id = auth.uid() OR public.e_admin_ativo());

CREATE POLICY "usuario: admin exclui"
  ON usuario FOR DELETE USING (public.e_admin_ativo());

-- Usuário comum não pode trocar o próprio auth_id (senão assumiria a conta de outro).
CREATE OR REPLACE FUNCTION public.proteger_campos_usuario()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated') AND NOT public.e_admin_ativo() THEN
    IF NEW.auth_id IS DISTINCT FROM OLD.auth_id THEN
      RAISE EXCEPTION 'Você não pode alterar o vínculo da sua conta.'
        USING ERRCODE = '42501';
    END IF;
    -- O registro do aceite dos termos é prova: o usuário não reescreve.
    IF NEW.aceite_termos_em IS DISTINCT FROM OLD.aceite_termos_em
       OR NEW.aceite_versao IS DISTINCT FROM OLD.aceite_versao THEN
      RAISE EXCEPTION 'O registro de aceite dos termos não pode ser alterado.'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_proteger_usuario ON usuario;
CREATE TRIGGER trg_proteger_usuario
  BEFORE UPDATE ON usuario
  FOR EACH ROW EXECUTE FUNCTION public.proteger_campos_usuario();


-- Trigger: situação do item. O dono só alterna entre Disponível (2),
-- Indisponível (3) e Excluído (6). Suspender/recusar (4, 5) é da administração,
-- e o dono não pode reverter uma suspensão feita por ela.
CREATE OR REPLACE FUNCTION public.proteger_situacao_item()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated') AND NOT public.e_admin_ativo() THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.id_situacao NOT IN (2, 3) THEN
        RAISE EXCEPTION 'Situação de item não permitida.' USING ERRCODE = '42501';
      END IF;
    ELSIF NEW.id_situacao IS DISTINCT FROM OLD.id_situacao THEN
      IF OLD.id_situacao IN (1, 4, 5) OR NEW.id_situacao NOT IN (2, 3, 6) THEN
        RAISE EXCEPTION 'Somente a administração pode alterar este status do item.' USING ERRCODE = '42501';
      END IF;
    END IF;
    -- O motivo da suspensão é da administração: o dono não escreve nem apaga.
    IF TG_OP = 'UPDATE' AND to_jsonb(NEW) -> 'motivo_situacao' IS DISTINCT FROM to_jsonb(OLD) -> 'motivo_situacao' THEN
      RAISE EXCEPTION 'Somente a administração pode alterar o motivo da situação do item.' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_proteger_item_ins ON item;
CREATE TRIGGER trg_proteger_item_ins
  BEFORE INSERT ON item
  FOR EACH ROW EXECUTE FUNCTION public.proteger_situacao_item();

DROP TRIGGER IF EXISTS trg_proteger_item_upd ON item;
CREATE TRIGGER trg_proteger_item_upd
  BEFORE UPDATE ON item
  FOR EACH ROW EXECUTE FUNCTION public.proteger_situacao_item();


-- ─────────────────────────────────────────────────────────────────────────────
-- 5. USUARIO_EMPREENDIMENTO (quem é dono de qual empreendimento)
--    - Cada um vê as próprias vinculações; admin vê todas
--    - Criar/alterar vínculo: SÓ admin ou a função cadastrar_empreendimento.
--      (Se qualquer usuário pudesse inserir aqui, ele viraria dono do
--       empreendimento de outra pessoa.)
-- ─────────────────────────────────────────────────────────────────────────────
ALTER TABLE usuario_empreendimento ENABLE ROW LEVEL SECURITY;

CREATE POLICY "usuario_empreendimento: vê as próprias ou admin vê todas"
  ON usuario_empreendimento FOR SELECT
  USING (id_usuario = public.meu_usuario_id() OR public.e_admin_ativo());

CREATE POLICY "usuario_empreendimento: admin gerencia"
  ON usuario_empreendimento FOR ALL
  USING (public.e_admin_ativo()) WITH CHECK (public.e_admin_ativo());


-- ─────────────────────────────────────────────────────────────────────────────
-- 6. ADMINISTRADOR
--    - Cada um enxerga só a própria linha (o painel precisa disso para saber
--      se o usuário é admin); admin ativo enxerga e gerencia a equipe toda
-- ─────────────────────────────────────────────────────────────────────────────
ALTER TABLE administrador ENABLE ROW LEVEL SECURITY;

CREATE POLICY "administrador: vê a própria linha ou admin vê todas"
  ON administrador FOR SELECT
  USING (id_usuario = public.meu_usuario_id() OR public.e_admin_ativo());

CREATE POLICY "administrador: admin ativo gerencia equipe"
  ON administrador FOR ALL
  USING (public.e_admin_ativo()) WITH CHECK (public.e_admin_ativo());


-- ─────────────────────────────────────────────────────────────────────────────
-- 7. ITEM
--    - A TABELA só é legível pelo dono do empreendimento e pelo admin.
--      O público lê pela VIEW `item_publico` (seção 11): só itens Disponíveis/
--      Indisponíveis de empreendimentos ativos, com preço e estoque escondidos
--      quando marcados como "não visível".
--    - Dono do empreendimento ou admin gerencia
-- ─────────────────────────────────────────────────────────────────────────────
ALTER TABLE item ENABLE ROW LEVEL SECURITY;

CREATE POLICY "item: dono ou admin gerencia"
  ON item FOR ALL
  USING      (public.sou_dono_emp(id_empreendimento) OR public.e_admin_ativo())
  WITH CHECK (public.sou_dono_emp(id_empreendimento) OR public.e_admin_ativo());


-- ─────────────────────────────────────────────────────────────────────────────
-- 8. FOTO_ITEM e ITEM_TIPO_DE_ITEM (pertencem a um item)
-- ─────────────────────────────────────────────────────────────────────────────
ALTER TABLE foto_item ENABLE ROW LEVEL SECURITY;

CREATE POLICY "foto_item: leitura publica de item publico"
  ON foto_item FOR SELECT USING (public.item_e_publico(id_item));

CREATE POLICY "foto_item: dono ou admin gerencia"
  ON foto_item FOR ALL
  USING      (public.sou_dono_item(id_item) OR public.e_admin_ativo())
  WITH CHECK (public.sou_dono_item(id_item) OR public.e_admin_ativo());

ALTER TABLE item_tipo_de_item ENABLE ROW LEVEL SECURITY;

CREATE POLICY "item_tipo_de_item: leitura publica de item publico"
  ON item_tipo_de_item FOR SELECT USING (public.item_e_publico(id_item));

CREATE POLICY "item_tipo_de_item: dono ou admin gerencia"
  ON item_tipo_de_item FOR ALL
  USING      (public.sou_dono_item(id_item) OR public.e_admin_ativo())
  WITH CHECK (public.sou_dono_item(id_item) OR public.e_admin_ativo());


-- ─────────────────────────────────────────────────────────────────────────────
-- 9. FOTO_EMPREENDIMENTO e ENDERECO (pertencem a um empreendimento)
-- ─────────────────────────────────────────────────────────────────────────────
ALTER TABLE foto_empreendimento ENABLE ROW LEVEL SECURITY;

CREATE POLICY "foto_empreendimento: leitura publica de emp ativo"
  ON foto_empreendimento FOR SELECT USING (public.emp_ativo(id_empreendimento));

CREATE POLICY "foto_empreendimento: dono ou admin gerencia"
  ON foto_empreendimento FOR ALL
  USING      (public.sou_dono_emp(id_empreendimento) OR public.e_admin_ativo())
  WITH CHECK (public.sou_dono_emp(id_empreendimento) OR public.e_admin_ativo());

ALTER TABLE endereco ENABLE ROW LEVEL SECURITY;

CREATE POLICY "endereco: dono ou admin gerencia"
  ON endereco FOR ALL
  USING      (public.sou_dono_emp(id_empreendimento) OR public.e_admin_ativo())
  WITH CHECK (public.sou_dono_emp(id_empreendimento) OR public.e_admin_ativo());


-- ─────────────────────────────────────────────────────────────────────────────
-- 10. CONFIG_HOME
--     Leitura pública; só admin ativo edita.
-- ─────────────────────────────────────────────────────────────────────────────
ALTER TABLE config_home ENABLE ROW LEVEL SECURITY;

CREATE POLICY "config_home: leitura pública"
  ON config_home FOR SELECT USING (true);

CREATE POLICY "config_home: admin edita"
  ON config_home FOR ALL
  USING (public.e_admin_ativo()) WITH CHECK (public.e_admin_ativo());


-- ─────────────────────────────────────────────────────────────────────────────
-- 11. VIEWS PÚBLICAS (o que o visitante realmente pode ver)
--
--     Por que existem?
--       A RLS do Postgres libera LINHAS inteiras, não colunas. Se a tabela
--       `empreendimento` fosse legível por todos, qualquer pessoa conseguiria
--       ler o CPF/CNPJ e os telefones "ocultos" direto pela API, mesmo com a
--       caixinha "visível" desmarcada (o site só escondia na tela).
--       Aqui o banco entrega NULL no lugar de cada campo que o empreendedor
--       marcou como não visível, então o dado privado nunca sai do servidor.
--
--     Segurança das views:
--       - Rodam com o poder do dono (por isso conseguem ler as tabelas
--         fechadas), mas só expõem as colunas e linhas listadas abaixo.
--       - REVOKE ALL + GRANT SELECT: sem isso, uma view simples poderia
--         receber UPDATE/DELETE pela API ignorando a RLS.
--       - security_barrier: impede que filtros do visitante enxerguem as
--         linhas antes do filtro da view.
-- ─────────────────────────────────────────────────────────────────────────────
DROP VIEW IF EXISTS public.empreendimento_publico;
CREATE VIEW public.empreendimento_publico WITH (security_barrier = true) AS
SELECT
  e.id,
  e.nome,
  e.descricao,
  e.foto_url,
  e.id_categoria,
  c.nome AS categoria_nome,
  e.id_situacao,
  CASE WHEN e.email_visivel         THEN e.email         END AS email,         e.email_visivel,
  CASE WHEN e.telefone1_visivel     THEN e.telefone1     END AS telefone1,     e.telefone1_visivel,
  CASE WHEN e.telefone2_visivel     THEN e.telefone2     END AS telefone2,     e.telefone2_visivel,
  CASE WHEN e.telefone3_visivel     THEN e.telefone3     END AS telefone3,     e.telefone3_visivel,
  CASE WHEN e.whatsapp1_visivel     THEN e.whatsapp1     END AS whatsapp1,     e.whatsapp1_visivel,
  CASE WHEN e.whatsapp2_visivel     THEN e.whatsapp2     END AS whatsapp2,     e.whatsapp2_visivel,
  CASE WHEN e.whatsapp3_visivel     THEN e.whatsapp3     END AS whatsapp3,     e.whatsapp3_visivel,
  CASE WHEN e.cpf_visivel           THEN e.cpf           END AS cpf,           e.cpf_visivel,
  CASE WHEN e.cnpj_visivel          THEN e.cnpj          END AS cnpj,          e.cnpj_visivel,
  CASE WHEN e.nome_fantasia_visivel THEN e.nome_fantasia END AS nome_fantasia, e.nome_fantasia_visivel,
  CASE WHEN e.razao_social_visivel  THEN e.razao_social  END AS razao_social,  e.razao_social_visivel,
  CASE WHEN e.site_visivel          THEN e.site          END AS site,          e.site_visivel,
  CASE WHEN e.facebook_visivel      THEN e.facebook      END AS facebook,      e.facebook_visivel,
  CASE WHEN e.instagram_visivel     THEN e.instagram     END AS instagram,     e.instagram_visivel
FROM empreendimento e
LEFT JOIN categoria_de_empreendimento c ON c.id = e.id_categoria
WHERE e.id_situacao = 2;

DROP VIEW IF EXISTS public.item_publico;
CREATE VIEW public.item_publico WITH (security_barrier = true) AS
SELECT
  i.id,
  i.id_empreendimento,
  i.nome,
  i.descricao,
  CASE WHEN i.preco_atual_visivel THEN i.preco_atual END AS preco_atual, i.preco_atual_visivel,
  CASE WHEN i.estoque_visivel     THEN i.estoque     END AS estoque,     i.estoque_visivel,
  i.id_situacao,
  i.foto_url,
  i.id_tipo,
  i.id_natureza,
  i.unidade,
  i.criado_em
FROM item i
JOIN empreendimento e ON e.id = i.id_empreendimento
WHERE i.id_situacao IN (2, 3)
  AND e.id_situacao = 2;

-- Só endereços que o empreendedor marcou como visíveis; coordenadas só se ele
-- permitiu mostrar o mapa.
DROP VIEW IF EXISTS public.endereco_publico;
CREATE VIEW public.endereco_publico WITH (security_barrier = true) AS
SELECT
  a.id,
  a.id_empreendimento,
  a.rua,
  a.numero,
  a.complemento,
  a.bairro,
  a.cidade,
  a.uf,
  a.seq,
  a.coordenadas_visivel,
  CASE WHEN a.coordenadas_visivel THEN a.latitude  END AS latitude,
  CASE WHEN a.coordenadas_visivel THEN a.longitude END AS longitude,
  a.visivel
FROM endereco a
JOIN empreendimento e ON e.id = a.id_empreendimento
WHERE a.visivel IS TRUE
  AND e.id_situacao = 2;

REVOKE ALL ON public.empreendimento_publico, public.item_publico, public.endereco_publico
  FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.empreendimento_publico, public.item_publico, public.endereco_publico
  TO anon, authenticated;

-- Avisa a API (PostgREST) que o esquema mudou, para enxergar as views novas
NOTIFY pgrst, 'reload schema';
