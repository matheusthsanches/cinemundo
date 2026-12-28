// Rotas usadas pelo site: programação do filme, mapa de assentos, compra e contato.
const express = require("express");
const { ErroApi } = require("./erros");
const { validar, validarId } = require("./validacao");

const MAXIMO_POR_COMPRA = 6;
// Data e hora de agora no fuso do cinema, comparáveis com data + horario_inicial.
const AGORA = "(now() AT TIME ZONE 'America/Sao_Paulo')";

const CAMPOS_COMPRA = {
  sessao_id: { tipo: "inteiro", obrigatorio: true },
  assentos: { tipo: "listaDeInteiros", max: MAXIMO_POR_COMPRA, obrigatorio: true },
  formapagamento_id: { tipo: "inteiro", obrigatorio: true },
  nome: { tipo: "texto", max: 100, obrigatorio: true },
  email: { tipo: "email", max: 150, obrigatorio: true },
};

const CAMPOS_CONTATO = {
  nome: { tipo: "texto", max: 100, obrigatorio: true },
  email: { tipo: "email", max: 150, obrigatorio: true },
  mensagem: { tipo: "texto", max: 2000, obrigatorio: true },
};

// Tudo acontece em uma transação: ou grava cliente, pagamento e ingressos, ou não grava nada.
function comprar(db, compra) {
  return db.transacao(async (consultar) => {
    const [sessao] = await consultar(
      `SELECT s.id, s.sala_id, f.titulo, sa.nome_sala, s.data, s.horario_inicial,
              (s.data + s.horario_inicial) > ${AGORA} AS aberta
       FROM sessao s JOIN filme f ON f.id = s.filme_id JOIN sala sa ON sa.id = s.sala_id
       WHERE s.id = $1`,
      [compra.sessao_id]
    );
    if (!sessao) throw new ErroApi(404, "Sessão não encontrada.");
    if (!sessao.aberta) throw new ErroApi(409, "Essa sessão já começou.");

    const assentos = await consultar(
      "SELECT id, numero FROM assento WHERE id = ANY($1::int[]) AND sala_id = $2 AND status ORDER BY numero",
      [compra.assentos, sessao.sala_id]
    );
    if (assentos.length !== compra.assentos.length) {
      throw new ErroApi(400, "Um dos assentos não existe nessa sala ou está fora de uso.");
    }

    // O preço vem do banco, nunca do navegador.
    const [pagamento] = await consultar(
      `INSERT INTO pagamento (valor_pago, formapagamento_id)
       SELECT s.preco * $1::int + fp.valor_acrescimo, fp.id
       FROM sessao s, formapagamento fp WHERE s.id = $2 AND fp.id = $3
       RETURNING id, valor_pago`,
      [assentos.length, sessao.id, compra.formapagamento_id]
    );
    if (!pagamento) throw new ErroApi(400, "Forma de pagamento não encontrada.");

    // Quem já comprou com este e-mail continua sendo o mesmo cliente.
    const [cliente] = await consultar(
      `INSERT INTO cliente (nome, email) VALUES ($1, $2)
       ON CONFLICT (email) DO UPDATE SET email = EXCLUDED.email RETURNING id`,
      [compra.nome, compra.email]
    );

    const ingressos = await consultar(
      `INSERT INTO ingresso (cliente_id, sessao_id, assento_id, pagamento_id)
       SELECT $1, $2, a.id, $3 FROM assento a WHERE a.id = ANY($4::int[]) ORDER BY a.id
       ON CONFLICT (sessao_id, assento_id) DO NOTHING RETURNING id`,
      [cliente.id, sessao.id, pagamento.id, compra.assentos]
    );
    if (ingressos.length !== assentos.length) {
      throw new ErroApi(409, "Um dos assentos acabou de ser vendido. Escolha outro.");
    }

    return {
      ingressos: ingressos.map((ingresso) => ingresso.id),
      filme: sessao.titulo,
      sala: sessao.nome_sala,
      data: sessao.data,
      horario: sessao.horario_inicial,
      assentos: assentos.map((assento) => assento.numero),
      valor_pago: pagamento.valor_pago,
    };
  });
}

function criarBilheteria(db, { exigirAdmin, limitarEnvios }) {
  const rotas = express.Router();

  rotas.get("/filme/:id/sessoes", async (request, response) => {
    const id = validarId(request.params.id);
    const sessoes = await db.consultar(
      `SELECT s.id, s.data, s.horario_inicial, s.horario_final, s.lingua_origem, s.lingua_legenda,
              s.lingua_dublagem, s.preco, sa.nome_sala, sa.tipo_projecao, sa.tipo_sala
       FROM sessao s JOIN sala sa ON sa.id = s.sala_id
       WHERE s.filme_id = $1 AND (s.data + s.horario_inicial) > ${AGORA}
       ORDER BY s.data, s.horario_inicial`,
      [id]
    );
    response.json(sessoes);
  });

  rotas.get("/sessao/:id/assentos", async (request, response) => {
    const id = validarId(request.params.id);
    const assentos = await db.consultar(
      `SELECT a.id, a.numero, a.tipo_assento, (a.status AND i.id IS NULL) AS livre
       FROM sessao s
       JOIN assento a ON a.sala_id = s.sala_id
       LEFT JOIN ingresso i ON i.assento_id = a.id AND i.sessao_id = s.id
       WHERE s.id = $1 ORDER BY a.numero`,
      [id]
    );
    response.json(assentos);
  });

  rotas.post("/compra", limitarEnvios, async (request, response) => {
    response.status(201).json(await comprar(db, validar(request.body, CAMPOS_COMPRA)));
  });

  rotas.post("/contato", limitarEnvios, async (request, response) => {
    const { nome, email, mensagem } = validar(request.body, CAMPOS_CONTATO);
    await db.consultar("INSERT INTO contato (nome, email, mensagem) VALUES ($1, $2, $3)", [nome, email, mensagem]);
    response.status(201).json({ mensagem: "Mensagem recebida." });
  });

  rotas.get("/contato", exigirAdmin, async (request, response) => {
    response.json(await db.consultar("SELECT id, nome, email, mensagem, data_hora FROM contato ORDER BY id"));
  });

  return rotas;
}

module.exports = { criarBilheteria };
