"use client";
import {
  useEffect,
  useState,
  useMemo,
  useCallback,
  type FormEvent,
} from "react";
import {
  AtSign,
  LockKeyhole,
  Moon,
  Sun,
  ArrowRight,
  UserRound,
  ArrowLeft,
  ChevronRight,
} from "lucide-react";
import Messenger, { errorText, Icon } from "./messenger";
import {
  getKey,
  sessionName,
  getSession,
  storeSession,
  SessionExpired,
  keyName,
  deviceClient,
  ConnectionError,
  onPages,
  testConnection,
} from "./device-client";
import { PasswordInput, readPassword } from "./password";
import { openGuest, receiveGuest } from "./guest-link";
import KeyboardCheck from "./keyboard-check";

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

type Mode = "login" | "register" | "guest";
type Identity = { key: string; signedIn: boolean };
const nickPattern = /^[a-z0-9_]{3,24}$/;
export default function Quick() {
  const [active, setActive] = useState<Identity | null>(null);
  const [mode, setMode] = useState<Mode>("login");
  const [handle, setHandle] = useState("");
  const [pending, setPending] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [night, setNight] = useState(false);
  const [to, setTo] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [resume, setResume] = useState(false);
  const [connection, setConnection] = useState(false);
  const [check, setCheck] = useState<"connection" | "keyboard" | null>(null);
  const [switching, setSwitching] = useState(false);
  const reset = (next: Mode) => {
    setMode(next);
    setError("");
    setConnection(false);
    setResume(false);
  };
  const expire = useCallback(() => {
    setActive(null);
    setMode("login");
    setResume(false);
    setError("Сеанс завершён. Войдите снова.");
  }, []);
  const api = useMemo(
    () => deviceClient(active?.key || "", active?.signedIn, expire),
    [active, expire],
  );

  useEffect(() => {
    let live = true;
    const refresh = async () => {
      try {
        const params = new URLSearchParams(location.search);
        if (params.get("keyboard") === "1") {
          setCheck("keyboard");
          return;
        }
        const tag = (params.get("to") || "").toLowerCase();
        if (nickPattern.test(tag)) {
          setTo(tag);
          setMode("register");
        }
        if (params.get("check") === "1") {
          setCheck("connection");
          return;
        }
        const nick = await receiveGuest();
        if (!live) return;
        if (nick) {
          setHandle(nick);
          setMode("guest");
        }
        const guest = getKey();
        const session = getSession();
        setNight(localStorage.getItem("glore-night") === "yes");
        const key = session || guest;
        if (key) {
          const data = await deviceClient(key, !!session)("sync");
          if (data.me && live) setActive({ key, signedIn: !!session });
        }
        if (live) setResume(false);
      } catch (e) {
        if (!live) return;
        if (e instanceof SessionExpired) expire();
        else {
          setResume(true);
          setError(errorText(e));
          setConnection(e instanceof ConnectionError);
        }
      } finally {
        if (live) {
          setLoading(false);
          setPending(false);
        }
      }
    };
    void refresh();
    const changed = (e: StorageEvent) => {
      if (!e.key || e.key === keyName || e.key === sessionName)
        location.reload();
    };
    window.addEventListener("storage", changed);
    return () => {
      live = false;
      window.removeEventListener("storage", changed);
    };
  }, [attempt, expire]);

  const enter = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    if (resume) {
      setError("");
      setPending(true);
      setLoading(true);
      setConnection(false);
      setAttempt((n) => n + 1);
      return;
    }
    const form = new FormData(event.currentTarget);
    const tag = String(form.get("handle") || "")
      .trim()
      .replace(/^@/, "")
      .toLowerCase();
    if (!nickPattern.test(tag)) {
      setError("Введите от 3 до 24 латинских букв, цифр или знаков _.");
      return;
    }
    setPending(true);
    setError("");
    setConnection(false);
    try {
      if (mode === "guest") {
        const key = getKey(true)!;
        await deviceClient(key)("enter", {
          name: tag,
          handle: tag,
          color: crypto.getRandomValues(new Uint8Array(1))[0] % 8,
        });
        setActive({ key, signedIn: false });
      } else {
        const password = readPassword(form, mode === "register");
        const result = await api(mode, { handle: tag, password });
        setActive({ key: storeSession(result.session), signedIn: true });
      }
      setHandle("");
      setSwitching(false);
    } catch (e) {
      setConnection(e instanceof ConnectionError);
      setError(errorText(e));
    } finally {
      setPending(false);
    }
  };

  if (check === "keyboard") return <KeyboardCheck />;
  if (active)
    return (
      <Messenger
        signed
        target={to}
        login=""
        logout=""
        deviceApi={api}
        protectedProfile={active.signedIn}
        onSwitch={() => {
          if (active.signedIn && getSession() === active.key)
            localStorage.removeItem(sessionName);
          setSwitching(!!getKey());
          setActive(null);
          setNight(localStorage.getItem("glore-night") === "yes");
          reset("login");
        }}
        onProtected={(session) => {
          const key = storeSession(session);
          if (!active.signedIn && getKey() === active.key)
            localStorage.removeItem(keyName);
          setActive({ key, signedIn: true });
          setTo("");
        }}
      />
    );
  const guest = mode === "guest";
  const registering = mode === "register";
  const theme = night ? "Светлая тема" : "Тёмная тема";
  const button = pending
    ? "Подключение…"
    : resume
      ? "Повторить вход"
      : guest
        ? "Открыть чаты"
        : registering
          ? "Создать аккаунт"
          : "Войти";
  return (
    <main className={"quick " + (night ? "night" : "")}>
      <div className="entryWrap" data-mode={mode}>
        <div className="entryArt">
          <div className="wordmark">
            <img src="./favicon.svg" width="38" height="38" alt="" />
            Glore Chat
          </div>
        </div>
        <div className="entryBody">
          <div className="quickTop">
            <Icon
              title={theme}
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
          ) : loading ? (
            <div className="loader" role="status" aria-label="Загрузка" />
          ) : (
            <form
              className="entryForm"
              method="post"
              onSubmit={enter}
              onChange={() => {
                if (error) setError("");
              }}
            >
              <h1>
                {resume
                  ? "Нет подключения"
                  : guest
                    ? "Гостевой вход"
                    : registering
                      ? "Создать аккаунт"
                      : "Войти в Glore Chat"}
              </h1>
              {!resume && (
                <p className="entrySub">
                  {to ? (
                    <>
                      Чат с <strong>@{to}</strong>
                    </>
                  ) : guest ? (
                    "Выберите свободный ник для общения."
                  ) : registering ? (
                    "Вход с любого устройства без почты и телефона."
                  ) : (
                    "Введите свой ник и пароль."
                  )}
                </p>
              )}
              {!resume && !guest && (
                <div className="authTabs" aria-label="Способ входа">
                  <button
                    type="button"
                    disabled={pending}
                    aria-pressed={!registering}
                    onClick={() => reset("login")}
                  >
                    Вход
                  </button>
                  <button
                    type="button"
                    disabled={pending}
                    aria-pressed={registering}
                    onClick={() => reset("register")}
                  >
                    Регистрация
                  </button>
                </div>
              )}
              {!resume && (
                <>
                  <div className="entryField">
                    <label htmlFor="nickname">Ник</label>
                    <div className="fieldBody">
                      <AtSign size={20} />
                      <input
                        id="nickname"
                        name="handle"
                        placeholder="Ваш ник"
                        autoComplete={guest ? "off" : "username"}
                        autoCorrect="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        minLength={3}
                        maxLength={25}
                        value={handle}
                        onChange={(e) =>
                          setHandle(e.target.value.replace(/^@/, ""))
                        }
                        disabled={pending}
                        required
                      />
                    </div>
                    {mode !== "login" && (
                      <small>3–24 символа · латинские буквы, цифры и _</small>
                    )}
                  </div>
                  {!guest && (
                    <PasswordInput
                      key={mode}
                      label="Пароль"
                      current={!registering}
                      disabled={pending}
                    />
                  )}
                  {registering && (
                    <PasswordInput
                      label="Повторите пароль"
                      name="confirm"
                      disabled={pending}
                    />
                  )}
                  {guest && (
                    <div className="guestNote">
                      <LockKeyhole size={18} />
                      <span>
                        Гостевой профиль привязан к этому браузеру. Установите
                        пароль в профиле до очистки данных сайта.
                      </span>
                    </div>
                  )}
                </>
              )}
              {error && (
                <div role="alert" className="quickError">
                  {error}
                </div>
              )}
              <button className="primary enterButton" disabled={pending}>
                {button}
                {!pending && <ArrowRight size={19} />}
              </button>
              {connection && !pending && (
                <div className="entryTrouble">
                  {onPages() && (
                    <button
                      className="textbtn"
                      type="button"
                      onClick={() => {
                        try {
                          openGuest(
                            to,
                            guest ? handle.trim().toLowerCase() : "",
                          );
                        } catch (e) {
                          setError(errorText(e));
                        }
                      }}
                    >
                      Открыть чат напрямую
                    </button>
                  )}
                  <a
                    className="quickCheck"
                    href={"?check=1" + (to ? "&to=" + to : "")}
                  >
                    Проверить соединение
                  </a>
                </div>
              )}
              {!resume && (
                <>
                  {!guest && !switching ? (
                    <>
                      <div className="entryOr">или</div>
                      <button
                        type="button"
                        className="guestButton"
                        disabled={pending}
                        onClick={() => reset("guest")}
                      >
                        <UserRound size={19} />
                        Продолжить как гость
                        <ChevronRight size={17} />
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="textbtn entryBack"
                      disabled={pending}
                      onClick={() => {
                        if (switching) {
                          location.reload();
                          return;
                        }
                        reset("login");
                      }}
                    >
                      <ArrowLeft size={17} />
                      {switching
                        ? "Вернуться в гостевой профиль"
                        : "К входу по паролю"}
                    </button>
                  )}
                </>
              )}
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
