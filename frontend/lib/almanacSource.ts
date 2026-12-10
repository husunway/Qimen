"use client";
/**
 * 万年历页的数据来源。
 *
 * 默认（没配置 ALMANAC_REMOTE_URL）：在浏览器里直接用 lib/almanac.ts 计算，断网也能用。
 * 配置了独立的万年历服务：经本站 /api/almanac/v1/... 转发去取（密钥留在服务器端）；
 * 取不到（断网、服务出错）时退回本机计算，两边数据相同。
 */
import { useEffect, useMemo, useRef, useState } from "react";

export const ALMANAC_REMOTE = process.env.NEXT_PUBLIC_ALMANAC_REMOTE === "1";

/**
 * path：API 路径（如 "day/2026-12-09"），null 表示暂不需要；它须包含决定结果的全部参数。
 * local：本机计算同一结果；select：从 API 返回体里取出要的部分。
 */
export function useAlmanac<T>(path: string | null, local: () => T, select: (body: never) => T = (b) => b): T | undefined {
  const localRef = useRef(local);
  const selectRef = useRef(select);
  useEffect(() => {
    localRef.current = local;
    selectRef.current = select;
  });

  // 本机模式：path 变了才重算
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const computed = useMemo(() => (!ALMANAC_REMOTE && path !== null ? local() : undefined), [path]);

  // 转发模式：换页时先保留上一份数据，避免闪烁
  const [fetched, setFetched] = useState<T | undefined>(undefined);
  useEffect(() => {
    if (!ALMANAC_REMOTE || path === null) return;
    let live = true;
    fetch(`/api/almanac/v1/${path}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((body) => live && setFetched(selectRef.current(body as never)))
      .catch(() => live && setFetched(localRef.current()));
    return () => {
      live = false;
    };
  }, [path]);

  if (path === null) return undefined;
  return ALMANAC_REMOTE ? fetched : computed;
}
