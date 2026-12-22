import { useCallback, useEffect, useState } from 'react'

interface QueryState<T> { data: T | null; error: string | null; loading: boolean }

/** Loads data when `key` changes and ignores answers that arrive for an older key. Null skips loading. */
export function useQuery<T>(key: string | null, load: () => Promise<T>): QueryState<T> & { reload: () => void } {
  const [state, setState] = useState<QueryState<T>>({ data: null, error: null, loading: key !== null })
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (key === null) {
      setState({ data: null, error: null, loading: false })
      return
    }
    let current = true
    setState((s) => ({ ...s, error: null, loading: true }))
    load().then(
      (data) => current && setState({ data, error: null, loading: false }),
      (e: unknown) => current && setState({ data: null, error: e instanceof Error ? e.message : String(e), loading: false }),
    )
    return () => { current = false }
    // `key` identifies everything `load` depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, tick])
  return { ...state, reload: useCallback(() => setTick((t) => t + 1), []) }
}
