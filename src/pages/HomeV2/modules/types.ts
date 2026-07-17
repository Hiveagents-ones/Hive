import type { ComponentType } from 'react';
import type { ChatStreamState } from '@/features/chat/chatStreamStore.types';

export type ModuleId = 'dialog' | 'requirements' | 'tabs' | 'coupling';

export interface ModuleDescriptor {
  id: ModuleId;
  title: string;
  Component: ComponentType;
  visibleWhen: (state: ChatStreamState) => boolean;
  defaultColumn: 'left' | 'right';
  defaultOrder: number;
  defaultHeightWeight: number;
}

export interface Message {
  id: string;
  type: "user" | "assistant";
  content: string;
}