const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { subirApp } = require("./apoio");

let app;
let sessao; // Sala 1, R$ 20,00, longe no futuro
let lugares;

before(async () => {
  app = await subirApp();
  sessao = (await app.pedir("POST", "/sessao", {
    data: "2099-01-10", horario_inicial: "10:00", horario_final: "11:00",
    lingua_origem: "Português", preco: "20.10", filme_id: 1, sala_id: 1,
  })).dados;
  lugares = (await app.pedir("GET", `/sessao/${sessao.id}/assentos`)).dados;
});
after(() => app.encerrar());

const compra = (assentos, extra = {}) => ({
  sessao_id: sessao.id, assentos, formapagamento_id: 1,
  nome: "Caio Fictício", email: "caio@example.com", ...extra,
});
const contar = async (tabela) =>
  (await app.db.consultar(`SELECT count(*)::int AS total FROM ${tabela}`))[0].total;

test("os dados de exemplo trazem filmes com sessões futuras", async () => {
  const filmes = (await app.pedir("GET", "/filme")).dados;
  assert.equal(filmes.length, 3);
  for (const filme of filmes) {
    const sessoes = (await app.pedir("GET", `/filme/${filme.id}/sessoes`)).dados;
    assert.ok(sessoes.length >= 12, filme.titulo); // 2 por dia nos 6 dias seguintes
  }
});

test("compra soma preço e acréscimo com exatidão e ocupa os lugares", async () => {
  const formas = (await app.pedir("GET", "/formapagamento")).dados;
  const credito = formas.find((forma) => forma.descricao === "Cartão de crédito");
  const { status, dados } = await app.pedir("POST", "/compra",
    compra([lugares[4].id, lugares[2].id, lugares[3].id], { formapagamento_id: credito.id }));
  assert.equal(status, 201);
  assert.equal(dados.valor_pago, "62.80"); // 3 x 20,10 + 2,50
  assert.deepEqual(dados.assentos, [3, 4, 5]);
  assert.equal(dados.ingressos.length, 3);

  const mapa = (await app.pedir("GET", `/sessao/${sessao.id}/assentos`)).dados;
  assert.deepEqual(mapa.filter((lugar) => !lugar.livre).map((lugar) => lugar.numero), [3, 4, 5]);
});

test("lugar já vendido recusa a compra inteira e não deixa pagamento solto", async () => {
  const antes = [await contar("pagamento"), await contar("ingresso"), await contar("cliente")];
  const { status } = await app.pedir("POST", "/compra",
    compra([lugares[2].id, lugares[10].id], { email: "outra@example.com" }));
  assert.equal(status, 409);
  assert.deepEqual([await contar("pagamento"), await contar("ingresso"), await contar("cliente")], antes);
});

test("dez compras simultâneas do mesmo lugar: só uma passa", async () => {
  const respostas = await Promise.all(Array.from({ length: 10 }, (_, i) =>
    app.pedir("POST", "/compra", compra([lugares[20].id], { email: `pessoa${i}@example.com` }))));
  const status = respostas.map((resposta) => resposta.status).sort();
  assert.deepEqual(status, [201, ...Array(9).fill(409)]);
});

test("mesmo e-mail reaproveita o cliente", async () => {
  await app.pedir("POST", "/compra", compra([lugares[12].id], { email: "rep@example.com" }));
  const antes = await contar("cliente");
  const { status } = await app.pedir("POST", "/compra", compra([lugares[13].id], { email: "REP@example.com" }));
  assert.equal(status, 201);
  assert.equal(await contar("cliente"), antes);
});

test("compras inválidas são recusadas", async () => {
  const [outraSala] = await app.db.consultar("SELECT id FROM assento WHERE sala_id = 2 LIMIT 1");
  const manutencao = lugares[30];
  await app.pedir("PUT", `/assento/${manutencao.id}`, { numero: manutencao.numero, sala_id: 1, status: false });
  const [passada] = await app.db.consultar(
    `INSERT INTO sessao (data, horario_inicial, horario_final, lingua_origem, preco, filme_id, sala_id)
     VALUES ('2020-01-01', '10:00', '11:00', 'Português', 10, 1, 1) RETURNING id`);
  const livre = lugares[15].id;
  const casos = [
    [400, compra([])],
    [400, compra([livre, livre])],
    [400, compra(lugares.slice(5, 12).map((lugar) => lugar.id))],
    [400, compra([outraSala.id])],
    [400, compra([manutencao.id])],
    [400, compra([livre], { formapagamento_id: 999999 })],
    [400, compra([livre], { email: "invalido" })],
    [404, compra([livre], { sessao_id: 999999 })],
    [409, compra([livre], { sessao_id: passada.id })],
  ];
  for (const [esperado, corpo] of casos) {
    const { status, dados } = await app.pedir("POST", "/compra", corpo);
    assert.equal(status, esperado, JSON.stringify(corpo));
    assert.ok(dados.erro);
  }
});

test("ingresso: cadastro completo, e o lugar precisa ser da sala da sessão", async () => {
  const cliente = (await app.pedir("POST", "/cliente", { nome: "Davi Fictício", email: "davi@example.com" })).dados;
  const corpo = { cliente_id: cliente.id, sessao_id: sessao.id, assento_id: lugares[25].id };
  const criado = await app.pedir("POST", "/ingresso", corpo);
  assert.equal(criado.status, 201);
  assert.equal((await app.pedir("POST", "/ingresso", corpo)).status, 409);
  const [outraSala] = await app.db.consultar("SELECT id FROM assento WHERE sala_id = 2 LIMIT 1");
  assert.equal((await app.pedir("POST", "/ingresso", { ...corpo, assento_id: outraSala.id })).status, 400);

  const rota = `/ingresso/${criado.dados.id}`;
  assert.equal((await app.pedir("PUT", rota, { ...corpo, assento_id: lugares[26].id })).dados.assento_id, lugares[26].id);
  // Com ingresso vendido, a sessão não pode mudar de sala.
  const mudanca = await app.pedir("PUT", `/sessao/${sessao.id}`, { ...sessao, sala_id: 2 });
  assert.equal(mudanca.status, 409);
  assert.equal((await app.pedir("DELETE", rota)).status, 204);
  assert.equal((await app.pedir("GET", rota)).status, 404);
});

test("contato grava a mensagem e valida os campos", async () => {
  const corpo = { nome: "Eva Fictícia", email: "eva@example.com", mensagem: "Olá" };
  assert.equal((await app.pedir("POST", "/contato", corpo)).status, 201);
  assert.equal((await app.pedir("POST", "/contato", { ...corpo, mensagem: "" })).status, 400);
  const { dados } = await app.pedir("GET", "/contato");
  assert.equal(dados.length, 1);
  assert.equal(dados[0].mensagem, "Olá");
});

test("preparar o banco de novo não duplica nada", async () => {
  const { prepararBanco } = require("../api/db");
  const tabelas = ["filme", "sala", "assento", "sessao", "formapagamento"];
  const antes = await Promise.all(tabelas.map(contar));
  await prepararBanco(app.db, { dadosExemplo: true });
  assert.deepEqual(await Promise.all(tabelas.map(contar)), antes);
});

test("toda página avisa quando não consegue carregar o próprio script", async () => {
  for (const pagina of ["/", "/detalhes.html", "/contato.html", "/painel.html"]) {
    const { dados } = await app.pedir("GET", pagina);
    const aviso = dados.indexOf('<script src="js/aviso.js"></script>');
    const modulo = dados.search(/<script type="module" src="[^"]+" onerror="mostrarAviso\(\)">/);
    assert.ok(aviso > 0 && modulo > aviso, pagina);
  }
  assert.equal((await app.pedir("GET", "/js/aviso.js")).status, 200);
});

test("painel junta as compras por pagamento e confere com o banco", async () => {
  const outro = await subirApp(); // banco novo, para os totais serem previsíveis
  try {
    assert.deepEqual((await outro.pedir("GET", "/painel")).dados, {
      resumo: { compras: 0, ingressos: 0, total_vendido: "0.00", mensagens: 0 }, compras: [], mensagens: [],
    });
    const nova = (await outro.pedir("POST", "/sessao", {
      data: "2099-01-10", horario_inicial: "10:00", horario_final: "11:00",
      lingua_origem: "Português", preco: "20.10", filme_id: 1, sala_id: 1,
    })).dados;
    const comprar = (assentos, nome) => outro.pedir("POST", "/compra", {
      sessao_id: nova.id, assentos, formapagamento_id: 1, nome, email: `${nome}@example.com`,
    });
    const mapa = (await outro.pedir("GET", `/sessao/${nova.id}/assentos`)).dados;
    await comprar([mapa[11].id, mapa[1].id], "Gil");
    await comprar([mapa[4].id], "Hugo");
    await outro.pedir("POST", "/contato", { nome: "Iara", email: "iara@example.com", mensagem: "Primeira" });
    await outro.pedir("POST", "/contato", { nome: "Iara", email: "iara@example.com", mensagem: "Segunda" });

    const { resumo, compras, mensagens } = (await outro.pedir("GET", "/painel")).dados;
    assert.deepEqual(resumo, { compras: 2, ingressos: 3, total_vendido: "60.30", mensagens: 2 });
    assert.deepEqual(compras.map((c) => [c.nome, c.filme, c.sala, c.assentos, c.valor_pago]), [
      ["Hugo", "Sintel", "Sala 1", [5], "20.10"],
      ["Gil", "Sintel", "Sala 1", [2, 12], "40.20"],
    ]);
    assert.deepEqual(mensagens.map((m) => m.mensagem), ["Segunda", "Primeira"]);
  } finally {
    await outro.encerrar();
  }
});
