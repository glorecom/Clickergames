"use client";
import { useEffect, useLayoutEffect, useRef, useState, Fragment } from "react";
import {
  ArrowDown,
  ArrowLeft,
  Bookmark,
  Check,
  ChevronLeft,
  Copy,
  EllipsisVertical,
  Link2,
  Mic,
  Paperclip,
  Pencil,
  Reply,
  Search,
  Send,
  Smile,
  Square,
  Trash2,
  UserRoundPlus,
  X,
} from "lucide-react";
import {
  Icon,
  Modal,
  Avatar,
  Ticks,
  roomName,
  authorName,
  day,
  time,
  other,
  short,
  online,
  typing,
  errorText,
} from "./messenger";
import {
  formats,
  limit,
  reactions,
  type Note,
  type Room,
  type Person,
} from "./types";
import type { server } from "./demo";

type Props = {
  me: Person;
  room: Room;
  notes: Note[];
  api: typeof server;
  deviceApi?: typeof server;
  signed: boolean;
  ready: boolean;
  hasMore: boolean;
  sync: () => Promise<void>;
  mark: (mid: number) => void;
  notice: (msg: string) => void;
  back: () => void;
  info: () => void;
  login: string;
  invite: () => void;
  compose: () => void;
};
const faces =
  "😀 😃 😄 😁 😆 😅 😂 🤣 😊 😇 🙂 🙃 😉 😍 🥰 😘 😋 😎 🤩 🥳 🤗 🤔 🫡 😏 😔 😢 😭 😅 😱 😴 🤯 🫶 👋 🙌 👌 🤝 💪 🙏 🔥 ✨ 🎉 💙 ❤️ 💯 🎂 🌎 🏕️ 🚀".split(
    " ",
  );
function Attachment({
  m,
  load,
  onShow,
  onLoad,
}: {
  m: Note;
  load?: typeof server;
  onShow: (src: string) => void;
  onLoad: () => void;
}) {
  const [src, setSrc] = useState(""),
    [failed, setFailed] = useState(false),
    [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!load) return;
    let active = true,
      objectUrl = "";
    setFailed(false);
    load("media", { id: m.file })
      .then((blob: Blob) => {
        if (active) {
          objectUrl = URL.createObjectURL(blob);
          setSrc(objectUrl);
        }
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [m.file, load, retry]);
  const href = load
    ? src
    : m.file?.startsWith("/") || m.file?.startsWith("blob:")
      ? m.file
      : "/api/file?id=" + m.file;
  if (failed)
    return (
      <button
        className="mediaPending"
        onClick={(e) => {
          e.stopPropagation();
          setRetry((v) => v + 1);
        }}
      >
        Загрузить ещё раз
      </button>
    );
  if (!href)
    return (
      <span className="mediaPending">
        <span className="loader" />
      </span>
    );
  if (m.mime?.startsWith("audio"))
    return (
      <audio
        preload="metadata"
        controls
        src={href}
        onClick={(e) => e.stopPropagation()}
      />
    );
  return (
    <button
      className="photoBtn"
      onClick={(e) => {
        e.stopPropagation();
        onShow(href);
      }}
    >
      <img src={href} alt="Фото в чате" onLoad={onLoad} />
    </button>
  );
}
function Text({ body }: { body: string }) {
  return (
    <>
      {body.split(/(https?:\/\/[^\s]+)/gi).map((part, i) =>
        i % 2 ? (
          <a
            key={i}
            href={part}
            target="_blank"
            rel="noopener noreferrer nofollow"
            onClick={(e) => e.stopPropagation()}
          >
            {part}
          </a>
        ) : (
          part
        ),
      )}
    </>
  );
}
function peopleCount(n: number) {
  return n + " " + (n >= 5 ? "участников" : "участника");
}
function duration(t: number) {
  return Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0");
}
export default function Conversation({
  me,
  room,
  notes,
  api,
  deviceApi,
  signed,
  sync,
  notice,
  back,
  info,
  mark,
  hasMore,
  ready,
  login,
  invite,
  compose,
}: Props) {
  const [older, setOlder] = useState<Note[]>([]),
    [more, setMore] = useState(false),
    [loading, setLoading] = useState(false);
  const [draft, setDraft] = useState(""),
    [reply, setReply] = useState<Note>(),
    [edit, setEdit] = useState<Note>(),
    [sending, setSending] = useState(false);
  const [menu, setMenu] = useState<Note>(),
    [confirm, setConfirm] = useState(false),
    [emoji, setEmoji] = useState(false),
    [image, setImage] = useState("");
  const [file, setFile] = useState<File>(),
    [preview, setPreview] = useState("");
  const [search, setSearch] = useState(false),
    [term, setTerm] = useState(""),
    [matches, setMatches] = useState<Note[]>([]),
    [additional, setAdditional] = useState(false);
  const [jump, setJump] = useState(false),
    [recording, setRecording] = useState(false),
    [seconds, setSeconds] = useState(0);
  const box = useRef<HTMLDivElement>(null),
    input = useRef<HTMLTextAreaElement>(null),
    picker = useRef<HTMLInputElement>(null);
  const recorder = useRef<MediaRecorder | null>(null),
    alive = useRef(true),
    bottom = useRef(true),
    lastTyping = useRef(0),
    wasSent = useRef(false);
  const id = room.id,
    mine = me.id,
    peer = other(room, mine),
    writer = typing(room, mine);
  const last = notes.at(-1)?.id || 0;
  const all = [
    ...older.filter((m) => !notes.length || m.id < notes[0].id),
    ...notes,
  ];
  const previous = useRef<Note[]>([]);
  useEffect(() => {
    // Retain messages pushed out of the most recent page while browsing older history.
    if (ready && notes.length && hasMore && (older.length || !bottom.current)) {
      const moved = previous.current.filter((m) => m.id < notes[0].id);
      if (moved.length)
        setOlder((existing) => [
          ...existing,
          ...moved.filter((m) => !existing.some((o) => o.id === m.id)),
        ]);
    }
    previous.current = notes;
  }, [notes, ready, hasMore, older.length]);
  const shown = search && term.trim() ? matches : all;
  const status = writer
    ? (room.kind === "group" ? writer.name.split(" ")[0] + " " : "") +
      "печатает…"
    : room.kind === "saved"
      ? "Личные заметки"
      : room.kind === "group"
        ? peopleCount(room.people.length)
        : online(peer)
          ? "в сети"
          : peer?.seen
            ? "последний вход " + day(peer.seen, true).toLowerCase()
            : "@" + peer?.handle;
  const reset = () => {
    setDraft("");
    setEdit(undefined);
    setReply(undefined);
    setFile(undefined);
    setEmoji(false);
  };
  const fixScroll = () => {
    if (box.current && bottom.current)
      box.current.scrollTop = box.current.scrollHeight;
  };
  const toEnd = () => {
    bottom.current = true;
    fixScroll();
    setJump(false);
    mark(last);
  };
  useLayoutEffect(() => {
    if (!ready || search) return;
    if (wasSent.current || bottom.current) {
      toEnd();
      wasSent.current = false;
    }
  }, [last, ready, search]);
  useEffect(() => {
    if (!older.length) setMore(hasMore);
  }, [hasMore, older.length]);
  useLayoutEffect(() => {
    const el = input.current;
    if (el) {
      el.style.height = "auto";
      el.style.height = Math.min(el.scrollHeight, 120) + "px";
    }
    fixScroll();
  }, [draft, file, reply, edit, emoji, recording]);
  useEffect(() => {
    alive.current = true;
    const node = box.current;
    const resizer = new ResizeObserver(() => fixScroll());
    if (node) resizer.observe(node);
    return () => {
      alive.current = false;
      resizer.disconnect();
      const active = recorder.current;
      if (active) {
        active.onstop = null;
        active.stream.getTracks().forEach((t) => t.stop());
        if (active.state !== "inactive") active.stop();
      }
    };
  }, []);
  useEffect(() => {
    if (!file) {
      setPreview("");
      return;
    }
    const src = URL.createObjectURL(file);
    setPreview(src);
    return () => URL.revokeObjectURL(src);
  }, [file]);
  useEffect(() => {
    if (!recording) return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [recording]);
  useEffect(() => {
    if (seconds >= 90 && recorder.current?.state === "recording")
      recorder.current.stop();
  }, [seconds]);
  useEffect(() => {
    if (!search || !term.trim()) {
      setMatches([]);
      setAdditional(false);
      return;
    }
    let use = true;
    const t = setTimeout(
      () =>
        api("history", { room: id, term })
          .then((result) => {
            if (use) {
              setMatches(result.messages);
              setAdditional(result.more);
              if (box.current) box.current.scrollTop = 0;
            }
          })
          .catch((e) => notice(errorText(e))),
      240,
    );
    return () => {
      use = false;
      clearTimeout(t);
    };
  }, [term, search, api, id, last]);
  const page = async () => {
    if (loading) return;
    setLoading(true);
    try {
      const searching = search && !!term.trim(),
        before = shown[0]?.id;
      const data = await api("history", {
        room: id,
        before,
        term: searching ? term : "",
      });
      const el = box.current!;
      if (!el) return;
      const gap = el.scrollHeight - el.scrollTop;
      bottom.current = false;
      if (searching) {
        setMatches([...data.messages, ...matches]);
        setAdditional(data.more);
      } else {
        setOlder([...data.messages, ...older]);
        setMore(data.more);
      }
      requestAnimationFrame(() => {
        el.scrollTop = el.scrollHeight - gap;
      });
    } catch (e) {
      notice(errorText(e));
    } finally {
      setLoading(false);
    }
  };
  const mutate = async (action: string, data: Record<string, unknown>) => {
    const ret = await api(action, { room: id, ...data });
    if (!ret) throw new Error("Не удалось сохранить");
    const patch = (arr: Note[]) =>
      arr
        .filter((n) => action !== "delete" || n.id !== data.mid)
        .map((n) => {
          if (n.id !== data.mid) return n;
          if (action === "edit")
            return { ...n, body: String(data.body), changed: Date.now() };
          if (action === "react") {
            const react = { ...n.react };
            if (data.emoji) react[mine] = String(data.emoji);
            else delete react[mine];
            return { ...n, react };
          }
          return n;
        });
    setOlder(patch);
    setMatches(patch);
    await sync();
  };
  const send = async () => {
    const body = draft.trim();
    if (sending || recording || (!body && !file && !edit?.file)) return;
    setSending(true);
    setEmoji(false);
    input.current?.focus({ preventScroll: true });
    try {
      if (edit) await mutate("edit", { mid: edit.id, body });
      else {
        wasSent.current = true;
        await mutate("send", {
          body,
          nonce: crypto.randomUUID(),
          reply: reply?.id,
          file,
        });
      }
      reset();
    } catch (e) {
      notice(errorText(e));
    } finally {
      setSending(false);
    }
  };
  const react = (m: Note, symbol: string) => {
    setMenu(undefined);
    void mutate("react", {
      mid: m.id,
      emoji: m.react?.[mine] === symbol ? "" : symbol,
    }).catch((e) => notice(errorText(e)));
  };
  const attach = (file?: File) => {
    if (!file) return;
    if (file.size > limit || !formats.includes(file.type.split(";")[0]))
      return notice("Выберите фото или аудио до 6 МБ");
    setFile(file);
    setEmoji(false);
  };
  const record = async () => {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder)
      return notice("В этом браузере нет записи с микрофона");
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!alive.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const mimeType = [
        "audio/mp4",
        "audio/webm;codecs=opus",
        "audio/ogg;codecs=opus",
      ].find((x) => MediaRecorder.isTypeSupported(x));
      const rec = new MediaRecorder(
        stream,
        mimeType ? { mimeType } : undefined,
      );
      const parts: Blob[] = [];
      rec.ondataavailable = (event) => {
        if (event.data.size) parts.push(event.data);
      };
      rec.onstop = () => {
        rec.stream.getTracks().forEach((t) => t.stop());
        setRecording(false);
        if (parts.length && alive.current && recorder.current === rec)
          attach(
            new File(parts, "voice", { type: rec.mimeType.split(";")[0] }),
          );
        recorder.current = null;
      };
      rec.start();
      recorder.current = rec;
      setSeconds(0);
      setRecording(true);
      setEmoji(false);
    } catch {
      stream?.getTracks().forEach((t) => t.stop());
      notice("Не удалось включить микрофон. Проверьте разрешение браузера.");
    }
  };
  function toggleSearch() {
    setTerm("");
    setSearch(!search);
    setEmoji(false);
    if (search) bottom.current = true;
  }
  function actionMenu(m: Note) {
    if (!sending && !recording) {
      setMenu(m);
      setConfirm(false);
      setEmoji(false);
    }
  }
  function focus() {
    setMenu(undefined);
    if (search) toggleSearch();
    setTimeout(() => input.current?.focus({ preventScroll: true }), 60);
  }
  return (
    <>
      <header className="topline">
        <Icon title="Назад к чатам" extra="back" onClick={back}>
          <ChevronLeft size={29} />
        </Icon>
        <button className="person" onClick={info}>
          <Avatar r={room} id={mine} size={44} />
          <span>
            <b>{roomName(room, mine)}</b>
            <small
              className={
                writer || (room.kind === "direct" && online(peer))
                  ? "typing"
                  : ""
              }
            >
              {status}
            </small>
          </span>
        </button>
        {!signed && (
          <a
            href={login}
            target="_top"
            className="mobileLogin"
            title="Войти через ChatGPT"
          >
            Войти
          </a>
        )}
        <Icon title="Поиск в чате" disabled={recording} onClick={toggleSearch}>
          <Search />
        </Icon>
        <Icon title="О чате" onClick={info}>
          <EllipsisVertical />
        </Icon>
      </header>
      {search && (
        <div className="inSearch">
          <Icon title="Назад" onClick={toggleSearch}>
            <ArrowLeft />
          </Icon>
          <input
            autoFocus
            value={term}
            maxLength={100}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Поиск в чате"
          />
          {!!term && (
            <small>
              Найдено {matches.length}
              {additional ? "+" : ""}
            </small>
          )}
        </div>
      )}
      <div
        ref={box}
        className="scroll"
        onClick={() => setEmoji(false)}
        onScroll={(e) => {
          const el = e.currentTarget,
            near = el.scrollHeight - el.scrollTop - el.clientHeight < 70;
          bottom.current = near && !search;
          setJump(!near && !search);
          if (near && !search) mark(last);
        }}
      >
        <div className="thread">
          {!ready ? (
            <div className="loader" />
          ) : !shown.length ? (
            <div className="empty">
              {term.trim() ? (
                <>
                  <Search />
                  <b>Совпадений нет</b>
                </>
              ) : room.kind === "saved" ? (
                <>
                  <Bookmark />
                  <b>Избранное</b>
                  <span>Сохраняйте здесь заметки, ссылки и фото.</span>
                  <button className="primary" onClick={compose}>
                    <UserRoundPlus size={19} />
                    Написать другу
                  </button>
                  <button className="textbtn" onClick={invite}>
                    <Link2 size={17} />
                    Моя ссылка для друзей
                  </button>
                </>
              ) : (
                <>
                  <Avatar r={room} id={mine} size={62} />
                  <b>{roomName(room, mine)}</b>
                  <span>Начните переписку</span>
                  <button
                    className="textbtn"
                    onClick={() => {
                      setDraft("Привет! 👋");
                      input.current?.focus({ preventScroll: true });
                    }}
                  >
                    Поздороваться 👋
                  </button>
                </>
              )}
            </div>
          ) : (
            <>
              {(search && term.trim() ? additional : more) && (
                <button
                  className="date earlier"
                  disabled={loading}
                  onClick={page}
                >
                  {loading ? "Загрузка…" : "Показать предыдущие"}
                </button>
              )}
              {shown.map((m, i) => {
                const own = m.author === mine,
                  group = room.kind === "group" && !own;
                const isAudio = m.mime?.startsWith("audio"),
                  photo = m.file && !isAudio;
                const values = Object.values(m.react || {});
                return (
                  <Fragment key={m.id}>
                    {(!i || day(m.created) !== day(shown[i - 1].created)) && (
                      <div className="date">{day(m.created)}</div>
                    )}
                    <div className={"row " + (own ? "out" : "in")}>
                      {group && (
                        <Avatar
                          p={room.people.find((p) => p.id === m.author)}
                          size={33}
                        />
                      )}
                      <div
                        className={"bubble " + (photo ? "photo" : "")}
                        tabIndex={0}
                        role="group"
                        aria-label="Действия с сообщением"
                        onClick={() => actionMenu(m)}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          actionMenu(m);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && e.target === e.currentTarget)
                            actionMenu(m);
                        }}
                      >
                        {group && (
                          <b className="by">{authorName(room, m.author)}</b>
                        )}
                        {m.reply && (
                          <div className="quoted">
                            <b>{authorName(room, m.quotedBy)}</b>
                            {short({ body: m.quote, mime: m.quoteMime }) ||
                              "Сообщение удалено"}
                          </div>
                        )}
                        {m.file && (
                          <Attachment
                            m={m}
                            load={deviceApi}
                            onShow={setImage}
                            onLoad={fixScroll}
                          />
                        )}
                        <div className="bubbleContent">
                          <span className="body">
                            <Text body={m.body} />
                          </span>
                          <span className="stamp">
                            {m.changed ? "изм. " : ""}
                            {time(m.created)}
                            {own && <Ticks room={room} note={m} />}
                          </span>
                        </div>
                        {!!values.length && (
                          <div className="reacts">
                            {[...new Set(values)].map((v) => (
                              <button
                                key={v}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  react(m, v);
                                }}
                                className={m.react?.[mine] === v ? "my" : ""}
                              >
                                {v} {values.filter((x) => x === v).length}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </Fragment>
                );
              })}
            </>
          )}
        </div>
      </div>
      {jump && (
        <Icon extra="jump" title="Вниз" onClick={toEnd}>
          <ArrowDown />
        </Icon>
      )}
      {!search && (
        <div className="writing">
          {emoji && (
            <div className="emoji">
              {faces.map((face, i) => (
                <button
                  key={i}
                  onClick={() => {
                    const el = input.current!;
                    const pos = el.selectionStart;
                    setDraft(
                      (
                        draft.slice(0, pos) +
                        face +
                        draft.slice(el.selectionEnd)
                      ).slice(0, 4000),
                    );
                    requestAnimationFrame(() => {
                      el.focus({ preventScroll: true });
                      el.setSelectionRange(
                        pos + face.length,
                        pos + face.length,
                      );
                    });
                  }}
                >
                  {face}
                </button>
              ))}
            </div>
          )}
          <div className="inputWrap">
            {(reply || edit) && (
              <div className="context">
                {reply ? <Reply /> : <Pencil />}
                <span>
                  <b>
                    {edit ? "Редактирование" : authorName(room, reply?.author)}
                  </b>
                  {short(edit || reply)}
                </span>
                <Icon title="Отмена" onClick={reset}>
                  <X size={19} />
                </Icon>
              </div>
            )}
            {file && (
              <div className="context">
                {file.type.startsWith("image/") ? (
                  <>
                    <img src={preview || undefined} alt="Загруженное фото" />
                    <span>{file.name}</span>
                  </>
                ) : (
                  <audio src={preview || undefined} controls />
                )}
                <Icon
                  title="Убрать вложение"
                  onClick={() => setFile(undefined)}
                >
                  <X />
                </Icon>
              </div>
            )}
            <div className="composer">
              {recording ? (
                <>
                  <Icon
                    title="Отменить запись"
                    extra="danger"
                    onClick={() => {
                      const rec = recorder.current;
                      recorder.current = null;
                      rec?.stop();
                    }}
                  >
                    <Trash2 />
                  </Icon>
                  <div className="record">
                    <i />
                    Запись · {duration(seconds)}
                  </div>
                  <Icon
                    title="Завершить запись"
                    extra="go"
                    onClick={() => recorder.current?.stop()}
                  >
                    <Square fill="currentColor" size={16} />
                  </Icon>
                </>
              ) : (
                <>
                  <input
                    hidden
                    ref={picker}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif,audio/webm,audio/mp4,audio/ogg"
                    onChange={(e) => {
                      attach(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                  {!edit && (
                    <Icon
                      title="Прикрепить фото или аудио"
                      disabled={sending}
                      onClick={() => picker.current?.click()}
                    >
                      <Paperclip size={24} />
                    </Icon>
                  )}
                  <textarea
                    aria-label="Сообщение"
                    ref={input}
                    value={draft}
                    readOnly={sending}
                    placeholder={file ? "Подпись" : "Сообщение"}
                    rows={1}
                    maxLength={4000}
                    onChange={(e) => {
                      setDraft(e.target.value);
                      if (
                        signed &&
                        room.kind !== "saved" &&
                        !edit &&
                        Date.now() - lastTyping.current > 3500
                      ) {
                        lastTyping.current = Date.now();
                        void api("typing", { room: id }).catch(() => {});
                      }
                    }}
                    onPaste={(e) => {
                      if (!edit && e.clipboardData.files.length) {
                        e.preventDefault();
                        attach(e.clipboardData.files[0]);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (
                        e.key === "Enter" &&
                        !e.shiftKey &&
                        !e.nativeEvent.isComposing &&
                        !window.matchMedia("(pointer: coarse)").matches
                      ) {
                        e.preventDefault();
                        void send();
                      }
                    }}
                  />
                  <Icon
                    title="Эмодзи"
                    disabled={sending}
                    onClick={() => setEmoji(!emoji)}
                  >
                    <Smile size={25} />
                  </Icon>
                  {draft.trim() || file || edit ? (
                    <Icon
                      title={edit ? "Сохранить" : "Отправить"}
                      extra="go"
                      disabled={sending}
                      onClick={() => void send()}
                    >
                      {sending ? (
                        <div className="loader" />
                      ) : edit ? (
                        <Check />
                      ) : (
                        <Send size={21} />
                      )}
                    </Icon>
                  ) : (
                    <Icon
                      title="Записать голосовое"
                      extra="go"
                      onClick={record}
                    >
                      <Mic size={23} />
                    </Icon>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
      {image && (
        <dialog
          open
          className="lightbox"
          onClick={() => setImage("")}
          onKeyDown={(e) => {
            if (e.key === "Escape") setImage("");
          }}
        >
          <button autoFocus aria-label="Закрыть фото">
            <X />
          </button>
          <img src={image} alt="Фото в чате" />
        </dialog>
      )}
      {menu && (
        <Modal
          title={confirm ? "Удалить сообщение?" : "Сообщение"}
          close={() => setMenu(undefined)}
        >
          {confirm ? (
            <div className="form">
              <p>Оно исчезнет у всех участников чата.</p>
              <button
                className="linebtn danger"
                onClick={() => {
                  void mutate("delete", { mid: menu.id }).catch((e) =>
                    notice(errorText(e)),
                  );
                  setMenu(undefined);
                }}
              >
                <Trash2 />
                Удалить у всех
              </button>
            </div>
          ) : (
            <>
              <div className="choices">
                {reactions.map((v) => (
                  <button
                    key={v}
                    className={menu.react?.[mine] === v ? "chosen" : ""}
                    onClick={() => react(menu, v)}
                  >
                    {v}
                  </button>
                ))}
              </div>
              <button
                className="linebtn"
                onClick={() => {
                  if (edit) reset();
                  setReply(menu);
                  focus();
                }}
              >
                <Reply />
                Ответить
              </button>
              {!!menu.body && (
                <button
                  className="linebtn"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(menu.body);
                      notice("Текст скопирован");
                    } catch {
                      window.prompt("Скопируйте текст", menu.body);
                    }
                    setMenu(undefined);
                  }}
                >
                  <Copy />
                  Копировать текст
                </button>
              )}
              {menu.author === mine && (
                <>
                  <button
                    className="linebtn"
                    onClick={() => {
                      reset();
                      setEdit(menu);
                      setDraft(menu.body);
                      focus();
                    }}
                  >
                    <Pencil />
                    Изменить
                  </button>
                  <button
                    className="linebtn danger"
                    onClick={() => setConfirm(true)}
                  >
                    <Trash2 />
                    Удалить
                  </button>
                </>
              )}
            </>
          )}
        </Modal>
      )}
    </>
  );
}
