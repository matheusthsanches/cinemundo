// Conexão com o banco. O resto do código só usa o objeto devolvido por conectar().
//
//   com DATABASE_URL  -> PostgreSQL de verdade (nuvem ou instalado)
//   sem DATABASE_URL  -> PGlite: o mesmo PostgreSQL, rodando dentro do Node, em memória
//
// Como os dois são PostgreSQL, existe um único esquema e um único SQL.
const fs = require("node:fs/promises");
const path = require("node:path");

const PASTA_SQL = path.join(__dirname, "..", "banco");
const TIPO_DATE = 1082;
const manterTexto = (valor) => valor; // evita que "2026-01-31" mude de dia pelo fuso horário

async function conectar(url) {
  return url ? conectarPostgres(url) : conectarLocal();
}

async function conectarPostgres(url) {
  const { Pool, types } = require("pg");
  types.setTypeParser(TIPO_DATE, manterTexto);
  const pool = new Pool({ connectionString: url, max: 5, connectionTimeoutMillis: 15000 });
  // Bancos na nuvem derrubam conexões paradas; sem este aviso o processo cairia junto.
  pool.on("error", (erro) => console.error("Conexão ociosa encerrada:", erro.message));

  return {
    nome: "PostgreSQL",
    consultar: async (sql, valores) => (await pool.query(sql, valores)).rows,
    executarArquivo: async (nome) => { await pool.query(await lerSql(nome)); },
    fechar: () => pool.end(),
    async transacao(tarefa) {
      const conexao = await pool.connect();
      try {
        await conexao.query("BEGIN");
        const resultado = await tarefa(async (sql, valores) => (await conexao.query(sql, valores)).rows);
        await conexao.query("COMMIT");
        return resultado;
      } catch (erro) {
        await conexao.query("ROLLBACK").catch(() => {});
        throw erro;
      } finally {
        conexao.release();
      }
    },
  };
}

async function conectarLocal() {
  const { PGlite } = require("@electric-sql/pglite");
  const banco = await PGlite.create({ parsers: { [TIPO_DATE]: manterTexto } });

  return {
    nome: "PGlite (demonstração em memória)",
    consultar: async (sql, valores) => (await banco.query(sql, valores)).rows,
    executarArquivo: async (nome) => { await banco.exec(await lerSql(nome)); },
    fechar: () => banco.close(),
    transacao: (tarefa) =>
      banco.transaction((t) => tarefa(async (sql, valores) => (await t.query(sql, valores)).rows)),
  };
}

function lerSql(nome) {
  return fs.readFile(path.join(PASTA_SQL, nome), "utf8");
}

async function prepararBanco(db, { dadosExemplo }) {
  await db.executarArquivo("esquema.sql");
  if (!dadosExemplo) return;
  // Os exemplos entram só em banco vazio, para não recriar o que alguém apagou.
  const [{ vazio }] = await db.consultar("SELECT NOT EXISTS (SELECT 1 FROM filme) AS vazio");
  if (vazio) await db.executarArquivo("dados-exemplo.sql");
  await db.executarArquivo("programacao-exemplo.sql");
}

module.exports = { conectar, prepararBanco };
