# 01: Filtro `?active=false` precisa filtrar os inativos

**What to build:** quem consome a API consegue listar só os usuários ou só as roles inativas com `?active=false`. Hoje o `z.coerce.boolean()` transforma qualquer string que não seja vazia em `true`, inclusive `"false"`, então `?active=false` devolve os ativos. O bug foi registrado nos testes de contrato da refatoração (marcado como "KNOWN BUG").

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] `GET /users?active=false` e `GET /roles?active=false` devolvem só os registros inativos
- [ ] `?active=true` continua devolvendo só os ativos, e sem o parâmetro a listagem não filtra por `active`
- [ ] Um valor inválido em `active` (por exemplo `?active=talvez`) responde 422 com o corpo de validação de sempre (`details: { type, message, issues }`). Se houver dúvida sobre quais valores aceitar (por exemplo `1`/`0`), pergunte antes de implementar
- [ ] Os testes de contrato que registram o bug (em `tests/users.test.ts` e `tests/roles.test.ts`) são atualizados para o comportamento correto, e o comentário de "KNOWN BUG" sai. Esta é a única edição de testes de contrato permitida neste ticket
- [ ] Todos os outros testes passam sem edição
