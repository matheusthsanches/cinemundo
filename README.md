# CineMundo

**Português** | [English](README.en.md)

Site de um cinema fictício: catálogo, programação, mapa de lugares e compra de ingressos. Tem frontend em HTML, CSS e JavaScript, API REST em Node.js com Express e banco PostgreSQL.

**Para testar não é preciso criar conta nem instalar banco.** Sem configuração, o projeto usa um PostgreSQL que roda dentro do próprio Node.

![Página inicial com os filmes em cartaz](docs/prints/inicio.png)

| Escolha dos lugares | Comprovante |
|---|---|
| ![Mapa de lugares e formulário de compra](docs/prints/compra.png) | ![Comprovante da compra](docs/prints/comprovante.png) |

## Como rodar

Precisa do [Node.js](https://nodejs.org) 22 ou mais novo.

1. Baixe o projeto (botão **Code > Download ZIP**) e extraia.
2. Abra um terminal na pasta extraída, a que tem o arquivo `package.json`.
3. Rode:

```
npm install
npm start
```

4. Deixe o terminal aberto e acesse <http://localhost:3000> no navegador.

Não abra o `index.html` direto da pasta nem pelo Live Server: a página precisa da API, que só existe com o `npm start`.

Se a porta 3000 estiver ocupada, crie um arquivo `.env` com a linha `PORT=3001`.

## Painel administrativo

Em <http://localhost:3000/painel.html> ficam o resumo das vendas, as compras e as mensagens de contato. Com `ADMIN_KEY` definida, a página pede a chave. Sem ela, como no uso local, abre direto.

![Painel com resumo, compras e mensagens fictícias](docs/prints/painel.png)

## Como testar

```
npm test
```

São 30 testes. Eles sobem a API com um banco novo e fazem requisições de verdade: cadastros, entradas inválidas, compra, dez pessoas disputando o mesmo lugar e proteção das rotas administrativas. No GitHub Actions, os mesmos testes também rodam em um servidor PostgreSQL.

## API

| Rota | Operações | Leitura |
|---|---|---|
| `/filme`, `/genero`, `/sala`, `/assento`, `/sessao` | GET, POST, PUT, DELETE | pública |
| `/formaPagamento` | GET, POST | pública |
| `/cliente`, `/ingresso` | GET, POST, PUT, DELETE | administrativa |
| `/pagamento` | GET, POST, PUT | administrativa |
| `/acesso` | GET, POST | administrativa |
| `/filme/:id/sessoes` | GET: próximas sessões do filme | pública |
| `/sessao/:id/assentos` | GET: lugares livres e ocupados | pública |
| `/compra` | POST: compra de 1 a 6 lugares | aberta, com limite de envios |
| `/painel` | GET: resumo, últimas compras e mensagens | administrativa |
| `/contato` | GET administrativo, POST com limite de envios | administrativa |

Toda alteração feita em cadastro também é administrativa. No uso local sem `ADMIN_KEY`, tudo fica liberado para experimentar. Com a chave definida, ela vai no cabeçalho `x-admin-key`.

Exemplo: `http://localhost:3000/sala/2` responde

```json
{"id":2,"nome_sala":"Sala 2","capacidade":24,"tipo_projecao":"3D","tipo_sala":"VIP","acessibilidade":true}
```

## Estrutura

```
api/index.js        liga o servidor
api/app.js          junta site, rotas e proteção
api/db.js           conexão: PostgreSQL ou banco local
api/recursos.js     campos e regras de cada cadastro
api/crud.js         cria as rotas de cadastro a partir de recursos.js
api/bilheteria.js   programação, lugares, compra e contato
api/painel.js       dados do painel administrativo
api/validacao.js    confere os dados recebidos
api/erros.js        transforma erros em respostas claras
banco/              esquema e dados de exemplo em SQL
public/             site
testes/             testes automáticos
```

## Decisões

- **Um só SQL.** O banco original era um SQL Server que saiu do ar. O projeto passou para PostgreSQL. No computador ele usa o [PGlite](https://pglite.dev), que é o PostgreSQL compilado para rodar no Node; na nuvem, usa um servidor comum. O código é o mesmo.
- **O banco impede a venda dupla.** Existe uma restrição única para sessão e assento. A compra é uma transação: se um lugar falhar, nada é gravado.
- **O preço vem do servidor.** O navegador só informa sessão, lugares e forma de pagamento.
- **Cadastros por descrição.** As rotas repetidas viraram um único `crud.js`, guiado por `recursos.js`.

A lista do que foi encontrado na versão anterior está em [docs/PROBLEMAS.md](docs/PROBLEMAS.md).

## Banco na nuvem (opcional)

1. Crie um banco gratuito no [Neon](https://neon.com) e copie a *connection string*.
2. Copie `.env.example` para `.env` e preencha `DATABASE_URL` e `ADMIN_KEY`.
3. Rode `npm start`. As tabelas e os exemplos são criados sozinhos.

Para publicar o site, o arquivo `render.yaml` descreve o serviço no [Render](https://render.com) (**New > Blueprint**). Ele pede a `DATABASE_URL` e gera a `ADMIN_KEY`.

Limites dos planos gratuitos, consultados em dezembro de 2026:

- [Neon](https://neon.com/docs/introduction/plans): 1 GB por projeto, 100 CU-horas por projeto por mês e suspensão após 5 minutos sem uso. CU é o tamanho da máquina: na menor, de 0,25 CU, 100 CU-horas equivalem a 400 horas ligada.
- [Render](https://render.com/docs/free): o serviço dorme após 15 minutos sem visitas, então o primeiro acesso demora. O PostgreSQL gratuito do Render expira em 30 dias; por isso a sugestão é o Neon.

## Limitações conhecidas

- O banco local fica na memória: ao desligar, compras e cadastros somem. Com `DATABASE_URL`, permanecem.
- Não há login de cliente nem pagamento real. `/acesso` só guarda a senha com hash.
- Uma sessão não pode atravessar a meia-noite.
- O player depende do YouTube, que pode estar bloqueado em algumas redes.
- A publicação no Neon e no Render está preparada, mas ainda não foi testada nesses serviços. O código foi testado com um servidor PostgreSQL 16 instalado.

## Créditos

- Código: [matheusthsanches](https://github.com/matheusthsanches). Evolução de um projeto acadêmico em dupla. A primeira versão da API foi feita por uma pessoa colega de projeto.
- Filmes: *Sintel*, *Big Buck Bunny* e *Tears of Steel*, curtas abertos da [Blender Foundation](https://studio.blender.org/films/), sob Creative Commons Attribution. As capas são desenhos próprios.
- Salas, sessões, preços e classificações são fictícios.
