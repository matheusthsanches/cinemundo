// Sobe a aplicação com um banco novo e vazio para cada arquivo de teste.
const { conectar, prepararBanco } = require("../api/db");
const { criarApp } = require("../api/app");

async function subirApp(opcoes = {}) {
  let db;
  let limpar = async () => {};
  const url = process.env.TEST_DATABASE_URL;
  if (url) {
    // Cada execução usa um schema próprio, apagado no final. Nada mais é tocado.
    const schema = `teste_${process.pid}_${Date.now()}`;
    const admin = await conectar(url);
    await admin.consultar(`CREATE SCHEMA ${schema}`);
    const urlDoSchema = new URL(url);
    urlDoSchema.searchParams.set("options", `-c search_path=${schema}`);
    db = await conectar(urlDoSchema.toString());
    limpar = async () => {
      await admin.consultar(`DROP SCHEMA ${schema} CASCADE`);
      await admin.fechar();
    };
  } else {
    db = await conectar();
  }
  await prepararBanco(db, { dadosExemplo: true });

  const app = criarApp(db, { enviosPorMinuto: 1000, ...opcoes });
  const servidor = await new Promise((pronto) => {
    const s = app.listen(0, () => pronto(s));
  });
  const base = `http://localhost:${servidor.address().port}`;

  async function pedir(metodo, caminho, corpo, cabecalhos = {}) {
    const resposta = await fetch(base + caminho, {
      method: metodo,
      headers: { "Content-Type": "application/json", ...cabecalhos },
      body: corpo === undefined ? undefined : typeof corpo === "string" ? corpo : JSON.stringify(corpo),
    });
    const texto = await resposta.text();
    let dados = texto;
    try { dados = JSON.parse(texto); } catch { /* resposta sem JSON */ }
    return { status: resposta.status, dados };
  }

  async function encerrar() {
    await new Promise((pronto) => servidor.close(pronto));
    await db.fechar();
    await limpar();
  }

  return { db, pedir, encerrar };
}

module.exports = { subirApp };
