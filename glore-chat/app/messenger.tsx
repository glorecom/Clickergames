"use client";
import {
  useEffect,
  useRef,
  useState,
  useCallback,
  type ReactNode,
} from "react";
import {
  Bookmark,
  Check,
  CheckCheck,
  Copy,
  LogIn,
  LogOut,
  MessageCirclePlus,
  Moon,
  Pin,
  Plus,
  Search,
  SquarePen,
  Sun,
  UserRound,
  UsersRound,
  X,
  Link2,
  Settings2,
  ArrowLeft,
  KeyRound,
  ChevronRight,
  Palette,
  ShieldCheck,
} from "lucide-react";
import {
  colors,
  type Person,
  type Note,
  type Room,
  type Snapshot,
} from "./types";
import { makeDemo, server } from "./demo";
import Conversation from "./conversation";
import { PasswordInput, readPassword } from "./password";
import { pagesUrl } from "./device-client";

export function Icon({
  title,
  children,
  onClick,
  extra = "",
  disabled = false,
}: {
  title: string;
  children: ReactNode;
  onClick?: () => void;
  extra?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className={"icon " + extra}
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={title}
    >
      {children}
    </button>
  );
}
export function Modal({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close?: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close?.();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close?.();
      }}
    >
      <section className="dialogbody">
        <div className="modalhead">
          <h2>{title}</h2>
          {close && (
            <Icon title="Закрыть" onClick={close}>
              <X />
            </Icon>
          )}
        </div>
        {children}
      </section>
    </dialog>
  );
}
export const other = (r: Room, id: string) => r.people.find((p) => p.id !== id);
export const authorName = (r: Room, id?: string) =>
  r.people.find((p) => p.id === id)?.name || "";
export const roomName = (r: Room, id: string) =>
  r.title || other(r, id)?.name || "Чат";
export const short = (m?: Partial<Note>) =>
  m?.body ||
  (m?.mime?.startsWith("audio/")
    ? "Голосовое сообщение"
    : m?.mime
      ? "Фотография"
      : "");
export const time = (ts: number) =>
  new Date(ts).toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
  });
export function day(ts: number, small = false) {
  const d = new Date(ts),
    today = new Date();
  if (today.toDateString() === d.toDateString())
    return small ? time(ts) : "Сегодня";
  today.setDate(today.getDate() - 1);
  if (today.toDateString() === d.toDateString()) return "Вчера";
  return d.toLocaleDateString("ru-RU", {
    day: "numeric",
    month: small ? "short" : "long",
    ...(d.getFullYear() !== today.getFullYear() ? { year: "numeric" } : {}),
  });
}
export function online(p?: Person) {
  return p && Date.now() - (p.seen || 0) < 48000;
}
export function typing(r: Room, id: string) {
  return r.people.find(
    (p) => p.id !== id && Date.now() - (p.typing || 0) < 5600,
  );
}
export function Ticks({ room, note }: { room: Room; note: Note }) {
  const read =
    room.kind === "saved" ||
    room.people.some(
      (p) => p.id !== note.author && (p.lastRead || 0) >= note.id,
    );
  return read ? (
    <CheckCheck aria-label="Прочитано" size={17} />
  ) : (
    <Check aria-label="Отправлено" size={16} />
  );
}
export function Avatar({
  p,
  r,
  id,
  size = 48,
  show = false,
}: {
  p?: Person;
  r?: Room;
  id?: string;
  size?: number;
  show?: boolean;
}) {
  const person = p || (r?.kind === "direct" ? other(r, id || "") : undefined);
  const name = person?.name || r?.title || "";
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => Array.from(s)[0])
    .join("")
    .toUpperCase();
  const src = r?.photo || person?.photo;
  return (
    <span
      className="avatar"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.375,
        backgroundColor: colors[person?.color ?? (r?.kind === "saved" ? 0 : 1)],
      }}
    >
      {src ? (
        <img src={src} alt="" />
      ) : r?.kind === "saved" ? (
        <Bookmark size={size * 0.51} />
      ) : (
        initials || <UserRound />
      )}
      {show && online(person) && <i />}
    </span>
  );
}
export function errorText(error: any) {
  return error instanceof TypeError
    ? "Проверьте подключение к интернету"
    : error?.message || "Что-то пошло не так";
}
type Props = {
  signed: boolean;
  target: string;
  login: string;
  logout: string;
  deviceApi?: typeof server;
  protectedProfile?: boolean;
  onSwitch?: () => void;
  onProtected?: (session: string) => void;
};
const blank: Snapshot = {
  me: null,
  rooms: [],
  messages: [],
  room: "",
  more: false,
};
const filters = ["Все", "Личные", "Группы", "Новые"];
export default function Messenger({
  signed,
  target,
  login,
  logout,
  deviceApi,
  protectedProfile,
  onSwitch,
  onProtected,
}: Props) {
  const [wall, setWall] = useState("pattern");
  const [demo] = useState(() => makeDemo());
  const api = deviceApi ?? (signed ? server : demo);
  const [snap, setSnap] = useState<Snapshot>(blank),
    [pending, setPending] = useState(true),
    [fault, setFault] = useState("");
  const [dark, setDark] = useState(false),
    [modal, setModal] = useState(""),
    [toast, setToast] = useState("");
  const [filter, setFilter] = useState(0),
    [search, setSearch] = useState(""),
    [query, setQuery] = useState(target ? "@" + target : "");
  const [results, setResults] = useState<Person[]>([]),
    [chosen, setChosen] = useState<Person[]>([]),
    [groupName, setGroupName] = useState("");
  const [busy, setBusy] = useState(false),
    [problem, setProblem] = useState(""),
    [color, setColor] = useState(0);
  const [active, setActive] = useState(""),
    [visible, setVisible] = useState(false);
  const current = useRef(""),
    generation = useRef(0),
    read = useRef(0),
    loaded = useRef(false),
    timer = useRef<any>(0),
    profileTarget = useRef(target);
  const me = snap.me,
    room = snap.rooms.find((r) => r.id === active);
  const notice = useCallback((msg: string) => {
    setToast(msg);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(""), 3300);
  }, []);
  const sync = useCallback(async () => {
    const version = ++generation.current,
      rid = current.current;
    try {
      const data: Snapshot = await api("sync", {
        room: rid,
        read: document.visibilityState === "visible" ? read.current : 0,
      });
      if (version !== generation.current) return;
      setSnap(data);
      setPending(false);
      setFault("");
      if (!data.me) {
        setModal("profile");
        return;
      }
      if (!loaded.current) {
        loaded.current = true;
        if (!window.matchMedia("(max-width: 760px)").matches && data.rooms[0]) {
          current.current = data.rooms[0].id;
          setActive(current.current);
        }
        if (profileTarget.current) {
          if (profileTarget.current !== data.me.handle) {
            setQuery("@" + profileTarget.current);
            setModal(signed ? "new" : "login");
          }
          profileTarget.current = "";
        }
      }
    } catch (e) {
      if (version === generation.current) {
        setFault(errorText(e));
        setPending(false);
      }
    }
  }, [api, signed]);
  useEffect(() => {
    try {
      setDark(localStorage.getItem("glore-night") === "yes");
      const currentWall = localStorage.getItem("glore-wall");
      if (currentWall && ["pattern", "flight", "plain"].includes(currentWall))
        setWall(currentWall);
    } catch {}
    const update = () => {
      if (!document.hidden) void sync();
    };
    update();
    let polling = false;
    const clock = signed
      ? setInterval(
          async () => {
            if (polling || document.hidden) return;
            polling = true;
            try {
              await sync();
            } finally {
              polling = false;
            }
          },
          active ? 2600 : 5200,
        )
      : undefined;
    document.addEventListener("visibilitychange", update);
    window.addEventListener("online", update);
    return () => {
      clearInterval(clock);
      document.removeEventListener("visibilitychange", update);
      window.removeEventListener("online", update);
    };
  }, [sync, active, signed]);
  useEffect(() => {
    const resize = () => {
      if (window.innerWidth <= 760 && !visible && current.current) {
        current.current = "";
        setActive("");
        read.current = 0;
      }
    };
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [visible]);
  useEffect(() => {
    const vv = window.visualViewport;
    const update = () => {
      if (vv && vv.scale === 1) {
        document.documentElement.style.setProperty("--vh", vv.height + "px");
        document.documentElement.style.setProperty(
          "--top",
          vv.offsetTop + "px",
        );
      }
    };
    update();
    vv?.addEventListener("resize", update);
    vv?.addEventListener("scroll", update);
    return () => {
      vv?.removeEventListener("resize", update);
      vv?.removeEventListener("scroll", update);
    };
  }, []);
  const open = (rid: string) => {
    read.current = 0;
    current.current = rid;
    setVisible(!!rid);
    setActive(rid);
    setSearch("");
    setModal("");
    setProblem("");
    if (rid === active) void sync();
  };
  const mark = useCallback(
    (mid: number) => {
      if (mid > read.current) {
        read.current = mid;
        if (
          !signed ||
          snap.rooms.some((r) => r.id === current.current && r.unread > 0)
        )
          void sync();
      }
    },
    [signed, sync, snap.rooms],
  );
  const theme = () => {
    setDark(!dark);
    try {
      localStorage.setItem("glore-night", dark ? "no" : "yes");
    } catch {}
  };
  const show = (mode: string) => {
    setProblem("");
    setChosen([]);
    setGroupName("");
    setResults([]);
    setColor(me?.color || 0);
    setQuery("");
    setModal(mode);
  };
  const close = () => show("");
  const find =
    modal === "new" || modal === "group" ? query : !modal ? search : "";
  const term = find.trim().replace(/^@/, "").toLowerCase();
  useEffect(() => {
    setResults([]);
    if (!signed || !me || !/^[a-z0-9_]{2,24}$/.test(term)) return;
    let alive = true;
    const delay = setTimeout(
      () =>
        api("find", { term })
          .then((data: Person[]) => {
            if (alive) setResults(data);
          })
          .catch((e) => {
            if (alive) notice(errorText(e));
          }),
      230,
    );
    return () => {
      clearTimeout(delay);
      alive = false;
    };
  }, [term, signed, api, me?.id, notice]);
  const submit = async (fn: () => Promise<void>) => {
    setBusy(true);
    setProblem("");
    try {
      await fn();
    } catch (e) {
      setProblem(errorText(e));
      if (!modal) notice(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  const start = (people: Person[], group = false) =>
    submit(async () => {
      if (!signed) {
        show("login");
        return;
      }
      const data = await api("start", {
        people: people.map((p) => p.id),
        title: groupName,
        group,
      });
      setFilter(0);
      open(data.room);
      await sync();
    });
  const invite = async () => {
    const link = pagesUrl + "?to=" + me!.handle;
    try {
      await navigator.clipboard.writeText(link);
      notice("Ссылка на ваш профиль скопирована");
    } catch {
      window.prompt("Ссылка на ваш профиль", link);
    }
  };
  const signIn = (
    <a className="primary" href={login} target="_top">
      <LogIn size={19} />
      Войти через ChatGPT
    </a>
  );
  const friendRow = (p: Person) => (
    <button
      className="person"
      disabled={busy}
      key={p.id}
      onClick={() => {
        if (modal === "group") {
          if (!chosen.find((a) => a.id === p.id) && chosen.length < 19)
            setChosen([...chosen, p]);
          setQuery("");
        } else void start([p]);
      }}
    >
      <Avatar p={p} size={44} />
      <span>
        <b>{p.name}</b>
        <small>@{p.handle}</small>
      </span>
    </button>
  );
  const unreadCount = snap.rooms.filter((r) => r.unread > 0).length;
  const chats = me
    ? snap.rooms.filter((r) => {
        const f = search.trim().toLowerCase();
        return f
          ? [
              roomName(r, me.id),
              other(r, me.id)?.handle || "",
              short(r.last),
            ].some((x) => x.toLowerCase().includes(f.replace(/^@/, "")))
          : !filter ||
              (filter === 1 && r.kind === "direct") ||
              (filter === 2 && r.kind === "group") ||
              (filter === 3 && r.unread > 0);
      })
    : [];
  return (
    <main
      data-wall={wall}
      className={(dark ? "night " : "") + (visible ? "showChat" : "")}
    >
      <aside className="sidebar">
        <div className="brand">
          <img src="./favicon.svg" alt="" />
          <h1>Glore Chat</h1>
          <Icon title={dark ? "Светлая тема" : "Тёмная тема"} onClick={theme}>
            {dark ? <Sun /> : <Moon />}
          </Icon>
          <Icon
            title="Новый чат"
            onClick={() => show(signed ? "new" : "login")}
            extra="accent"
          >
            <SquarePen />
          </Icon>
        </div>
        <div className="sideSearch">
          <label className="search">
            <Search size={20} />
            <input
              aria-label="Поиск чатов"
              placeholder="Поиск чатов и людей по нику"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <Icon title="Очистить" onClick={() => setSearch("")}>
                <X size={18} />
              </Icon>
            )}
          </label>
        </div>
        {!search && (
          <div className="filters">
            {filters.map((name, i) => (
              <button
                type="button"
                key={name}
                onClick={() => setFilter(i)}
                className={filter === i ? "selected" : ""}
              >
                {name}
                {i === 3 && unreadCount > 0 && <span>{unreadCount}</span>}
              </button>
            ))}
          </div>
        )}
        <div className="chatlist">
          {me &&
            chats.map((r) => {
              const last = r.last,
                writer = typing(r, me.id),
                mine = last?.author === me.id;
              return (
                <button
                  key={r.id}
                  onClick={() => open(r.id)}
                  className={"item " + (r.id === active ? "current" : "")}
                >
                  <Avatar r={r} id={me.id} size={53} show />
                  <span className="itembody">
                    <span className="itemline">
                      {r.kind === "group" && (
                        <UsersRound className="groupMark" size={16} />
                      )}
                      <b>{roomName(r, me.id)}</b>
                      {last && (
                        <span className="time">
                          {mine && <Ticks room={r} note={last} />}
                          {day(last.created, true)}
                        </span>
                      )}
                    </span>
                    <span className="itemline">
                      <span className={"snippet " + (writer ? "typing" : "")}>
                        {writer ? (
                          "печатает…"
                        ) : (
                          <>
                            {r.kind === "group" && last && (
                              <em>
                                {mine
                                  ? "Вы"
                                  : authorName(r, last.author).split(" ")[0]}
                                :{" "}
                              </em>
                            )}
                            {short(last) || "Нет сообщений"}
                          </>
                        )}
                      </span>
                      {r.unread > 0 ? (
                        <span className="count">{r.unread}</span>
                      ) : r.pinned === 1 ? (
                        <Pin className="pin" size={16} />
                      ) : null}
                    </span>
                  </span>
                </button>
              );
            })}
          {!!search && results.length > 0 && (
            <>
              <h4>Люди по нику</h4>
              {results.map(friendRow)}
            </>
          )}
          {!pending && !chats.length && !results.length && me && (
            <div className="softEmpty">
              {search
                ? "Ничего не найдено"
                : filter === 3
                  ? "Всё прочитано"
                  : "Здесь пока нет чатов"}
            </div>
          )}
          {me && signed && snap.rooms.length === 1 && !filter && !search && (
            <div className="first">
              <div className="firstArt" aria-hidden="true" />
              <h2>Кому напишем?</h2>
              <p>
                Найдите друга по нику или отправьте ему ссылку на свой профиль.
              </p>
              <button className="primary" onClick={() => show("new")}>
                <MessageCirclePlus size={19} />
                Начать переписку
              </button>
              <button className="textbtn" onClick={invite}>
                <Link2 size={18} />
                Скопировать свою ссылку
              </button>
            </div>
          )}
        </div>
        <div className="sidefoot">
          {signed && me ? (
            <button
              aria-label="Профиль"
              className="person"
              onClick={() => show(deviceApi ? "settings" : "profile")}
            >
              <Avatar p={me} size={39} />
              <span>
                <b>{me.name}</b>
                <small>@{me.handle}</small>
              </span>
              <Settings2 />
            </button>
          ) : !signed ? (
            <>
              <button className="guest" onClick={() => show("login")}>
                <UserRound size={20} />
                Демо-режим
              </button>
              <button className="primary" onClick={() => show("login")}>
                Войти
              </button>
            </>
          ) : (
            <span>Glore Chat</span>
          )}
        </div>
      </aside>
      <div className="stage">
        {room && me ? (
          <Conversation
            key={room.id}
            {...{ me, room, api, signed, sync, notice, mark, login, deviceApi }}
            back={() => open("")}
            info={() => show("info")}
            notes={snap.room === room.id ? snap.messages : []}
            ready={snap.room === room.id}
            hasMore={snap.more}
            invite={invite}
            compose={() => show("new")}
          />
        ) : (
          <div className="centerStage">
            {pending || active ? (
              <div className="loader" />
            ) : (
              <>
                <img src="./favicon.svg" width="70" alt="" />
                <h2>Glore Chat</h2>
                {me && (
                  <>
                    <button
                      className="primary"
                      onClick={() => show(signed ? "new" : "login")}
                    >
                      <MessageCirclePlus size={20} />
                      Новый чат
                    </button>
                    {signed && (
                      <button className="textbtn" onClick={invite}>
                        <Copy size={17} />
                        Моя ссылка
                      </button>
                    )}
                  </>
                )}
              </>
            )}
          </div>
        )}
      </div>
      {modal === "login" && (
        <Modal title="Glore Chat" close={close}>
          <div className="welcome">
            <img src="./favicon.svg" alt="" width="68" />
            <h2>Чаты с друзьями</h2>
            <p>
              Сейчас открыт пример. Сообщения в нём остаются на этой странице до
              её обновления.
            </p>
            <p>
              Войдите, выберите @ник и поделитесь ссылкой на профиль с друзьями.
            </p>
            <a
              className="primary"
              href={pagesUrl + (target ? "?to=" + target : "")}
              target="_top"
            >
              Вход и регистрация по нику
            </a>
            {signIn}
          </div>
        </Modal>
      )}
      {modal === "settings" && me && (
        <Modal title="Профиль" close={busy ? undefined : close}>
          <div className="profileSummary">
            <Avatar p={me} size={66} />
            <b>{me.name}</b>
            <span>@{me.handle}</span>
          </div>
          <div className="settingRows">
            <button onClick={() => show("profile")} disabled={busy}>
              <SquarePen />
              Изменить профиль
              <ChevronRight />
            </button>
            <button onClick={() => show("password")} disabled={busy}>
              <KeyRound />
              <span>
                {protectedProfile ? "Изменить пароль" : "Установить пароль"}
                <small>
                  {protectedProfile
                    ? "Вход по нику на любом устройстве"
                    : "Сохраните доступ к своим чатам"}
                </small>
              </span>
              <ChevronRight />
            </button>
            <button onClick={() => show("appearance")} disabled={busy}>
              <Palette />
              Оформление
              <ChevronRight />
            </button>
            <button onClick={invite} disabled={busy}>
              <Link2 />
              Поделиться профилем
              <ChevronRight />
            </button>
          </div>
          {problem && (
            <div role="alert" className="error">
              {problem}
            </div>
          )}
          <button
            className={
              "textbtn accountExit " + (protectedProfile ? "danger" : "")
            }
            disabled={busy}
            onClick={() => {
              if (!protectedProfile) onSwitch?.();
              else show("signout");
            }}
          >
            {protectedProfile ? <LogOut size={18} /> : <LogIn size={18} />}
            {protectedProfile
              ? "Выйти на этом устройстве"
              : "Войти в другой аккаунт"}
          </button>
        </Modal>
      )}
      {modal === "signout" && me && (
        <Modal
          title="Выйти из аккаунта?"
          close={busy ? undefined : () => show("settings")}
        >
          <div className="form">
            <p>
              Для нового входа понадобятся ник @{me.handle} и пароль. Ваши чаты
              сохранятся.
            </p>
            {problem && (
              <div role="alert" className="error">
                {problem}
              </div>
            )}
            <button
              className="primary"
              disabled={busy}
              onClick={() =>
                void submit(async () => {
                  await api("signout");
                  onSwitch?.();
                })
              }
            >
              Выйти
            </button>
            <button
              className="textbtn"
              disabled={busy}
              onClick={() => show("settings")}
            >
              Отмена
            </button>
          </div>
        </Modal>
      )}
      {modal === "password" && me && (
        <Modal
          title={protectedProfile ? "Изменить пароль" : "Установить пароль"}
          close={busy ? undefined : () => show("settings")}
        >
          <form
            method="post"
            className="passwordForm"
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              void submit(async () => {
                const password = readPassword(fd);
                const result = await api(
                  protectedProfile ? "changePassword" : "protect",
                  { password, currentPassword: fd.get("old") },
                );
                onProtected?.(result.session);
                close();
                notice(
                  protectedProfile
                    ? "Пароль изменён. Другие сеансы завершены."
                    : "Пароль сохранён. Теперь можно войти с другого устройства.",
                );
              });
            }}
          >
            <p>
              {protectedProfile
                ? "После смены пароля другие устройства выйдут из аккаунта."
                : "Ник @" +
                  me.handle +
                  " и все переписки сохранятся. С паролем вы сможете входить с других устройств."}
            </p>
            <input
              type="text"
              name="username"
              autoComplete="username"
              readOnly
              value={me.handle}
              hidden
            />
            {protectedProfile && (
              <PasswordInput
                label="Текущий пароль"
                name="old"
                current
                disabled={busy}
              />
            )}
            <PasswordInput
              label={protectedProfile ? "Новый пароль" : "Пароль"}
              disabled={busy}
            />
            <PasswordInput
              label="Повторите пароль"
              name="confirm"
              disabled={busy}
            />
            <small>
              Сохраните пароль в надёжном месте. Восстановления по почте нет.
            </small>
            {problem && (
              <div className="error" role="alert">
                {problem}
              </div>
            )}
            <button className="primary" disabled={busy}>
              <ShieldCheck size={18} />
              {busy ? "Сохраняем…" : "Сохранить пароль"}
            </button>
          </form>
        </Modal>
      )}
      {modal === "appearance" && (
        <Modal title="Оформление" close={() => show("settings")}>
          <div className="settingRows">
            <button onClick={theme}>
              {dark ? <Sun /> : <Moon />}
              {dark ? "Светлая тема" : "Тёмная тема"}
              <ChevronRight />
            </button>
          </div>
          <h4>Фон переписки</h4>
          <div className="backgrounds">
            {[
              ["pattern", "Узор"],
              ["flight", "Закат"],
              ["plain", "Однотонный"],
            ].map(([value, name]) => (
              <button
                key={value}
                aria-pressed={wall === value}
                onClick={() => {
                  setWall(value);
                  try {
                    localStorage.setItem("glore-wall", value);
                  } catch {}
                }}
              >
                <span className={"previewWall " + value}>
                  {wall === value && <Check size={21} />}
                </span>
                {name}
              </button>
            ))}
          </div>
        </Modal>
      )}
      {modal === "profile" && (
        <Modal
          title={me ? "Профиль" : "Ваш профиль"}
          close={me ? (deviceApi ? () => show("settings") : close) : undefined}
        >
          <form
            className="form"
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              void submit(async () => {
                await api("profile", { ...Object.fromEntries(fd), color });
                close();
                await sync();
              });
            }}
          >
            <div className="palette">
              {colors.map((c, i) => (
                <button
                  key={c}
                  type="button"
                  aria-label={"Цвет " + (i + 1)}
                  style={{ backgroundColor: c }}
                  onClick={() => setColor(i)}
                >
                  {color === i && <Check size={18} />}
                </button>
              ))}
            </div>
            <label>
              Имя
              <input
                name="name"
                autoComplete="off"
                placeholder="Как вас называть?"
                maxLength={36}
                defaultValue={me?.name}
                required
              />
            </label>
            <label>
              Ник
              <input
                name="handle"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="@nickname"
                maxLength={25}
                defaultValue={me?.handle}
                required
              />
            </label>
            <small>
              От 3 до 24 латинских букв, цифр или знаков _. Другие пользователи
              увидят ваше имя и ник.
            </small>
            {problem && <div className="error">{problem}</div>}
            <button disabled={busy} className="primary">
              {me ? "Сохранить" : "Создать профиль"}
            </button>
            {me && (
              <button type="button" className="textbtn" onClick={invite}>
                <Link2 size={18} />
                Скопировать ссылку на профиль
              </button>
            )}
            {!deviceApi && (
              <a className="textbtn danger" href={logout} target="_top">
                <LogOut size={18} />
                Выйти
              </a>
            )}
          </form>
        </Modal>
      )}
      {(modal === "new" || modal === "group") && (
        <Modal
          title={modal === "new" ? "Новое сообщение" : "Новая группа"}
          close={close}
        >
          <div className="form">
            {modal === "new" ? (
              <button className="linebtn" onClick={() => show("group")}>
                <UsersRound />
                Создать группу
              </button>
            ) : (
              <>
                <button className="textbtn" onClick={() => show("new")}>
                  <ArrowLeft size={17} />К личным сообщениям
                </button>
                <label>
                  Название группы
                  <input
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                    maxLength={56}
                    placeholder="Например, Свои люди"
                  />
                </label>
                <div className="chips">
                  {chosen.map((p) => (
                    <button
                      key={p.id}
                      onClick={() =>
                        setChosen(chosen.filter((x) => x.id !== p.id))
                      }
                    >
                      {p.name}
                      <X size={15} />
                    </button>
                  ))}
                </div>
              </>
            )}
            <label>
              Поиск по нику
              <input
                placeholder="@nickname"
                autoCapitalize="none"
                autoComplete="off"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                maxLength={25}
              />
            </label>
            <div>
              {results.map(friendRow)}
              {!results.length && (
                <small>
                  {term.length < 2
                    ? "Введите хотя бы два символа ника."
                    : "Совпадений пока нет"}
                </small>
              )}
            </div>
            {problem && <div className="error">{problem}</div>}
            {modal === "group" ? (
              <button
                className="primary"
                disabled={busy || !chosen.length || !groupName.trim()}
                onClick={() => start(chosen, true)}
              >
                <Plus />
                Создать группу
              </button>
            ) : (
              <button className="textbtn" onClick={invite}>
                <Link2 size={18} />
                Скопировать мою ссылку
              </button>
            )}
          </div>
        </Modal>
      )}
      {modal === "info" && room && me && (
        <Modal
          title={room.kind === "group" ? "Группа" : "Информация"}
          close={close}
        >
          <div className="form">
            <div className="welcome">
              <Avatar r={room} id={me.id} size={80} />
              <h2>{roomName(room, me.id)}</h2>
              {room.kind === "direct" && (
                <small>@{other(room, me.id)?.handle}</small>
              )}
            </div>
            <button
              className="linebtn"
              onClick={() =>
                submit(async () => {
                  await api("pin", { room: room.id });
                  close();
                  await sync();
                })
              }
            >
              <Pin />
              {room.pinned ? "Открепить чат" : "Закрепить чат"}
            </button>
            {room.kind === "group" && (
              <div>
                <h4>Участники · {room.people.length}</h4>
                {room.people.map((p) =>
                  p.id === me.id ? (
                    <div className="person" key={p.id}>
                      <Avatar p={me} size={44} />
                      Вы
                    </div>
                  ) : (
                    friendRow(p)
                  ),
                )}
              </div>
            )}
            {!signed ? (
              signIn
            ) : (
              <small>
                {room.kind === "saved"
                  ? "Личные заметки видны только вам."
                  : "В приложении сообщения доступны участникам этого чата."}{" "}
                Сквозного шифрования нет.
              </small>
            )}
            {problem && <div className="error">{problem}</div>}
          </div>
        </Modal>
      )}
      {(fault || toast) && (
        <div className="notice" role="status">
          {toast || fault}
          {!toast && <button onClick={() => void sync()}>Повторить</button>}
        </div>
      )}
    </main>
  );
}
