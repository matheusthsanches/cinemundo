import { chamarApi, criar, reais, dataCurta, horaCurta } from "./api.js";

const MAXIMO_POR_COMPRA = 6;
const el = (id) => document.getElementById(id);

let sessoes = [];
let formas = [];
let sessaoAtual = null;

try {
  await carregarPagina();
} catch (erro) {
  el("aviso").className = "erro";
  el("aviso").textContent = erro.message;
}

async function carregarPagina() {
  const id = new URLSearchParams(location.search).get("id");
  if (!/^\d+$/.test(id ?? "")) throw new Error("Filme não encontrado.");

  const [filme, generos] = await Promise.all([chamarApi(`filme/${id}`), chamarApi("genero")]);
  [sessoes, formas] = await Promise.all([chamarApi(`filme/${id}/sessoes`), chamarApi("formapagamento")]);

  mostrarFilme(filme, generos.find((genero) => genero.id === filme.genero_id));
  el("pagamento").replaceChildren(...formas.map((forma) => {
    const acrescimo = Number(forma.valor_acrescimo) > 0 ? ` (+ ${reais(forma.valor_acrescimo)})` : "";
    return criar("option", { value: forma.id }, forma.descricao + acrescimo);
  }));
  mostrarDatas();
  el("aviso").hidden = true;
  el("conteudo").hidden = false;
}

function mostrarFilme(filme, genero) {
  document.title = `${filme.titulo} - CineMundo`;
  el("titulo").textContent = filme.titulo;
  el("genero").textContent = genero?.nome ?? "Não informado";
  el("duracao").textContent = filme.duracao_minutos ? `${filme.duracao_minutos} min` : "Não informada";
  el("classificacao").textContent = filme.classificacao ?? "Não informada";
  el("sinopse").textContent = filme.sinopse ?? "";
  if (filme.capa) el("capa").src = filme.capa;
  else el("capa").hidden = true;
  if (filme.trailer?.startsWith("https://")) {
    el("trailer").src = filme.trailer;
    el("secao-trailer").hidden = false;
  }
}

// Grupo de botões em que só um fica marcado.
function criarOpcao(texto, aoEscolher) {
  const botao = criar("button", { type: "button", ariaPressed: "false" }, texto);
  botao.addEventListener("click", () => {
    for (const irmao of botao.parentElement.children) irmao.ariaPressed = String(irmao === botao);
    aoEscolher();
  });
  return botao;
}

function mostrarDatas() {
  const datas = [...new Set(sessoes.map((sessao) => sessao.data))];
  if (datas.length === 0) {
    el("datas").replaceChildren(criar("p", {}, "Não há sessões programadas."));
    return;
  }
  el("datas").replaceChildren(...datas.map((data) => criarOpcao(dataCurta(data), () => mostrarHorarios(data))));
}

function mostrarHorarios(data) {
  sessaoAtual = null;
  el("compra").hidden = true;
  el("resultado").replaceChildren();
  el("horarios").replaceChildren(
    ...sessoes.filter((sessao) => sessao.data === data).map((sessao) => {
      const texto = `${horaCurta(sessao.horario_inicial)} · ${sessao.nome_sala} ${sessao.tipo_projecao} · ${reais(sessao.preco)}`;
      return criarOpcao(texto, () => abrirSessao(sessao));
    })
  );
}

async function abrirSessao(sessao) {
  sessaoAtual = sessao;
  el("resultado").replaceChildren();
  try {
    await carregarAssentos();
    if (sessaoAtual === sessao) el("compra").hidden = false;
  } catch (erro) {
    el("compra").hidden = true;
    mostrarErro(erro);
  }
}

async function carregarAssentos() {
  const sessao = sessaoAtual;
  const assentos = await chamarApi(`sessao/${sessao.id}/assentos`);
  if (sessaoAtual !== sessao) return; // a pessoa já escolheu outra sessão
  el("assentos").replaceChildren(...assentos.map((assento) => {
    const rotulo = criar("label", { className: "assento" });
    if (assento.tipo_assento === "Acessível") rotulo.classList.add("acessivel");
    const nome = `Lugar ${assento.numero}${assento.tipo_assento ? `, ${assento.tipo_assento}` : ""}`;
    rotulo.append(
      criar("input", { type: "checkbox", value: assento.id, disabled: !assento.livre, ariaLabel: nome }),
      criar("span", {}, String(assento.numero))
    );
    return rotulo;
  }));
  atualizarTotal();
}

const escolhidos = () =>
  [...el("assentos").querySelectorAll("input:checked")].map((caixa) => Number(caixa.value));

function atualizarTotal() {
  const quantidade = escolhidos().length;
  const forma = formas.find((item) => item.id === Number(el("pagamento").value));
  const total = quantidade === 0 ? 0 : quantidade * Number(sessaoAtual.preco) + Number(forma?.valor_acrescimo ?? 0);
  el("total").textContent = reais(total);
}

function mostrarErro(erro) {
  el("resultado").replaceChildren(criar("p", { className: "erro" }, erro.message));
}

el("assentos").addEventListener("change", (evento) => {
  if (escolhidos().length > MAXIMO_POR_COMPRA) {
    evento.target.checked = false;
    mostrarErro(new Error(`São no máximo ${MAXIMO_POR_COMPRA} lugares por compra.`));
  }
  atualizarTotal();
});
el("pagamento").addEventListener("change", atualizarTotal);

el("compra").addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const assentos = escolhidos();
  if (assentos.length === 0) return mostrarErro(new Error("Escolha pelo menos um lugar."));

  const botao = el("compra").querySelector("button[type=submit]");
  botao.disabled = true;
  try {
    const compra = await chamarApi("compra", {
      sessao_id: sessaoAtual.id,
      assentos,
      formapagamento_id: Number(el("pagamento").value),
      nome: el("nome").value,
      email: el("email").value,
    });
    mostrarComprovante(compra);
    el("compra").hidden = true;
  } catch (erro) {
    mostrarErro(erro);
    // Outra pessoa pode ter comprado o lugar: mostra o mapa atualizado.
    await carregarAssentos().catch(() => {});
  } finally {
    botao.disabled = false;
  }
});

function mostrarComprovante(compra) {
  const caixa = criar("div", { className: "comprovante" });
  caixa.append(
    criar("h2", {}, "Compra confirmada"),
    criar("p", {}, `${compra.filme} · ${dataCurta(compra.data)} às ${horaCurta(compra.horario)} · ${compra.sala}`),
    criar("p", {}, `Lugares: ${compra.assentos.join(", ")}`),
    criar("p", {}, `Ingressos nº ${compra.ingressos.join(", ")}`),
    criar("p", {}, `Total: ${reais(compra.valor_pago)}`)
  );
  el("resultado").replaceChildren(caixa);
  el("resultado").focus();
}
