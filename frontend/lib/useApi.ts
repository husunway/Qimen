import { useEffect, useState } from "react";
import { getJson } from "./yinpan";

type State<T> = { url: string; data: T | null; error: string };

/** url 为 null 时不请求。加载新地址期间仍返回上一次的数据，避免画面闪空。 */
export function useApi<T>(url: string | null): { data: T | null; error: string } {
  const [state, setState] = useState<State<T> | null>(null);

  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    getJson<T>(url, controller.signal).then(
      (data) => setState({ url, data, error: "" }),
      (e: Error) => {
        if (controller.signal.aborted) return;
        setState({ url, data: null, error: e instanceof TypeError ? "网络连接失败，请重试。" : e.message });
      },
    );
    return () => controller.abort();
  }, [url]);

  return { data: state?.data ?? null, error: state?.error ?? "" };
}
