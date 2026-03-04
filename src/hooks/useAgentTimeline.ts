/**
 * Hook for paginated agent timeline loading.
 *
 * Fetches timeline events for a specific agent from the backend,
 * converts them into WorkRound[], merges SSE realtime events,
 * and provides pagination controls.
 */

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { observabilityApi } from '@/api';
import type { AgentEvent } from '@/api';
import type { ToolEvent } from '@/api/execution';
import type { WorkRound } from '@/type/work';
import {
  groupEventsIntoRounds,
  createAgentMatcher,
} from '@/pages/Work/utils/_agentEventUtils';

const PAGE_SIZE = 200;
const ROUNDS_PER_PAGE = 20;

export { ROUNDS_PER_PAGE };

export interface UseAgentTimelineReturn {
  /** Current page rounds */
  pageRounds: WorkRound[];
  /** Total rounds count */
  totalRounds: number;
  /** Current page number (0-based) */
  currentPage: number;
  /** Total page count */
  totalPages: number;
  /** Whether loading */
  isLoading: boolean;
  /** Pagination methods */
  goNextPage: () => void;
  goPrevPage: () => void;
  goFirst: () => void;
  goLatest: () => void;
}

export function useAgentTimeline(
  projectId: string | number | undefined,
  agentName: string,
  agentNo?: string,
  sseAgentEvents: AgentEvent[] = [],
  sseToolEvents: ToolEvent[] = [],
): UseAgentTimelineReturn {
  const [allRounds, setAllRounds] = useState<WorkRound[]>([]);
  const [currentPage, setCurrentPage] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const fetchedRef = useRef(false);

  // 来源: observability.ts getAgentTimelineEvents
  useEffect(() => {
    if (!projectId || !agentName) return;
    fetchedRef.current = false;

    async function fetchAgentEvents() {
      setIsLoading(true);
      try {
        const agentId = agentNo || agentName;
        const res = await observabilityApi.getAgentTimelineEvents(
          String(projectId),
          agentId,
          PAGE_SIZE,
          0,
        );
        const events = res.results || [];

        // 来源: observability.ts:151 timelineToAgentEvents
        const agentEvts = observabilityApi.timelineToAgentEvents(events);
        // 来源: observability.ts:193 timelineToToolEvents
        const toolEvts = observabilityApi.timelineToToolEvents(events);

        // 来源: _agentEventUtils.ts:140 createAgentMatcher
        const matcher = createAgentMatcher(agentName, agentNo);
        const matchedAgent = agentEvts.filter((e) => matcher(e.agentName));
        const matchedTool = toolEvts.filter((e) => matcher(e.agentName));

        // 来源: _agentEventUtils.ts:181 groupEventsIntoRounds
        const rounds = groupEventsIntoRounds(
          matchedAgent as AgentEvent[],
          matchedTool as ToolEvent[],
        );
        setAllRounds(rounds);
        fetchedRef.current = true;
        const pages = Math.max(
          1,
          Math.ceil(rounds.length / ROUNDS_PER_PAGE),
        );
        setCurrentPage(pages - 1);
      } catch (err) {
        console.error('Failed to fetch agent timeline:', err);
      } finally {
        setIsLoading(false);
      }
    }

    fetchAgentEvents();
  }, [projectId, agentName, agentNo]);

  // Merge SSE realtime events
  const mergedRounds = useMemo(() => {
    if (!fetchedRef.current) return allRounds;

    const matcher = createAgentMatcher(agentName, agentNo);
    const sseMatchedAgent = sseAgentEvents.filter((e) =>
      matcher(e.agentName),
    );
    const sseMatchedTool = sseToolEvents.filter((e) =>
      matcher(e.agentName),
    );

    if (sseMatchedAgent.length === 0 && sseMatchedTool.length === 0) {
      return allRounds;
    }

    const sseRounds = groupEventsIntoRounds(sseMatchedAgent, sseMatchedTool);
    return [...allRounds, ...sseRounds];
  }, [allRounds, sseAgentEvents, sseToolEvents, agentName, agentNo]);

  // Pagination
  const totalRounds = mergedRounds.length;
  const totalPages = Math.max(1, Math.ceil(totalRounds / ROUNDS_PER_PAGE));

  const pageRounds = useMemo(() => {
    const start = currentPage * ROUNDS_PER_PAGE;
    return mergedRounds.slice(start, start + ROUNDS_PER_PAGE);
  }, [mergedRounds, currentPage]);

  const goNextPage = useCallback(() => {
    setCurrentPage((p) => Math.min(p + 1, totalPages - 1));
  }, [totalPages]);

  const goPrevPage = useCallback(() => {
    setCurrentPage((p) => Math.max(p - 1, 0));
  }, []);

  const goFirst = useCallback(() => setCurrentPage(0), []);
  const goLatest = useCallback(
    () => setCurrentPage(totalPages - 1),
    [totalPages],
  );

  return {
    pageRounds,
    totalRounds,
    currentPage,
    totalPages,
    isLoading,
    goNextPage,
    goPrevPage,
    goFirst,
    goLatest,
  };
}
