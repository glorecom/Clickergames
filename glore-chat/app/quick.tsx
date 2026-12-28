"use client";
import { useEffect, useState, useMemo, type FormEvent } from "react";
import { AtSign, LockKeyhole, Moon, Sun } from "lucide-react";
import Messenger, { errorText, Icon } from "./messenger";
import {
  getKey,
  keyName,
  deviceClient,
  ConnectionError,
  onPages,
  testConnection,
} from "./device-client";
import { openGuest, receiveGuest } from "./guest-link";

function Check({ to }: { to: string }) {
  const [results, setResults] = useState<string[]>([]);
  useEffect(() => {
    let live = true;
    const run = async (alternate: boolean) => {
      const ok = await testConnection(alternate);
      if (live)
        setResults((old) => {
          const next = [...old];
          next[Number(alternate)] = ok ? "работает" : "нет ответа";
          return next;
        });
    };
    void run(false);
    if (onPages()) void run(true);
    return () => {
      live = false;
    };
  }, []);
  return (
    <section className="quickCard">
      <img src="./favicon.svg" width="64" height="64" alt="" />
      <h1>Проверка связи</h1>
      <p aria-live="polite">
        Прямое соединение — {results[0] || "проверяем…"}
        {onPages() && (
          <>
            <br />
            Резервное — {results[1] || "проверяем…"}
          </>
        )}
      </p>
      <a className="primary" href={location.pathname + (to ? "?to=" + to : "")}>
        Вернуться в Glore Chat
      </a>
      {onPages() && (
        <button className="textbtn" onClick={() => openGuest(to, "")}>
          Открыть напрямую
        </button>
      )}
    </section>
  );
}

export default function Quick() {
  const [active, setActive] = useState(""),
    [handle, setHandle] = useState("");
  const [pending, setPending] = useState(true),
    [error, setError] = useState("");
  const [night, setNight] = useState(false),
    [to, setTo] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [resume, setResume] = useState(false);
  const [connection, setConnection] = useState(false);
  const [check, setCheck] = useState(false);
  const api = useMemo(() => deviceClient(active), [active]);
  useEffect(() => {
    let live = true;
    const refresh = async () => {
      try {
        const params = new URLSearchParams(location.search);
        const tag = (params.get("to") || "").toLowerCase();
        if (/^[a-z0-9_]{3,24}$/.test(tag)) setTo(tag);
        if (params.get("check") === "1") {
          setCheck(true);
          return;
        }
        const nick = await receiveGuest();
        if (!live) return;
        if (nick) setHandle(nick);
        const key = getKey();
        setNight(localStorage.getItem("glore-night") === "yes");
        if (key) {
          const data = await deviceClient(key)("sync");
          if (data.me && live) setActive(key);
        }
        if (live) setResume(false);
      } catch (e) {
        if (live) {
          setResume(true);
          setConnection(e instanceof ConnectionError);
          setError(errorText(e));
        }
      } finally {
        if (live) setPending(false);
      }
    };
    void refresh();
    const changed = (e: StorageEvent) => {
      if (!e.key || e.key === keyName) location.reload();
    };
    window.addEventListener("storage", changed);
    return () => {
      live = false;
      window.removeEventListener("storage", changed);
    };
  }, [attempt]);
  const tryLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (pending) return;
    if (resume) {
      setError("");
      setPending(true);
      setConnection(false);
      setAttempt((n) => n + 1);
      return;
    }
    const tag = handle.trim().replace(/^@/, "").toLowerCase();
    if (!/^[a-z0-9_]{3,24}$/.test(tag)) {
      setError("Введите от 3 до 24 латинских букв, цифр или знаков _.");
      return;
    }
    setPending(true);
    setError("");
    try {
      const key = getKey(true)!;
      await deviceClient(key)("enter", {
        name: tag,
        handle: tag,
        color: crypto.getRandomValues(new Uint8Array(1))[0] % 8,
      });
      setActive(key);
    } catch (e) {
      setConnection(e instanceof ConnectionError);
      setError(errorText(e));
    } finally {
      setPending(false);
    }
  };
  if (active)
    return <Messenger signed target={to} login="" logout="" deviceApi={api} />;
  return (
    <main className={"quick " + (night ? "night" : "")}>
      <div className="quickSky">
        <div className="quickTop">
          <Icon
            title={night ? "Светлая тема" : "Тёмная тема"}
            onClick={() => {
              setNight(!night);
              try {
                localStorage.setItem("glore-night", night ? "no" : "yes");
              } catch {}
            }}
          >
            {night ? <Sun /> : <Moon />}
          </Icon>
        </div>
        {check ? (
          <Check to={to} />
        ) : (
          <form onSubmit={tryLogin} className="quickCard">
            <img src="./favicon.svg" width="72" height="72" alt="" />
            <h1>Glore Chat</h1>
            <p>
              {resume ? (
                "Вход в сохранённый профиль"
              ) : to ? (
                <>
                  Выберите ник, чтобы написать <strong>@{to}</strong>
                </>
              ) : (
                "Выберите ник для общения с друзьями"
              )}
            </p>
            {pending && (!handle || resume) ? (
              <div className="loader" />
            ) : (
              <>
                {!resume && (
                  <label className="nick">
                    <AtSign size={20} />
                    <input
                      aria-label="Ник"
                      placeholder="Ваш ник"
                      autoComplete="off"
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      minLength={3}
                      maxLength={25}
                      value={handle}
                      onChange={(e) => {
                        setHandle(e.target.value.replace(/^@/, ""));
                        setError("");
                      }}
                      disabled={pending}
                      required
                    />
                  </label>
                )}
                {error ? (
                  <div className="quickError" role="alert">
                    {error}
                  </div>
                ) : (
                  <small className="tip">
                    3–24 символа · латинские буквы, цифры и _
                  </small>
                )}
                <button className="primary" disabled={pending}>
                  {pending
                    ? "Подключение…"
                    : resume || connection
                      ? "Повторить вход"
                      : "Открыть чаты"}
                </button>
                {connection && !pending && onPages() && (
                  <button
                    className="textbtn"
                    type="button"
                    onClick={() => {
                      try {
                        openGuest(to, handle.trim().toLowerCase());
                      } catch (e) {
                        setError(errorText(e));
                      }
                    }}
                  >
                    Открыть чат напрямую
                  </button>
                )}
                {connection && !pending && (
                  <a
                    className="quickCheck"
                    href={"?check=1" + (to ? "&to=" + to : "")}
                  >
                    Проверить соединение
                  </a>
                )}
                <div className="quickNote">
                  <LockKeyhole size={17} />
                  <span>
                    Профиль сохранится в этом браузере. Если очистить данные
                    сайта, доступ к чатам потеряется.
                  </span>
                </div>
              </>
            )}
          </form>
        )}
      </div>
    </main>
  );
}
