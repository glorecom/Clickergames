import {
  sqliteTable,
  text,
  integer,
  index,
  primaryKey,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const profiles = sqliteTable("profiles", {
  id: text().primaryKey(),
  account: text().notNull().unique(),
  handle: text().notNull().unique(),
  name: text().notNull(),
  color: integer().notNull(),
  seen: integer().notNull().default(0),
});
export const rooms = sqliteTable("rooms", {
  id: text().primaryKey(),
  kind: text().notNull(),
  title: text().notNull(),
  pair: text().unique(),
  created: integer().notNull(),
  creator: text().notNull(),
});
export const members = sqliteTable(
  "members",
  {
    room: text()
      .notNull()
      .references(() => rooms.id),
    person: text()
      .notNull()
      .references(() => profiles.id),
    lastRead: integer().notNull().default(0),
    typing: integer().notNull().default(0),
    pinned: integer().notNull().default(0),
  },
  (t) => [
    primaryKey({ columns: [t.room, t.person] }),
    index("my_rooms").on(t.person, t.room),
  ],
);
export const messages = sqliteTable(
  "messages",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    room: text()
      .notNull()
      .references(() => rooms.id),
    author: text()
      .notNull()
      .references(() => profiles.id),
    body: text().notNull(),
    created: integer().notNull(),
    changed: integer(),
    reply: integer(),
    file: text().unique(),
    mime: text(),
    nonce: text().notNull(),
  },
  (t) => [
    index("history").on(t.room, t.id),
    index("rate").on(t.author, t.created),
    uniqueIndex("once").on(t.author, t.nonce),
  ],
);
export const reactions = sqliteTable(
  "reactions",
  {
    mid: integer()
      .notNull()
      .references(() => messages.id, { onDelete: "cascade" }),
    person: text()
      .notNull()
      .references(() => profiles.id),
    emoji: text().notNull(),
  },
  (t) => [primaryKey({ columns: [t.mid, t.person] })],
);

export const chatPasswords = sqliteTable("chat_passwords", {
  person: text()
    .primaryKey()
    .references(() => profiles.id, { onDelete: "cascade" }),
  verifier: text().notNull(),
});

export const chatSessions = sqliteTable(
  "chat_sessions",
  {
    digest: text().primaryKey(),
    person: text()
      .notNull()
      .references(() => chatPasswords.person, { onDelete: "cascade" }),
    expires: integer().notNull(),
  },
  (t) => [
    index("chat_sessions_by_person").on(t.person),
    index("chat_sessions_expiry").on(t.expires),
  ],
);

export const chatAttempts = sqliteTable(
  "chat_attempts",
  {
    bucket: text().primaryKey(),
    count: integer().notNull(),
    expires: integer().notNull(),
  },
  (t) => [index("chat_attempts_expiry").on(t.expires)],
);
