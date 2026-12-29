# Mudanças em relação à primeira versão

## Segurança

| Antes | Agora |
|---|---|
| Configuração do banco dentro do repositório | Variáveis de ambiente, com um `.env.example` de modelo |
| `GET /acesso` devolvia o hash das senhas | A API nunca devolve o hash |
| Quem chamava a API enviava o hash pronto | A API recebe a senha e gera o hash com scrypt e sal |
| Dados de clientes abertos a qualquer pessoa | A leitura exige `ADMIN_KEY`, obrigatória com banco externo |
| Qualquer pessoa podia criar, alterar ou apagar cadastros | Mesma proteção por chave |

## Banco

| Antes | Agora |
|---|---|
| SQL Server, com variáveis de conexão que não batiam com o código | PostgreSQL, com uma variável só (`DATABASE_URL`) e banco local quando ela falta |
| O script criava `sessao` antes de `sala` e falhava | Tabelas na ordem certa, em `banco/esquema.sql` |
| Faltavam as tabelas de cliente, filme, gênero, ingresso e acesso | Esquema completo |
| A sessão guardava o filme sem chave estrangeira | `filme_id` com referência |
| `formapagamento` era cópia de `pagamento` | Tem descrição e acréscimo |
| Um estado por assento, igual em todas as sessões | A ocupação vem do ingresso; `status` indica se o lugar está em uso |
| O ingresso guardava filme e quantidade | Um ingresso por lugar, ligado à sessão |

## API

| Antes | Agora |
|---|---|
| Dois servidores, cada um com parte das rotas | Um servidor só |
| Sem a variável de porta, abria em porta aleatória | Porta 3000 por padrão |
| CORS configurado com erro e com pacote não declarado | Não é necessário: site e API ficam no mesmo endereço |
| Nomes de campos diferentes na entrada e na saída | Os mesmos nomes nos dois sentidos |
| Alterar ou excluir registro inexistente dava "sucesso" | Responde 404 |
| Id inválido ou campo faltando virava erro 500 | Responde 400 e aponta o campo |
| Nenhum teste | 30 testes automáticos |
| `node_modules` versionado | Instalado com `npm install` |

## Site

| Antes | Agora |
|---|---|
| Filmes e datas fixos no código | Tudo vem do banco, e a programação de exemplo se renova todo dia |
| Botões de horário sem ação | Abrem o mapa de lugares e a compra |
| O formulário de contato não enviava nada | Grava no banco |
| Cartazes de filmes comerciais | Filmes abertos e capas próprias |
| Layout ruim no celular | Layout adaptável |
| Calendário carregado de outro site | Botões de data, sem dependência |

## Nomes dos campos

Os endereços da API continuam os mesmos. Os campos seguem um padrão em minúsculas com `_`: `ClienteID` passou a ser `id` ou `cliente_id`, `DuracaoMinutos` passou a ser `duracao_minutos` e `idFilme` passou a ser `filme_id`.
