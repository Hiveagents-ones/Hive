import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ModuleErrorBoundary } from './ModuleErrorBoundary';

function Boom(): never {
  throw new Error('boom');
}

describe('ModuleErrorBoundary', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('renders children when no error', () => {
    render(
      <ModuleErrorBoundary moduleTitle="对话">
        <div>正常内容</div>
      </ModuleErrorBoundary>,
    );
    expect(screen.getByText('正常内容')).toBeInTheDocument();
  });

  it('renders fallback with module title when child throws', () => {
    render(
      <ModuleErrorBoundary moduleTitle="对话">
        <Boom />
      </ModuleErrorBoundary>,
    );
    expect(screen.getByText(/对话.*异常/)).toBeInTheDocument();
  });

  it('reset button clears error', () => {
    let triggerError = true;
    function Maybe() {
      if (triggerError) throw new Error('boom');
      return <div>恢复了</div>;
    }
    const { rerender } = render(
      <ModuleErrorBoundary moduleTitle="对话">
        <Maybe />
      </ModuleErrorBoundary>,
    );
    triggerError = false;
    fireEvent.click(screen.getByRole('button', { name: /重试/ }));
    rerender(
      <ModuleErrorBoundary moduleTitle="对话">
        <Maybe />
      </ModuleErrorBoundary>,
    );
    expect(screen.getByText('恢复了')).toBeInTheDocument();
  });
});
