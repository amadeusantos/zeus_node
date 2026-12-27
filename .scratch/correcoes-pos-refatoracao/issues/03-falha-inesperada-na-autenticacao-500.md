# 03: Falha inesperada durante a autenticação deve responder 500, não 401

**What to build:** se algo inesperado falhar enquanto uma rota protegida autentica a requisição (por exemplo, o banco cair ao carregar o usuário), a API responde 500 `Internal server error.` e registra o erro no log, em vez de responder 401 `Token is invalid or expired`. Hoje o `catch` do `authenticate` (plugin de autenticação) transforma qualquer erro em token inválido, o que esconde falhas de infraestrutura.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Sem header de autorização continua 401 `Not authenticated`
- [ ] Token malformado, com assinatura inválida ou expirado continua 401 `Token is invalid or expired`
- [ ] Token válido de um usuário que ficou inativo ou foi removido continua 401 `Token is invalid or expired`. Esse comportamento está registrado em `tests/auth.test.ts` e **não muda** neste ticket
- [ ] Qualquer outro erro (por exemplo, uma falha ao consultar o banco) deixa de ser capturado como token inválido e segue para o error handler: 500 `Internal server error.`, registrado com o logger do Fastify
- [ ] Um teste provoca a falha inesperada de forma determinística e verifica o 500, sem depender de derrubar o banco de verdade
- [ ] Todos os testes que já existem passam sem edição
