/**
 * HtmlPageRenderer - renders a streamed HTML page inside a sandboxed iframe.
 *
 * The iframe is loaded ONCE with a fixed shell document; subsequent HTML
 * updates are pushed via postMessage and applied by an in-iframe bootstrap
 * script that swaps the body content WITHOUT reloading the document. This
 * preserves scroll position during streaming (no jump-to-top / flicker).
 *
 * Scripts in injected HTML do not auto-run when set via innerHTML, so the
 * page's interactive JS is (re)executed only on the FINAL update (isComplete),
 * keeping mid-stream updates cheap and the finished page interactive.
 */
import { useEffect, useRef } from 'react';

export interface HtmlPageRendererProps {
  /** Accumulated HTML document text */
  html: string;
  /** True once generation finished — triggers script execution for interactivity */
  isComplete?: boolean;
  /** Zoom factor applied to the iframe (1 = 100%) */
  zoom?: number;
  /** Throttle interval (ms) for streaming updates */
  throttleMs?: number;
}

/** Fixed shell loaded once into the iframe; receives HTML via postMessage. */
const SHELL_DOC = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0}</style></head><body><div id="__hp_root__"></div><script>
(function(){
  function apply(html, final){
    try{
      var doc = new DOMParser().parseFromString(html, 'text/html');
      var sx = window.scrollX, sy = window.scrollY;
      var head = document.head;
      var old = head.querySelectorAll('[data-hp]');
      for (var i=0;i<old.length;i++){ old[i].remove(); }
      var styles = doc.head.querySelectorAll('style,link[rel="stylesheet"]');
      for (var j=0;j<styles.length;j++){ var n=styles[j].cloneNode(true); n.setAttribute('data-hp','1'); head.appendChild(n); }
      var scripts = [];
      var ds = doc.body.querySelectorAll('script');
      for (var k=0;k<ds.length;k++){ scripts.push(ds[k]); }
      for (var m=0;m<scripts.length;m++){ scripts[m].remove(); }
      var root = document.getElementById('__hp_root__');
      root.innerHTML = doc.body.innerHTML;
      window.scrollTo(sx, sy);
      if (final){
        for (var p=0;p<scripts.length;p++){
          var os=scripts[p], ns=document.createElement('script');
          if (os.src){ ns.src=os.src; } else { ns.textContent=os.textContent; }
          document.body.appendChild(ns);
        }
      }
    }catch(e){}
  }
  window.addEventListener('message', function(e){
    var d=e.data||{};
    if (d.type==='__hp_render__'){ apply(d.html||'', !!d.final); }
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
  const latestRef = useRef({ html, final: isComplete });
  const finalSentRef = useRef(false);

  const flush = () => {
    timerRef.current = null;
    const win = iframeRef.current?.contentWindow;
    if (!win || !readyRef.current) return;
    const { html: h, final } = latestRef.current;
    if (final && finalSentRef.current) return;
    if (final) finalSentRef.current = true;
    win.postMessage({ type: '__hp_render__', html: h, final }, '*');
  };

  // Wait for the in-iframe bootstrap to signal readiness, then flush.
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

  // Push html to the iframe: throttled while streaming, immediate on completion.
  useEffect(() => {
    latestRef.current = { html, final: isComplete };
    if (isComplete) {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      flush();
      return;
    }
    if (timerRef.current) return; // a flush is already scheduled
    timerRef.current = setTimeout(flush, throttleMs);
  }, [html, isComplete, throttleMs]);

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
        className="design-viewer__html-frame"
        title="HTML preview"
        sandbox="allow-scripts"
        srcDoc={SHELL_DOC}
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
