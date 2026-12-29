import React, { useEffect, useRef } from 'react';

/**
 * Reusable TradingView external-embedding widget wrapper.
 * Defers script injection past React 18 StrictMode's synchronous double-mount
 * and avoids detaching an in-flight script so document.currentScript.parentNode
 * is never null.
 */
export const TradingViewEmbed = ({ scriptSrc, config, className = '', minHeight = 400 }) => {
  const containerRef = useRef(null);
  const serializedConfig = JSON.stringify(config);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let loaded = false;
    let cancelled = false;

    const timer = setTimeout(() => {
      if (cancelled) return;

      container.innerHTML = '';

      const widgetDiv = document.createElement('div');
      widgetDiv.className = 'tradingview-widget-container__widget';
      widgetDiv.style.width = '100%';
      widgetDiv.style.height = '100%';

      const script = document.createElement('script');
      script.src = scriptSrc;
      script.type = 'text/javascript';
      script.async = true;
      script.onload = () => {
        loaded = true;
      };
      script.innerHTML = serializedConfig;

      container.appendChild(widgetDiv);
      container.appendChild(script);
    }, 0);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (loaded) {
        container.innerHTML = '';
      }
    };
  }, [scriptSrc, serializedConfig]);

  const resolvedHeight = typeof minHeight === 'number' ? `${minHeight}px` : minHeight;

  return (
    <div
      ref={containerRef}
      style={{ height: resolvedHeight, minHeight: resolvedHeight }}
      className={`tradingview-widget-container w-full min-w-0 ${className}`}
    />
  );
};
