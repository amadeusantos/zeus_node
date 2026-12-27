# 03: Testes de contrato de `/roles` e erros genéricos

**What to build:** testes HTTP que fixam o comportamento atual de todas as rotas de `/roles` e o formato dos erros genéricos (422 e 500). Spec: `../spec.md`, user stories 16 a 20.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] Um usuário não-admin recebe 403; sem token, a resposta é 401
- [ ] A listagem retorna paginação e filtra por `name` e `active`
- [ ] A criação retorna 201; nome duplicado retorna 409 `Role name already exists.` (com ponto final)
- [ ] A busca, o PATCH (com a checagem de nome duplicado) e o DELETE (204) funcionam; uma role inexistente retorna 404 `Role not found.`
- [ ] Um payload inválido retorna 422 com `details: { type, message, issues }`
- [ ] Um erro inesperado retorna 500 `Internal server error.`, sem expor detalhes internos (provocado de um jeito que não exija mudar código de produção, ou com uma rota registrada só no teste)
- [ ] Os testes passam contra o código atual
