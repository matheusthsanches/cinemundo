const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { subirApp } = require("./apoio");

let app;
before(async () => { app = await subirApp(); });
after(() => app.encerrar());

const dataLonge = "2099-01-10"; // longe das sessões de exemplo

// Um exemplo válido e uma alteração para cada cadastro.
const exemplos = {
  genero: [{ nome: "Drama" }, { nome: "Comédia" }],
  filme: [{ titulo: "Teste", duracao_minutos: 90, genero_id: 1 }, { titulo: "Teste 2", sinopse: "Nova" }],
  sala: [
    { nome_sala: "Sala T", capacidade: 10, tipo_projecao: "2D", tipo_sala: "Comum", acessibilidade: false },
    { nome_sala: "Sala U", capacidade: 12, tipo_projecao: "3D", tipo_sala: "VIP", acessibilidade: true },
  ],
  assento: [{ numero: 99, sala_id: 1 }, { numero: 98, sala_id: 1, status: false, tipo_assento: "Comum" }],
  sessao: [
    { data: dataLonge, horario_inicial: "10:00", horario_final: "11:00", lingua_origem: "Português", preco: "15.50", filme_id: 1, sala_id: 1 },
    { data: dataLonge, horario_inicial: "10:30", horario_final: "11:30", lingua_origem: "Inglês", preco: 20, filme_id: 2, sala_id: 1 },
  ],
  cliente: [{ nome: "Ana Fictícia", email: "ana@example.com" }, { nome: "Ana F.", email: "ana2@example.com", telefone: "0000" }],
};

for (const [nome, [inicial, alterado]] of Object.entries(exemplos)) {
  test(`${nome}: cria, lista, busca, atualiza e exclui`, async () => {
    const criado = await app.pedir("POST", `/${nome}`, inicial);
    assert.equal(criado.status, 201);
    const { id } = criado.dados;

    const buscado = await app.pedir("GET", `/${nome}/${id}`);
    assert.equal(buscado.status, 200);
    assert.deepEqual(buscado.dados, criado.dados);
    const lista = await app.pedir("GET", `/${nome}`);
    assert.ok(lista.dados.some((item) => item.id === id));

    const atualizado = await app.pedir("PUT", `/${nome}/${id}`, alterado);
    assert.equal(atualizado.status, 200);
    const depois = (await app.pedir("GET", `/${nome}/${id}`)).dados;
    for (const [campo, valor] of Object.entries(alterado)) {
      const esperado = campo.startsWith("horario") ? `${valor}:00` : campo === "preco" ? "20.00" : valor;
      assert.equal(depois[campo], esperado, campo);
    }

    assert.equal((await app.pedir("DELETE", `/${nome}/${id}`)).status, 204);
    assert.equal((await app.pedir("GET", `/${nome}/${id}`)).status, 404);
  });
}

test("forma de pagamento e pagamento: cria e consulta; pagamento também atualiza", async () => {
  // Endereço original do projeto, com P maiúsculo.
  const forma = await app.pedir("POST", "/formaPagamento", { descricao: "Vale", valor_acrescimo: 1.5 });
  assert.equal(forma.status, 201);
  assert.equal(forma.dados.valor_acrescimo, "1.50");

  const corpo = { data_hora: "2026-01-31T20:00:00-03:00", valor_pago: "30.10", formapagamento_id: forma.dados.id };
  const pagamento = await app.pedir("POST", "/pagamento", corpo);
  assert.equal(pagamento.status, 201);
  assert.equal(pagamento.dados.data_hora, "2026-01-31T23:00:00.000Z");
  const novo = await app.pedir("PUT", `/pagamento/${pagamento.dados.id}`, { ...corpo, valor_pago: 40 });
  assert.equal(novo.dados.valor_pago, "40.00");
  assert.equal((await app.pedir("DELETE", `/pagamento/${pagamento.dados.id}`)).status, 404);
});

test("acesso: guarda a senha com hash e nunca a devolve", async () => {
  const cliente = await app.pedir("POST", "/cliente", { nome: "Bia Fictícia", email: "bia@example.com" });
  const criado = await app.pedir("POST", "/acesso", { cliente_id: cliente.dados.id, senha: "segredo-de-teste" });
  assert.equal(criado.status, 201);
  assert.deepEqual(Object.keys(criado.dados), ["id", "cliente_id"]);
  assert.deepEqual(Object.keys((await app.pedir("GET", "/acesso")).dados[0]), ["id", "cliente_id"]);
  const [linha] = await app.db.consultar("SELECT senha_hash FROM acesso WHERE id = $1", [criado.dados.id]);
  assert.match(linha.senha_hash, /^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
});

test("dados inválidos recebem 400 e dizem qual campo está errado", async () => {
  const sala = exemplos.sala[0];
  const sessao = exemplos.sessao[0];
  const casos = [
    ["/genero", {}, "nome"],
    ["/genero", { nome: "   " }, "nome"],
    ["/sala", { ...sala, nome_sala: "x".repeat(16) }, "nome_sala"],
    ["/sala", { ...sala, capacidade: 0 }, "capacidade"],
    ["/sala", { ...sala, capacidade: 3000000000 }, "capacidade"],
    ["/sala", { ...sala, acessibilidade: "sim" }, "acessibilidade"],
    ["/sessao", { ...sessao, data: "2026-02-30" }, "data"],
    ["/sessao", { ...sessao, horario_inicial: "25:00" }, "horario_inicial"],
    ["/sessao", { ...sessao, preco: -1 }, "preco"],
    ["/sessao", { ...sessao, preco: "1.999" }, "preco"],
    ["/cliente", { nome: "A", email: "sem-arroba" }, "email"],
    ["/pagamento", { data_hora: "ontem", valor_pago: 1, formapagamento_id: 1 }, "data_hora"],
    ["/pagamento", { data_hora: "2026-01-01T10:00:00+99:00", valor_pago: 1, formapagamento_id: 1 }, "data_hora"],
  ];
  for (const [rota, corpo, campo] of casos) {
    const { status, dados } = await app.pedir("POST", rota, corpo);
    assert.equal(status, 400, `${rota} ${campo}`);
    assert.ok(dados.detalhes[campo], `${rota} deveria apontar ${campo}`);
  }
});

test("JSON quebrado, corpo ausente e id inválido recebem 400", async () => {
  assert.equal((await app.pedir("POST", "/genero", "{quebrado")).status, 400);
  assert.equal((await app.pedir("POST", "/genero")).status, 400);
  assert.equal((await app.pedir("POST", "/genero", [])).status, 400);
  for (const id of ["abc", "0", "-1", "1.5", "99999999999", "1%20OR%201=1"]) {
    assert.equal((await app.pedir("GET", `/filme/${id}`)).status, 400, id);
  }
});

test("registro ou rota inexistente recebe 404, inclusive ao atualizar e excluir", async () => {
  assert.equal((await app.pedir("GET", "/filme/999999")).status, 404);
  assert.equal((await app.pedir("PUT", "/genero/999999", { nome: "Novo" })).status, 404);
  assert.equal((await app.pedir("DELETE", "/genero/999999")).status, 404);
  assert.equal((await app.pedir("GET", "/nao-existe")).status, 404);
});

test("repetição e vínculo com outro registro recebem 409", async () => {
  assert.equal((await app.pedir("POST", "/genero", { nome: "Fantasia" })).status, 409);
  assert.equal((await app.pedir("DELETE", "/genero/1")).status, 409);
  assert.equal((await app.pedir("POST", "/filme", { titulo: "Sem gênero", genero_id: 999999 })).status, 409);
});

test("sessão não pode terminar antes de começar nem ocupar sala em uso", async () => {
  const base = { ...exemplos.sessao[0], data: "2099-02-10" };
  assert.equal((await app.pedir("POST", "/sessao", { ...base, horario_final: "09:00" })).status, 400);
  assert.equal((await app.pedir("POST", "/sessao", base)).status, 201);
  assert.equal((await app.pedir("POST", "/sessao", { ...base, horario_inicial: "10:59", horario_final: "12:00" })).status, 409);
  assert.equal((await app.pedir("POST", "/sessao", { ...base, horario_inicial: "11:00", horario_final: "12:00" })).status, 201);
});

test("texto com aspas e SQL é guardado como texto comum", async () => {
  const nome = "x'); DROP TABLE filme; --";
  const criado = await app.pedir("POST", "/genero", { nome });
  assert.equal(criado.dados.nome, nome);
  assert.equal((await app.pedir("GET", "/filme")).status, 200);
});
