"use client";
import { useState } from "react";
import { Eye, EyeOff, LockKeyhole } from "lucide-react";

export function PasswordInput({
  label,
  name = "password",
  current = false,
  disabled = false,
}: {
  label: string;
  name?: string;
  current?: boolean;
  disabled?: boolean;
}) {
  const [reveal, setReveal] = useState(false);
  const title = reveal ? "Скрыть пароль" : "Показать пароль";
  return (
    <div className="entryField">
      <label htmlFor={"input-" + name}>{label}</label>
      <div className="fieldBody">
        <LockKeyhole size={19} />
        <input
          id={"input-" + name}
          name={name}
          type={reveal ? "text" : "password"}
          autoComplete={current ? "current-password" : "new-password"}
          autoCapitalize="none"
          spellCheck={false}
          autoCorrect="off"
          placeholder={
            current
              ? "Введите пароль"
              : name === "confirm"
                ? "Ещё раз"
                : "Минимум 15 символов"
          }
          required
          disabled={disabled}
          maxLength={256}
        />
        <button
          type="button"
          className="icon eye"
          title={title}
          aria-label={title}
          onClick={() => setReveal((x) => !x)}
        >
          {reveal ? <EyeOff size={19} /> : <Eye size={19} />}
        </button>
      </div>
    </div>
  );
}

export function readPassword(form: FormData, creating = true) {
  const password = String(form.get("password") || "");
  if (creating) {
    const n = Array.from(password.normalize("NFC")).length;
    if (!password.trim() || n < 15 || n > 128)
      throw new Error(
        "Введите от 15 до 128 символов. Можно использовать фразу из нескольких слов.",
      );
    if (password !== form.get("confirm"))
      throw new Error("Пароли не совпадают.");
  }
  return password;
}
