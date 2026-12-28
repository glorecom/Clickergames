import type { Person, Room, Note, Snapshot } from "./types";
export const guest: Person = {
  id: "me",
  name: "Гость",
  handle: "demo",
  color: 0,
};
const friends = [
  "Алина Волкова",
  "Максим Петров",
  "Свои люди",
  "София Орлова",
  "Данил Ким",
  "В горы!",
  "Настя Соколова",
  "Кирилл Фомин",
  "Илья Миронов",
];
const handles = [
  "alina",
  "max",
  "friends",
  "sofia",
  "danil",
  "alps",
  "nastya",
  "kirill",
  "ilya",
];
export function makeDemo() {
  const people: Person[] = friends.map((name, i) => ({
    name,
    id: "p" + i,
    handle: handles[i],
    photo: "/p" + i + ".webp",
    color: i % 8,
    seen: [0, 1, 6].includes(i) ? Number.MAX_SAFE_INTEGER : 0,
    lastRead: 1000,
  }));
  const texts = [
    "Договорились! 🫶",
    "Ты сегодня на связи?",
    "Я за, давайте в семь",
    "Скинула тебе на почту",
    "Спасибо 🤝",
    "Билеты уже взяли?",
    "Смотри, что нашла!",
    "Потом покажу кадры",
    "Да, всё получилось!",
  ];
  const rooms: Room[] = [],
    history: Record<string, Note[]> = {};
  let seq = 1;
  const now = Date.now();
  const time = (h: number, m: number, ago = 0) =>
    now - ((14 - h) * 60 + 33 - m + 1440 * ago) * 60000;
  for (const [idx, i] of [0, 2, 1, 3, 5, 4, 6, 7, 8, 9].entries()) {
    const p = people[i],
      g = i === 2 || i === 5;
    const room: Room = {
      id: "r" + i,
      kind: g ? "group" : p ? "direct" : "saved",
      title: g ? p.name : p ? "" : "Избранное",
      photo: p?.photo,
      people: [
        guest,
        ...(g ? [people[1], people[3], people[8]] : p ? [p] : []),
      ],
      created: time(9, 0),
      pinned: i === 0 ? 1 : 0,
      unread: ({ 2: 4, 1: 2, 5: 7 } as Record<number, number>)[i] || 0,
    };
    const notes: Note[] = [];
    function add(
      author: string,
      body: string,
      created: number,
      more: Partial<Note> = {},
    ) {
      notes.push({ id: seq++, author, body, created, room: room.id, ...more });
    }
    if (!i) {
      add(p.id, "Привет! Как насчёт поездки на выходных? 🚗", time(14, 20));
      add("me", "Привет! Я за, а куда поедем?", time(14, 22));
      add(p.id, "Смотри, какое место я нашла 😍", time(14, 25), {
        mime: "image/webp",
        file: "/lake.webp",
        react: { me: "❤️" },
      });
      add("me", "Вау, какая красота! Это где?", time(14, 26));
      add(p.id, "Озеро Брайес, Италия 🇮🇹", time(14, 27));
      add("me", "Тогда выезжаем в субботу утром?", time(14, 30));
      add(p.id, texts[i], time(14, 32));
    } else if (!p) add("me", "Список вещей в дорогу", time(9, 30, 1));
    else {
      const when = [0, 0, 0, 0, 0, 0, 0, 1, 1, 1][idx];
      const stamp = time(
        [14, 14, 13, 13, 12, 11, 10, 19, 17, 14][idx],
        [32, 26, 54, 10, 48, 20, 5, 8, 12, 10][idx],
        when,
      );
      if (room.unread > 0) {
        const snippets = g
          ? [
              "Кто свободен в выходные?",
              "Мы с вами!",
              "Где встречаемся?",
              "Можно у вокзала",
              "Да, удобно",
              "Во сколько?",
            ]
          : ["Привет 👋"];
        snippets
          .slice(0, room.unread - 1)
          .forEach((t, j) =>
            add(
              g ? room.people[1 + (j % 3)].id : p.id,
              t,
              stamp - (8 - j) * 60000,
            ),
          );
      }
      add(
        g ? people[i === 2 ? 3 : 1].id : [4, 8].includes(i) ? "me" : p.id,
        texts[i],
        stamp,
      );
    }
    room.last = notes.at(-1);
    rooms.push(room);
    history[room.id] = notes;
  }
  return async (action: string, data: any = {}) => {
    const r = rooms.find((x) => x.id === data.room);
    const notes = history[data.room] || [];
    if (action === "sync") {
      if (r && data.read) r.unread = 0;
      const list = rooms
        .slice()
        .sort(
          (a, b) =>
            b.pinned - a.pinned ||
            (b.last?.created || 0) - (a.last?.created || 0),
        );
      return structuredClone({
        me: guest,
        rooms: list,
        room: data.room,
        messages: notes,
        more: false,
      } satisfies Snapshot);
    }
    if (action === "find")
      return people.filter(
        (p, i) =>
          ![2, 5].includes(i) &&
          p.handle.startsWith(data.term.replace(/^@/, "").toLowerCase()),
      );
    if (action === "history")
      return {
        messages: notes.filter((m) =>
          m.body.toLowerCase().includes(data.term.toLowerCase()),
        ),
        more: false,
      };
    if (!r) return;
    const m = notes.find((x) => x.id === data.mid);
    if (action === "pin") r.pinned = 1 - r.pinned;
    if (action === "send") {
      const quoted = notes.find((x) => x.id === data.reply);
      notes.push({
        room: r.id,
        id: ++seq,
        created: Date.now(),
        author: "me",
        body: data.body,
        reply: data.reply,
        quotedBy: quoted?.author,
        quote: quoted?.body,
        quoteMime: quoted?.mime,
        ...(data.file
          ? { file: URL.createObjectURL(data.file), mime: data.file.type }
          : {}),
      });
    }
    if (m) {
      if (action === "react") {
        m.react = m.react || {};
        if (data.emoji) m.react.me = data.emoji;
        else delete m.react.me;
      }
      if (action === "delete") {
        if (m.file?.startsWith("blob:")) URL.revokeObjectURL(m.file);
        notes.splice(notes.indexOf(m), 1);
      }
      if (action === "edit") {
        m.body = data.body;
        m.changed = Date.now();
      }
    }
    r.last = notes.at(-1);
    return {};
  };
}
export async function server(action: string, data: any = {}) {
  const multi = !!data.file;
  const contents = { ...data, action };
  let body: FormData | string;
  if (multi) {
    const fd = new FormData();
    for (const [key, val] of Object.entries(contents)) {
      if (val != null) fd.append(key, val as File | string);
    }
    body = fd;
  } else body = JSON.stringify(contents);
  const response = await fetch("/api/chat", {
    method: "POST",
    body,
    headers: {
      "X-Glore": "chat",
      ...(!multi ? { "Content-Type": "application/json" } : {}),
    },
    cache: "no-store",
  });
  if (response.status === 401)
    throw new Error("Сеанс завершён. Обновите страницу для входа.");
  const result: any = await response
    .json()
    .catch(() => ({ error: "Нет связи с сервером" }));
  if (!response.ok || result.error)
    throw new Error(result.error || "Ошибка сервера");
  return result;
}
