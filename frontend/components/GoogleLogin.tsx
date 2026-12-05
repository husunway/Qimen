"use client";

import { useEffect, useRef, useState } from "react";
import { decode, isFresh, loadGis, type Session } from "@/lib/auth";

type Props = {
  clientId: string;
  session: Session | null;
  onChange: (s: Session | null) => void;
};

/** 未登录时显示 Google 按钮；登录过但令牌过期时尝试静默续期 */
export function GoogleLogin({ clientId, session, onChange }: Props) {
  const button = useRef<HTMLDivElement>(null);
  const callback = useRef(onChange);
  const [failed, setFailed] = useState(false);
  const signedIn = isFresh(session);
  const hadSession = session !== null;

  useEffect(() => {
    callback.current = onChange;
  });

  useEffect(() => {
    let cancelled = false;
    loadGis()
      .then((google) => {
        if (cancelled) return;
        google.accounts.id.initialize({
          client_id: clientId,
          callback: (r) => callback.current(decode(r.credential)),
          auto_select: true,
          use_fedcm_for_prompt: true,
        });
        if (signedIn) return;
        if (button.current) {
          google.accounts.id.renderButton(button.current, {
            type: "standard", theme: "outline", size: "large", text: "signin_with", locale: "zh_CN",
          });
        }
        // 只给登录过的人弹一键续期，别打扰其他访客
        if (hadSession) google.accounts.id.prompt();
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [clientId, signedIn, hadSession]);

  if (signedIn) {
    return (
      <p className="signed-in">
        已登录 <b>{session.email}</b>
        <button
          type="button"
          className="link"
          onClick={() => {
            window.google?.accounts.id.disableAutoSelect();
            onChange(null);
          }}
        >
          退出
        </button>
      </p>
    );
  }
  return (
    <div className="login">
      <p className="hint">AI 分析仅限授权的 Google 账号使用，请先登录。</p>
      <div ref={button} />
      {failed && <p className="error">Google 登录加载失败，请检查网络后刷新页面。</p>}
    </div>
  );
}
