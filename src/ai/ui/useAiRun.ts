import { useCallback, useEffect, useRef, useState } from 'react';
import { hasAiKey } from '../settings';
import { AiError, type AiErrorCode } from '../types';

export type AiRunState<T> =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'done'; result: T }
  | { status: 'error'; error: AiErrorCode };

/** Запуск задачи ИИ с индикатором загрузки, кнопкой «Остановить» и понятной ошибкой. */
export function useAiRun<T>() {
  const [state, setState] = useState<AiRunState<T>>({ status: 'idle' });
  const ctrl = useRef<AbortController | null>(null);

  const run = useCallback(async (task: (signal: AbortSignal) => Promise<T>) => {
    ctrl.current?.abort();
    if (!hasAiKey()) {
      setState({ status: 'error', error: 'no-key' });
      return;
    }
    const c = new AbortController();
    ctrl.current = c;
    setState({ status: 'loading' });
    try {
      const result = await task(c.signal);
      if (!c.signal.aborted) setState({ status: 'done', result });
    } catch (e) {
      if (c.signal.aborted) return;
      setState({ status: 'error', error: e instanceof AiError ? e.code : 'unknown' });
      if (!(e instanceof AiError)) console.error(e);
    }
  }, []);

  const cancel = useCallback(() => {
    ctrl.current?.abort();
    setState({ status: 'idle' });
  }, []);

  useEffect(() => () => ctrl.current?.abort(), []);
  return { state, run, cancel, reset: cancel };
}
