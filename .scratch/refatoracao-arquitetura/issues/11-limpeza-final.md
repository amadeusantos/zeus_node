# 11: Limpeza final

**What to build:** não sobra nada da estrutura antiga. O projeto segue o ADR-0001 de ponta a ponta e não tem mais dependências sem uso. Spec: `../spec.md`, user story 39.

**Blocked by:** 08, 09, 10

**Status:** ready-for-agent

- [ ] Os diretórios antigos (`api`, `infrastructure`) foram removidos e nada os referencia
- [ ] `reflect-metadata` e `@mikro-orm/reflection` saíram das dependências e do código
- [ ] `npm run build` compila sem erros e `npm run dev` sobe o servidor
- [ ] A estrutura final bate com o ADR-0001; se houver alguma divergência justificada, ela foi registrada no ADR
- [ ] Todos os testes de contrato e de services passam sem edição dos testes de contrato
