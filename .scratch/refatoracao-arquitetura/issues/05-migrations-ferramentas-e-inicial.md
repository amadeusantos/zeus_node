# 05: Migrations: ferramentas e migration inicial

**What to build:** o schema do banco passa a ser versionado. O desenvolvedor cria e aplica migrations pela CLI, e uma migration inicial reproduz o schema atual. Spec: `../spec.md`, user stories 32 e 33.

**Blocked by:** 04

**Status:** ready-for-agent

- [ ] `@mikro-orm/migrations` está instalado e configurado na configuração compartilhada do ORM
- [ ] Há scripts npm para criar uma migration, aplicar as pendentes e ver o status
- [ ] A migration inicial cria `users`, `roles` e `user_roles` com as mesmas colunas, tamanhos, índices e unicidades de hoje
- [ ] Gerar uma migration logo depois da inicial não produz diferenças (o schema bate com as entidades)
- [ ] Há uma instrução documentada para marcar a migration inicial como aplicada num banco que já existe
- [ ] O setup de testes cria o schema aplicando as migrations
- [ ] Todos os testes de contrato passam sem edição
