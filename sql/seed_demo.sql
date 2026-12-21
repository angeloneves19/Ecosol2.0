-- =============================================================================
-- TRAMA VIAMÃO — Seed de demonstração (v5)
-- 10 empreendimentos · 3 itens cada · 2 fotos por item
-- v5: categorias organizacionais (spec v1.4) + novos campos de contato
-- =============================================================================

DO $$
DECLARE
  emp_id  INT;
  item_id INT;

  nat_produto INT;
  nat_servico INT;

  cat_autonomo INT;
  cat_pf       INT;
  cat_pj       INT;
  cat_micro    INT;
  cat_egresso  INT;
  cat_coop     INT;
  cat_informal INT;

  tip_alimento   INT;
  tip_comida     INT;
  tip_artesanato INT;
  tip_roupa      INT;
  tip_avulso     INT;
  tip_aula       INT;
  tip_agend      INT;

BEGIN
  SELECT id INTO nat_produto FROM natureza_de_item WHERE nome = 'produto' LIMIT 1;
  SELECT id INTO nat_servico FROM natureza_de_item WHERE nome = 'servico' LIMIT 1;

  SELECT id INTO cat_autonomo FROM categoria_de_empreendimento WHERE lower(nome) = 'autônomo'       LIMIT 1;
  SELECT id INTO cat_pf       FROM categoria_de_empreendimento WHERE lower(nome) = 'pessoa física'  LIMIT 1;
  SELECT id INTO cat_pj       FROM categoria_de_empreendimento WHERE lower(nome) = 'pessoa jurídica' LIMIT 1;
  SELECT id INTO cat_micro    FROM categoria_de_empreendimento WHERE lower(nome) = 'microempresa'   LIMIT 1;
  SELECT id INTO cat_egresso  FROM categoria_de_empreendimento WHERE lower(nome) = 'egresso ifrs'   LIMIT 1;
  SELECT id INTO cat_coop     FROM categoria_de_empreendimento WHERE lower(nome) = 'cooperativa'    LIMIT 1;
  SELECT id INTO cat_informal FROM categoria_de_empreendimento WHERE lower(nome) = 'informal'       LIMIT 1;

  SELECT id INTO tip_alimento   FROM tipo_de_item WHERE nome = 'Alimento'    LIMIT 1;
  SELECT id INTO tip_comida     FROM tipo_de_item WHERE nome = 'Comida'      LIMIT 1;
  SELECT id INTO tip_artesanato FROM tipo_de_item WHERE nome = 'Artesanato'  LIMIT 1;
  SELECT id INTO tip_roupa      FROM tipo_de_item WHERE nome = 'Roupa'       LIMIT 1;
  SELECT id INTO tip_avulso     FROM tipo_de_item WHERE nome = 'Avulso'      LIMIT 1;
  SELECT id INTO tip_aula       FROM tipo_de_item WHERE nome = 'Aula'        LIMIT 1;
  SELECT id INTO tip_agend      FROM tipo_de_item WHERE nome = 'Agendamento' LIMIT 1;


  -- ════════════════════════════════════════════════════════════════════════════
  -- 1. Horta Comunitária Espigão
  -- ════════════════════════════════════════════════════════════════════════════
  INSERT INTO empreendimento (
    nome, descricao, id_situacao,
    email, email_visivel,
    telefone1, telefone1_visivel, telefone2, telefone2_visivel, telefone3, telefone3_visivel,
    whatsapp1, whatsapp1_visivel, whatsapp2, whatsapp2_visivel, whatsapp3, whatsapp3_visivel,
    cpf, cpf_visivel, cnpj, cnpj_visivel,
    nome_fantasia, nome_fantasia_visivel,
    razao_social, razao_social_visivel,
    site, site_visivel, facebook, facebook_visivel, instagram, instagram_visivel,
    id_categoria, foto_url, motivo_situacao
  ) VALUES (
    'Horta Comunitária Espigão',
    'Legumes, verduras e temperos orgânicos cultivados no bairro Espigão. Sem agrotóxico, direto da terra para sua mesa.',
    2,
    'horta@tramaviamao.local', false,
    '', false, '', false, '', false,
    '51998100101', true, '', false, '', false,
    '', false, '', false,
    '', false,
    '', false,
    '', false, '', false, '', false,
    cat_coop, 'https://picsum.photos/seed/horta-emp/400/400', ''
  ) RETURNING id INTO emp_id;

  INSERT INTO foto_empreendimento (id_empreendimento, url_imagem, seq)
  VALUES (emp_id, 'https://picsum.photos/seed/horta-capa/800/400', 1);

  INSERT INTO endereco (id_empreendimento, rua, numero, complemento, bairro, cidade, uf, cep, latitude, longitude, coordenadas_visivel, seq, visivel)
  VALUES (emp_id, 'Estrada do Espigão', '210', '', 'Espigão', 'Viamão', 'RS', '00000-000', -30.1012, -50.9980, true, 1, true);

  INSERT INTO item (id_empreendimento, nome, descricao, preco_atual, preco_atual_visivel, unidade, id_situacao, id_natureza, id_tipo)
  VALUES (emp_id, 'Alface Crespa Orgânica', 'Alface crespa sem agrotóxico, colhida na hora da venda.', 4.50, true, 'maço', 2, nat_produto, tip_alimento)
  RETURNING id INTO item_id;
  INSERT INTO item_tipo_de_item (id_item, id_tipo_de_item) VALUES (item_id, tip_alimento);
  INSERT INTO foto_item (id_item, url_imagem, seq) VALUES
    (item_id, 'https://picsum.photos/seed/alface-a/600/400', 1),
    (item_id, 'https://picsum.photos/seed/alface-b/600/400', 2);

  INSERT INTO item (id_empreendimento, nome, descricao, preco_atual, preco_atual_visivel, unidade, id_situacao, id_natureza, id_tipo)
  VALUES (emp_id, 'Tomate Cereja', 'Tomate cereja doce e firme, ideal para saladas e petiscos.', 8.00, true, 'bandeja 300 g', 2, nat_produto, tip_alimento)
  RETURNING id INTO item_id;
  INSERT INTO item_tipo_de_item (id_item, id_tipo_de_item) VALUES (item_id, tip_alimento);
  INSERT INTO foto_item (id_item, url_imagem, seq) VALUES
    (item_id, 'https://picsum.photos/seed/tomate-a/600/400', 1),
    (item_id, 'https://picsum.photos/seed/tomate-b/600/400', 2);

  INSERT INTO item (id_empreendimento, nome, descricao, preco_atual, preco_atual_visivel, unidade, id_situacao, id_natureza, id_tipo)
  VALUES (emp_id, 'Mix de Tempero Verde', 'Salsinha, cebolinha, coentro e manjericão frescos em um único maço.', 3.50, true, 'maço', 2, nat_produto, tip_alimento)
  RETURNING id INTO item_id;
  INSERT INTO item_tipo_de_item (id_item, id_tipo_de_item) VALUES (item_id, tip_alimento);
  INSERT INTO foto_item (id_item, url_imagem, seq) VALUES
    (item_id, 'https://picsum.photos/seed/tempero-a/600/400', 1),
    (item_id, 'https://picsum.photos/seed/tempero-b/600/400', 2);


  -- ════════════════════════════════════════════════════════════════════════════
  -- 2. Artesanato da Dona Rosa
  -- ════════════════════════════════════════════════════════════════════════════
  INSERT INTO empreendimento (
    nome, descricao, id_situacao,
    email, email_visivel,
    telefone1, telefone1_visivel, telefone2, telefone2_visivel, telefone3, telefone3_visivel,
    whatsapp1, whatsapp1_visivel, whatsapp2, whatsapp2_visivel, whatsapp3, whatsapp3_visivel,
    cpf, cpf_visivel, cnpj, cnpj_visivel,
    nome_fantasia, nome_fantasia_visivel,
    razao_social, razao_social_visivel,
    site, site_visivel, facebook, facebook_visivel, instagram, instagram_visivel,
    id_categoria, foto_url, motivo_situacao
  ) VALUES (
    'Artesanato da Dona Rosa',
    'Peças únicas feitas à mão no Centro de Viamão. Argila, crochê e bordado com muito carinho.',
    2,
    'donarosa@tramaviamao.local', false,
    '', false, '', false, '', false,
    '51997200202', true, '', false, '', false,
    '', false, '', false,
    '', false,
    '', false,
    '', false, '', false, '', false,
    cat_autonomo, 'https://picsum.photos/seed/rosa-emp/400/400', ''
  ) RETURNING id INTO emp_id;

  INSERT INTO foto_empreendimento (id_empreendimento, url_imagem, seq)
  VALUES (emp_id, 'https://picsum.photos/seed/rosa-capa/800/400', 1);

  INSERT INTO endereco (id_empreendimento, rua, numero, complemento, bairro, cidade, uf, cep, latitude, longitude, coordenadas_visivel, seq, visivel)
  VALUES (emp_id, 'Rua Cel. Genuíno', '388', '', 'Centro', 'Viamão', 'RS', '00000-000', -30.0815, -51.0220, true, 1, true);

  INSERT INTO item (id_empreendimento, nome, descricao, preco_atual, preco_atual_visivel, unidade, id_situacao, id_natureza, id_tipo)
  VALUES (emp_id, 'Vaso de Argila Pintado', 'Vaso artesanal em argila com pintura à mão. Cada peça é única.', 45.00, true, 'unidade', 2, nat_produto, tip_artesanato)
  RETURNING id INTO item_id;
  INSERT INTO item_tipo_de_item (id_item, id_tipo_de_item) VALUES (item_id, tip_artesanato);
  INSERT INTO foto_item (id_item, url_imagem, seq) VALUES
    (item_id, 'https://picsum.photos/seed/vaso-a/600/400', 1),
    (item_id, 'https://picsum.photos/seed/vaso-b/600/400', 2);

  INSERT INTO item (id_empreendimento, nome, descricao, preco_atual, preco_atual_visivel, unidade, id_situacao, id_natureza, id_tipo)
  VALUES (emp_id, 'Almofada Bordada', 'Almofada 40×40 cm com bordado floral em ponto cruz. Algodão.', 65.00, true, 'unidade', 2, nat_produto, tip_artesanato)
  RETURNING id INTO item_id;
  INSERT INTO item_tipo_de_item (id_item, id_tipo_de_item) VALUES (item_id, tip_artesanato);
  INSERT INTO foto_item (id_item, url_imagem, seq) VALUES
    (item_id, 'https://picsum.photos/seed/almofada-a/600/400', 1),
    (item_id, 'https://picsum.photos/seed/almofada-b/600/400', 2);

  INSERT INTO item (id_empreendimento, nome, descricao, preco_atual, preco_atual_visivel, unidade, id_situacao, id_natureza, id_tipo)
  VALUES (emp_id, 'Kit Pano de Prato Bordado', 'Kit com 2 panos de prato em algodão cru com bordado colorido.', 28.00, true, 'kit c/ 2', 2, nat_produto, tip_artesanato)
  RETURNING id INTO item_id;
  INSERT INTO item_tipo_de_item (id_item, id_tipo_de_item) VALUES (item_id, tip_artesanato);
  INSERT INTO foto_item (id_item, url_imagem, seq) VALUES
    (item_id, 'https://picsum.photos/seed/panoprato-a/600/400', 1),
    (item_id, 'https://picsum.photos/seed/panoprato-b/600/400', 2);


  -- ════════════════════════════════════════════════════════════════════════════
  -- 3. Padaria Artesanal Pão Nosso
  -- ════════════════════════════════════════════════════════════════════════════
  INSERT INTO empreendimento (
    nome, descricao, id_situacao,
    email, email_visivel,
    telefone1, telefone1_visivel, telefone2, telefone2_visivel, telefone3, telefone3_visivel,
    whatsapp1, whatsapp1_visivel, whatsapp2, whatsapp2_visivel, whatsapp3, whatsapp3_visivel,
    cpf, cpf_visivel, cnpj, cnpj_visivel,
    nome_fantasia, nome_fantasia_visivel,
    razao_social, razao_social_visivel,
    site, site_visivel, facebook, facebook_visivel, instagram, instagram_visivel,
    id_categoria, foto_url, motivo_situacao
  ) VALUES (
    'Padaria Artesanal Pão Nosso',
    'Pães, roscas e bolos artesanais feitos todo dia no Centro de Viamão. Sem conservantes.',
    2,
    'paonosso@tramaviamao.local', false,
    '', false, '', false, '', false,
    '51996300303', true, '', false, '', false,
    '', false, '', false,
    '', false,
    '', false,
    '', false, '', false, '', false,
    cat_micro, 'https://picsum.photos/seed/padaria-emp/400/400', ''
  ) RETURNING id INTO emp_id;

  INSERT INTO foto_empreendimento (id_empreendimento, url_imagem, seq)
  VALUES (emp_id, 'https://picsum.photos/seed/padaria-capa/800/400', 1);

  INSERT INTO endereco (id_empreendimento, rua, numero, complemento, bairro, cidade, uf, cep, latitude, longitude, coordenadas_visivel, seq, visivel)
  VALUES (emp_id, 'Av. 20 de Setembro', '1200', '', 'Centro', 'Viamão', 'RS', '00000-000', -30.0820, -51.0240, true, 1, true);

  INSERT INTO item (id_empreendimento, nome, descricao, preco_atual, preco_atual_visivel, unidade, id_situacao, id_natureza, id_tipo)
  VALUES (emp_id, 'Pão de Forma Caseiro', 'Pão de forma sem conservantes, fatiado na hora. Rende bem.', 18.00, true, 'unidade (750 g)', 2, nat_produto, tip_comida)
  RETURNING id INTO item_id;
  INSERT INTO item_tipo_de_item (id_item, id_tipo_de_item) VALUES (item_id, tip_comida);
  INSERT INTO foto_item (id_item, url_imagem, seq) VALUES
    (item_id, 'https://picsum.photos/seed/paoforma-a/600/400', 1),
    (item_id, 'https://picsum.photos/seed/paoforma-b/600/400', 2);

  INSERT INTO item (id_empreendimento, nome, descricao, preco_atual, preco_atual_visivel, unidade, id_situacao, id_natureza, id_tipo)
  VALUES (emp_id, 'Rosca Doce de Erva-Doce', 'Rosca tradicional com erva-doce e açúcar mascavo por cima.', 22.00, true, 'unidade', 2, nat_produto, tip_comida)
  RETURNING id INTO item_id;
  INSERT INTO item_tipo_de_item (id_item, id_tipo_de_item) VALUES (item_id, tip_comida);
  INSERT INTO foto_item (id_item, url_imagem, seq) VALUES
    (item_id, 'https://picsum.photos/seed/rosca-a/600/400', 1),
    (item_id, 'https://picsum.photos/seed/rosca-b/600/400', 2);

  INSERT INTO item (id_empreendimento, nome, descricao, preco_atual, preco_atual_visivel, unidade, id_situacao, id_natureza, id_tipo)
  VALUES (emp_id, 'Bolo de Fubá com Goiabada', 'Bolo caipira de fubá com recheio de goiabada. Feito no forno a lenha.', 35.00, true, 'unidade (8 fatias)', 2, nat_produto, tip_comida)
  RETURNING id INTO item_id;
  INSERT INTO item_tipo_de_item (id_item, id_tipo_de_item) VALUES (item_id, tip_comida);
  INSERT INTO foto_item (id_item, url_imagem, seq) VALUES
    (item_id, 'https://picsum.photos/seed/bolo-a/600/400', 1),
    (item_id, 'https://picsum.photos/seed/bolo-b/600/400', 2);


  -- ════════════════════════════════════════════════════════════════════════════
  -- 4. Costura & Cia
  -- ════════════════════════════════════════════════════════════════════════════
  INSERT INTO empreendimento (
    nome, descricao, id_situacao,
    email, email_visivel,
    telefone1, telefone1_visivel, telefone2, telefone2_visivel, telefone3, telefone3_visivel,
    whatsapp1, whatsapp1_visivel, whatsapp2, whatsapp2_visivel, whatsapp3, whatsapp3_visivel,
    cpf, cpf_visivel, cnpj, cnpj_visivel,
    nome_fantasia, nome_fantasia_visivel,
    razao_social, razao_social_visivel,
    site, site_visivel, facebook, facebook_visivel, instagram, instagram_visivel,
    id_categoria, foto_url, motivo_situacao
  ) VALUES (
    'Costura & Cia',
    'Confecções artesanais femininas produzidas no Espigão. Tecidos naturais e modelagem exclusiva.',
    2,
    'costura@tramaviamao.local', false,
    '', false, '', false, '', false,
    '51995400404', true, '', false, '', false,
    '', false, '', false,
    '', false,
    '', false,
    '', false, '', false, '', false,
    cat_autonomo, 'https://picsum.photos/seed/costura-emp/400/400', ''
  ) RETURNING id INTO emp_id;

  INSERT INTO foto_empreendimento (id_empreendimento, url_imagem, seq)
  VALUES (emp_id, 'https://picsum.photos/seed/costura-capa/800/400', 1);

  INSERT INTO endereco (id_empreendimento, rua, numero, complemento, bairro, cidade, uf, cep, latitude, longitude, coordenadas_visivel, seq, visivel)
  VALUES (emp_id, 'Rua Dois', '75', '', 'Espigão', 'Viamão', 'RS', '00000-000', -30.1025, -50.9970, true, 1, true);

  INSERT INTO item (id_empreendimento, nome, descricao, preco_atual, preco_atual_visivel, unidade, id_situacao, id_natureza, id_tipo)
  VALUES (emp_id, 'Blusa Feminina de Linho', 'Blusa leve com decote V e manga 3/4. Tamanhos P ao GG.', 89.00, true, 'unidade', 2, nat_produto, tip_roupa)
  RETURNING id INTO item_id;
  INSERT INTO item_tipo_de_item (id_item, id_tipo_de_item) VALUES (item_id, tip_roupa);
  INSERT INTO foto_item (id_item, url_imagem, seq) VALUES
    (item_id, 'https://picsum.photos/seed/blusa-a/600/400', 1),
    (item_id, 'https://picsum.photos/seed/blusa-b/600/400', 2);

  INSERT INTO item (id_empreendimento, nome, descricao, preco_atual, preco_atual_visivel, unidade, id_situacao, id_natureza, id_tipo)
  VALUES (emp_id, 'Calça Pantacourt Algodão', 'Calça confortável em algodão, modelagem solta. P ao GG.', 110.00, true, 'unidade', 2, nat_produto, tip_roupa)
  RETURNING id INTO item_id;
  INSERT INTO item_tipo_de_item (id_item, id_tipo_de_item) VALUES (item_id, tip_roupa);
  INSERT INTO foto_item (id_item, url_imagem, seq) VALUES
    (item_id, 'https://picsum.photos/seed/calca-a/600/400', 1),
    (item_id, 'https://picsum.photos/seed/calca-b/600/400', 2);

  INSERT INTO item (id_empreendimento, nome, descricao, preco_atual, preco_atual_visivel, unidade, id_situacao, id_natureza, id_tipo)
  VALUES (emp_id, 'Vestido Floral Verão', 'Vestido midi com estampa floral e alças finas. Tecido fresco e leve.', 145.00, true, 'unidade', 2, nat_produto, tip_roupa)
  RETURNING id INTO item_id;
  INSERT INTO item_tipo_de_item (id_item, id_tipo_de_item) VALUES (item_id, tip_roupa);
  INSERT INTO foto_item (id_item, url_imagem, seq) VALUES
    (item_id, 'https://picsum.photos/seed/vestido-a/600/400', 1),
    (item_id, 'https://picsum.photos/seed/vestido-b/600/400', 2);


  -- ════════════════════════════════════════════════════════════════════════════
  -- 5. Verde Limpo Recicláveis
  -- ════════════════════════════════════════════════════════════════════════════
  INSERT INTO empreendimento (
    nome, descricao, id_situacao,
    email, email_visivel,
    telefone1, telefone1_visivel, telefone2, telefone2_visivel, telefone3, telefone3_visivel,
    whatsapp1, whatsapp1_visivel, whatsapp2, whatsapp2_visivel, whatsapp3, whatsapp3_visivel,
    cpf, cpf_visivel, cnpj, cnpj_visivel,
    nome_fantasia, nome_fantasia_visivel,
    razao_social, razao_social_visivel,
    site, site_visivel, facebook, facebook_visivel, instagram, instagram_visivel,
    id_categoria, foto_url, motivo_situacao
  ) VALUES (
    'Verde Limpo Recicláveis',
    'Coleta e reaproveitamento de materiais recicláveis no Centro de Viamão. Produtos sustentáveis artesanais.',
    2,
    'verde@tramaviamao.local', false,
    '', false, '', false, '', false,
    '51994500505', true, '', false, '', false,
    '', false, '', false,
    '', false,
    '', false,
    '', false, '', false, '', false,
    cat_coop, 'https://picsum.photos/seed/verde-emp/400/400', ''
  ) RETURNING id INTO emp_id;

  INSERT INTO foto_empreendimento (id_empreendimento, url_imagem, seq)
  VALUES (emp_id, 'https://picsum.photos/seed/verde-capa/800/400', 1);

  INSERT INTO endereco (id_empreendimento, rua, numero, complemento, bairro, cidade, uf, cep, latitude, longitude, coordenadas_visivel, seq, visivel)
  VALUES (emp_id, 'Rua Plácido de Castro', '523', '', 'Centro', 'Viamão', 'RS', '00000-000', -30.0808, -51.0215, true, 1, true);

  INSERT INTO item (id_empreendimento, nome, descricao, preco_atual, preco_atual_visivel, unidade, id_situacao, id_natureza, id_tipo)
  VALUES (emp_id, 'Coleta de Recicláveis Domiciliar', 'Recolhemos papel, plástico, vidro e metal em casa. Agenda semanal.', 30.00, true, 'mês', 2, nat_servico, tip_avulso)
  RETURNING id INTO item_id;
  INSERT INTO item_tipo_de_item (id_item, id_tipo_de_item) VALUES (item_id, tip_avulso);
  INSERT INTO foto_item (id_item, url_imagem, seq) VALUES
    (item_id, 'https://picsum.photos/seed/coleta-a/600/400', 1),
    (item_id, 'https://picsum.photos/seed/coleta-b/600/400', 2);

  INSERT INTO item (id_empreendimento, nome, descricao, preco_atual, preco_atual_visivel, unidade, id_situacao, id_natureza, id_tipo)
  VALUES (emp_id, 'Ecobag de Tecido Reciclado', 'Sacola reutilizável feita de camisetas doadas. Resistente e colorida.', 15.00, true, 'unidade', 2, nat_produto, tip_artesanato)
  RETURNING id INTO item_id;
  INSERT INTO item_tipo_de_item (id_item, id_tipo_de_item) VALUES (item_id, tip_artesanato);
  INSERT INTO foto_item (id_item, url_imagem, seq) VALUES
    (item_id, 'https://picsum.photos/seed/ecobag-a/600/400', 1),
    (item_id, 'https://picsum.photos/seed/ecobag-b/600/400', 2);

  INSERT INTO item (id_empreendimento, nome, descricao, preco_atual, preco_atual_visivel, unidade, id_situacao, id_natureza, id_tipo)
  VALUES (emp_id, 'Vaso de Pneu Decorativo', 'Vaso grande feito de pneu descartado, pintado e acabado. Ideal para jardim.', 60.00, true, 'unidade', 2, nat_produto, tip_artesanato)
  RETURNING id INTO item_id;
  INSERT INTO item_tipo_de_item (id_item, id_tipo_de_item) VALUES (item_id, tip_artesanato);
  INSERT INTO foto_item (id_item, url_imagem, seq) VALUES
    (item_id, 'https://picsum.photos/seed/vasopneu-a/600/400', 1),
    (item_id, 'https://picsum.photos/seed/vasopneu-b/600/400', 2);


  -- ════════════════════════════════════════════════════════════════════════════
  -- 6. Escola de Artes Viamão
  -- ════════════════════════════════════════════════════════════════════════════
  INSERT INTO empreendimento (
    nome, descricao, id_situacao,
    email, email_visivel,
    telefone1, telefone1_visivel, telefone2, telefone2_visivel, telefone3, telefone3_visivel,
    whatsapp1, whatsapp1_visivel, whatsapp2, whatsapp2_visivel, whatsapp3, whatsapp3_visivel,
    cpf, cpf_visivel, cnpj, cnpj_visivel,
    nome_fantasia, nome_fantasia_visivel,
    razao_social, razao_social_visivel,
    site, site_visivel, facebook, facebook_visivel, instagram, instagram_visivel,
    id_categoria, foto_url, motivo_situacao
  ) VALUES (
    'Escola de Artes Viamão',
    'Aulas de pintura, música e fotografia para todas as idades. Centro de Viamão.',
    2,
    'artes@tramaviamao.local', true,
    '51993600606', true, '', false, '', false,
    '51993600606', true, '', false, '', false,
    '', false, '', false,
    'Escola de Artes', true,
    '', false,
    '', false, '', false, '', false,
    cat_pj, 'https://picsum.photos/seed/artes-emp/400/400', ''
  ) RETURNING id INTO emp_id;

  INSERT INTO foto_empreendimento (id_empreendimento, url_imagem, seq)
  VALUES (emp_id, 'https://picsum.photos/seed/artes-capa/800/400', 1);

  INSERT INTO endereco (id_empreendimento, rua, numero, complemento, bairro, cidade, uf, cep, latitude, longitude, coordenadas_visivel, seq, visivel)
  VALUES (emp_id, 'Rua Olavo Bilac', '147', '', 'Centro', 'Viamão', 'RS', '00000-000', -30.0800, -51.0230, true, 1, true);

  INSERT INTO item (id_empreendimento, nome, descricao, preco_atual, preco_atual_visivel, unidade, id_situacao, id_natureza, id_tipo)
  VALUES (emp_id, 'Aula de Pintura em Tela', 'Aula individual de 1h30. Tela, tintas e pincéis inclusos.', 80.00, true, 'aula', 2, nat_servico, tip_aula)
  RETURNING id INTO item_id;
  INSERT INTO item_tipo_de_item (id_item, id_tipo_de_item) VALUES (item_id, tip_aula);
  INSERT INTO foto_item (id_item, url_imagem, seq) VALUES
    (item_id, 'https://picsum.photos/seed/pintura-a/600/400', 1),
    (item_id, 'https://picsum.photos/seed/pintura-b/600/400', 2);

  INSERT INTO item (id_empreendimento, nome, descricao, preco_atual, preco_atual_visivel, unidade, id_situacao, id_natureza, id_tipo)
  VALUES (emp_id, 'Aula de Violão', 'Aula de 1h para iniciantes ou intermediários. Violão emprestado.', 60.00, true, 'aula', 2, nat_servico, tip_aula)
  RETURNING id INTO item_id;
  INSERT INTO item_tipo_de_item (id_item, id_tipo_de_item) VALUES (item_id, tip_aula);
  INSERT INTO foto_item (id_item, url_imagem, seq) VALUES
    (item_id, 'https://picsum.photos/seed/violao-a/600/400', 1),
    (item_id, 'https://picsum.photos/seed/violao-b/600/400', 2);

  INSERT INTO item (id_empreendimento, nome, descricao, preco_atual, preco_atual_visivel, unidade, id_situacao, id_natureza, id_tipo)
  VALUES (emp_id, 'Workshop de Fotografia', 'Workshop de 3h sobre composição, luz e edição básica. Certificado incluso.', 120.00, true, 'workshop', 2, nat_servico, tip_aula)
  RETURNING id INTO item_id;
  INSERT INTO item_tipo_de_item (id_item, id_tipo_de_item) VALUES (item_id, tip_aula);
  INSERT INTO foto_item (id_item, url_imagem, seq) VALUES
    (item_id, 'https://picsum.photos/seed/fotografia-a/600/400', 1),
    (item_id, 'https://picsum.photos/seed/fotografia-b/600/400', 2);


  -- ════════════════════════════════════════════════════════════════════════════
  -- 7. Espaço Bem-Estar Espigão
  -- ════════════════════════════════════════════════════════════════════════════
  INSERT INTO empreendimento (
    nome, descricao, id_situacao,
    email, email_visivel,
    telefone1, telefone1_visivel, telefone2, telefone2_visivel, telefone3, telefone3_visivel,
    whatsapp1, whatsapp1_visivel, whatsapp2, whatsapp2_visivel, whatsapp3, whatsapp3_visivel,
    cpf, cpf_visivel, cnpj, cnpj_visivel,
    nome_fantasia, nome_fantasia_visivel,
    razao_social, razao_social_visivel,
    site, site_visivel, facebook, facebook_visivel, instagram, instagram_visivel,
    id_categoria, foto_url, motivo_situacao
  ) VALUES (
    'Espaço Bem-Estar Espigão',
    'Massagens terapêuticas e relaxantes no bairro Espigão. Atendimento individual, com hora marcada.',
    2,
    'bemestar@tramaviamao.local', false,
    '', false, '', false, '', false,
    '51992700707', true, '', false, '', false,
    '', false, '', false,
    '', false,
    '', false,
    '', false, '', false, '', false,
    cat_autonomo, 'https://picsum.photos/seed/bemestar-emp/400/400', ''
  ) RETURNING id INTO emp_id;

  INSERT INTO foto_empreendimento (id_empreendimento, url_imagem, seq)
  VALUES (emp_id, 'https://picsum.photos/seed/bemestar-capa/800/400', 1);

  INSERT INTO endereco (id_empreendimento, rua, numero, complemento, bairro, cidade, uf, cep, latitude, longitude, coordenadas_visivel, seq, visivel)
  VALUES (emp_id, 'Rua das Pitangueiras', '33', '', 'Espigão', 'Viamão', 'RS', '00000-000', -30.1030, -50.9960, true, 1, true);

  INSERT INTO item (id_empreendimento, nome, descricao, preco_atual, preco_atual_visivel, unidade, id_situacao, id_natureza, id_tipo)
  VALUES (emp_id, 'Massagem Relaxante 60 min', 'Massagem relaxante corporal com óleos essenciais. 60 minutos.', 120.00, true, 'sessão', 2, nat_servico, tip_agend)
  RETURNING id INTO item_id;
  INSERT INTO item_tipo_de_item (id_item, id_tipo_de_item) VALUES (item_id, tip_agend);
  INSERT INTO foto_item (id_item, url_imagem, seq) VALUES
    (item_id, 'https://picsum.photos/seed/massagem-a/600/400', 1),
    (item_id, 'https://picsum.photos/seed/massagem-b/600/400', 2);

  INSERT INTO item (id_empreendimento, nome, descricao, preco_atual, preco_atual_visivel, unidade, id_situacao, id_natureza, id_tipo)
  VALUES (emp_id, 'Reflexologia Podal', 'Massagem nos pés que atua em pontos reflexos do corpo inteiro. 50 min.', 90.00, true, 'sessão', 2, nat_servico, tip_agend)
  RETURNING id INTO item_id;
  INSERT INTO item_tipo_de_item (id_item, id_tipo_de_item) VALUES (item_id, tip_agend);
  INSERT INTO foto_item (id_item, url_imagem, seq) VALUES
    (item_id, 'https://picsum.photos/seed/reflexo-a/600/400', 1),
    (item_id, 'https://picsum.photos/seed/reflexo-b/600/400', 2);

  INSERT INTO item (id_empreendimento, nome, descricao, preco_atual, preco_atual_visivel, unidade, id_situacao, id_natureza, id_tipo)
  VALUES (emp_id, 'Quick Massage 20 min', 'Massagem rápida focada em pescoço, ombros e cabeça. Ideal pra quem trabalha sentado.', 50.00, true, 'sessão', 2, nat_servico, tip_agend)
  RETURNING id INTO item_id;
  INSERT INTO item_tipo_de_item (id_item, id_tipo_de_item) VALUES (item_id, tip_agend);
  INSERT INTO foto_item (id_item, url_imagem, seq) VALUES
    (item_id, 'https://picsum.photos/seed/quickmass-a/600/400', 1),
    (item_id, 'https://picsum.photos/seed/quickmass-b/600/400', 2);


  -- ════════════════════════════════════════════════════════════════════════════
  -- 8. Quitanda do Sidrão
  -- ════════════════════════════════════════════════════════════════════════════
  INSERT INTO empreendimento (
    nome, descricao, id_situacao,
    email, email_visivel,
    telefone1, telefone1_visivel, telefone2, telefone2_visivel, telefone3, telefone3_visivel,
    whatsapp1, whatsapp1_visivel, whatsapp2, whatsapp2_visivel, whatsapp3, whatsapp3_visivel,
    cpf, cpf_visivel, cnpj, cnpj_visivel,
    nome_fantasia, nome_fantasia_visivel,
    razao_social, razao_social_visivel,
    site, site_visivel, facebook, facebook_visivel, instagram, instagram_visivel,
    id_categoria, foto_url, motivo_situacao
  ) VALUES (
    'Quitanda do Sidrão',
    'Frutas e legumes frescos no Centro de Viamão. Produção própria e de pequenos agricultores da região.',
    2,
    'sidrao@tramaviamao.local', false,
    '', false, '', false, '', false,
    '51991800808', true, '', false, '', false,
    '', false, '', false,
    '', false,
    '', false,
    '', false, '', false, '', false,
    cat_informal, 'https://picsum.photos/seed/sidrao-emp/400/400', ''
  ) RETURNING id INTO emp_id;

  INSERT INTO foto_empreendimento (id_empreendimento, url_imagem, seq)
  VALUES (emp_id, 'https://picsum.photos/seed/sidrao-capa/800/400', 1);

  INSERT INTO endereco (id_empreendimento, rua, numero, complemento, bairro, cidade, uf, cep, latitude, longitude, coordenadas_visivel, seq, visivel)
  VALUES (emp_id, 'Av. Plínio Brasil Milano', '890', '', 'Centro', 'Viamão', 'RS', '00000-000', -30.0825, -51.0205, true, 1, true);

  INSERT INTO item (id_empreendimento, nome, descricao, preco_atual, preco_atual_visivel, unidade, id_situacao, id_natureza, id_tipo)
  VALUES (emp_id, 'Melancia Sem Semente', 'Melancia doce sem semente, colhida e entregue no mesmo dia.', 25.00, true, 'unidade (4–5 kg)', 2, nat_produto, tip_alimento)
  RETURNING id INTO item_id;
  INSERT INTO item_tipo_de_item (id_item, id_tipo_de_item) VALUES (item_id, tip_alimento);
  INSERT INTO foto_item (id_item, url_imagem, seq) VALUES
    (item_id, 'https://picsum.photos/seed/melancia-a/600/400', 1),
    (item_id, 'https://picsum.photos/seed/melancia-b/600/400', 2);

  INSERT INTO item (id_empreendimento, nome, descricao, preco_atual, preco_atual_visivel, unidade, id_situacao, id_natureza, id_tipo)
  VALUES (emp_id, 'Abóbora Moranga', 'Abóbora moranga para sopas, ensopados e doces. Sabor intenso.', 12.00, true, 'kg', 2, nat_produto, tip_alimento)
  RETURNING id INTO item_id;
  INSERT INTO item_tipo_de_item (id_item, id_tipo_de_item) VALUES (item_id, tip_alimento);
  INSERT INTO foto_item (id_item, url_imagem, seq) VALUES
    (item_id, 'https://picsum.photos/seed/abobora-a/600/400', 1),
    (item_id, 'https://picsum.photos/seed/abobora-b/600/400', 2);

  INSERT INTO item (id_empreendimento, nome, descricao, preco_atual, preco_atual_visivel, unidade, id_situacao, id_natureza, id_tipo)
  VALUES (emp_id, 'Batata Doce Roxa', 'Batata doce roxa rica em antioxidante. Produção local, sem agrotóxico.', 7.00, true, 'kg', 2, nat_produto, tip_alimento)
  RETURNING id INTO item_id;
  INSERT INTO item_tipo_de_item (id_item, id_tipo_de_item) VALUES (item_id, tip_alimento);
  INSERT INTO foto_item (id_item, url_imagem, seq) VALUES
    (item_id, 'https://picsum.photos/seed/batata-a/600/400', 1),
    (item_id, 'https://picsum.photos/seed/batata-b/600/400', 2);


  -- ════════════════════════════════════════════════════════════════════════════
  -- 9. TechViamão
  -- ════════════════════════════════════════════════════════════════════════════
  INSERT INTO empreendimento (
    nome, descricao, id_situacao,
    email, email_visivel,
    telefone1, telefone1_visivel, telefone2, telefone2_visivel, telefone3, telefone3_visivel,
    whatsapp1, whatsapp1_visivel, whatsapp2, whatsapp2_visivel, whatsapp3, whatsapp3_visivel,
    cpf, cpf_visivel, cnpj, cnpj_visivel,
    nome_fantasia, nome_fantasia_visivel,
    razao_social, razao_social_visivel,
    site, site_visivel, facebook, facebook_visivel, instagram, instagram_visivel,
    id_categoria, foto_url, motivo_situacao
  ) VALUES (
    'TechViamão',
    'Manutenção de notebooks, formatação e suporte técnico remoto. Centro de Viamão.',
    2,
    'tech@tramaviamao.local', true,
    '51990900909', true, '', false, '', false,
    '51990900909', true, '', false, '', false,
    '', false, '', false,
    '', false,
    '', false,
    '', false, '', false, '@techviamao', true,
    cat_pf, 'https://picsum.photos/seed/tech-emp/400/400', ''
  ) RETURNING id INTO emp_id;

  INSERT INTO foto_empreendimento (id_empreendimento, url_imagem, seq)
  VALUES (emp_id, 'https://picsum.photos/seed/tech-capa/800/400', 1);

  INSERT INTO endereco (id_empreendimento, rua, numero, complemento, bairro, cidade, uf, cep, latitude, longitude, coordenadas_visivel, seq, visivel)
  VALUES (emp_id, 'Rua Cel. Bordini', '55', '', 'Centro', 'Viamão', 'RS', '00000-000', -30.0810, -51.0225, true, 1, true);

  INSERT INTO item (id_empreendimento, nome, descricao, preco_atual, preco_atual_visivel, unidade, id_situacao, id_natureza, id_tipo)
  VALUES (emp_id, 'Manutenção de Notebook', 'Diagnóstico, limpeza interna, troca de pasta térmica e correção de hardware.', 150.00, true, 'serviço', 2, nat_servico, tip_avulso)
  RETURNING id INTO item_id;
  INSERT INTO item_tipo_de_item (id_item, id_tipo_de_item) VALUES (item_id, tip_avulso);
  INSERT INTO foto_item (id_item, url_imagem, seq) VALUES
    (item_id, 'https://picsum.photos/seed/notebook-a/600/400', 1),
    (item_id, 'https://picsum.photos/seed/notebook-b/600/400', 2);

  INSERT INTO item (id_empreendimento, nome, descricao, preco_atual, preco_atual_visivel, unidade, id_situacao, id_natureza, id_tipo)
  VALUES (emp_id, 'Formatação de PC ou Notebook', 'Windows 10/11, drivers e programas básicos. Backup incluso.', 120.00, true, 'serviço', 2, nat_servico, tip_avulso)
  RETURNING id INTO item_id;
  INSERT INTO item_tipo_de_item (id_item, id_tipo_de_item) VALUES (item_id, tip_avulso);
  INSERT INTO foto_item (id_item, url_imagem, seq) VALUES
    (item_id, 'https://picsum.photos/seed/format-a/600/400', 1),
    (item_id, 'https://picsum.photos/seed/format-b/600/400', 2);

  INSERT INTO item (id_empreendimento, nome, descricao, preco_atual, preco_atual_visivel, unidade, id_situacao, id_natureza, id_tipo)
  VALUES (emp_id, 'Suporte Técnico Remoto', 'Acesso remoto para resolver travamentos, vírus e lentidão. Sem deslocamento.', 60.00, true, 'sessão', 2, nat_servico, tip_avulso)
  RETURNING id INTO item_id;
  INSERT INTO item_tipo_de_item (id_item, id_tipo_de_item) VALUES (item_id, tip_avulso);
  INSERT INTO foto_item (id_item, url_imagem, seq) VALUES
    (item_id, 'https://picsum.photos/seed/remoto-a/600/400', 1),
    (item_id, 'https://picsum.photos/seed/remoto-b/600/400', 2);


  -- ════════════════════════════════════════════════════════════════════════════
  -- 10. Mel da Serra
  -- ════════════════════════════════════════════════════════════════════════════
  INSERT INTO empreendimento (
    nome, descricao, id_situacao,
    email, email_visivel,
    telefone1, telefone1_visivel, telefone2, telefone2_visivel, telefone3, telefone3_visivel,
    whatsapp1, whatsapp1_visivel, whatsapp2, whatsapp2_visivel, whatsapp3, whatsapp3_visivel,
    cpf, cpf_visivel, cnpj, cnpj_visivel,
    nome_fantasia, nome_fantasia_visivel,
    razao_social, razao_social_visivel,
    site, site_visivel, facebook, facebook_visivel, instagram, instagram_visivel,
    id_categoria, foto_url, motivo_situacao
  ) VALUES (
    'Mel da Serra',
    'Apiário familiar no Espigão. Mel puro, própolis e cera produzidos sem intermediários.',
    2,
    'mel@tramaviamao.local', false,
    '', false, '', false, '', false,
    '51989001010', true, '', false, '', false,
    '', false, '', false,
    '', false,
    '', false,
    '', false, '', false, '', false,
    cat_informal, 'https://picsum.photos/seed/mel-emp/400/400', ''
  ) RETURNING id INTO emp_id;

  INSERT INTO foto_empreendimento (id_empreendimento, url_imagem, seq)
  VALUES (emp_id, 'https://picsum.photos/seed/mel-capa/800/400', 1);

  INSERT INTO endereco (id_empreendimento, rua, numero, complemento, bairro, cidade, uf, cep, latitude, longitude, coordenadas_visivel, seq, visivel)
  VALUES (emp_id, 'Estrada do Espigão', '890', '', 'Espigão', 'Viamão', 'RS', '00000-000', -30.1055, -50.9950, true, 1, true);

  INSERT INTO item (id_empreendimento, nome, descricao, preco_atual, preco_atual_visivel, unidade, id_situacao, id_natureza, id_tipo)
  VALUES (emp_id, 'Mel Silvestre 500 g', 'Mel puro de flores silvestres, sem aquecimento ou mistura. Cor âmbar.', 35.00, true, 'pote 500 g', 2, nat_produto, tip_alimento)
  RETURNING id INTO item_id;
  INSERT INTO item_tipo_de_item (id_item, id_tipo_de_item) VALUES (item_id, tip_alimento);
  INSERT INTO foto_item (id_item, url_imagem, seq) VALUES
    (item_id, 'https://picsum.photos/seed/mel-a/600/400', 1),
    (item_id, 'https://picsum.photos/seed/mel-b/600/400', 2);

  INSERT INTO item (id_empreendimento, nome, descricao, preco_atual, preco_atual_visivel, unidade, id_situacao, id_natureza, id_tipo)
  VALUES (emp_id, 'Própolis Líquido 30 ml', 'Extrato de própolis com alto poder antibacteriano.', 28.00, true, 'frasco 30 ml', 2, nat_produto, tip_alimento)
  RETURNING id INTO item_id;
  INSERT INTO item_tipo_de_item (id_item, id_tipo_de_item) VALUES (item_id, tip_alimento);
  INSERT INTO foto_item (id_item, url_imagem, seq) VALUES
    (item_id, 'https://picsum.photos/seed/propolis-a/600/400', 1),
    (item_id, 'https://picsum.photos/seed/propolis-b/600/400', 2);

  INSERT INTO item (id_empreendimento, nome, descricao, preco_atual, preco_atual_visivel, unidade, id_situacao, id_natureza, id_tipo)
  VALUES (emp_id, 'Cera de Abelha em Palheta', 'Cera pura em palheta. Usada em cosméticos, velas e madeira.', 20.00, true, 'palheta 100 g', 2, nat_produto, tip_alimento)
  RETURNING id INTO item_id;
  INSERT INTO item_tipo_de_item (id_item, id_tipo_de_item) VALUES (item_id, tip_alimento);
  INSERT INTO foto_item (id_item, url_imagem, seq) VALUES
    (item_id, 'https://picsum.photos/seed/cera-a/600/400', 1),
    (item_id, 'https://picsum.photos/seed/cera-b/600/400', 2);


  RAISE NOTICE 'Seed concluido: 10 empreendimentos, 30 itens, 60 fotos de item.';
END $$;
