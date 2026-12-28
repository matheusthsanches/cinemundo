import { chamarApi, criar, reais, dataCurta, horaCurta } from "./api.js";

const el = (id) => document.getElementById(id);
let chave = ""; // fica só na memória: ao recarregar a página, é preciso digitar de novo

el("entrar").addEventListener("submit", (evento) => {
  evento.preventDefault();
  chave = el("chave").value.trim();
  carregar();
});
el("atualizar").addEventListener("click", carregar);
await carregar();

async function carregar() {
  el("atualizar").disabled = true;
  try {
    // Cabeçalhos HTTP só aceitam caracteres simples.
    if (!/^[\x20-\x7e]*$/.test(chave)) throw Object.assign(new Error("Chave incorreta."), { status: 401 });
    mostrarPainel(await chamarApi("painel", undefined, { "x-admin-key": chave }));
    el("aviso").textContent = "";
    el("entrar").hidden = true;
    el("dados").hidden = false;
  } catch (erro) {
    const pedirChave = erro.status === 401;
    el("dados").hidden = true;
    el("entrar").hidden = !pedirChave;
    el("aviso").className = pedirChave && !chave ? "" : "erro";
    if (!pedirChave) el("aviso").textContent = erro.message;
    else el("aviso").textContent = chave ? "Chave incorreta." : "Este painel é protegido.";
    if (pedirChave) el("chave").focus();
  } finally {
    el("atualizar").disabled = false;
  }
}

function mostrarPainel({ resumo, compras, mensagens }) {
  el("total-compras").textContent = resumo.compras;
  el("total-ingressos").textContent = resumo.ingressos;
  el("total-vendido").textContent = reais(resumo.total_vendido);
  el("total-mensagens").textContent = resumo.mensagens;

  preencher("compras", compras, "Nenhuma compra ainda.", (compra) => [
    dataHora(compra.data_hora),
    `${compra.nome} (${compra.email})`,
    `${compra.filme}, ${dataCurta(compra.data)} às ${horaCurta(compra.horario)}, ${compra.sala}`,
    compra.assentos.join(", "),
    compra.forma_pagamento,
    reais(compra.valor_pago),
  ]);
  preencher("mensagens", mensagens, "Nenhuma mensagem ainda.", (mensagem) => [
    dataHora(mensagem.data_hora),
    `${mensagem.nome} (${mensagem.email})`,
    mensagem.mensagem,
  ]);
}

function preencher(id, itens, textoVazio, paraColunas) {
  const corpo = el(id).tBodies[0];
  if (itens.length === 0) {
    const linha = criar("tr");
    linha.append(criar("td", { colSpan: el(id).tHead.rows[0].cells.length }, textoVazio));
    corpo.replaceChildren(linha);
    return;
  }
  corpo.replaceChildren(...itens.map((item) => {
    const linha = criar("tr");
    linha.append(...paraColunas(item).map((texto) => criar("td", {}, texto)));
    return linha;
  }));
}

function dataHora(texto) {
  return new Date(texto).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}
