# 04: Nova estrutura base: bootstrap, plugins e `common`

**What to build:** o app passa a ser montado pela nova estrutura do ADR-0001 (bootstrap separado do servidor, infraestrutura em plugins Fastify, `common` com os erros e a paginação), enquanto as rotas antigas continuam funcionando sobre ela. Para quem consome a API, nada muda. Spec: `../spec.md`, user stories 27, 29, 30, 35 a 38.

**Blocked by:** 02, 03

**Status:** ready-for-agent

- [ ] `bootstrap()` monta e retorna o app sem chamar `listen`; o servidor só chama `bootstrap()` e `listen`
- [ ] `APP_PORT` faz parte do env validado com Zod (default 3000)
- [ ] A configuração do MikroORM e o `initORM()` (que retorna o `em` e os repositórios tipados) ficam num lugar único, usado pela CLI e pelo app
- [ ] O plugin `orm` cria o `RequestContext` a cada requisição, decora `app.db` e fecha o ORM no `onClose`
- [ ] O plugin `error-handler` faz validação virar 422 (mesmo corpo), `AppError` virar o próprio `statusCode` com `{ message }` e qualquer outra coisa virar 500, registrada com o logger do Fastify (não `console.error`)
- [ ] O plugin `swagger` só é registrado com `NODE_ENV=dev`, com o mesmo título, descrição e `bearerAuth`
- [ ] `common` tem `AppError` e os erros genéricos (401, 403) e o helper de paginação. Os erros antigos estendem ou reaproveitam `AppError`, para que as rotas antigas continuem funcionando
- [ ] Todos os testes de contrato (01 a 03) passam **sem edição**
