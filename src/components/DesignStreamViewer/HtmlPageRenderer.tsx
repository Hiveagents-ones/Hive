/**
 * HtmlPageRenderer - renders a streamed HTML page inside a sandboxed iframe.
 *
 * Hybrid strategy:
 * - While streaming: the iframe holds a fixed shell document and HTML chunks
 *   are pushed via postMessage; an in-iframe script swaps the body content
 *   WITHOUT reloading, preserving scroll position (no jump-to-top / flicker).
 * - On completion: the iframe is reloaded with the full HTML document as
 *   srcdoc, so DOMContentLoaded/load fire normally and the page's interactive
 *   scripts run (innerHTML-injected scripts would not execute / would miss the
 *   load events). This costs a single reload at the end, in exchange for a
 *   fully interactive finished preview.
 */
import { useEffect, useRef, useState } from 'react';

export interface HtmlPageRendererProps {
  /** Accumulated HTML document text */
  html: string;
  /** True once generation finished — reload as full doc for interactivity */
  isComplete?: boolean;
  /** Zoom factor applied to the iframe (1 = 100%) */
  zoom?: number;
  /** Throttle interval (ms) for streaming updates */
  throttleMs?: number;
}

/** Fixed shell loaded once during streaming; receives HTML via postMessage. */
const SHELL_DOC = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0}</style></head><body><div id="__hp_root__"></div><script>
(function(){
  function apply(html){
    try{
      var doc = new DOMParser().parseFromString(html, 'text/html');
      var sx = window.scrollX, sy = window.scrollY;
      var head = document.head;
      var old = head.querySelectorAll('[data-hp]');
      for (var i=0;i<old.length;i++){ old[i].remove(); }
      var styles = doc.head.querySelectorAll('style,link[rel="stylesheet"]');
      for (var j=0;j<styles.length;j++){ var n=styles[j].cloneNode(true); n.setAttribute('data-hp','1'); head.appendChild(n); }
      var ds = doc.body.querySelectorAll('script');
      for (var k=0;k<ds.length;k++){ ds[k].remove(); }
      document.getElementById('__hp_root__').innerHTML = doc.body.innerHTML;
      window.scrollTo(sx, sy);
    }catch(e){}
  }
  window.addEventListener('message', function(e){
    var d=e.data||{};
    if (d.type==='__hp_render__'){ apply(d.html||''); }
  });
  if (window.parent){ window.parent.postMessage({type:'__hp_ready__'}, '*'); }
})();
</script></body></html>`;

export function HtmlPageRenderer({
  html,
  isComplete = false,
  zoom = 1,
  throttleMs = 120,
}: HtmlPageRendererProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const readyRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestRef = useRef(html);
  // Once set, the iframe is reloaded with the full document (interactive).
  const [finalDoc, setFinalDoc] = useState<string | null>(null);
  // Finalized doc is loaded via a blob: URL (opaque origin) rather than a
  // full-document srcDoc. A same-origin srcDoc would need `allow-same-origin`,
  // which — combined with `allow-scripts` — lets the (LLM-generated) preview
  // HTML reach the host page's localStorage/cookies. A blob: URL renders the
  // full document (styles + scripts run) while staying in an opaque origin, so
  // `allow-scripts` alone is safe.
  const [blobUrl, setBlobUrl] = useState<string | null>(null);

  const flush = () => {
    timerRef.current = null;
    const win = iframeRef.current?.contentWindow;
    if (!win || !readyRef.current) return;
    win.postMessage({ type: '__hp_render__', html: latestRef.current }, '*');
  };

  // Wait for the in-iframe bootstrap to signal readiness, then push current html.
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      const d = e.data as { type?: string } | null;
      if (d?.type === '__hp_ready__' && e.source === iframeRef.current?.contentWindow) {
        readyRef.current = true;
        flush();
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, []);

  // On completion, swap to a full-document reload (DOMContentLoaded fires → JS runs).
  useEffect(() => {
    if (isComplete && html && finalDoc === null) {
      setFinalDoc(html);
    }
  }, [isComplete, html, finalDoc]);

  // Build (and revoke) the blob: URL for the finalized document. charset=utf-8
  // is required — without it the blob decodes as latin-1 and CJK text mojibakes.
  useEffect(() => {
    if (finalDoc === null) return;
    const url = URL.createObjectURL(
      new Blob([finalDoc], { type: 'text/html;charset=utf-8' }),
    );
    setBlobUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [finalDoc]);

  // Streaming updates via postMessage — only until finalized.
  useEffect(() => {
    if (finalDoc !== null) return;
    latestRef.current = html;
    if (timerRef.current) return; // a flush is already scheduled
    timerRef.current = setTimeout(flush, throttleMs);
  }, [html, finalDoc, throttleMs]);

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );

  return (
    <div style={{ width: '100%', height: '100%', overflow: 'hidden' }}>
      <iframe
        ref={iframeRef}
        // key forces a fresh element when switching from the streaming shell
        // (srcDoc) to the finalized blob: URL (src), so the browser cleanly
        // reloads instead of keeping the old srcDoc document.
        key={blobUrl ? 'final' : 'shell'}
        className="design-viewer__html-frame"
        title="HTML preview"
        sandbox="allow-scripts"
        // Streaming: shell doc via srcDoc (updated through postMessage).
        // Finalized: full document via blob: URL (opaque origin, scripts run).
        {...(blobUrl ? { src: blobUrl } : { srcDoc: SHELL_DOC })}
        style={{
          width: `${100 / zoom}%`,
          height: `${100 / zoom}%`,
          border: 'none',
          background: '#fff',
          transform: `scale(${zoom})`,
          transformOrigin: 'top left',
        }}
      />
    </div>
  );
}

export default HtmlPageRenderer;
