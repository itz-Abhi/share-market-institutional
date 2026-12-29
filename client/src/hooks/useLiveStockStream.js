import { useEffect, useMemo, useRef, useState } from 'react';

/**
 * Subscribe to real-time Yahoo Finance SSE ticks for a list of equity symbols.
 */
export function useLiveStockStream(symbols = [], onTick, enabled = true) {
  const [streamConnected, setStreamConnected] = useState(false);
  const onTickRef = useRef(onTick);
  onTickRef.current = onTick;

  const symbolsKey = useMemo(() => {
    const unique = [
      ...new Set(
        (Array.isArray(symbols) ? symbols : [])
          .map((s) => String(s || '').trim().toUpperCase())
          .filter(Boolean)
      ),
    ]
      .sort()
      .slice(0, 60);
    return unique.join(',');
  }, [symbols]);

  useEffect(() => {
    if (!enabled || !symbolsKey) {
      setStreamConnected(false);
      return undefined;
    }

    const baseUrl = import.meta.env.VITE_API_BASE_URL || '/api';
    const es = new EventSource(`${baseUrl}/stocks/stream?symbols=${encodeURIComponent(symbolsKey)}`);

    const handleTick = (e) => {
      try {
        const tick = JSON.parse(e.data);
        if (tick?.symbol && Number.isFinite(Number(tick.price)) && Number(tick.price) > 0) {
          onTickRef.current?.(tick);
        }
      } catch {
        // ignore malformed tick payload
      }
    };

    const handleStatus = (e) => {
      try {
        const st = JSON.parse(e.data);
        setStreamConnected(Boolean(st?.connected));
      } catch {
        // ignore malformed status payload
      }
    };

    es.addEventListener('tick', handleTick);
    es.addEventListener('status', handleStatus);
    es.onerror = () => setStreamConnected(false);

    return () => {
      es.removeEventListener('tick', handleTick);
      es.removeEventListener('status', handleStatus);
      es.close();
      setStreamConnected(false);
    };
  }, [enabled, symbolsKey]);

  return { streamConnected };
}
