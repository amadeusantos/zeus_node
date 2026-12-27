# ADR-0001: Arquitetura modular por feature (Fastify + MikroORM)

- **Status:** aceito
- **Data:** 2026-12-27

## Contexto

O código atual separa `src/api/` (rotas, schemas, validações) de `src/infrastructure/mikro-orm/` (entidades), com regras de negócio dentro dos handlers e `RequestContext.getEntityManager()!` espalhado. Não há migrations, seeders nem testes. Decidimos não nos prender à estrutura atual e adotar o padrão mais comum para Fastify + MikroORM.

## Decisão

### Estrutura

Organização **por feature (módulo)**, seguindo o guia oficial do MikroORM com Fastify:

```
src/
├── server.ts                  # listen
├── app.ts                     # bootstrap(): monta e retorna o app (reutilizado nos testes)
├── config/env.ts              # env validado com Zod
├── db.ts                      # initORM(): { orm, em, user, role } (repositórios tipados)
├── mikro-orm.config.ts        # usado pela CLI e pelo app
├── plugins/                   # infraestrutura transversal (fastify-plugin)
│   ├── orm.ts                 #   RequestContext por request + decorate('db')
│   ├── auth.ts                #   @fastify/jwt + decorators authenticate / requireAdmin
│   ├── swagger.ts
│   └── error-handler.ts
├── modules/
│   ├── common/                # base.entity.ts, errors.ts, pagination.ts
│   ├── user/                  # user.entity | .repository | .service | .schemas | .routes | .errors
│   ├── role/
│   └── auth/
├── migrations/
└── seeders/
test/
```

### Camadas: rotas, service e repositório

- **`*.routes.ts`**: só HTTP. Valida a entrada com Zod (via `fastify-type-provider-zod`), chama o service e serializa a saída. Não tem regra de negócio nem acesso direto ao `em`.
- **`*.service.ts`**: as regras de negócio (hash de senha, unicidade de e-mail, sincronização de roles). Recebe as dependências pelo construtor, por exemplo `new UserService(app.db)`, para poder ser testado sem HTTP.
- **`*.repository.ts`**: estende `EntityRepository<T>` e concentra as consultas (filtros, paginação). É ligado à entidade via `repository: () => UserRepository` no `defineEntity`.

### Acesso ao banco

- O plugin `plugins/orm.ts` chama `initORM()`, registra o hook `onRequest` com `RequestContext.create(orm.em, done)`, decora `app.db` e fecha o ORM no `onClose`.
- O código acessa os repositórios por `app.db.<entidade>`. O `RequestContext` garante um `em` isolado por requisição. Não se usa `RequestContext.getEntityManager()` fora do plugin.

### Entidades

- Definidas com `defineEntity` (a forma recomendada no MikroORM v7), cada uma no seu módulo (`modules/<feature>/<feature>.entity.ts`). Campos comuns ficam em `modules/common/base.entity.ts`.
- Como não usamos decorators, `reflect-metadata` e `@mikro-orm/reflection` podem ser removidos.

### Erros

- Uma classe base `AppError(statusCode, message)` fica em `modules/common/errors.ts`, e cada módulo tem seus próprios erros em `<feature>.errors.ts`.
- `plugins/error-handler.ts` traduz os erros: validação do Zod vira 422, `AppError` vira o próprio `statusCode` e qualquer outra coisa vira 500, registrada no log com `request.log`.

### Schema do banco

- Alterações de schema são feitas só por **migrations** (`@mikro-orm/migrations`).
- Dados iniciais, como o admin, vêm de **seeders** (`@mikro-orm/seeder`).

### Testes

- Testes de integração com **Vitest**, chamando `app.inject()` sobre o app retornado por `bootstrap()`.
- Rodam contra um **Postgres de teste definido no `docker-compose.yml`**, separado do banco de desenvolvimento. O schema é recriado a cada execução.

## Consequências

- Cada feature fica em um único diretório, então adicionar um módulo significa copiar a mesma forma.
- As regras de negócio podem ser testadas sem HTTP, e as rotas ficam finas.
- Há mais arquivos por módulo do que hoje. Se um service ficar trivial, ele pode só repassar a chamada ao repositório.
- A migração do código atual é uma reescrita estrutural. As rotas e os contratos HTTP de `/users`, `/roles` e `/auth` devem continuar iguais.
- Alternativas descartadas: rotas chamando o repositório direto (os handlers ficariam gordos) e injeção de dependências com `@fastify/awilix` (uma dependência e configuração extras sem ganho claro neste tamanho de projeto).

## Notas de implementação

Divergências pequenas e justificadas entre a estrutura final e o texto acima. As decisões do ADR continuam valendo.

- **Hash de senha em `user.password.ts`.** `hashPassword` fica em `modules/user/user.password.ts`, fora do `UserService`, para o seeder do admin reutilizar o mesmo hash argon2 sem instanciar o service. A política de senha (`PasswordSchema`) fica em `user.schemas.ts` pelo mesmo motivo.
- **`UserService` e `RoleService` recebem o `em`.** Além do repositório, o construtor recebe o `EntityManager` (`new UserService(app.db.user, app.db.em)`), porque o `flush` é responsabilidade do service. O `AuthService` só precisa do `UserRepository`.
- **Base comum como entidade abstrata.** `modules/common/base.entity.ts` define `BaseEntity` com `defineEntity({ abstract: true })`, com `id` (UUID), `created_at` e `updated_at`, e as entidades a estendem.
- **Seeders.** `DatabaseSeeder` chama o `AdminSeeder`, que lê `ADMIN_EMAIL` e `ADMIN_PASSWORD` do ambiente e é idempotente.
- **Testes em `tests/`.** O diretório se chama `tests/` (e não `test/`) e inclui testes de contrato HTTP e de services. O schema do banco de teste é recriado pelo `globalSetup` aplicando as migrations.
- **Sem `reflect-metadata`.** `reflect-metadata` e `@mikro-orm/reflection` foram removidos, e as opções `experimentalDecorators` e `emitDecoratorMetadata` saíram do `tsconfig.json`.
