## Agent skills

### Issue tracker

Issues live as local markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Arquitetura

Módulos por feature em `src/modules/<feature>/`, com três camadas: rotas, service e repositório. A infraestrutura (ORM, auth, swagger, erros) fica em `src/plugins/` e o banco é acessado por `app.db`. Veja `docs/adr/0001-arquitetura-modular-fastify-mikro-orm.md`.

## Como trabalhar nas issues

- **Commits sem assinatura:** não adicione `Co-Authored-By`, "Generated with Claude Code" nem nenhuma outra linha de atribuição em commits ou PRs.
- **Pergunte em vez de assumir:** se uma decisão não estiver no ticket, na spec ou nos ADRs, pergunte antes de implementar.
- **Um branch por issue:** antes de começar um ticket, crie um branch chamado `issue/<NN>-<slug>`, por exemplo `issue/01-ambiente-de-testes-e-contratos-auth`.
- **Modelo por fase:** o Opus faz o planejamento (`/to-spec`, `/to-tickets`, ADRs) e a revisão (`/code-review`); o Sonnet faz a implementação (`/implement`, `/tdd`). Se o modelo da sessão não for o da fase, avise o usuário antes de começar.
- **Tamanho de commit:** no máximo cerca de 800 linhas alteradas por commit. Se passar disso, divida em commits menores e coerentes. Arquivos gerados (migrations geradas, `dist/`) e lockfiles (`package-lock.json`, `skills-lock.json`) não entram nessa conta.
