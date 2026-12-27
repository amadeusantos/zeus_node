# node-app

API Fastify + MikroORM (Postgres). Veja `CLAUDE.md` e `docs/adr/` para a arquitetura.

## Estrutura

```
src/
├── server.ts            # sobe o servidor (listen)
├── app.ts               # bootstrap(): monta o app Fastify (também usado nos testes)
├── config/env.ts        # variáveis de ambiente validadas com Zod
├── db.ts                # initORM(): orm, em e repositórios tipados
├── mikro-orm.config.ts  # configuração do ORM (app e CLI)
├── plugins/             # ORM, auth (JWT), swagger, error handler
├── modules/             # uma pasta por feature: user, role, auth (+ common)
├── migrations/
└── seeders/
tests/                   # Vitest: contratos HTTP e services
```

Cada módulo tem três camadas: `*.routes.ts` (HTTP), `*.service.ts` (regras de negócio) e `*.repository.ts` (consultas).

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Sobe o servidor com `tsx` e o `.env` |
| `npm run build` | Compila para `dist/` |
| `npm start` | Roda `dist/server.js` (precisa do `build`) e carrega o `.env` se ele existir (veja abaixo) |
| `npm test` | Roda os testes (Vitest, contra o Postgres de teste) |
| `npm run migration:*` | Migrations (veja abaixo) |
| `npm run seed` | Cria o admin inicial (veja abaixo) |

O `npm start` usa `node --env-file-if-exists=.env` (Node 22.9 ou superior): se o `.env` existe, ele é carregado; se não existe, o Node só avisa e segue, então as variáveis podem vir direto do ambiente (por exemplo, num container). Se a mesma variável estiver no ambiente e no `.env`, vale a do ambiente.

## Migrations

O schema é versionado com `@mikro-orm/migrations`, em `src/migrations/` (compiladas para `dist/migrations/`). Os scripts carregam o `.env` (`tsx --env-file=.env`), como o `npm run dev`.

| Comando | O que faz |
| --- | --- |
| `npm run migration:create` | Gera uma migration com a diferença entre as entidades e o banco |
| `npm run migration:up` | Aplica as migrations pendentes |
| `npm run migration:pending` | Lista as migrations pendentes |
| `npm run migration:list` | Lista as migrations já aplicadas |

Para criar uma migration: altere as entidades, aplique as migrations pendentes (`migration:up`, para o banco estar em dia) e rode `migration:create`. Revise o SQL gerado antes de commitar. Não há snapshot: a diferença é calculada contra o banco apontado pelo `.env`.

### Banco novo

Basta rodar `npm run migration:up`.

### Banco que já existe (criado antes das migrations)

Se `users`, `roles` e `user_roles` já existem, **não** rode `migration:up` (ela tentaria criar as tabelas de novo). Marque a migration inicial como aplicada:

```sql
create table if not exists mikro_orm_migrations (
  id serial primary key,
  name varchar(255) not null,
  executed_at timestamptz(6) not null default current_timestamp(6)
);
insert into mikro_orm_migrations (name) values ('Migration20261227210552_initial');
```

Depois confira com `npm run migration:pending` (deve responder `No pending migrations`) e use `migration:up` normalmente para as próximas.

## Seeder (admin inicial)

Num banco novo, depois das migrations, rode o seeder para criar o admin inicial (`is_admin` e `active` verdadeiros), com as credenciais do `.env`:

```bash
# .env: ADMIN_EMAIL e ADMIN_PASSWORD (a senha segue a mesma política da API)
npm run migration:up
npm run seed
```

`ADMIN_EMAIL` e `ADMIN_PASSWORD` só são exigidas pelo seeder; sem elas (ou com senha fora da política) ele falha com uma mensagem clara. Se já existir um usuário com o `ADMIN_EMAIL`, o seeder não altera nada (nem senha, nem `is_admin`, nem `active`) e termina sem erro, então pode ser rodado de novo com segurança.

## Testes

`npm test` usa o Postgres de teste (`.env.test`, veja `.env.test.example`). O setup global derruba o schema e o recria aplicando as migrations.
