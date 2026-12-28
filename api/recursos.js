// Descrição de cada cadastro. O crud.js usa isto para criar as rotas.
//
//   colunas    o que a API devolve
//   campos     o que a API aceita, e as regras de cada campo
//   publico    true quando qualquer visitante pode ler
//   operacoes  quais rotas existem
//   antes      regra extra, executada antes de gravar
const crypto = require("node:crypto");
const { promisify } = require("node:util");
const { ErroApi } = require("./erros");

const gerarHash = promisify(crypto.scrypt);
const TODAS = ["listar", "buscar", "criar", "atualizar", "excluir"];

// Com ingresso vendido, trocar a sala deixaria o lugar comprado sem sentido.
async function conferirTrocaDeSala(consultar, tabela, salaId, id) {
  if (!id) return;
  const vendidos = await consultar(
    `SELECT 1 FROM ${tabela} t JOIN ingresso i ON i.${tabela}_id = t.id
     WHERE t.id = $1 AND t.sala_id <> $2 LIMIT 1`,
    [id, salaId]
  );
  if (vendidos.length > 0) throw new ErroApi(409, "Já há ingresso vendido: a sala não pode ser trocada.");
}

const conferirAssento = (consultar, assento, id) =>
  conferirTrocaDeSala(consultar, "assento", assento.sala_id, id);

async function conferirSessao(consultar, sessao, id) {
  await conferirTrocaDeSala(consultar, "sessao", sessao.sala_id, id);
  if (sessao.horario_final.slice(0, 5) <= sessao.horario_inicial.slice(0, 5)) {
    throw new ErroApi(400, "O horário final deve ser depois do inicial.");
  }
  const conflito = await consultar(
    `SELECT id FROM sessao
     WHERE sala_id = $1 AND data = $2 AND horario_inicial < $4 AND horario_final > $3 AND id <> $5`,
    [sessao.sala_id, sessao.data, sessao.horario_inicial, sessao.horario_final, id ?? 0]
  );
  if (conflito.length > 0) throw new ErroApi(409, "A sala já tem uma sessão nesse horário.");
}

async function conferirIngresso(consultar, ingresso) {
  const valido = await consultar(
    `SELECT 1 FROM sessao s JOIN assento a ON a.sala_id = s.sala_id
     WHERE s.id = $1 AND a.id = $2`,
    [ingresso.sessao_id, ingresso.assento_id]
  );
  if (valido.length === 0) throw new ErroApi(400, "O assento não pertence à sala dessa sessão.");
}

async function protegerSenha(consultar, acesso) {
  const sal = crypto.randomBytes(16);
  const hash = await gerarHash(acesso.senha, sal, 64);
  acesso.senha_hash = `scrypt$${sal.toString("hex")}$${hash.toString("hex")}`;
  delete acesso.senha;
}

module.exports = {
  genero: {
    nome: "Gênero", publico: true, operacoes: TODAS,
    colunas: ["id", "nome"],
    campos: { nome: { tipo: "texto", max: 50, obrigatorio: true } },
  },
  filme: {
    nome: "Filme", publico: true, operacoes: TODAS,
    colunas: ["id", "titulo", "sinopse", "duracao_minutos", "classificacao", "capa", "trailer", "genero_id"],
    campos: {
      titulo: { tipo: "texto", max: 120, obrigatorio: true },
      sinopse: { tipo: "texto", max: 1000 },
      duracao_minutos: { tipo: "inteiro" },
      classificacao: { tipo: "texto", max: 20 },
      capa: { tipo: "texto", max: 300 },
      trailer: { tipo: "texto", max: 300 },
      genero_id: { tipo: "inteiro" },
    },
  },
  sala: {
    nome: "Sala", publico: true, operacoes: TODAS,
    colunas: ["id", "nome_sala", "capacidade", "tipo_projecao", "tipo_sala", "acessibilidade"],
    campos: {
      nome_sala: { tipo: "texto", max: 15, obrigatorio: true },
      capacidade: { tipo: "inteiro", obrigatorio: true },
      tipo_projecao: { tipo: "texto", max: 20, obrigatorio: true },
      tipo_sala: { tipo: "texto", max: 20, obrigatorio: true },
      acessibilidade: { tipo: "booleano", obrigatorio: true },
    },
  },
  assento: {
    nome: "Assento", publico: true, operacoes: TODAS,
    colunas: ["id", "numero", "status", "tipo_assento", "sala_id"],
    campos: {
      numero: { tipo: "inteiro", obrigatorio: true },
      status: { tipo: "booleano", padrao: true },
      tipo_assento: { tipo: "texto", max: 15 },
      sala_id: { tipo: "inteiro", obrigatorio: true },
    },
    antes: conferirAssento,
  },
  sessao: {
    nome: "Sessão", publico: true, operacoes: TODAS,
    colunas: [
      "id", "data", "horario_inicial", "horario_final", "lingua_origem",
      "lingua_legenda", "lingua_dublagem", "preco", "filme_id", "sala_id",
    ],
    campos: {
      data: { tipo: "data", obrigatorio: true },
      horario_inicial: { tipo: "hora", obrigatorio: true },
      horario_final: { tipo: "hora", obrigatorio: true },
      lingua_origem: { tipo: "texto", max: 15, obrigatorio: true },
      lingua_legenda: { tipo: "texto", max: 15 },
      lingua_dublagem: { tipo: "texto", max: 15 },
      preco: { tipo: "dinheiro", obrigatorio: true },
      filme_id: { tipo: "inteiro", obrigatorio: true },
      sala_id: { tipo: "inteiro", obrigatorio: true },
    },
    antes: conferirSessao,
  },
  formapagamento: {
    nome: "Forma de pagamento", publico: true, operacoes: ["listar", "buscar", "criar"],
    colunas: ["id", "descricao", "valor_acrescimo"],
    campos: {
      descricao: { tipo: "texto", max: 50, obrigatorio: true },
      valor_acrescimo: { tipo: "dinheiro", padrao: 0 },
    },
  },
  pagamento: {
    nome: "Pagamento", publico: false, operacoes: ["listar", "buscar", "criar", "atualizar"],
    colunas: ["id", "data_hora", "valor_pago", "formapagamento_id"],
    campos: {
      data_hora: { tipo: "dataHora", obrigatorio: true },
      valor_pago: { tipo: "dinheiro", obrigatorio: true },
      formapagamento_id: { tipo: "inteiro", obrigatorio: true },
    },
  },
  cliente: {
    nome: "Cliente", publico: false, operacoes: TODAS,
    colunas: ["id", "nome", "email", "telefone"],
    campos: {
      nome: { tipo: "texto", max: 100, obrigatorio: true },
      email: { tipo: "email", max: 150, obrigatorio: true },
      telefone: { tipo: "texto", max: 20 },
    },
  },
  ingresso: {
    nome: "Ingresso", publico: false, operacoes: TODAS,
    colunas: ["id", "cliente_id", "sessao_id", "assento_id", "pagamento_id"],
    campos: {
      cliente_id: { tipo: "inteiro", obrigatorio: true },
      sessao_id: { tipo: "inteiro", obrigatorio: true },
      assento_id: { tipo: "inteiro", obrigatorio: true },
      pagamento_id: { tipo: "inteiro" },
    },
    antes: conferirIngresso,
  },
  acesso: {
    nome: "Acesso", publico: false, operacoes: ["listar", "criar"],
    colunas: ["id", "cliente_id"], // o hash da senha nunca sai da API
    campos: {
      cliente_id: { tipo: "inteiro", obrigatorio: true },
      senha: { tipo: "texto", max: 100, obrigatorio: true },
    },
    antes: protegerSenha,
  },
};
