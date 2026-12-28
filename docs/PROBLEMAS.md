# Problemas encontrados e o que foi feito

Os arquivos e linhas são os da versão original do projeto, que fica em um repositório privado. Este repositório começa já com a versão revisada.

## Segurança

| Onde | Problema | O que foi feito |
|---|---|---|
| `api/.env:2` | Endereço, usuário e senha do banco publicados no repositório | Arquivo removido e ignorado; existe só `.env.example`. Este repositório não traz o histórico antigo |
| `api/server.js:43` | `GET /acesso` devolvia o hash de senha de todos | A API nunca devolve o hash |
| `api/server.js:54` | Quem chamava a API enviava o hash pronto, sem garantia de que era um hash | A API recebe a senha e gera o hash com scrypt e sal |
| `api/server.js:68` | Nome, e-mail e telefone de clientes abertos a qualquer pessoa | Leitura exige `ADMIN_KEY`, obrigatória com banco externo |
| todas as rotas POST, PUT e DELETE | Qualquer pessoa podia alterar ou apagar | Mesma proteção |

## Banco

| Onde | Problema | O que foi feito |
|---|---|---|
| `api/db.js:6-15` e `api/.env` | O código lia `DB_USER`, `DB_HOST` etc., mas o `.env` tinha `STRING_BD`: não conectava nem com o banco no ar | Uma variável só, `DATABASE_URL`, e banco local quando ela falta |
| `BANCO.sql:1-14` | `SESSAO` era criada antes de `sala`, de que depende: o script falhava | Ordem corrigida em `banco/esquema.sql` |
| `BANCO.sql` | Faltavam as tabelas de cliente, filme, gênero, ingresso e acesso, usadas em `server.js` | Criadas |
| `BANCO.sql:9` | `idFilme` sem chave estrangeira | `filme_id` com referência |
| `BANCO.sql:38-45` | `formapagamento` era cópia de `pagamento` | Voltou a ter descrição e acréscimo, como na primeira versão do script |
| `BANCO.sql:27-36` | O assento tinha um só estado, igual para todas as sessões | A ocupação vem do ingresso; `status` indica se o lugar está em uso |
| `api/server.js:291` | O ingresso guardava filme e quantidade, sem sessão nem lugar | Um ingresso por lugar, ligado à sessão; o filme vem da sessão |

## API

| Onde | Problema | O que foi feito |
|---|---|---|
| `api/index.js` e `api/server.js` | Dois servidores separados, cada um com metade das rotas e a mesma porta | Um servidor só |
| `api/index.js:286-291` | Sem `PORTA`, abria em porta aleatória, mas avisava "3000" | Porta 3000 por padrão, e a mensagem mostra a porta real |
| `api/index.js:8` | Cabeçalho CORS com erro de digitação (`Acess`) e repetido | Removido: site e API estão no mesmo endereço |
| `api/db.js:138-139` | Gravava a partir de `movie_id` e `room_id`, mas devolvia `idFilme` e `idSala` | Mesmos nomes na entrada e na saída |
| `api/index.js`, rotas PUT e DELETE | Diziam "sucesso" para registro inexistente | Respondem 404 |
| `api/index.js`, `parseInt` em cada rota | Id como `abc` virava erro 500 | Responde 400 |
| todas as rotas POST e PUT | Nenhuma validação: campo faltando virava erro 500 | Responde 400 e aponta o campo |
| `api/index.js:3` | `cors` não estava instalado nem declarado: o servidor nem ligava (`Cannot find module 'cors'`) | Não é mais necessário |
| `api/package.json` | Dependência `server` sem uso e nenhum teste | Dependências revistas e testes criados |
| `api/node_modules/` | 9.785 arquivos de bibliotecas versionados | Removidos; `npm install` baixa |

## Site

| Onde | Problema | O que foi feito |
|---|---|---|
| `js/filmes.js:1-28` | Filmes fixos no código: o site nunca usava a API | Tudo vem do banco |
| `js/filmes.js:10-13` | Só havia sessões em 16 e 17 de julho de 2025 | A programação de exemplo se renova todo dia |
| `js/filmes.js:56` | Botões de horário não faziam nada | Abrem o mapa de lugares e a compra |
| `index.html:20` e `js/filmes.js:3` | O mesmo filme tinha nomes diferentes na lista e nos detalhes | Uma fonte só |
| `contato.html`, `<form action="#">` | O formulário não enviava nada | Grava no banco |
| `imagens/` | Cartazes de filmes comerciais, protegidos por direito autoral | Filmes abertos e capas próprias |
| todas as páginas | Sem `viewport`: ruim no celular | Layout adaptável |
| `detalhes.html:46` | Calendário carregado de outro site, sem versão fixa | Botões de data, sem dependência |

## O que mudou para quem usava a API

Os endereços são os mesmos. Os nomes dos campos foram padronizados em minúsculas com `_`: `ClienteID` virou `id` ou `cliente_id`, `DuracaoMinutos` virou `duracao_minutos`, `idFilme` virou `filme_id`. Criar e atualizar devolvem o registro; excluir devolve 204.
