import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

vi.mock('@/api/conversation', () => ({
  chatStream: vi.fn(),
}));

import { useChatStream } from './useChatStream';
import { useChatStreamStore } from '../store/chatStreamStore';
import { chatStream } from '@/api/conversation';

const chatStreamMock = chatStream as unknown as ReturnType<typeof vi.fn>;

describe('useChatStream', () => {
  beforeEach(() => {
    useChatStreamStore.getState().reset();
    chatStreamMock.mockReset();
  });

  it('send invokes chatStream and routes token + done into store', async () => {
    chatStreamMock.mockImplementation(
      async (_id: number, _content: string, callbacks: Record<string, (...a: unknown[]) => void>) => {
        callbacks.onToken?.('Hi');
        callbacks.onDone?.({ type: 'done', userMessage: null, assistantMessage: null, requirementsCreated: [], requirementsUpdated: [] });
      },
    );
    useChatStreamStore.setState({
      conversation: { id: 1, status: 'idle', error: null },
    });
    const { result } = renderHook(() => useChatStream());
    await act(async () => { await result.current.send('hello'); });
    expect(chatStreamMock).toHaveBeenCalledWith(
      1,
      'hello',
      expect.any(Object),
      undefined,
      undefined,
      expect.objectContaining({
        currentProjectId: null,
        onInsufficientBalance: expect.any(Function),
      }),
    );
    expect(useChatStreamStore.getState().conversation.status).toBe('done');
  });

  it('send markError when no conversationId is set', async () => {
    const { result } = renderHook(() => useChatStream());
    await act(async () => { await result.current.send('hello'); });
    expect(useChatStreamStore.getState().conversation.status).toBe('error');
    expect(chatStreamMock).not.toHaveBeenCalled();
  });

  it('send markError when chatStream throws', async () => {
    chatStreamMock.mockRejectedValue(new Error('network'));
    useChatStreamStore.setState({
      conversation: { id: 1, status: 'idle', error: null },
    });
    const { result } = renderHook(() => useChatStream());
    await act(async () => { await result.current.send('hello'); });
    expect(useChatStreamStore.getState().conversation.status).toBe('error');
    expect(useChatStreamStore.getState().conversation.error).toBe('network');
  });
});
