# 02: Testes de contrato de `/users`

**What to build:** testes HTTP que fixam o comportamento atual de todas as rotas de `/users`, para servir de rede de segurança da refatoração. Spec: `../spec.md`, user stories 8 a 15.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] Um usuário não-admin recebe 403 `User not authorized`; sem token, a resposta é 401
- [ ] A listagem retorna paginação (`page`, `size`, `total_items`, `total_pages`, `result`), ordena por `ording` (`campo` / `-campo`) e filtra por `email`, `active` e `full_name_contains` (sem diferenciar maiúsculas)
- [ ] Um teste registra o comportamento **atual** de `?active=false`, que hoje filtra como `true`, com um comentário apontando que é um bug conhecido e fora do escopo
- [ ] A criação retorna 201 com as roles; senhas fracas retornam 422; e-mail duplicado retorna 409 `User email already exists`; `role_ids` associa as roles
- [ ] A busca por id retorna o usuário com as roles, ou 404 `User not found`
- [ ] O PATCH atualiza parcialmente; mudar para um e-mail que já existe retorna 409; `role_ids` substitui o conjunto de roles
- [ ] O DELETE retorna 204, e o usuário deixa de existir
- [ ] Os testes passam contra o código atual
