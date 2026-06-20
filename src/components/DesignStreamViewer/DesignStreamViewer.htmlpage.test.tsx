import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { DesignStreamViewer } from './DesignStreamViewer';

describe('DesignStreamViewer multi-type pages', () => {
  it('renders an iframe for an html page via staticState', () => {
    const { container } = render(
      <DesignStreamViewer
        staticState={{
          pages: [{ id: 'h1', name: 'HTML', type: 'html', width: 1440, height: 900, html: '<h1>Hi</h1>' }],
          elements: {},
        }}
      />,
    );
    expect(container.querySelector('iframe')).toBeTruthy();
    expect(container.querySelector('.design-viewer__canvas')).toBeNull();
  });

  it('colors page tabs by page type', () => {
    const { container } = render(
      <DesignStreamViewer
        staticState={{
          pages: [
            { id: 'p1', name: 'A', type: 'svg', width: 1440, height: 900 },
            { id: 'h1', name: 'B', type: 'html', width: 1440, height: 900, html: '' },
          ],
          elements: {},
        }}
      />,
    );
    expect(container.querySelector('.design-viewer__page-tab--svg')).toBeTruthy();
    expect(container.querySelector('.design-viewer__page-tab--html')).toBeTruthy();
  });
});
