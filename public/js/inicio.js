import { chamarApi, criar } from "./api.js";

const lista = document.getElementById("filmes");

try {
  const filmes = await chamarApi("filme");
  lista.replaceChildren(...filmes.map(criarCartao));
  if (filmes.length === 0) lista.append(criar("p", {}, "Nenhum filme em cartaz."));
} catch (erro) {
  lista.replaceChildren(criar("p", { className: "erro" }, erro.message));
}

function criarCartao(filme) {
  const cartao = criar("article", { className: "filme" });
  if (filme.capa) {
    cartao.append(criar("img", { src: filme.capa, alt: "", width: 300, height: 420 }));
  }
  cartao.append(
    criar("h2", {}, filme.titulo),
    criar("p", {}, filme.sinopse ?? ""),
    criar("a", { href: `detalhes.html?id=${filme.id}`, ariaLabel: `Ver sessões de ${filme.titulo}` }, "Ver sessões")
  );
  return cartao;
}
