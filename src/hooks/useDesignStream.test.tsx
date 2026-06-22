import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useLocalDesignState } from './useDesignStream';

describe('applyOperation page_content', () => {
  it('appends html chunks to the target page', () => {
    const { result } = renderHook(() =>
      useLocalDesignState({
        pages: [
          { id: 'h1', name: 'HTML', type: 'html', width: 1440, height: 900, html: '' },
        ],
        elements: {},
      }),
    );

    act(() => {
      result.current.applyOp({ event: 'page_content', pageId: 'h1', op: 'append', html: '<div>' });
    });
    act(() => {
      result.current.applyOp({ event: 'page_content', pageId: 'h1', op: 'append', html: 'x</div>' });
    });

    expect(result.current.state.pages[0].html).toBe('<div>x</div>');
  });

  it('resets html on a replace op (new document boundary)', () => {
    const { result } = renderHook(() =>
      useLocalDesignState({
        pages: [
          { id: 'h1', name: 'HTML', type: 'html', width: 1440, height: 900, html: '' },
        ],
        elements: {},
      }),
    );

    act(() => {
      result.current.applyOp({ event: 'page_content', pageId: 'h1', op: 'append', html: 'FIRST' });
    });
    act(() => {
      result.current.applyOp({ event: 'page_content', pageId: 'h1', op: 'replace', html: 'SECOND' });
    });

    expect(result.current.state.pages[0].html).toBe('SECOND');
  });
});
