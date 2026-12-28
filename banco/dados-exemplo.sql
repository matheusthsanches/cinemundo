-- Dados de demonstração. Salas, sessões, preços e classificações são fictícios.
-- Os filmes são curtas abertos da Blender Foundation (Creative Commons Attribution).

INSERT INTO genero (nome) VALUES ('Fantasia'), ('Animação'), ('Ficção científica')
ON CONFLICT DO NOTHING;

INSERT INTO filme (titulo, sinopse, duracao_minutos, classificacao, capa, trailer, genero_id) VALUES
  ('Sintel',
   'Uma jovem guerreira atravessa terras geladas e perigosas à procura do pequeno dragão que ela criou.',
   15, '12 anos', 'imagens/sintel.svg', 'https://www.youtube-nocookie.com/embed/eRsGyueVLvQ',
   (SELECT id FROM genero WHERE nome = 'Fantasia')),
  ('Big Buck Bunny',
   'Um coelho enorme e pacato perde a paciência com três roedores e prepara o troco.',
   10, 'Livre', 'imagens/big-buck-bunny.svg', 'https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ',
   (SELECT id FROM genero WHERE nome = 'Animação')),
  ('Tears of Steel',
   'Em Amsterdã, um grupo de guerreiros e cientistas tenta refazer o passado para salvar o mundo dos robôs.',
   12, '12 anos', 'imagens/tears-of-steel.svg', 'https://www.youtube-nocookie.com/embed/R6MlUcmOul8',
   (SELECT id FROM genero WHERE nome = 'Ficção científica'))
ON CONFLICT DO NOTHING;

INSERT INTO sala (nome_sala, capacidade, tipo_projecao, tipo_sala, acessibilidade) VALUES
  ('Sala 1', 40, '2D', 'Tradicional', TRUE),
  ('Sala 2', 24, '3D', 'VIP', TRUE)
ON CONFLICT DO NOTHING;

INSERT INTO assento (numero, tipo_assento, sala_id)
SELECT n, CASE WHEN n <= 2 THEN 'Acessível' ELSE 'Comum' END, s.id
FROM sala s CROSS JOIN LATERAL generate_series(1, s.capacidade) AS n
WHERE s.nome_sala IN ('Sala 1', 'Sala 2')
ON CONFLICT DO NOTHING;

INSERT INTO formapagamento (descricao, valor_acrescimo) VALUES
  ('Pix', 0), ('Cartão de débito', 0), ('Cartão de crédito', 2.50)
ON CONFLICT DO NOTHING;
