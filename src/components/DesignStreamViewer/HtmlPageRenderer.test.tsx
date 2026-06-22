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

  it('reloads the full html as srcdoc on completion (so scripts run / interactive)', () => {
    const { container } = render(
      <HtmlPageRenderer html="<h1>Done</h1><script>window.x=1</script>" isComplete />,
    );
    const iframe = container.querySelector('iframe');
    // on completion srcdoc switches from the shell to the real document
    expect(iframe?.getAttribute('srcdoc')).toContain('<h1>Done</h1>');
    expect(iframe?.getAttribute('srcdoc')).not.toContain('__hp_root__');
  });
});
