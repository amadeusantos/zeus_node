# 01b: `DELETE /users/:id` e `DELETE /roles/:id` precisam remover de verdade

**What to build:** depois de um DELETE que responde 204, o usuário ou a role deixa de existir: um GET por id responde 404 e a linha não está mais no banco. Hoje os dois endpoints respondem 204, mas o registro continua lá. Este bug foi encontrado durante as issues 02 e 03, e é corrigido antes de a refatoração continuar.

**Blocked by:** 01a

**Status:** done

- [ ] A causa foi encontrada e está explicada no commit da correção. Antes de corrigir, existe um teste que falha (vermelho) por causa do bug
- [ ] `DELETE /users/:id` remove o usuário; um GET por id depois disso retorna 404 `User not found`. As associações em `user_roles` também são removidas
- [ ] `DELETE /roles/:id` remove a role; um GET por id depois disso retorna 404 `Role not found.`. A definição do que acontece quando a role está associada a usuários é perguntada ao usuário se não for óbvia
- [ ] Se a causa afetar outras escritas (por exemplo, o PATCH ou o POST também não persistirem em algum caso), isso é reportado ao orquestrador, sem ampliar o escopo
- [ ] Todos os testes que já existem continuam passando

## Resultado

O bug não estava em produção. Os helpers de teste criavam um segundo `MikroORM.init()` ao lado do ORM do app. Com dois ORMs no mesmo processo, o metadata das entidades (`defineEntity` são singletons de módulo) apontava para o ORM errado, e o `UnitOfWork` descartava os DELETEs. A correção foi nos helpers, que agora reaproveitam o ORM do app (commit `d4af03a`).

Remover uma role em uso responde 204, e as linhas de `user_roles` somem por `ON DELETE CASCADE`. O usuário decidiu manter esse comportamento, e a issue 03 vai registrá-lo com um teste.
