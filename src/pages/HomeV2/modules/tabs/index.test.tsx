import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import { tabsDescriptor } from './index';
import { useChatStreamStore } from '@/features/chat/chatStreamStore';

// Shared mount counters so tests can assert a tab body is NOT remounted when
// the user navigates away and back (keep-alive behaviour).
const mounts = vi.hoisted(() => ({ preview: 0, team: 0, files: 0 }));

// Stub the heavy tab bodies. Each bumps its mount counter on (re)mount so we
// can detect remounts, and renders a distinct testid so we can assert which
// tab is currently visible.
vi.mock('@/components/DesignStreamViewer', async () => {
  const { useEffect } = await import('react');
  return {
    DesignStreamViewer: () => {
      useEffect(() => {
        mounts.preview += 1;
      }, []);
      return <div data-testid="preview-viewer" />;
    },
  };
});
vi.mock('./tabs/TeamTab', async () => {
  const { useEffect } = await import('react');
  const TeamTabStub = () => {
    useEffect(() => {
      mounts.team += 1;
    }, []);
    return <div data-testid="team-content" />;
  };
  return { default: TeamTabStub };
});
vi.mock('./tabs/FilesTab', async () => {
  const { useEffect } = await import('react');
  const FilesTabStub = () => {
    useEffect(() => {
      mounts.files += 1;
    }, []);
    return <div data-testid="files-content" />;
  };
  return { default: FilesTabStub };
});

const store = () => useChatStreamStore.getState();

describe('TabsModule — auto-focus preview when the prototype starts drawing', () => {
  beforeEach(() => {
    act(() => store().reset());
    mounts.preview = 0;
    mounts.team = 0;
    mounts.files = 0;
  });

  it('switches to the preview tab once design.sessionId arrives, even if focus was on another tab', () => {
    // Team estimate starts first, so the team tab is the only visible one and
    // grabs the default focus.
    act(() => store().setTeamEstimating());
    render(<tabsDescriptor.Component />);
    expect(screen.getByTestId('team-content')).toBeVisible();

    // The prototype starts drawing -> a design session id is published.
    act(() => store().setDesignSession('sess-1'));

    expect(screen.getByTestId('preview-viewer')).toBeVisible();
    expect(screen.getByTestId('team-content')).not.toBeVisible();
  });

  it('does not yank focus back to preview after the user manually picks another tab', () => {
    act(() => store().setTeamEstimating());
    render(<tabsDescriptor.Component />);
    act(() => store().setDesignSession('sess-1'));
    expect(screen.getByTestId('preview-viewer')).toBeVisible();

    // User deliberately switches to the team tab.
    fireEvent.click(screen.getByRole('button', { name: /团队/ }));
    expect(screen.getByTestId('team-content')).toBeVisible();

    // A later non-session event (a role estimate) must not steal focus.
    act(() =>
      store().appendRole({ name: 'FE', brief: 'b', assignedRequirementIds: [] }),
    );
    expect(screen.getByTestId('team-content')).toBeVisible();
    expect(screen.getByTestId('preview-viewer')).not.toBeVisible();
  });
});

describe('TabsModule — keep-alive across tab switches', () => {
  beforeEach(() => {
    act(() => store().reset());
    mounts.preview = 0;
    mounts.team = 0;
    mounts.files = 0;
  });

  it('does not remount the preview tab when the user navigates away and back', () => {
    act(() => {
      store().setTeamEstimating();
      store().setDesignSession('sess-1');
    });
    render(<tabsDescriptor.Component />);

    // Auto-focus landed us on preview; it mounted exactly once.
    expect(screen.getByTestId('preview-viewer')).toBeVisible();
    expect(mounts.preview).toBe(1);

    // Leave to the team tab...
    fireEvent.click(screen.getByRole('button', { name: /团队/ }));
    expect(screen.getByTestId('team-content')).toBeVisible();
    expect(screen.getByTestId('preview-viewer')).not.toBeVisible();

    // ...and come back. The preview body must survive (no reload / no spinner).
    fireEvent.click(screen.getByRole('button', { name: /预览/ }));
    expect(screen.getByTestId('preview-viewer')).toBeVisible();
    expect(mounts.preview).toBe(1);
  });

  it('lazily mounts a tab only after it is first opened', () => {
    act(() => {
      store().setTeamEstimating();
      store().setDesignSession('sess-1');
      store().setDeliverables([
        { name: 'spec', format: 'md', description: 'd' },
      ]);
    });
    render(<tabsDescriptor.Component />);

    // Preview is auto-focused; the files tab is available (its button shows)
    // but has never been opened, so its body must not be mounted yet.
    expect(screen.getByTestId('preview-viewer')).toBeVisible();
    expect(screen.getByRole('button', { name: /交付文件/ })).toBeInTheDocument();
    expect(screen.queryByTestId('files-content')).not.toBeInTheDocument();
    expect(mounts.files).toBe(0);
  });
});
