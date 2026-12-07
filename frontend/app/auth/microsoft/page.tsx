"use client";

import { useEffect } from "react";
import { tr } from "@/lib/i18n";

/** Microsoft 登录弹窗的回调页：把结果交回打开它的主页面，随后弹窗自动关闭。 */
export default function MicrosoftRedirect() {
  useEffect(() => {
    import("@azure/msal-browser/redirect-bridge").then(({ broadcastResponseToMainFrame }) =>
      broadcastResponseToMainFrame().catch(() => undefined),
    );
  }, []);
  return <p style={{ padding: 24 }}>{tr("正在完成登录…", "Finishing sign-in…")}</p>;
}
