import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { HtmlPageRenderer } from './HtmlPageRenderer';

describe('HtmlPageRenderer', () => {
  it('loads a fixed sandboxed shell iframe (html arrives via postMessage)', () => {
    const { container } = render(<HtmlPageRenderer html="<h1>Hi</h1>" />);
    const iframe = container.querySelector('iframe');
    expect(iframe).toBeTruthy();
    expect(iframe?.getAttribute('sandbox')).toContain('allow-scripts');
    // srcdoc is the fixed shell with the render root; html is pushed via postMessage
    expect(iframe?.getAttribute('srcdoc')).toContain('__hp_root__');
    expect(iframe?.getAttribute('srcdoc')).not.toContain('<h1>Hi</h1>');
  });

  it('applies zoom via transform scale', () => {
    const { container } = render(<HtmlPageRenderer html="<p>x</p>" zoom={0.5} />);
    const iframe = container.querySelector('iframe') as HTMLIFrameElement;
    expect(iframe.style.transform).toContain('scale(0.5)');
  });

  it('loads the full html via a blob: src on completion (opaque origin, scripts run)', () => {
    const { container } = render(
      <HtmlPageRenderer html="<h1>Done</h1><script>window.x=1</script>" isComplete />,
    );
    const iframe = container.querySelector('iframe');
    // on completion the shell srcdoc is dropped in favour of a blob: URL src,
    // so the finalized document loads in an opaque origin (no allow-same-origin)
    expect(iframe?.getAttribute('src')).toMatch(/^blob:/);
    expect(iframe?.getAttribute('srcdoc')).toBeNull();
    expect(iframe?.getAttribute('sandbox')).toBe('allow-scripts');
  });
});
