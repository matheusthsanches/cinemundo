// Cria as rotas REST de um cadastro a partir da descrição em recursos.js.
// Nomes de tabela e coluna vêm só daquele arquivo; valores vão sempre por parâmetro ($1, $2...).
const express = require("express");
const { ErroApi } = require("./erros");
const { validar, validarId } = require("./validacao");

function criarCrud(db, tabela, recurso, exigirAdmin) {
  const rotas = express.Router();
  const colunas = recurso.colunas.join(", ");
  const leitura = recurso.publico ? [] : [exigirAdmin];

  const umOu404 = (linhas) => {
    if (linhas.length === 0) throw new ErroApi(404, `${recurso.nome}: registro não encontrado.`);
    return linhas[0];
  };

  const operacoes = {
    listar: () =>
      rotas.get("/", leitura, async (request, response) => {
        response.json(await db.consultar(`SELECT ${colunas} FROM ${tabela} ORDER BY id`));
      }),

    buscar: () =>
      rotas.get("/:id", leitura, async (request, response) => {
        const id = validarId(request.params.id);
        response.json(umOu404(await db.consultar(`SELECT ${colunas} FROM ${tabela} WHERE id = $1`, [id])));
      }),

    criar: () =>
      rotas.post("/", exigirAdmin, async (request, response) => {
        const dados = validar(request.body, recurso.campos);
        await recurso.antes?.(db.consultar, dados);
        const nomes = Object.keys(dados);
        const marcadores = nomes.map((_, i) => `$${i + 1}`);
        const [criado] = await db.consultar(
          `INSERT INTO ${tabela} (${nomes.join(", ")}) VALUES (${marcadores.join(", ")}) RETURNING ${colunas}`,
          Object.values(dados)
        );
        response.status(201).json(criado);
      }),

    atualizar: () =>
      rotas.put("/:id", exigirAdmin, async (request, response) => {
        const id = validarId(request.params.id);
        const dados = validar(request.body, recurso.campos);
        umOu404(await db.consultar(`SELECT id FROM ${tabela} WHERE id = $1`, [id]));
        await recurso.antes?.(db.consultar, dados, id);
        const alteracoes = Object.keys(dados).map((nome, i) => `${nome} = $${i + 2}`);
        response.json(umOu404(await db.consultar(
          `UPDATE ${tabela} SET ${alteracoes.join(", ")} WHERE id = $1 RETURNING ${colunas}`,
          [id, ...Object.values(dados)]
        )));
      }),

    excluir: () =>
      rotas.delete("/:id", exigirAdmin, async (request, response) => {
        const id = validarId(request.params.id);
        umOu404(await db.consultar(`DELETE FROM ${tabela} WHERE id = $1 RETURNING id`, [id]));
        response.status(204).end();
      }),
  };

  recurso.operacoes.forEach((nome) => operacoes[nome]());
  return rotas;
}

module.exports = { criarCrud };
