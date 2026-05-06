import { describe, it, expect, beforeEach } from 'vitest';
import { useLayoutStore, DEFAULT_LAYOUT } from './layoutStore';

describe('layoutStore', () => {
  beforeEach(() => {
    localStorage.clear();
    useLayoutStore.getState().reset();
  });

  it('starts at DEFAULT_LAYOUT', () => {
    const s = useLayoutStore.getState();
    expect(s.columnSizes).toEqual(DEFAULT_LAYOUT.columnSizes);
    expect(s.columns.left).toEqual(DEFAULT_LAYOUT.columns.left);
    expect(s.columns.right).toEqual(DEFAULT_LAYOUT.columns.right);
  });

  it('setColumnSizes updates sizes', () => {
    useLayoutStore.getState().setColumnSizes(60, 40);
    expect(useLayoutStore.getState().columnSizes).toEqual({ left: 60, right: 40 });
  });

  it('setColumnOrder updates given column array', () => {
    useLayoutStore.getState().setColumnOrder('left', ['requirements', 'dialog']);
    expect(useLayoutStore.getState().columns.left).toEqual(['requirements', 'dialog']);
    expect(useLayoutStore.getState().columns.right).toEqual(['tabs', 'coupling']);
  });

  it('moveBetweenColumns removes from source and inserts at index in target', () => {
    useLayoutStore.getState().moveBetweenColumns('coupling', 'left', 1);
    const s = useLayoutStore.getState();
    expect(s.columns.left).toEqual(['dialog', 'coupling', 'requirements']);
    expect(s.columns.right).toEqual(['tabs']);
  });

  it('setHeight updates only the targeted module', () => {
    useLayoutStore.getState().setHeight('dialog', 80);
    expect(useLayoutStore.getState().heights.dialog).toBe(80);
    expect(useLayoutStore.getState().heights.requirements).toBe(40);
  });

  it('reset returns to DEFAULT_LAYOUT', () => {
    useLayoutStore.getState().setColumnSizes(70, 30);
    useLayoutStore.getState().reset();
    expect(useLayoutStore.getState().columnSizes).toEqual({ left: 50, right: 50 });
  });
});
