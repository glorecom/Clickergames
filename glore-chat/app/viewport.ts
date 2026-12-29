// Mobile browsers can shrink the visible viewport, the layout viewport, or
// both. Keep the wallpaper outside these bounds and resize only the controls.
type Dimensions = {
  width: number;
  height: number;
  visibleHeight: number;
  offsetTop: number;
  // Only for a document-anchored pane. Fixed panes use layout coordinates.
  pageTop?: number;
  scale: number;
  editing: boolean;
};

export function viewportTracker() {
  let width = 0;
  let restingHeight = 0;
  return (v: Dimensions) => {
    // Don't chase pinch zoom or transient zero-sized frames on rotation.
    if (Math.abs(v.scale - 1) > 0.01 || v.visibleHeight <= 0 || v.height <= 0)
      return null;
    if (width !== v.width || !v.editing) restingHeight = v.height;
    width = v.width;
    const height =
      v.pageTop === undefined
        ? Math.min(v.height, v.visibleHeight)
        : v.visibleHeight;
    const keyboard =
      v.editing && Math.max(restingHeight, v.height) - height > 80;
    // Safari can pan past the original layout bottom while revealing the
    // caret. Clamping that pan to height - visibleHeight leaves a gap.
    const top =
      v.pageTop === undefined
        ? Math.max(0, Math.min(v.offsetTop, v.height - height))
        : keyboard
          ? Math.max(0, v.pageTop)
          : 0;
    return { top, height, keyboard };
  };
}

export function followViewport(
  root: HTMLElement,
  onLayout?: (top: number, height: number) => void,
) {
  const view = window.visualViewport;
  const pageViewport = !!view && CSS.supports("-webkit-touch-callout", "none");
  root.toggleAttribute("data-page-viewport", pageViewport);
  const measure = viewportTracker();
  let frame = 0;
  let timers: number[] = [];
  function update() {
    frame = 0;
    const active = document.activeElement;
    const visibleHeight = view?.height ?? window.innerHeight;
    const offsetTop = view?.offsetTop ?? 0;
    const pageTop = pageViewport
      ? view.pageTop || window.scrollY + offsetTop
      : undefined;
    const next = measure({
      width: window.innerWidth,
      // The document-anchored root can grow beyond the layout viewport.
      // Measuring its own height would feed that extra space back into sizing.
      height: pageViewport
        ? Math.max(document.documentElement.clientHeight, window.innerHeight)
        : root.clientHeight || window.innerHeight,
      visibleHeight,
      offsetTop,
      pageTop,
      scale: view?.scale ?? 1,
      editing: !!active?.matches(
        "textarea, input:not([type=file]), [contenteditable=true]",
      ),
    });
    if (!next) return;
    root.style.setProperty("--view-height", next.height + "px");
    root.style.setProperty("--view-top", next.top + "px");
    root.toggleAttribute("data-keyboard", next.keyboard);
    onLayout?.(pageTop ?? offsetTop, visibleHeight);
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }
  function settle() {
    schedule();
    // WebKit can deliver the final offset after the last resize event.
    timers.forEach((id) => window.clearTimeout(id));
    timers = [100, 350, 600].map((ms) => window.setTimeout(schedule, ms));
  }
  update();
  view?.addEventListener("scroll", schedule);
  view?.addEventListener("scrollend", settle);
  view?.addEventListener("resize", settle);
  window.addEventListener("scroll", schedule);
  window.addEventListener("resize", settle);
  window.addEventListener("pageshow", settle);
  window.addEventListener("orientationchange", settle);
  root.addEventListener("focusin", settle);
  root.addEventListener("focusout", settle);
  return () => {
    view?.removeEventListener("scroll", schedule);
    view?.removeEventListener("scrollend", settle);
    view?.removeEventListener("resize", settle);
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("resize", settle);
    window.removeEventListener("pageshow", settle);
    window.removeEventListener("orientationchange", settle);
    root.removeEventListener("focusin", settle);
    root.removeEventListener("focusout", settle);
    cancelAnimationFrame(frame);
    timers.forEach((id) => window.clearTimeout(id));
    root.style.removeProperty("--view-height");
    root.style.removeProperty("--view-top");
    root.removeAttribute("data-keyboard");
    root.removeAttribute("data-page-viewport");
  };
}
