const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const { subirApp } = require("./apoio");

const CHAVE = "chave-de-teste";
let app;
before(async () => { app = await subirApp({ adminKey: CHAVE, enviosPorMinuto: 3 }); });
after(() => app.encerrar());

test("com ADMIN_KEY, dados pessoais e alterações exigem a chave", async () => {
  const protegidas = [
    ["GET", "/cliente"], ["GET", "/cliente/1"], ["GET", "/acesso"], ["GET", "/pagamento"],
    ["GET", "/ingresso"], ["GET", "/contato"], ["GET", "/painel"],
    ["POST", "/filme"], ["PUT", "/filme/1"], ["DELETE", "/filme/1"],
  ];
  for (const [metodo, rota] of protegidas) {
    const corpo = metodo === "GET" ? undefined : {};
    assert.equal((await app.pedir(metodo, rota, corpo)).status, 401, `${metodo} ${rota}`);
    assert.equal((await app.pedir(metodo, rota, corpo, { "x-admin-key": "errada" })).status, 401);
  }
  assert.equal((await app.pedir("GET", "/cliente", undefined, { "x-admin-key": CHAVE })).status, 200);
  assert.equal((await app.pedir("POST", "/genero", { nome: "Novo" }, { "x-admin-key": CHAVE })).status, 201);
});

test("o que o site usa continua público", async () => {
  for (const rota of ["/", "/filme", "/genero", "/sala", "/assento", "/sessao", "/formapagamento", "/sessao/1/assentos"]) {
    assert.equal((await app.pedir("GET", rota)).status, 200, rota);
  }
});

test("arquivos do servidor não são servidos pelo site", async () => {
  for (const rota of ["/.env", "/package.json", "/api/index.js", "/..%2fpackage.json", "/%2e%2e/package.json"]) {
    assert.ok([400, 403, 404].includes((await app.pedir("GET", rota)).status), rota);
  }
});

test("envios em excesso são bloqueados", async () => {
  const corpo = { nome: "A", email: "a@example.com", mensagem: "Oi" };
  const status = [];
  for (let i = 0; i < 4; i++) status.push((await app.pedir("POST", "/contato", corpo)).status);
  assert.deepEqual(status, [201, 201, 201, 429]);
});

test("o servidor se recusa a ligar com banco externo e sem ADMIN_KEY", () => {
  const { ADMIN_KEY, ...ambiente } = process.env;
  const execucao = spawnSync(process.execPath, [path.join(__dirname, "..", "api", "index.js")], {
    env: { ...ambiente, ADMIN_KEY: "", DATABASE_URL: "postgresql://ninguem@localhost:1/nada" }, encoding: "utf8", timeout: 20000,
  });
  assert.equal(execucao.status, 1);
  assert.match(execucao.stderr, /Defina ADMIN_KEY/);
});
