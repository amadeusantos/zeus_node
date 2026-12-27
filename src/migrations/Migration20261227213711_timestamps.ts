import { Migration } from '@mikro-orm/migrations';

export class Migration20261227213711_timestamps extends Migration {

  override up(): void | Promise<void> {
    this.addSql(`alter table "roles" add "created_at" timestamptz not null default now(), add "updated_at" timestamptz not null default now();`);

    this.addSql(`alter table "users" add "created_at" timestamptz not null default now(), add "updated_at" timestamptz not null default now();`);
  }

  override down(): void | Promise<void> {
    this.addSql(`alter table "roles" drop column "created_at", drop column "updated_at";`);

    this.addSql(`alter table "users" drop column "created_at", drop column "updated_at";`);
  }

}
