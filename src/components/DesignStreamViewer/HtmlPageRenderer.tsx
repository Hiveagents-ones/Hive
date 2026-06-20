/**
 * HtmlPageRenderer - renders a streamed HTML page inside a sandboxed iframe.
 *
 * During streaming the `html` prop changes rapidly; srcdoc updates are
 * throttled so the iframe is not reloaded on every chunk (avoids flicker).
 */
import { useEffect, useRef, useState } from 'react';

export interface HtmlPageRendererProps {
  /** Accumulated HTML document text */
  html: string;
  /** Throttle interval (ms) for srcdoc updates during streaming */
  throttleMs?: number;
}

export function HtmlPageRenderer({ html, throttleMs = 150 }: HtmlPageRendererProps) {
  const [srcDoc, setSrcDoc] = useState(html);
  const pendingRef = useRef(html);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    pendingRef.current = html;
    if (timerRef.current) return; // a flush is already scheduled
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      setSrcDoc(pendingRef.current);
    }, throttleMs);
  }, [html, throttleMs]);

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );

  return (
    <iframe
      className="design-viewer__html-frame"
      title="HTML preview"
      sandbox="allow-scripts"
      srcDoc={srcDoc}
      style={{ width: '100%', height: '100%', border: 'none', background: '#fff' }}
    />
  );
}

export default HtmlPageRenderer;
