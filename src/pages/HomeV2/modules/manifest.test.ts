import { describe, it, expect } from 'vitest';
import { MODULES } from './manifest';
import { INITIAL_STATE } from '@/features/chat/chatStreamStore.types';

describe('MODULES manifest', () => {
  it('contains 4 modules with required fields', () => {
    expect(MODULES.length).toBe(4);
    const ids = MODULES.map(m => m.id);
    expect(new Set(ids)).toEqual(new Set(['dialog', 'requirements', 'tabs', 'coupling']));
  });

  it('dialog is always visible', () => {
    const dialog = MODULES.find(m => m.id === 'dialog')!;
    expect(dialog.visibleWhen(INITIAL_STATE)).toBe(true);
  });

  it('requirements / tabs / coupling are hidden in INITIAL_STATE', () => {
    expect(MODULES.find(m => m.id === 'requirements')!.visibleWhen(INITIAL_STATE)).toBe(false);
    expect(MODULES.find(m => m.id === 'tabs')!.visibleWhen(INITIAL_STATE)).toBe(false);
    expect(MODULES.find(m => m.id === 'coupling')!.visibleWhen(INITIAL_STATE)).toBe(false);
  });

  it('each module has consistent default layout', () => {
    for (const m of MODULES) {
      expect(['left', 'right']).toContain(m.defaultColumn);
      expect(m.defaultHeightWeight).toBeGreaterThan(0);
      expect(m.defaultOrder).toBeGreaterThan(0);
    }
  });
});
