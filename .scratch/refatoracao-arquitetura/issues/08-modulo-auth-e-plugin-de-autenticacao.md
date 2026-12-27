# 08: Módulo `auth` e plugin de autenticação

**What to build:** a autenticação passa para a nova estrutura. Um `AuthService` cuida do login e do usuário autenticado, e um plugin de autenticação disponibiliza os decorators `authenticate` e `requireAdmin`, usados em `preHandler` por todas as rotas protegidas. Spec: `../spec.md`, user stories 1 a 8, 28, 44.

**Blocked by:** 07

**Status:** ready-for-agent

- [ ] O plugin de autenticação registra o `@fastify/jwt` (HS512, validade de 1 dia, `sub` = id do usuário) e decora `authenticate` e `requireAdmin`
- [ ] `authenticate` preenche o `userPrincipal` da requisição só com as roles ativas, e rejeita usuários inativos ou removidos
- [ ] A distinção de erros continua: sem header retorna `Not authenticated`; qualquer outra falha retorna `Token is invalid or expired`
- [ ] `AuthService` verifica as credenciais (401 igual para e-mail inexistente e senha errada) e se o usuário está ativo (403)
- [ ] As rotas de `/auth`, `/users` e `/roles` usam os novos decorators; o mecanismo `authorization()` antigo é removido
- [ ] Os testes do `AuthService` cobrem credenciais válidas e inválidas, usuário inativo e o filtro de roles ativas
- [ ] Todos os testes de contrato passam sem edição
