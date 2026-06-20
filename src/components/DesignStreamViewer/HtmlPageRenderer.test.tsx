import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { HtmlPageRenderer } from './HtmlPageRenderer';

describe('HtmlPageRenderer', () => {
  it('renders a sandboxed iframe whose srcdoc starts with the html', () => {
    const { container } = render(<HtmlPageRenderer html="<h1>Hi</h1>" />);
    const iframe = container.querySelector('iframe');
    expect(iframe).toBeTruthy();
    expect(iframe?.getAttribute('sandbox')).toContain('allow-scripts');
    expect(iframe?.getAttribute('srcdoc')).toContain('<h1>Hi</h1>');
  });
});
