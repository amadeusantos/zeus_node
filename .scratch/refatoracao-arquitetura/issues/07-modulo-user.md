# 07: Módulo `user`

**What to build:** a feature de usuários é reescrita na nova estrutura, com o comportamento externo idêntico e a criação de usuário com roles feita de forma atômica. Spec: `../spec.md`, user stories 9 a 15, 23 a 26, 44.

**Blocked by:** 06

**Status:** ready-for-agent

- [ ] A entidade de user fica no módulo, referencia a role do módulo `role` e não muda nada no schema (incluindo a pivot `user_roles`)
- [ ] `UserRepository` concentra os filtros (`email`, `active`, `full_name_contains`) e a paginação
- [ ] `UserService` implementa listar, criar (verifica a unicidade do e-mail, gera o hash argon2 com `ARGON2_SALT_LENGTH`, sincroniza as roles), buscar, atualizar (verifica a unicidade se o e-mail mudar, sincroniza as roles) e remover
- [ ] A criação de um usuário com roles faz um único `flush` no final
- [ ] As rotas de user só cuidam de HTTP, sem `RequestContext.getEntityManager()`
- [ ] Os erros de user estendem `AppError` com as mesmas mensagens
- [ ] Os testes do `UserService` cobrem a unicidade do e-mail na criação e na atualização, o hash da senha (não fica salvo em texto puro e é verificável), a substituição das roles e o 404
- [ ] Todos os testes de contrato passam sem edição; o código antigo de users é removido
