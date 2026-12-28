// Dados do painel administrativo: resumo, últimas compras e últimas mensagens.
const express = require("express");

const MAXIMO_DE_LINHAS = 100;

function criarPainel(db, { exigirAdmin }) {
  const rotas = express.Router();

  rotas.get("/painel", exigirAdmin, async (request, response) => {
    const [resumo] = await db.consultar(
      `SELECT (SELECT count(DISTINCT pagamento_id)::int FROM ingresso) AS compras,
              (SELECT count(*)::int FROM ingresso WHERE pagamento_id IS NOT NULL) AS ingressos,
              (SELECT coalesce(sum(valor_pago), 0)::numeric(12,2) FROM pagamento p
               WHERE EXISTS (SELECT 1 FROM ingresso i WHERE i.pagamento_id = p.id)) AS total_vendido,
              (SELECT count(*)::int FROM contato) AS mensagens`
    );
    // Cada compra é um pagamento com um ou mais ingressos.
    const compras = await db.consultar(
      `SELECT p.id, p.data_hora, c.nome, c.email, f.titulo AS filme, s.data, s.horario_inicial AS horario,
              sa.nome_sala AS sala, array_agg(a.numero ORDER BY a.numero) AS assentos,
              fp.descricao AS forma_pagamento, p.valor_pago
       FROM pagamento p
       JOIN formapagamento fp ON fp.id = p.formapagamento_id
       JOIN ingresso i ON i.pagamento_id = p.id
       JOIN cliente c ON c.id = i.cliente_id
       JOIN assento a ON a.id = i.assento_id
       JOIN sessao s ON s.id = i.sessao_id
       JOIN filme f ON f.id = s.filme_id
       JOIN sala sa ON sa.id = s.sala_id
       GROUP BY p.id, c.id, f.id, s.id, sa.id, fp.id
       ORDER BY p.data_hora DESC, p.id DESC LIMIT $1`,
      [MAXIMO_DE_LINHAS]
    );
    const mensagens = await db.consultar(
      "SELECT id, data_hora, nome, email, mensagem FROM contato ORDER BY id DESC LIMIT $1",
      [MAXIMO_DE_LINHAS]
    );
    response.set("Cache-Control", "no-store"); // dados pessoais não ficam guardados no navegador
    response.json({ resumo, compras, mensagens });
  });

  return rotas;
}

module.exports = { criarPainel };
