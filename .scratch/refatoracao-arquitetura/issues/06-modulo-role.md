# 06: Módulo `role`

**What to build:** a feature de roles é reescrita como o primeiro módulo da nova estrutura (entidade, repositório, service, rotas e erros no mesmo módulo), com o comportamento externo idêntico. Spec: `../spec.md`, user stories 16 a 18, 23 a 26, 44.

**Blocked by:** 04

**Status:** ready-for-agent

- [ ] A entidade de role fica no módulo, continua com `defineEntity` e não muda nada no schema
- [ ] `RoleRepository` estende `EntityRepository`, é ligado à entidade e concentra os filtros e a paginação
- [ ] `RoleService` recebe as dependências pelo construtor e implementa listar, criar, buscar, atualizar e remover, verificando a unicidade do nome
- [ ] As rotas de role só cuidam de HTTP e acessam os dados via service e `app.db`, sem `RequestContext.getEntityManager()`
- [ ] Os erros de role estendem `AppError` com as mesmas mensagens
- [ ] A autorização continua com o mecanismo atual (a troca é no ticket 08)
- [ ] Os testes do `RoleService` rodam contra o banco de teste e cobrem a unicidade do nome, o 404 e a atualização parcial
- [ ] Todos os testes de contrato passam sem edição; o código antigo de roles é removido
