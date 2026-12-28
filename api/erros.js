// Erro que pode ser mostrado a quem chamou a API.
class ErroApi extends Error {
  constructor(status, mensagem, detalhes) {
    super(mensagem);
    this.status = status;
    this.detalhes = detalhes;
  }
}

// Códigos do PostgreSQL: https://www.postgresql.org/docs/current/errcodes-appendix.html
const ERROS_DO_BANCO = {
  23505: [409, "Já existe um registro com esses dados."],
  23503: [409, "Operação recusada: há um vínculo com outro registro, ou o registro indicado não existe."],
  23514: [400, "Um dos valores está fora do permitido."],
};

function tratarErros(erro, request, response, next) {
  if (response.headersSent) return next(erro);
  if (erro instanceof ErroApi) {
    return response.status(erro.status).json({ erro: erro.message, detalhes: erro.detalhes });
  }
  if (erro.type === "entity.parse.failed") {
    return response.status(400).json({ erro: "O corpo da requisição não é um JSON válido." });
  }
  if (erro.type === "entity.too.large") {
    return response.status(413).json({ erro: "O corpo da requisição é grande demais." });
  }
  if (ERROS_DO_BANCO[erro.code]) {
    const [status, mensagem] = ERROS_DO_BANCO[erro.code];
    return response.status(status).json({ erro: mensagem });
  }
  if (erro instanceof URIError) {
    return response.status(400).json({ erro: "Endereço inválido." });
  }
  console.error(erro);
  response.status(500).json({ erro: "Erro interno. Tente novamente." });
}

module.exports = { ErroApi, tratarErros };
