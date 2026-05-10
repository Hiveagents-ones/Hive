import { create } from 'zustand';
import type { UploadFile } from 'antd';
import { INITIAL_STATE } from './chatStreamStore.types';
import type {
  ChatStreamState, Message, Requirement, FeatureDecisions, Deliverable,
  SplitRecommendation, CouplingTier, DesignPhase, SelectedElement,
  EstimatedRole,
} from './chatStreamStore.types';

interface BlueprintInput {
  project_name: string;
  artifact_type: string;
  deployment_topology: string;
  deliverables: Deliverable[];
}

interface CouplingInput {
  tier: CouplingTier;
  archetype: string;
  expected_convergence: string;
  true_conflict_centrals: string[];
  reasoning: string;
  split_recommendations: SplitRecommendation[];
}

interface DonePayload {
  completeness?: { score: number; suggestions: string[] };
  message?: Message;
}

export interface ChatStreamActions {
  startSend(content: string, files?: File[]): void;
  markDone(payload: DonePayload): void;
  markError(err: string): void;
  reset(): void;

  setConversationId(id: number): void;
  setStatus(status: ChatStreamState['conversation']['status']): void;

  appendToken(token: string): void;
  setInputValue(v: string): void;
  setFileList(files: UploadFile[]): void;
  setSelectedElements(els: SelectedElement[]): void;

  startRequirement(id: string): void;
  appendRequirementToken(id: string, token: string): void;
  endRequirement(id: string, finalContent: Requirement): void;
  replaceRequirements(items: Requirement[]): void;
  setDecisions(d: FeatureDecisions): void;

  setBlueprint(b: BlueprintInput): void;

  setCouplingEstimate(c: CouplingInput): void;

  setDesignSession(id: string): void;
  setDesignPhase(phase: DesignPhase, error?: string): void;

  setCompleteness(score: number, suggestions: string[]): void;

  setTeamEstimating(): void;
  appendRole(role: EstimatedRole): void;
  finishTeamEstimate(error: string): void;
  setProjectId(id: number): void;
}

// The inner store only holds state; actions live outside so they survive
// full-replace setState calls in tests.
const _inner = create<ChatStreamState>()(() => ({ ...INITIAL_STATE }));

// Convenience wrappers that mirror zustand's set/get signature
const _set = (fn: (s: ChatStreamState) => Partial<ChatStreamState>) =>
  _inner.setState(fn);
const _setFull = (fn: () => Partial<ChatStreamState>) =>
  _inner.setState(fn);

// ---------- actions ----------
const _actions: ChatStreamActions = {
  startSend: (content) => _set((s) => ({
    conversation: { ...s.conversation, status: 'sending', error: null },
    dialog: {
      ...s.dialog,
      streamingContent: '',
      streamingMessageId: null,
      messages: content
        ? [...s.dialog.messages, {
            id: `u-${Date.now()}`, role: 'user' as const, content, createdAt: Date.now(),
          }]
        : s.dialog.messages,
    },
  })),

  markDone: (payload) => _set((s) => ({
    conversation: { ...s.conversation, status: 'done' },
    completeness: payload.completeness ?? s.completeness,
    dialog: {
      ...s.dialog,
      messages: s.dialog.streamingContent
        ? [...s.dialog.messages, {
            id: s.dialog.streamingMessageId ?? `a-${Date.now()}`,
            role: 'assistant' as const,
            content: s.dialog.streamingContent,
            createdAt: Date.now(),
          }]
        : s.dialog.messages,
      streamingContent: '',
      streamingMessageId: null,
    },
  })),

  markError: (err) => _set((s) => ({
    conversation: { ...s.conversation, status: 'error', error: err },
  })),

  reset: () => _inner.setState({ ...INITIAL_STATE }, true),

  setConversationId: (id) => _set((s) => ({
    conversation: { ...s.conversation, id },
  })),

  setStatus: (status) => _set((s) => ({
    conversation: { ...s.conversation, status },
  })),

  appendToken: (token) => _set((s) => ({
    conversation: { ...s.conversation, status: 'streaming' },
    dialog: { ...s.dialog, streamingContent: s.dialog.streamingContent + token },
  })),

  setInputValue: (v) => _set((s) => ({
    dialog: { ...s.dialog, inputValue: v },
  })),

  setFileList: (files: UploadFile[]) => _set((s) => ({
    dialog: { ...s.dialog, fileList: files },
  })),

  setSelectedElements: (els) => _set((s) => ({
    dialog: { ...s.dialog, selectedElements: els },
  })),

  startRequirement: (id) => _set((s) => {
    if (s.requirements.items.some(r => r.id === id)) {
      return { requirements: { ...s.requirements, streamingId: id } };
    }
    return {
      requirements: {
        ...s.requirements,
        streamingId: id,
        items: [...s.requirements.items, {
          id, content: '', type: 'requirement', isImplicit: false, deliveryStandards: [],
        }],
      },
    };
  }),

  appendRequirementToken: (id, token) => _set((s) => ({
    requirements: {
      ...s.requirements,
      items: s.requirements.items.map(r =>
        r.id === id ? { ...r, content: r.content + token } : r,
      ),
    },
  })),

  endRequirement: (id, finalContent) => _set((s) => ({
    requirements: {
      ...s.requirements,
      streamingId: s.requirements.streamingId === id ? null : s.requirements.streamingId,
      items: s.requirements.items.map(r => r.id === id ? finalContent : r),
    },
  })),

  replaceRequirements: (items) => _set((s) => ({
    requirements: { ...s.requirements, items, streamingId: null },
  })),

  setDecisions: (d) => _set((s) => ({
    requirements: { ...s.requirements, decisions: d },
  })),

  setBlueprint: (b) => _setFull(() => ({
    blueprint: { ...b, ready: true },
  })),

  setCouplingEstimate: (c) => _setFull(() => ({
    coupling: { ...c, ready: true },
  })),

  setDesignSession: (id) => _set((s) => ({
    design: { ...s.design, sessionId: id, phase: 'preparing' },
  })),

  setDesignPhase: (phase, error) => _set((s) => ({
    design: { ...s.design, phase, error: error ?? s.design.error },
  })),

  setCompleteness: (score, suggestions) => _setFull(() => ({
    completeness: { score, suggestions },
  })),

  setTeamEstimating: () => _set(() => ({
    teamEstimate: { isEstimating: true, roles: [], error: '' },
  })),

  appendRole: (role) => _set((s) => ({
    teamEstimate: { ...s.teamEstimate, roles: [...s.teamEstimate.roles, role] },
  })),

  finishTeamEstimate: (error) => _set((s) => ({
    teamEstimate: { ...s.teamEstimate, isEstimating: false, error },
  })),

  setProjectId: (id) => _set(() => ({ projectId: id })),
};

// ---------- public store ----------
// Wrap the inner store so consumers see state + actions together.
// getState() merges the two; setState() is forwarded to _inner and also
// restores actions so full-replace calls (tests' beforeEach) don't lose them.
export const useChatStreamStore = Object.assign(
  // The hook itself: merge inner state with actions on each render
  (selector?: (s: ChatStreamState & ChatStreamActions) => unknown) => {
    const state = _inner(selector ? (s: ChatStreamState) => selector({ ...s, ..._actions }) : undefined as never);
    return selector ? state : { ..._inner.getState(), ..._actions };
  },
  {
    // getState always returns state + actions
    getState: (): ChatStreamState & ChatStreamActions => ({
      ..._inner.getState(),
      ..._actions,
    }),
    // setState: forward to inner; ignore second arg (replace) — actions are always present via getState
    setState: (
      partial: Partial<ChatStreamState> | ((s: ChatStreamState & ChatStreamActions) => Partial<ChatStreamState>),
      _replace?: boolean,
    ) => {
      if (typeof partial === 'function') {
        _inner.setState((s) => (partial as (s: ChatStreamState & ChatStreamActions) => Partial<ChatStreamState>)({ ...s, ..._actions }));
      } else {
        // Drop any action keys that may have leaked in
        const stateOnly: Partial<ChatStreamState> = { ...partial };
        _inner.setState(stateOnly, _replace);
      }
    },
    subscribe: _inner.subscribe.bind(_inner),
    destroy: _inner.destroy.bind(_inner),
  },
) as unknown as {
  (): ChatStreamState & ChatStreamActions;
  <T>(selector: (s: ChatStreamState & ChatStreamActions) => T): T;
  getState(): ChatStreamState & ChatStreamActions;
  setState(
    partial: Partial<ChatStreamState> | ((s: ChatStreamState & ChatStreamActions) => Partial<ChatStreamState>),
    replace?: boolean,
  ): void;
  subscribe(listener: (s: ChatStreamState & ChatStreamActions, prev: ChatStreamState & ChatStreamActions) => void): () => void;
  destroy(): void;
};
