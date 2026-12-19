import { useEffect, useState } from "react";

// 每次切换查询条件或刷新时取消上一个请求，避免旧响应替换当前结果。
export default function useReport<T>(load: (signal: AbortSignal) => Promise<T>) {
  const [data, setData] = useState<T>();
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setLoading(true);
    setFailed(false);
    setData(undefined);
    load(signal)
      .then(value => {
        if (!signal.aborted) setData(value);
      })
      .catch(() => {
        if (!signal.aborted) setFailed(true);
      })
      .finally(() => {
        if (!signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [load, revision]);
  return { data, loading, failed, refresh: () => setRevision(value => value + 1) };
}
