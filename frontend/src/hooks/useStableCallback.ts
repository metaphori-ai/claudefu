import { useCallback, useLayoutEffect, useRef } from 'react';

/**
 * Returns a callback whose identity never changes but which always invokes the
 * latest `fn`. Lets handlers that close over fresh state be passed to
 * React.memo'd children without defeating the memo.
 */
export function useStableCallback<T extends (...args: any[]) => any>(fn: T): T {
  const ref = useRef(fn);
  useLayoutEffect(() => {
    ref.current = fn;
  });
  return useCallback(((...args: any[]) => ref.current(...args)) as T, []);
}
