import type { ComponentType } from 'react';
import type { ChatStreamState } from '../../store/chatStreamStore.types';

export interface TabDescriptor {
  id: string;
  title: string;
  Component: ComponentType;
  visibleWhen: (state: ChatStreamState) => boolean;
  order: number;
}
