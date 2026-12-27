# 01a: Exigir autenticação e admin nas rotas de `/users` e `/roles`

**What to build:** todas as rotas de `/users` e `/roles` passam a exigir um token válido de um usuário admin, como a spec já descreve (user story 8 e critérios das issues 02 e 03). Hoje elas estão abertas: o `preHandler` de autorização foi declarado dentro de `schema`, e o Fastify ignora o que está lá. Este é um bug de segurança encontrado durante as issues 02 e 03, e é corrigido antes de a refatoração continuar.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] Nas 10 rotas de `/users` e `/roles`, a autorização de admin roda de fato, com o `preHandler` nas opções da rota, fora de `schema`
- [ ] Sem token: 401 `Not authenticated`
- [ ] Token inválido: 401 `Token is invalid or expired`
- [ ] Usuário não-admin: 403 `User not authorized`
- [ ] Admin: o comportamento de cada rota não muda
- [ ] Testes HTTP cobrem as respostas 401 e 403 em todas as rotas de `/users` e `/roles` (pode ser um teste parametrizado por rota), num arquivo próprio de autorização
- [ ] A documentação Swagger continua marcando essas rotas com `bearerAuth`
- [ ] Todos os testes que já existem continuam passando
