"use client";
import { useEffect, useState, useMemo, type FormEvent } from "react";
import { AtSign, LockKeyhole, Moon, Sun } from "lucide-react";
import Messenger, { errorText, Icon } from "./messenger";
import { getKey, keyName, deviceClient, serverUrl } from "./device-client";

export default function Quick() {
  const [active, setActive] = useState(""),
    [handle, setHandle] = useState("");
  const [pending, setPending] = useState(true),
    [error, setError] = useState("");
  const [night, setNight] = useState(false),
    [to, setTo] = useState("");
  const api = useMemo(() => deviceClient(active), [active]);
  useEffect(() => {
    let live = true;
    const refresh = async () => {
      try {
        const tag = new URLSearchParams(location.search).get("to") || "";
        if (/^[a-z0-9_]{3,24}$/.test(tag)) setTo(tag);
        setNight(localStorage.getItem("glore-night") === "yes");
        const key = getKey(true);
        if (key) {
          const data = await deviceClient(key)("sync");
          if (data.me && live) setActive(key);
        }
      } catch (e) {
        if (live) setError(errorText(e));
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
  }, []);
  const tryLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (pending) return;
    const tag = handle.trim().replace(/^@/, "").toLowerCase();
    if (!/^[a-z0-9_]{3,24}$/.test(tag)) {
      setError("Введите от 3 до 24 латинских букв, цифр или знаков _.");
      return;
    }
    setPending(true);
    setError("");
    try {
      const key = getKey(true)!;
      const call = deviceClient(key);
      const data = await call("sync");
      if (!data.me)
        await call("profile", {
          name: tag,
          handle: tag,
          color: crypto.getRandomValues(new Uint8Array(1))[0] % 8,
        });
      setActive(key);
    } catch (e) {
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
        <form onSubmit={tryLogin} className="quickCard">
          <img src="./favicon.svg" width="72" height="72" alt="" />
          <h1>Glore Chat</h1>
          <p>
            {to ? (
              <>
                Выберите ник, чтобы написать <strong>@{to}</strong>
              </>
            ) : (
              "Выберите ник для общения с друзьями"
            )}
          </p>
          {pending && !handle ? (
            <div className="loader" />
          ) : (
            <>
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
                  required
                />
              </label>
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
                {pending ? "Подключение…" : "Открыть чаты"}
              </button>
              {(error.includes("связи") || error.includes("Ошибка сервера")) &&
                location.hostname === "glorecom.github.io" && (
                  <a
                    className="textbtn"
                    href={serverUrl + "/guest" + (to ? "?to=" + to : "")}
                  >
                    Открыть резервный вход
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
      </div>
    </main>
  );
}
