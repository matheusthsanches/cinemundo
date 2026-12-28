-- Garante sessões fictícias de hoje até os próximos 6 dias.
-- Roda ao ligar o servidor e uma vez por dia, para a demonstração nunca ficar vencida.
INSERT INTO sessao
  (data, horario_inicial, horario_final, lingua_origem, lingua_legenda, lingua_dublagem, preco, filme_id, sala_id)
SELECT (now() AT TIME ZONE 'America/Sao_Paulo')::date + dia,
       h.inicio, h.inicio + make_interval(mins => f.duracao_minutos),
       h.lingua, h.legenda, NULL, h.preco, f.id, s.id
FROM generate_series(0, 6) AS dia
CROSS JOIN (VALUES
  ('Sintel',         'Sala 1', TIME '14:00', 20.00, 'Inglês', 'Português'),
  ('Sintel',         'Sala 2', TIME '20:00', 32.00, 'Inglês', 'Português'),
  ('Big Buck Bunny', 'Sala 1', TIME '16:00', 18.00, 'Sem diálogos', NULL),
  ('Big Buck Bunny', 'Sala 2', TIME '18:00', 28.00, 'Sem diálogos', NULL),
  ('Tears of Steel', 'Sala 1', TIME '19:00', 20.00, 'Inglês', 'Português'),
  ('Tears of Steel', 'Sala 2', TIME '22:00', 32.00, 'Inglês', 'Português')
) AS h(filme, sala, inicio, preco, lingua, legenda)
JOIN filme f ON f.titulo = h.filme
JOIN sala s ON s.nome_sala = h.sala
ON CONFLICT DO NOTHING;
