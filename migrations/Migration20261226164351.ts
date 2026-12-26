import { Migration } from '@mikro-orm/migrations';

export class Migration20261226164351 extends Migration {

  override name = 'Migration20261226164351';

  override up(): void | Promise<void> {
    this.addSql(`create table "countries" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "deleted_at" timestamptz null, "enabled" boolean not null, "name" text not null, "code" text null, primary key ("id"));`);

    this.addSql(`create table "currencies" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "deleted_at" timestamptz null, "name" text not null, "symbol" text not null, "iso_name" text not null, "iso_code" int not null, primary key ("id"));`);

    this.addSql(`create table "items_categories" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "deleted_at" timestamptz null, "enabled" boolean not null, "name" text not null, "description" text null, "alias" text null, primary key ("id"));`);

    this.addSql(`create table "items" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "deleted_at" timestamptz null, "enabled" boolean not null, "name" text not null, "description" text null, "category_id" uuid null, primary key ("id"));`);
    this.addSql(`create index "items_category_id_index" on "items" ("category_id");`);

    this.addSql(`create table "items_prices" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "deleted_at" timestamptz null, "item_id" uuid not null, "currency_id" uuid not null, "value" numeric(14,2) not null, primary key ("id"));`);
    this.addSql(`create index "items_prices_currency_id_index" on "items_prices" ("currency_id");`);
    this.addSql(`alter table "items_prices" add constraint "items_prices_item_id_currency_id_unique" unique ("item_id", "currency_id");`);

    this.addSql(`create table "marketplaces" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "deleted_at" timestamptz null, "enabled" boolean not null, "name" text not null, "url" text null, "font_color" text null, "bg_color" text null, primary key ("id"));`);

    this.addSql(`create table "countries_marketplaces" ("countries_id" uuid not null, "marketplaces_id" uuid not null, primary key ("countries_id", "marketplaces_id"));`);

    this.addSql(`create table "roles" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "deleted_at" timestamptz null, "enabled" boolean not null, "name" text not null, "points" jsonb not null, primary key ("id"));`);

    this.addSql(`create table "users" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "deleted_at" timestamptz null, "enabled" boolean not null, "ident" serial, "profile_name" text null, "profile_surname" text null, "profile_middlename" text null, "profile_birth_date" date null, "profile_description" text null, "profile_gender" text null, "photo_id" uuid null, "is_super_admin" boolean not null default false, "privacy_confirmed_at" timestamptz null, "policy_confirmed_at" timestamptz null, primary key ("id"));`);
    this.addSql(`alter table "users" add constraint "users_ident_unique" unique ("ident");`);

    this.addSql(`create table "publications" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "deleted_at" timestamptz null, "enabled" boolean not null, "title" text not null, "content" text null, "files_aspect_ratio" text null, "user_id" uuid not null, primary key ("id"));`);

    this.addSql(`create table "publications_attachments" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "deleted_at" timestamptz null, "publication_id" uuid not null, "reference_name" text not null, "item_id" uuid null, "user_id" uuid null, primary key ("id"));`);
    this.addSql(`create index "publications_attachments_publication_id_index" on "publications_attachments" ("publication_id");`);
    this.addSql(`create index "publications_attachments_item_id_index" on "publications_attachments" ("item_id");`);
    this.addSql(`create index "publications_attachments_user_id_index" on "publications_attachments" ("user_id");`);

    this.addSql(`create table "logins" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "deleted_at" timestamptz null, "enabled" boolean not null, "type" text not null, "value" text not null, "last_login_at" timestamptz null, "user_id" uuid not null, primary key ("id"));`);
    this.addSql(`create index "logins_user_id_index" on "logins" ("user_id");`);
    this.addSql(`create unique index "logins_type_value_unique" on "logins" ("type", "value") where "deleted_at" is null;`);

    this.addSql(`create table "logins_tokens" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "deleted_at" timestamptz null, "login_id" uuid not null, "hash" text not null, "expired_at" timestamptz not null, primary key ("id"));`);
    this.addSql(`create index "logins_tokens_login_id_index" on "logins_tokens" ("login_id");`);
    this.addSql(`alter table "logins_tokens" add constraint "logins_tokens_hash_unique" unique ("hash");`);

    this.addSql(`create table "logins_secrets" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "deleted_at" timestamptz null, "login_id" uuid not null, "type" text not null, "hash" text not null, "expired_at" timestamptz null, "failures" int not null default 0, primary key ("id"));`);
    this.addSql(`alter table "logins_secrets" add constraint "logins_secrets_login_id_type_unique" unique ("login_id", "type");`);

    this.addSql(`create table "files" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "deleted_at" timestamptz null, "name" text not null, "type" text not null, "size" int not null, "kind" text not null default 'original', "params" text not null default '', "original_id" uuid null, "user_id" uuid null, primary key ("id"));`);
    this.addSql(`alter table "files" add constraint "files_original_id_kind_params_unique" unique ("original_id", "kind", "params");`);

    this.addSql(`create table "publications_files" ("id" serial primary key, "publications_id" uuid not null, "files_id" uuid not null);`);

    this.addSql(`create table "items_categories_files" ("id" serial primary key, "items_categories_id" uuid not null, "files_id" uuid not null);`);

    this.addSql(`create table "users_roles" ("users_id" uuid not null, "roles_id" uuid not null, primary key ("users_id", "roles_id"));`);

    this.addSql(`alter table "items" add constraint "items_category_id_foreign" foreign key ("category_id") references "items_categories" ("id") on delete set null;`);

    this.addSql(`alter table "items_prices" add constraint "items_prices_item_id_foreign" foreign key ("item_id") references "items" ("id");`);
    this.addSql(`alter table "items_prices" add constraint "items_prices_currency_id_foreign" foreign key ("currency_id") references "currencies" ("id");`);

    this.addSql(`alter table "countries_marketplaces" add constraint "countries_marketplaces_countries_id_foreign" foreign key ("countries_id") references "countries" ("id") on update cascade on delete cascade;`);
    this.addSql(`alter table "countries_marketplaces" add constraint "countries_marketplaces_marketplaces_id_foreign" foreign key ("marketplaces_id") references "marketplaces" ("id") on update cascade on delete cascade;`);

    this.addSql(`alter table "users" add constraint "users_photo_id_foreign" foreign key ("photo_id") references "files" ("id") on delete set null;`);
    this.addSql(`alter table "users" add constraint "users_profile_gender_check" check ("profile_gender" in ('male', 'female'));`);

    this.addSql(`alter table "publications" add constraint "publications_user_id_foreign" foreign key ("user_id") references "users" ("id");`);
    this.addSql(`alter table "publications" add constraint "publications_files_aspect_ratio_check" check ("files_aspect_ratio" in ('1:1', '16:9', '4:5', '4:3'));`);

    this.addSql(`alter table "publications_attachments" add constraint "publications_attachments_publication_id_foreign" foreign key ("publication_id") references "publications" ("id");`);
    this.addSql(`alter table "publications_attachments" add constraint "publications_attachments_item_id_foreign" foreign key ("item_id") references "items" ("id") on delete set null;`);
    this.addSql(`alter table "publications_attachments" add constraint "publications_attachments_user_id_foreign" foreign key ("user_id") references "users" ("id") on delete set null;`);
    this.addSql(`alter table "publications_attachments" add constraint "publications_attachments_reference_check" check ((reference_name = 'Items' and item_id is not null and user_id is null)
    or (reference_name = 'Users' and user_id is not null and item_id is null));`);
    this.addSql(`alter table "publications_attachments" add constraint "publications_attachments_reference_name_check" check ("reference_name" in ('Items', 'Users'));`);

    this.addSql(`alter table "logins" add constraint "logins_user_id_foreign" foreign key ("user_id") references "users" ("id");`);
    this.addSql(`alter table "logins" add constraint "logins_type_check" check ("type" in ('plain', 'email', 'phone'));`);

    this.addSql(`alter table "logins_tokens" add constraint "logins_tokens_login_id_foreign" foreign key ("login_id") references "logins" ("id");`);

    this.addSql(`alter table "logins_secrets" add constraint "logins_secrets_login_id_foreign" foreign key ("login_id") references "logins" ("id");`);
    this.addSql(`alter table "logins_secrets" add constraint "logins_secrets_type_check" check ("type" in ('password', 'code'));`);

    this.addSql(`alter table "files" add constraint "files_original_id_foreign" foreign key ("original_id") references "files" ("id") on delete set null;`);
    this.addSql(`alter table "files" add constraint "files_user_id_foreign" foreign key ("user_id") references "users" ("id") on delete set null;`);
    this.addSql(`alter table "files" add constraint "files_kind_check" check ("kind" in ('original', 'preview', 'crop', 'jpg'));`);

    this.addSql(`alter table "publications_files" add constraint "publications_files_publications_id_foreign" foreign key ("publications_id") references "publications" ("id") on update cascade on delete cascade;`);
    this.addSql(`alter table "publications_files" add constraint "publications_files_files_id_foreign" foreign key ("files_id") references "files" ("id") on update cascade on delete cascade;`);

    this.addSql(`alter table "items_categories_files" add constraint "items_categories_files_items_categories_id_foreign" foreign key ("items_categories_id") references "items_categories" ("id") on update cascade on delete cascade;`);
    this.addSql(`alter table "items_categories_files" add constraint "items_categories_files_files_id_foreign" foreign key ("files_id") references "files" ("id") on update cascade on delete cascade;`);

    this.addSql(`alter table "users_roles" add constraint "users_roles_users_id_foreign" foreign key ("users_id") references "users" ("id") on update cascade on delete cascade;`);
    this.addSql(`alter table "users_roles" add constraint "users_roles_roles_id_foreign" foreign key ("roles_id") references "roles" ("id") on update cascade on delete cascade;`);
  }

  override down(): void | Promise<void> {
    this.addSql(`alter table "countries_marketplaces" drop constraint "countries_marketplaces_countries_id_foreign";`);
    this.addSql(`alter table "items_prices" drop constraint "items_prices_currency_id_foreign";`);
    this.addSql(`alter table "items" drop constraint "items_category_id_foreign";`);
    this.addSql(`alter table "items_categories_files" drop constraint "items_categories_files_items_categories_id_foreign";`);
    this.addSql(`alter table "items_prices" drop constraint "items_prices_item_id_foreign";`);
    this.addSql(`alter table "publications_attachments" drop constraint "publications_attachments_item_id_foreign";`);
    this.addSql(`alter table "countries_marketplaces" drop constraint "countries_marketplaces_marketplaces_id_foreign";`);
    this.addSql(`alter table "users_roles" drop constraint "users_roles_roles_id_foreign";`);
    this.addSql(`alter table "publications" drop constraint "publications_user_id_foreign";`);
    this.addSql(`alter table "publications_attachments" drop constraint "publications_attachments_user_id_foreign";`);
    this.addSql(`alter table "logins" drop constraint "logins_user_id_foreign";`);
    this.addSql(`alter table "files" drop constraint "files_user_id_foreign";`);
    this.addSql(`alter table "users_roles" drop constraint "users_roles_users_id_foreign";`);
    this.addSql(`alter table "publications_attachments" drop constraint "publications_attachments_publication_id_foreign";`);
    this.addSql(`alter table "publications_files" drop constraint "publications_files_publications_id_foreign";`);
    this.addSql(`alter table "logins_tokens" drop constraint "logins_tokens_login_id_foreign";`);
    this.addSql(`alter table "logins_secrets" drop constraint "logins_secrets_login_id_foreign";`);
    this.addSql(`alter table "users" drop constraint "users_photo_id_foreign";`);
    this.addSql(`alter table "files" drop constraint "files_original_id_foreign";`);
    this.addSql(`alter table "publications_files" drop constraint "publications_files_files_id_foreign";`);
    this.addSql(`alter table "items_categories_files" drop constraint "items_categories_files_files_id_foreign";`);

    this.addSql(`drop table if exists "countries" cascade;`);
    this.addSql(`drop table if exists "currencies" cascade;`);
    this.addSql(`drop table if exists "items_categories" cascade;`);
    this.addSql(`drop table if exists "items" cascade;`);
    this.addSql(`drop table if exists "items_prices" cascade;`);
    this.addSql(`drop table if exists "marketplaces" cascade;`);
    this.addSql(`drop table if exists "countries_marketplaces" cascade;`);
    this.addSql(`drop table if exists "roles" cascade;`);
    this.addSql(`drop table if exists "users" cascade;`);
    this.addSql(`drop table if exists "publications" cascade;`);
    this.addSql(`drop table if exists "publications_attachments" cascade;`);
    this.addSql(`drop table if exists "logins" cascade;`);
    this.addSql(`drop table if exists "logins_tokens" cascade;`);
    this.addSql(`drop table if exists "logins_secrets" cascade;`);
    this.addSql(`drop table if exists "files" cascade;`);
    this.addSql(`drop table if exists "publications_files" cascade;`);
    this.addSql(`drop table if exists "items_categories_files" cascade;`);
    this.addSql(`drop table if exists "users_roles" cascade;`);
  }

}
