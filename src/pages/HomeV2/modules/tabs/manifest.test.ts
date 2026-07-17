import { describe, it, expect } from 'vitest';
import { TABS } from './manifest';
import { INITIAL_STATE } from '@/features/chat/chatStreamStore.types';

describe('TABS manifest', () => {
  it('contains preview / team / files in order', () => {
    expect(TABS.map(t => t.id)).toEqual(['preview', 'team', 'files']);
  });

  it('teamTab is hidden in INITIAL_STATE', () => {
    const team = TABS.find(t => t.id === 'team')!;
    expect(team.visibleWhen(INITIAL_STATE)).toBe(false);
  });

  it('teamTab is visible when teamEstimate.isEstimating is true', () => {
    const team = TABS.find(t => t.id === 'team')!;
    expect(
      team.visibleWhen({
        ...INITIAL_STATE,
        teamEstimate: { isEstimating: true, roles: [], error: '' },
      }),
    ).toBe(true);
  });

  it('teamTab is visible when roles array is non-empty', () => {
    const team = TABS.find(t => t.id === 'team')!;
    expect(
      team.visibleWhen({
        ...INITIAL_STATE,
        teamEstimate: {
          isEstimating: false,
          roles: [{ name: 'fe', brief: 'b', assignedRequirementIds: ['1'] }],
          error: '',
        },
      }),
    ).toBe(true);
  });

  it('teamTab is visible when there is an error', () => {
    const team = TABS.find(t => t.id === 'team')!;
    expect(
      team.visibleWhen({
        ...INITIAL_STATE,
        teamEstimate: { isEstimating: false, roles: [], error: 'oops' },
      }),
    ).toBe(true);
  });
});
