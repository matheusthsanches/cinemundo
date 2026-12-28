const { ErroApi } = require("./erros");

const INT_MAXIMO = 2147483647; // limite do tipo INT no PostgreSQL

// Cada verificador devolve uma mensagem de erro ou undefined.
const VERIFICADORES = {
  texto(valor, { max }) {
    if (typeof valor !== "string" || valor.trim() === "") return "deve ser um texto preenchido";
    if (valor.includes("\0")) return "tem um caractere inválido";
    if (valor.trim().length > max) return `deve ter no máximo ${max} caracteres`;
  },
  email(valor, regra) {
    const erro = VERIFICADORES.texto(valor, regra);
    if (erro) return erro;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor.trim())) return "deve ser um e-mail válido";
  },
  inteiro(valor) {
    if (!Number.isInteger(valor) || valor < 1 || valor > INT_MAXIMO) return "deve ser um número inteiro maior que zero";
  },
  dinheiro(valor) {
    // Aceita 25, 25.5 ou "25.50": até 8 dígitos e no máximo 2 casas decimais.
    const aceito = typeof valor === "number" || typeof valor === "string";
    if (!aceito || !/^\d{1,8}(\.\d{1,2})?$/.test(String(valor))) {
      return "deve ser um valor positivo com até 2 casas decimais";
    }
  },
  booleano(valor) {
    if (typeof valor !== "boolean") return "deve ser true ou false";
  },
  data(valor) {
    const erro = "deve ser uma data válida no formato AAAA-MM-DD";
    if (typeof valor !== "string" || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(valor)) return erro;
    const data = new Date(`${valor}T00:00:00Z`);
    if (Number.isNaN(data.getTime()) || data.toISOString().slice(0, 10) !== valor) return erro;
  },
  hora(valor) {
    if (typeof valor !== "string" || !/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(valor)) {
      return "deve ser um horário no formato HH:MM";
    }
  },
  dataHora(valor) {
    const formato = /^([1-9]\d{3}-\d{2}-\d{2})T([01]\d|2[0-3]):[0-5]\d(:[0-5]\d(\.\d{1,3})?)?(Z|[+-](0\d|1[0-4]):[0-5]\d)$/;
    const partes = typeof valor === "string" && formato.exec(valor);
    if (!partes || VERIFICADORES.data(partes[1])) {
      return "deve ser uma data e hora com fuso, como 2026-01-31T20:00:00-03:00";
    }
  },
  listaDeInteiros(valor, { max }) {
    const valida =
      Array.isArray(valor) && valor.length >= 1 && valor.length <= max &&
      valor.every((item) => !VERIFICADORES.inteiro(item)) && new Set(valor).size === valor.length;
    if (!valida) return `deve ser uma lista de 1 a ${max} números, sem repetição`;
  },
};

// Confere o corpo da requisição e devolve só os campos conhecidos.
function validar(corpo, campos) {
  if (corpo === null || typeof corpo !== "object" || Array.isArray(corpo)) {
    throw new ErroApi(400, "Envie os dados em JSON.");
  }
  const dados = {};
  const detalhes = {};
  for (const [nome, regra] of Object.entries(campos)) {
    const valor = corpo[nome];
    if (valor === undefined || valor === null || valor === "") {
      if (regra.obrigatorio) detalhes[nome] = "é obrigatório";
      else dados[nome] = regra.padrao ?? null;
      continue;
    }
    const erro = VERIFICADORES[regra.tipo](valor, regra);
    if (erro) detalhes[nome] = erro;
    else dados[nome] = typeof valor === "string" ? valor.trim() : valor;
  }
  if (Object.keys(detalhes).length > 0) throw new ErroApi(400, "Dados inválidos.", detalhes);
  if (dados.email) dados.email = dados.email.toLowerCase();
  return dados;
}

function validarId(texto) {
  const id = /^\d{1,10}$/.test(texto) ? Number(texto) : 0;
  if (id < 1 || id > INT_MAXIMO) throw new ErroApi(400, "O id deve ser um número inteiro maior que zero.");
  return id;
}

module.exports = { validar, validarId };
