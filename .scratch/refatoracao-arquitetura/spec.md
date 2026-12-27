# Spec: Refatoração para arquitetura modular (Fastify + MikroORM)

**Status:** ready-for-agent

**ADR:** `docs/adr/0001-arquitetura-modular-fastify-mikro-orm.md`

## Problem Statement

O Zeus Authority (API de usuários, roles e autenticação) funciona, mas a estrutura dificulta evoluir e verificar o código:

- A regra de negócio fica dentro dos handlers HTTP: hash de senha, unicidade de e-mail e de nome de role, sincronização de roles, verificação de credenciais.
- O acesso ao banco é feito por `RequestContext.getEntityManager()!` espalhado por rotas, validações e autenticação.
- As entidades ficam longe das features que as usam (`infrastructure/` separado de `api/`).
- Não há migrations: o schema do banco não é versionado e não há como criar o admin inicial de forma reprodutível.
- Não há nenhum teste. Qualquer mudança pode quebrar um contrato sem que ninguém perceba.

Quem mantém o projeto (e os agentes que trabalham nele) não tem uma forma padrão de adicionar um módulo nem de verificar que nada quebrou.

## Solution

Reestruturar o projeto conforme o ADR-0001, **sem mudar o comportamento externo**:

- Organizar o código em módulos por feature (`common`, `user`, `role`, `auth`), cada um com três camadas: rotas, service e repositório.
- Mover a infraestrutura transversal para plugins Fastify (ORM, autenticação, Swagger, tratamento de erros), e expor o banco por `app.db`.
- Versionar o schema com migrations e criar o admin inicial com um seeder.
- **Antes** de mexer na estrutura, criar testes de integração HTTP que fixam os contratos atuais. Eles devem continuar passando sem alteração do começo ao fim da refatoração.
- Junto com cada service extraído, criar testes dos services contra o banco de teste.

Para quem consome a API, nada muda: mesmas rotas, payloads, códigos de status e mensagens de erro.

## User Stories

### Consumidor da API (contratos preservados)

1. Como consumidor da API, quero que `POST /auth/authenticate` continue retornando `{ access_token, token_type: "Bearer", expires_in: 86400 }`, para que meus clientes não precisem mudar.
2. Como consumidor da API, quero que credenciais inválidas (e-mail inexistente ou senha errada) continuem retornando 401 com `Invalid email or password`, para que não seja possível descobrir quais e-mails existem.
3. Como consumidor da API, quero que um usuário inativo, mesmo com a senha correta, continue recebendo 403 `User account is inactive`.
4. Como consumidor da API, quero que `GET /auth/authenticated` continue retornando o usuário autenticado (id, full_name, email, is_admin e só as roles ativas).
5. Como consumidor da API, quero que uma requisição sem token continue retornando 401 `Not authenticated`.
6. Como consumidor da API, quero que um token inválido ou expirado continue retornando 401 `Token is invalid or expired`.
7. Como consumidor da API, quero que um token de um usuário que ficou inativo ou foi removido deixe de autenticar.
8. Como usuário não-admin, quero continuar recebendo 403 `User not authorized` nas rotas de `/users` e `/roles`.
9. Como admin, quero listar usuários com paginação (`page`, `size`, `ording` com `-` para ordem decrescente) e filtros (`email`, `active`, `full_name_contains` sem diferenciar maiúsculas), no mesmo formato `{ page, size, total_items, total_pages, result }`.
10. Como admin, quero criar um usuário com senha validada (mínimo de 8 caracteres, com maiúscula, minúscula, dígito e caractere especial) e receber 201 com o usuário e as roles dele.
11. Como admin, quero que criar um usuário com um e-mail já existente continue retornando 409 `User email already exists`.
12. Como admin, quero associar roles ao criar ou editar um usuário (`role_ids`), substituindo o conjunto anterior.
13. Como admin, quero buscar um usuário por id e receber 404 `User not found` se ele não existir.
14. Como admin, quero editar parcialmente um usuário (PATCH), e que trocar o e-mail para um que já existe retorne 409.
15. Como admin, quero remover um usuário e receber 204.
16. Como admin, quero listar roles com paginação e filtros (`name`, `active`).
17. Como admin, quero criar uma role e receber 201. Se o nome já existir, quero receber 409 `Role name already exists.`.
18. Como admin, quero buscar, editar parcialmente (PATCH, com a mesma checagem de nome duplicado) e remover roles, recebendo 404 `Role not found.` quando a role não existir.
19. Como consumidor da API, quero que um payload inválido continue retornando 422 com `details: { type, message, issues }`.
20. Como consumidor da API, quero que um erro inesperado continue retornando 500 `Internal server error.`, sem expor detalhes internos.
21. Como operador, quero que `GET /health` continue retornando `{ status: "ok" }`.
22. Como desenvolvedor, quero que o Swagger continue disponível em `/docs` só quando `NODE_ENV=dev`, com o esquema de autenticação `bearerAuth`.

### Desenvolvedor / mantenedor

23. Como desenvolvedor, quero que tudo de uma feature fique em um único diretório de módulo, para achar e mudar o código sem pular entre `api/` e `infrastructure/`.
24. Como desenvolvedor, quero que as rotas só cuidem de HTTP (validar, chamar o service, responder), para que fiquem curtas e fáceis de ler.
25. Como desenvolvedor, quero que as regras de negócio fiquem em services que recebem as dependências pelo construtor, para poder testá-las sem HTTP.
26. Como desenvolvedor, quero que as consultas (filtros e paginação) fiquem em repositórios próprios ligados às entidades, para reaproveitá-las.
27. Como desenvolvedor, quero acessar os repositórios por `app.db`, com um `em` isolado por requisição, sem `RequestContext.getEntityManager()!`.
28. Como desenvolvedor, quero declarar a necessidade de autenticação ou de admin de forma explícita na rota, usando decorators do plugin de autenticação.
29. Como desenvolvedor, quero uma classe base de erro de aplicação e erros específicos por módulo, todos traduzidos para HTTP por um único error handler.
30. Como desenvolvedor, quero que o error handler registre erros inesperados com o logger do Fastify, e não com `console.error`.
31. Como desenvolvedor, quero que as entidades compartilhem uma base comum (id UUID, `created_at`, `updated_at`).
32. Como desenvolvedor, quero gerar e aplicar migrations pela CLI do MikroORM, para versionar o schema.
33. Como desenvolvedor, quero uma migration inicial que reproduza o schema atual (`users`, `roles`, `user_roles`), para que bancos existentes continuem compatíveis.
34. Como desenvolvedor, quero um seeder que crie o admin inicial a partir de variáveis de ambiente, para conseguir usar a API num banco novo.
35. Como desenvolvedor, quero que a configuração do MikroORM seja a mesma para a CLI e para o app.
36. Como desenvolvedor, quero que o ambiente seja validado com Zod na inicialização, como já acontece hoje.
37. Como desenvolvedor, quero que `bootstrap()` monte o app sem chamar `listen`, para reaproveitá-lo nos testes.
38. Como desenvolvedor, quero que o app feche o ORM ao encerrar (`onClose`), para que os testes não deixem conexões abertas.
39. Como desenvolvedor, quero remover dependências que não são mais usadas (`reflect-metadata`, `@mikro-orm/reflection`).

### Testes

40. Como desenvolvedor, quero rodar `npm test` e ter testes HTTP cobrindo todos os contratos listados acima, para refatorar com segurança.
41. Como desenvolvedor, quero que os testes usem um Postgres de teste separado, definido no docker-compose, para não sujar o banco de desenvolvimento.
42. Como desenvolvedor, quero que o schema do banco de teste seja recriado a cada execução e os dados limpos entre testes, para que os testes não dependam uns dos outros.
43. Como desenvolvedor, quero helpers de teste para criar um admin ou um usuário comum e obter o token, para que os testes fiquem curtos.
44. Como desenvolvedor, quero testes dos services (UserService, RoleService, AuthService) contra o banco de teste, para validar as regras de negócio sem HTTP.

## Implementation Decisions

- **Estrutura:** segue o ADR-0001.
  - Módulos `common`, `user`, `role` e `auth`.
  - Plugins `orm`, `auth`, `swagger` e `error-handler`.
  - Bootstrap separado de `server`.
  - Configuração do ORM e `initORM()` na raiz do código-fonte.
- **Contratos HTTP congelados:** rotas, querystrings (incluindo o nome `ording`), payloads, códigos de status e textos de erro ficam exatamente como hoje. Isso inclui as diferenças de pontuação entre módulos (as mensagens de role terminam em `.`, as de user não).
- **Entidades:**
  - Continuam com `defineEntity`, uma por módulo, com os mesmos nomes de tabela (`users`, `roles`, pivot `user_roles`), colunas, tamanhos, índices e unicidades.
  - A base comum adiciona `created_at` e `updated_at`. **Essa é a única mudança de schema**, aplicada por uma migration própria depois da migration inicial.
  - Esses campos não aparecem nas respostas, que continuam com os schemas Zod de saída atuais.
- **Repositórios:**
  - `UserRepository` e `RoleRepository` estendem `EntityRepository` e são ligados às entidades via `repository`.
  - A paginação genérica (offset/limit, ordenação por `campo` ou `-campo`, contagem total) vira um helper em `common`, usado pelos repositórios.
- **Services:** recebem as dependências pelo construtor.
  - **UserService:** listar com filtros, criar (verifica a unicidade do e-mail, gera o hash argon2 com o salt de `ARGON2_SALT_LENGTH`, sincroniza as roles), buscar por id, atualizar (verifica a unicidade se o e-mail mudar, sincroniza as roles) e remover.
  - **RoleService:** listar, criar, buscar, atualizar e remover, verificando a unicidade do nome.
  - **AuthService:** autenticar (verifica as credenciais e se o usuário está ativo) e carregar o usuário autenticado com as roles ativas.
  - A assinatura do JWT continua sendo feita pelo `@fastify/jwt` (`sub` = id do usuário, HS512, validade de 1 dia).
- **Plugin `orm`:**
  - Inicializa o ORM, cria o `RequestContext` no `onRequest`, decora `app.db` com o `em` e os repositórios tipados, e fecha o ORM no `onClose`.
  - Encapsulado com `fastify-plugin`.
- **Plugin `auth`:**
  - Registra o `@fastify/jwt` e decora `authenticate` e `requireAdmin`, que as rotas usam em `preHandler`.
  - Preenche o `userPrincipal` da requisição como hoje.
  - Mantém a distinção atual de erros: sem header retorna `Not authenticated`; qualquer outra falha retorna `Token is invalid or expired`.
- **Plugin `error-handler`:**
  - Validação do Zod retorna 422 com o mesmo corpo de hoje.
  - `AppError` retorna o próprio `statusCode` e `{ message }`.
  - Qualquer outra coisa retorna 500 e é registrada com `request.log.error`.
- **Migrations e seeder:**
  - Adicionar `@mikro-orm/migrations` e `@mikro-orm/seeder`, e scripts npm para criar e aplicar migrations e rodar o seeder.
  - A migration inicial reproduz o schema atual. Um banco que já existe pode marcá-la como aplicada.
  - O seeder do admin lê `ADMIN_EMAIL` e `ADMIN_PASSWORD` (variáveis novas no env e no `.env.example`) e é idempotente.
- **Ambiente de teste:**
  - Um serviço Postgres de teste novo no docker-compose, em outra porta.
  - O Vitest carrega o env de teste, e um setup global recria o schema.
- **Ordem da migração:** primeiro os testes HTTP sobre o código atual. Depois a extração estrutural, módulo a módulo, sempre com os testes verdes. Por último, a limpeza dos diretórios e das dependências antigas.

## Testing Decisions

- **Um bom teste** verifica só o comportamento externo da unidade testada (resposta HTTP, ou o retorno e os erros de um método do service, e o estado resultante no banco), nunca os detalhes de implementação, como quais métodos do repositório foram chamados. Os testes não usam mocks do ORM: eles rodam contra o Postgres de teste.
- **Testes HTTP (contratos):**
  - Usam `app.inject()` sobre `bootstrap()`, um arquivo por módulo (`auth`, `users`, `roles`) e mais `health` e erros genéricos.
  - São escritos **contra o código atual, antes da refatoração**, e não podem ser editados durante a refatoração. Se um teste precisar mudar, é sinal de que um contrato quebrou.
  - Cobrem todas as user stories de 1 a 22, incluindo os caminhos de erro (401, 403, 404, 409, 422).
- **Testes de services:**
  - Instanciam UserService, RoleService e AuthService com repositórios reais do banco de teste (um `em` com fork por teste).
  - São escritos junto com a extração de cada service.
  - Focam nas regras: unicidade, hash e verificação de senha, sincronização de roles, filtro de roles ativas e tratamento de usuário inativo.
- **Isolamento:** o schema é recriado uma vez por execução, os dados são limpos entre os testes, e os helpers criam os usuários e emitem os tokens.
- **Código existente como referência:** não existe nenhum teste hoje. Esta spec define o padrão inicial do projeto.

## Out of Scope

- Mudar qualquer contrato HTTP. Isso inclui renomear `ording` para `ordering` e padronizar a pontuação das mensagens.
- Corrigir um comportamento conhecido: o filtro `active` usa `z.coerce.boolean()`, então `?active=false` vira `true`. Os testes devem **registrar** o comportamento atual, e a correção fica para um ticket separado depois da refatoração.
- Novas funcionalidades: refresh token, permissões por role nas rotas, troca de senha, soft delete.
- Injeção de dependências com container (awilix).
- CI e Dockerfile da aplicação.
- Lint e formatação automatizados.

## Further Notes

- Não existe `GLOSSARY.md` ainda. Os termos usados aqui seguem o código: user, role, admin (`is_admin`), user principal, authenticate.
- O título do Swagger ("Zeus Authority") e a descrição continuam os mesmos.
- O `server.ts` hoje lê `APP_PORT` direto de `process.env`. Com a refatoração, ele passa a fazer parte do schema de env validado, com default 3000, sem mudar o comportamento.
- Hoje, na criação de um usuário com `role_ids`, `syncRoles` dá `flush` antes do `persist`. No service, a criação deve ser atômica: um único `flush` ao final.
