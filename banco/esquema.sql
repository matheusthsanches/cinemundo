-- Esquema do CineMundo (PostgreSQL).
-- Pode ser executado mais de uma vez: só cria o que ainda não existe.

CREATE TABLE IF NOT EXISTS genero (
  id    INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nome  VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS filme (
  id               INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  titulo           VARCHAR(120) NOT NULL UNIQUE,
  sinopse          VARCHAR(1000),
  duracao_minutos  INT CHECK (duracao_minutos > 0),
  classificacao    VARCHAR(20),
  capa             VARCHAR(300),
  trailer          VARCHAR(300),
  genero_id        INT REFERENCES genero(id)
);

CREATE TABLE IF NOT EXISTS sala (
  id              INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nome_sala       VARCHAR(15) NOT NULL UNIQUE,
  capacidade      INT NOT NULL CHECK (capacidade > 0),
  tipo_projecao   VARCHAR(20) NOT NULL,
  tipo_sala       VARCHAR(20) NOT NULL,
  acessibilidade  BOOLEAN NOT NULL
);

-- status = o assento pode ser vendido (FALSE quando está em manutenção).
-- A ocupação não fica aqui, porque ela muda a cada sessão: ver ingresso.
CREATE TABLE IF NOT EXISTS assento (
  id            INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  numero        INT NOT NULL CHECK (numero > 0),
  status        BOOLEAN NOT NULL DEFAULT TRUE,
  tipo_assento  VARCHAR(15),
  sala_id       INT NOT NULL REFERENCES sala(id) ON DELETE CASCADE,
  UNIQUE (sala_id, numero)
);

CREATE TABLE IF NOT EXISTS sessao (
  id               INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  data             DATE NOT NULL,
  horario_inicial  TIME NOT NULL,
  horario_final    TIME NOT NULL,
  lingua_origem    VARCHAR(15) NOT NULL,
  lingua_legenda   VARCHAR(15),
  lingua_dublagem  VARCHAR(15),
  preco            NUMERIC(10,2) NOT NULL CHECK (preco >= 0),
  filme_id         INT NOT NULL REFERENCES filme(id),
  sala_id          INT NOT NULL REFERENCES sala(id),
  CHECK (horario_final > horario_inicial),
  UNIQUE (sala_id, data, horario_inicial)
);

CREATE TABLE IF NOT EXISTS cliente (
  id        INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nome      VARCHAR(100) NOT NULL,
  email     VARCHAR(150) NOT NULL UNIQUE,
  telefone  VARCHAR(20)
);

CREATE TABLE IF NOT EXISTS acesso (
  id          INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cliente_id  INT NOT NULL UNIQUE REFERENCES cliente(id) ON DELETE CASCADE,
  senha_hash  VARCHAR(200) NOT NULL
);

CREATE TABLE IF NOT EXISTS formapagamento (
  id               INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  descricao        VARCHAR(50) NOT NULL UNIQUE,
  valor_acrescimo  NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (valor_acrescimo >= 0)
);

CREATE TABLE IF NOT EXISTS pagamento (
  id                 INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  data_hora          TIMESTAMPTZ NOT NULL DEFAULT now(),
  valor_pago         NUMERIC(10,2) NOT NULL CHECK (valor_pago >= 0),
  formapagamento_id  INT NOT NULL REFERENCES formapagamento(id)
);

-- Um ingresso por assento. O UNIQUE impede vender o mesmo lugar duas vezes,
-- mesmo que duas pessoas comprem no mesmo instante.
CREATE TABLE IF NOT EXISTS ingresso (
  id            INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cliente_id    INT NOT NULL REFERENCES cliente(id),
  sessao_id     INT NOT NULL REFERENCES sessao(id),
  assento_id    INT NOT NULL REFERENCES assento(id),
  pagamento_id  INT REFERENCES pagamento(id),
  UNIQUE (sessao_id, assento_id)
);

CREATE TABLE IF NOT EXISTS contato (
  id         INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nome       VARCHAR(100) NOT NULL,
  email      VARCHAR(150) NOT NULL,
  mensagem   VARCHAR(2000) NOT NULL,
  data_hora  TIMESTAMPTZ NOT NULL DEFAULT now()
);
