"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

type Pos = { left: number; width: number; top?: number; bottom?: number };

// 同一时间只开一个提示
let closeOpen: (() => void) | null = null;

/**
 * 带解释的词：鼠标悬停（有鼠标的设备）或点按时显示提示，Esc、点别处、滚动时关闭。
 * text 为空时只显示原文。
 */
export default function Tip({ text, children }: { text?: string; children: ReactNode }) {
  const [pos, setPos] = useState<Pos | null>(null);
  const ref = useRef<HTMLButtonElement>(null);
  const id = useId();

  const hide = useCallback(() => setPos(null), []);

  useEffect(() => {
    if (!pos) return;
    const outside = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) hide();
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && hide();
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", esc);
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", esc);
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
      if (closeOpen === hide) closeOpen = null;
    };
  }, [pos, hide]);

  if (!text) return <>{children}</>;

  const show = () => {
    const r = ref.current!.getBoundingClientRect();
    const width = Math.min(280, innerWidth - 16);
    const left = Math.min(Math.max(8, r.left + r.width / 2 - width / 2), innerWidth - width - 8);
    if (closeOpen !== hide) closeOpen?.();
    closeOpen = hide;
    // 词在屏幕下半部分时提示放到上方
    setPos(r.bottom < innerHeight * 0.6 ? { left, width, top: r.bottom + 6 } : { left, width, bottom: innerHeight - r.top + 6 });
  };
  const canHover = () => window.matchMedia("(hover: hover)").matches;

  return (
    <>
      <button
        ref={ref}
        type="button"
        className="tip"
        aria-expanded={!!pos}
        aria-describedby={pos ? id : undefined}
        onClick={(e) => {
          e.stopPropagation();
          if (!pos) show();
          else if (!canHover()) hide();
        }}
        onMouseEnter={() => canHover() && show()}
        onMouseLeave={() => canHover() && hide()}
      >
        {children}
      </button>
      {pos &&
        createPortal(
          <span role="tooltip" id={id} className="tip-pop" style={pos}>
            {text}
          </span>,
          document.body,
        )}
    </>
  );
}
