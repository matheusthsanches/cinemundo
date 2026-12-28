import { chamarApi } from "./api.js";

const formulario = document.getElementById("contato");
const resultado = document.getElementById("resultado");

formulario.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const botao = formulario.querySelector("button");
  botao.disabled = true;
  try {
    const { mensagem } = await chamarApi("contato", Object.fromEntries(new FormData(formulario)));
    resultado.className = "sucesso";
    resultado.textContent = mensagem;
    formulario.reset();
  } catch (erro) {
    resultado.className = "erro";
    resultado.textContent = erro.message;
  } finally {
    botao.disabled = false;
  }
});
