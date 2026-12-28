// Funções usadas por todas as páginas.

const SERVIDOR_PARADO = "O servidor do CineMundo não respondeu. No seu computador, rode npm start e acesse http://localhost:3000.";
const TEMPO_LIMITE = 20000; // em milissegundos

export async function chamarApi(caminho, corpo, cabecalhos = {}) {
  const opcoes = { headers: { ...cabecalhos }, signal: AbortSignal.timeout(TEMPO_LIMITE) };
  if (corpo) {
    opcoes.method = "POST";
    opcoes.headers["Content-Type"] = "application/json";
    opcoes.body = JSON.stringify(corpo);
  }

  let resposta;
  let dados;
  try {
    resposta = await fetch(caminho, opcoes);
    dados = await resposta.json();
  } catch {
    // Sem conexão, demora demais ou resposta que não veio da API (outro servidor, como o Live Server).
    throw new Error(SERVIDOR_PARADO);
  }
  if (!resposta.ok) {
    const detalhes = Object.entries(dados.detalhes ?? {}).map(([campo, erro]) => `${campo} ${erro}`);
    const erro = new Error([dados.erro ?? "Erro inesperado.", ...detalhes].join(" "));
    erro.status = resposta.status;
    throw erro;
  }
  return dados;
}

// Cria um elemento. O texto entra por textContent, então nunca vira HTML.
export function criar(tag, atributos = {}, texto = "") {
  const elemento = document.createElement(tag);
  Object.assign(elemento, atributos);
  if (texto) elemento.textContent = texto;
  return elemento;
}

export const reais = (valor) =>
  Number(valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export const dataCurta = (data) =>
  new Date(`${data}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" });

export const horaCurta = (horario) => horario.slice(0, 5);
