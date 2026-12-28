// Ponto de entrada: lê a configuração, prepara o banco e coloca o servidor no ar.
const fs = require("node:fs");
const { conectar, prepararBanco } = require("./db");
const { criarApp } = require("./app");

const UM_DIA = 24 * 60 * 60 * 1000;

async function iniciar() {
  if (fs.existsSync(".env")) process.loadEnvFile(".env");
  const { DATABASE_URL, ADMIN_KEY, DADOS_EXEMPLO, PROXIES } = process.env;
  const porta = process.env.PORT || 3000;

  if (DATABASE_URL && !ADMIN_KEY) {
    throw new Error("Defina ADMIN_KEY: com DATABASE_URL, as rotas administrativas não podem ficar abertas.");
  }

  const db = await conectar(DATABASE_URL);
  const dadosExemplo = DADOS_EXEMPLO !== "nao";
  await prepararBanco(db, { dadosExemplo });
  if (dadosExemplo) {
    setInterval(() => {
      db.executarArquivo("programacao-exemplo.sql").catch((erro) => console.error("Programação:", erro.message));
    }, UM_DIA).unref();
  }

  const app = criarApp(db, { adminKey: ADMIN_KEY, proxies: Number(PROXIES) || 0 });
  const servidor = app.listen(porta, (erro) => {
    if (erro) return falhar(erro);
    console.log(`Banco: ${db.nome}`);
    console.log(`CineMundo no ar em http://localhost:${porta}`);
  });

  const encerrar = () => servidor.close(() => db.fechar().finally(() => process.exit(0)));
  process.on("SIGINT", encerrar);
  process.on("SIGTERM", encerrar);
}

function falhar(erro) {
  const mensagem = erro.code === "EADDRINUSE"
    ? "A porta já está em uso. Escolha outra com a variável PORT."
    : erro.message || erro.code;
  console.error(`Não foi possível iniciar: ${mensagem}`);
  process.exit(1);
}

iniciar().catch(falhar);
