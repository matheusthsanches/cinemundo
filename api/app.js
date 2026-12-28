// Monta o servidor: site estático + API. Não abre porta, para os testes poderem usá-lo.
const crypto = require("node:crypto");
const path = require("node:path");
const express = require("express");
const { rateLimit } = require("express-rate-limit");
const recursos = require("./recursos");
const { criarCrud } = require("./crud");
const { criarBilheteria } = require("./bilheteria");
const { criarPainel } = require("./painel");
const { ErroApi, tratarErros } = require("./erros");

const resumo = (texto) => crypto.createHash("sha256").update(texto).digest();

function criarApp(db, { adminKey, proxies = 0, enviosPorMinuto = 20 } = {}) {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", proxies);
  app.use(express.json({ limit: "20kb" }));

  // Sem ADMIN_KEY (uso local) tudo fica liberado para quem quiser experimentar.
  const exigirAdmin = (request, response, next) => {
    if (!adminKey) return next();
    const enviada = request.get("x-admin-key") ?? "";
    if (crypto.timingSafeEqual(resumo(enviada), resumo(adminKey))) return next();
    throw new ErroApi(401, "Rota administrativa: envie a chave no cabeçalho x-admin-key.");
  };

  const limitarEnvios = rateLimit({
    windowMs: 60_000,
    limit: enviosPorMinuto,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { erro: "Muitos envios seguidos. Espere um minuto." },
  });

  app.use(express.static(path.join(__dirname, "..", "public")));
  app.use(criarBilheteria(db, { exigirAdmin, limitarEnvios }));
  app.use(criarPainel(db, { exigirAdmin }));
  for (const [tabela, recurso] of Object.entries(recursos)) {
    app.use(`/${tabela}`, criarCrud(db, tabela, recurso, exigirAdmin));
  }

  app.use((request, response) => response.status(404).json({ erro: "Rota não encontrada." }));
  app.use(tratarErros);
  return app;
}

module.exports = { criarApp };
