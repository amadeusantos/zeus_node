# 10: Seeder do admin inicial

**What to build:** num banco novo, o desenvolvedor roda as migrations e o seeder e já consegue autenticar como admin, com as credenciais vindas do ambiente. Spec: `../spec.md`, user story 34.

**Blocked by:** 05, 07

**Status:** ready-for-agent

- [ ] `@mikro-orm/seeder` está instalado e configurado, com um script npm para rodar o seeder
- [ ] `ADMIN_EMAIL` e `ADMIN_PASSWORD` estão no schema do env (obrigatórias só para o seeder) e no `.env.example`
- [ ] O seeder cria um admin ativo com a senha gerada pelo mesmo hash do `UserService`
- [ ] Rodar o seeder de novo não duplica o admin nem dá erro
- [ ] Um teste verifica que, depois do seeder, `POST /auth/authenticate` com essas credenciais funciona
