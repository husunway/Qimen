import { useEffect, useState } from "react";
import { getJson } from "./yinpan";
import { tr, useLang } from "./i18n";

type State<T> = { url: string; data: T | null; error: string };

/** url 为 null 时不请求。加载新地址期间仍返回上一次的数据，避免画面闪空。 */
export function useApi<T>(url: string | null): { data: T | null; error: string } {
  const [state, setState] = useState<State<T> | null>(null);
  // 后端按所选语言回错误信息和化解说明，换语言时重新请求
  const lang = useLang();

  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    getJson<T>(url, controller.signal).then(
      (data) => setState({ url, data, error: "" }),
      (e: Error) => {
        if (controller.signal.aborted) return;
        setState({ url, data: null, error: e instanceof TypeError ? tr("网络连接失败，请重试。", "Network error. Please try again.") : e.message });
      },
    );
    return () => controller.abort();
  }, [url, lang]);

  return { data: state?.data ?? null, error: state?.error ?? "" };
}
