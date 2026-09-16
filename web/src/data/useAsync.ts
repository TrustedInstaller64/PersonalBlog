import { useEffect, useState } from "react";

export interface AsyncState<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
}

/**
 * 跑一个带取消的异步读取。
 *
 * 依赖用调用方给的键值数组而不是函数本身——每次渲染函数都是新的引用，
 * 直接当依赖会变成无限请求。
 */
export function useAsync<T>(load: (signal: AbortSignal) => Promise<T>, keys: readonly unknown[]): AsyncState<T> {
  const [state, setState] = useState<AsyncState<T>>({ data: null, error: null, loading: true });

  useEffect(() => {
    const controller = new AbortController();
    setState((previous) => ({ data: previous.data, error: null, loading: true }));

    load(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setState({ data, error: null, loading: false });
        }
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) {
          return;
        }
        setState({ data: null, error: describe(error), loading: false });
      });

    return () => controller.abort();
    // 依赖由调用方以原始值形式给出，长度在一次挂载内是稳定的
  }, keys);

  return state;
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : "加载失败";
}
