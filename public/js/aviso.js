// Avisa quando a página não tem como funcionar, em vez de ficar em "Carregando...".
// É um script comum, e não um módulo, porque o navegador bloqueia módulos em arquivos
// abertos direto da pasta (endereço que começa com file://).
function mostrarAviso() {
  const titulo = document.createElement("h1");
  titulo.textContent = "O servidor não está ligado";

  const passos = document.createElement("ol");
  for (const texto of [
    "Abra um terminal na pasta do projeto, a que tem o arquivo package.json.",
    "Rode npm install e depois npm start.",
    "Deixe o terminal aberto e acesse http://localhost:3000 no navegador.",
  ]) {
    const passo = document.createElement("li");
    passo.textContent = texto;
    passos.append(passo);
  }

  const explicacao = document.createElement("p");
  explicacao.textContent = "Esta página busca os dados na API do CineMundo, por isso não funciona aberta direto da pasta.";

  const principal = document.querySelector("main");
  principal.className = "caixa aviso";
  principal.setAttribute("role", "alert");
  principal.replaceChildren(titulo, explicacao, passos);
}

if (location.protocol === "file:") mostrarAviso();
