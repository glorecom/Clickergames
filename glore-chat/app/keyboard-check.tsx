import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Keyboard } from "lucide-react";
import { followViewport } from "./viewport";

// Use the chat layout without starting a session or showing any chat history.
export default function KeyboardCheck() {
  const screen = useRef<HTMLElement>(null);
  const field = useRef<HTMLDivElement>(null);
  const [metrics, setMetrics] = useState("");
  useEffect(() => {
    const root = screen.current;
    if (!root) return;
    return followViewport(root, (top, height) => {
      if (!field.current) return;
      const bottom =
        field.current.getBoundingClientRect().bottom -
        root.getBoundingClientRect().top;
      const gap = height + top - bottom;
      setMetrics(
        `Высота ${Math.round(height)} · Сдвиг ${Math.round(top)}\nПрокрутка ${Math.round(window.scrollY)} · Отступ ${Math.round(gap)} px`,
      );
    });
  }, []);
  return (
    <main ref={screen} data-wall="pattern" className="showChat">
      <div className="stage">
        <div className="chatViewport">
          <div className="topline">
            <a
              className="icon"
              href={location.pathname}
              aria-label="Вернуться в Glore Chat"
            >
              <ArrowLeft />
            </a>
            <b>Проверка клавиатуры</b>
          </div>
          <div className="scroll">
            <div className="empty">
              <Keyboard />
              <b>Коснись поля внизу</b>
              <span>
                Здесь нет переписки. Введённый текст никуда не отправляется.
              </span>
            </div>
          </div>
          <div className="writing">
            <div className="keyboardReadout">{metrics}</div>
            <div className="inputWrap" ref={field}>
              <div className="composer">
                <textarea
                  aria-label="Сообщение"
                  placeholder="Сообщение"
                  rows={1}
                  autoComplete="off"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
