import { Migration } from '@mikro-orm/migrations';

export class Migration20261227210552_initial extends Migration {

  override up(): void | Promise<void> {
    this.addSql(`create table "roles" ("id" uuid not null, "name" varchar(128) not null, "description" varchar(255) not null, "active" boolean not null default true, primary key ("id"));`);
    this.addSql(`create index "roles_name_index" on "roles" ("name");`);
    this.addSql(`alter table "roles" add constraint "roles_name_unique" unique ("name");`);

    this.addSql(`create table "users" ("id" uuid not null, "full_name" varchar(256) not null, "email" varchar(255) not null, "password" varchar(255) not null, "active" boolean not null default true, "is_admin" boolean not null default false, primary key ("id"));`);
    this.addSql(`create index "users_email_index" on "users" ("email");`);
    this.addSql(`alter table "users" add constraint "users_email_unique" unique ("email");`);
    this.addSql(`create index "users_active_index" on "users" ("active");`);
    this.addSql(`create index "users_is_admin_index" on "users" ("is_admin");`);

    this.addSql(`create table "user_roles" ("users_id" uuid not null, "roles_id" uuid not null, primary key ("users_id", "roles_id"));`);

    this.addSql(`alter table "user_roles" add constraint "user_roles_users_id_foreign" foreign key ("users_id") references "users" ("id") on update cascade on delete cascade;`);
    this.addSql(`alter table "user_roles" add constraint "user_roles_roles_id_foreign" foreign key ("roles_id") references "roles" ("id") on update cascade on delete cascade;`);
  }

}
