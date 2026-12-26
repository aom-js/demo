/**
 * Мир тестов: описание данных словами. `world(…)` только описывает и сразу ловит опечатки
 * в именах; в базу мир записывает `materialize`, а ожидания из описания считают `rules.ts`.
 */
export type UserDef = {
  enabled: boolean;
  superAdmin: boolean;
  roles: string[];
  /** токен: действующий, истёкший или никакого */
  token: "valid" | "expired" | "none";
  profile?: { name: string; surname?: string };
  email?: string;
  phone?: string;
};
export type RoleDef = { enabled: boolean; points: string[] };
export type CategoryDef = { enabled: boolean };
export type ItemDef = { enabled: boolean; category?: string; deleted: boolean; prices: Record<string, number> };
export type PublicationDef = {
  enabled: boolean;
  author: string;
  attachments: ({ item: string } | { user: string })[];
};

export type WorldDef = {
  users: Record<string, UserDef>;
  roles: Record<string, RoleDef>;
  currencies: Record<string, { isoName: string }>;
  categories: Record<string, CategoryDef>;
  items: Record<string, ItemDef>;
  publications: Record<string, PublicationDef>;
};

export class Builder {
  readonly def: WorldDef = {
    users: {},
    roles: {},
    currencies: {},
    categories: {},
    items: {},
    publications: {},
  };

  private add<K extends keyof WorldDef>(kind: K, name: string, value: WorldDef[K][string]) {
    if (Object.values(this.def).some((names) => name in names)) {
      throw new Error(`имя "${name}" в мире уже занято`);
    }
    (this.def[kind] as Record<string, unknown>)[name] = value;
  }

  private known(kind: keyof WorldDef, names: string[]) {
    for (const name of names) {
      if (!(name in this.def[kind])) throw new Error(`в мире нет «${kind}: ${name}»`);
    }
  }

  user(name: string, values: Partial<UserDef> = {}) {
    this.known("roles", values.roles ?? []);
    this.add("users", name, { enabled: true, superAdmin: false, roles: [], token: "valid", ...values });
  }

  role(name: string, values: Partial<RoleDef> = {}) {
    this.add("roles", name, { enabled: true, points: [], ...values });
  }

  currency(name: string, isoName = "RUB") {
    this.add("currencies", name, { isoName });
  }

  category(name: string, values: Partial<CategoryDef> = {}) {
    this.add("categories", name, { enabled: true, ...values });
  }

  item(name: string, values: Partial<ItemDef> = {}) {
    this.known("categories", values.category ? [values.category] : []);
    this.known("currencies", Object.keys(values.prices ?? {}));
    this.add("items", name, { enabled: true, deleted: false, prices: {}, ...values });
  }

  publication(name: string, values: Partial<PublicationDef> & { author: string }) {
    this.known("users", [values.author]);
    for (const link of values.attachments ?? []) {
      if ("item" in link) this.known("items", [link.item]);
      else this.known("users", [link.user]);
    }
    this.add("publications", name, { enabled: true, attachments: [], ...values });
  }
}

export function world(build: (w: Builder) => void): WorldDef {
  const builder = new Builder();
  build(builder);
  return builder.def;
}

/** участники, на которых проверяется доступ; `editorPoints` — точки роли редактора */
export const staff = (editorPoints: string[]) => (w: Builder) => {
  w.role("editing", { points: editorPoints });
  w.role("closed", { points: editorPoints, enabled: false });
  w.user("root", { superAdmin: true });
  w.user("editor", { roles: ["editing"] });
  w.user("offRole", { roles: ["closed"] });
  w.user("noRole");
  w.user("off", { enabled: false, roles: ["editing"] });
  w.user("expired", { token: "expired", roles: ["editing"] });
};
