-- =============================================================================
-- ARQUIVO 7 (opcional, so para bancos que ja existiam) - LIMPAR CATEGORIAS
-- Deixa em categoria_de_empreendimento SOMENTE as categorias da especificacao v1.4:
--   autonomo, pessoa fisica, pessoa juridica, microempresa, egresso ifrs,
--   cooperativa, informal
--
-- Quando usar: versoes antigas do site criaram categorias por setor (Alimentacao,
-- Artesanato, Moda e Confeccao...) e testes deixaram sobras (b, BATATA, mamao).
-- Elas aparecem na lista "Categoria" do cadastro e nao fazem parte da especificacao.
--
-- ATENCAO: apaga as categorias que nao sao as 7 acima. Empreendimentos que usavam
-- uma delas ficam SEM categoria (nada e apagado do empreendimento) ate o dono
-- escolher uma nova no perfil. Pode rodar mais de uma vez.
-- Instalacao nova NAO precisa deste arquivo: o 04_seed.sql ja cria so as 7.
-- =============================================================================

-- 1. Garante que as 7 existem
INSERT INTO categoria_de_empreendimento (nome)
SELECT v.nome
FROM (VALUES
  ('autônomo'), ('pessoa física'), ('pessoa jurídica'), ('microempresa'),
  ('egresso ifrs'), ('cooperativa'), ('informal')
) AS v(nome)
WHERE NOT EXISTS (
  SELECT 1 FROM categoria_de_empreendimento WHERE lower(nome) = lower(v.nome)
);

-- 2. A categoria do empreendimento nao precisa ser obrigatoria no banco
--    (o formulario de cadastro continua exigindo)
ALTER TABLE empreendimento ALTER COLUMN id_categoria DROP NOT NULL;

-- 3. Se alguma das 7 estiver repetida (ex.: "Informal" e "informal"), junta na de menor id
UPDATE empreendimento e
SET id_categoria = k.mantida
FROM categoria_de_empreendimento c
JOIN (
  SELECT lower(nome) AS chave, min(id) AS mantida
  FROM categoria_de_empreendimento
  WHERE lower(nome) IN ('autônomo','pessoa física','pessoa jurídica','microempresa','egresso ifrs','cooperativa','informal')
  GROUP BY lower(nome)
) k ON k.chave = lower(c.nome)
WHERE e.id_categoria = c.id AND c.id <> k.mantida;

DELETE FROM categoria_de_empreendimento c
USING (
  SELECT lower(nome) AS chave, min(id) AS mantida
  FROM categoria_de_empreendimento
  WHERE lower(nome) IN ('autônomo','pessoa física','pessoa jurídica','microempresa','egresso ifrs','cooperativa','informal')
  GROUP BY lower(nome)
) k
WHERE lower(c.nome) = k.chave AND c.id <> k.mantida;

-- 4. Empreendimentos que usavam uma categoria fora da especificacao ficam sem categoria
UPDATE empreendimento
SET id_categoria = NULL
WHERE id_categoria IN (
  SELECT id FROM categoria_de_empreendimento
  WHERE lower(nome) NOT IN ('autônomo','pessoa física','pessoa jurídica','microempresa','egresso ifrs','cooperativa','informal')
);

-- 5. Apaga as categorias fora da especificacao
DELETE FROM categoria_de_empreendimento
WHERE lower(nome) NOT IN ('autônomo','pessoa física','pessoa jurídica','microempresa','egresso ifrs','cooperativa','informal');

-- Conferencia: devem aparecer exatamente 7 linhas
SELECT id, nome FROM categoria_de_empreendimento ORDER BY nome;
