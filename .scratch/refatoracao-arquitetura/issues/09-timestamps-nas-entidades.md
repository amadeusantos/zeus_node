# 09: Timestamps nas entidades

**What to build:** todas as entidades passam a registrar quando foram criadas e atualizadas, através de uma base comum, sem mudar as respostas da API. Spec: `../spec.md`, user story 31.

**Blocked by:** 05, 07

**Status:** ready-for-agent

- [ ] Há uma base comum de entidade em `common` com o id UUID, `created_at` e `updated_at`, usada por user e role
- [ ] `created_at` é preenchido na criação e `updated_at` em cada atualização
- [ ] Uma migration própria adiciona as colunas às tabelas que já existem, sem perder dados
- [ ] Os campos não aparecem nas respostas HTTP
- [ ] Os testes dos services verificam que os timestamps são preenchidos e atualizados
- [ ] Todos os testes de contrato passam sem edição
