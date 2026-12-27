# 01: Atualizar dependências para zerar as vulnerabilidades do `npm audit`

**What to build:** o projeto passa a ter `npm audit` sem nenhuma vulnerabilidade, atualizando os pacotes dentro das versões que o `package.json` já permite (sem trocar de versão major). O comportamento da API não muda.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

## Situação em 2026-12-27 (`npm audit`)

7 vulnerabilidades: 4 high, 2 moderate, 1 low. Todas têm correção sem mudança de major.

| Pacote | Gravidade | Direto? | Problema | Origem |
|---|---|---|---|---|
| `@mikro-orm/sql` | high | não | SQL injection por identificadores controlados em runtime e chaves de JSON path | `@mikro-orm/postgresql`, `@mikro-orm/migrations` |
| `kysely` | high | não | injeção por JSON path em `JSONPathBuilder.key()` / `.at()` | `@mikro-orm/sql` |
| `@mikro-orm/postgresql` | high | sim | depende das versões vulneráveis acima | — |
| `@mikro-orm/migrations` | high | sim | depende das versões vulneráveis acima | — |
| `minimatch` | moderate | não | negação de serviço por expansão de padrões; `escape()` incorreto | dependência transitiva |
| `glob` | moderate | não | `ignore` sem o limite de `braceExpandMax` | dependência transitiva |
| `esbuild` | low | não | leitura de arquivos pelo servidor de dev no Windows | `tsx` / `vitest` |

O MikroORM está em 7.0.6, e a versão atual dentro do `^7` é 7.2.16.

## Critérios de aceite

- [ ] `npm audit` termina com `found 0 vulnerabilities`
- [ ] Nenhuma dependência muda de major. Se alguma vulnerabilidade só tiver correção com mudança de major, pare e pergunte antes
- [ ] Todos os pacotes `@mikro-orm/*` (`core`, `postgresql`, `migrations`, `seeder`, `cli`) ficam **na mesma versão**, inclusive no `package.json`. O MikroORM não funciona com versões misturadas
- [ ] O `package-lock.json` fica sincronizado com o `package.json`, incluindo o campo `engines` que a issue 04 de correções adicionou e que ainda não está no lockfile
- [ ] `npm ci` a partir de um `node_modules` vazio funciona
- [ ] A atualização do MikroORM não exige migration nova: o schema gerado pelas migrations continua igual ao das entidades (diff vazio contra o banco de teste)
- [ ] `npx tsc --noEmit`, `npx tsc -p tsconfig.test.json`, `npm run build` e `npm test -- --run` passam, **sem editar testes**
- [ ] O servidor sobe com `npm run build` + `npm start` e `/health` responde `{"status":"ok"}`; `npm run seed` continua funcionando
- [ ] Os commits seguem a regra de tamanho do `CLAUDE.md` (o lockfile não entra na conta)

## Fora do escopo

Atualizações de major que aparecem no `npm outdated` mas não têm vulnerabilidade: `vitest` 5, `typescript` 7, `fastify-type-provider-zod` 7, `fastify-plugin` 6, `argon2` 0.45 e `@types/node` 26. Cada uma pode virar um ticket próprio.
