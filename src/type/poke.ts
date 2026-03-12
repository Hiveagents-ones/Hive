export interface PokeProps {
  onClick: (position: { x: number; y: number }) => void;
  className?: string;
  initialPosition?: { x: number; y: number };
  visible?: boolean;
}
export interface AAProposalChange {
  requirementId: number | null;
  action: 'create' | 'update' | 'cancel' | 'keep';
  currentContent?: string;
  currentStatus?: string;
  newContent?: string;
  newDeliveryStandards?: string[];
  reason?: string;
  impact?: string;
}

export interface AAProposalEvent {
  proposalId: string;
  version: number;
  explanation: string;
  changes: AAProposalChange[];
}

export interface PokeChatProps {
  visible?: boolean;
  showChat?: boolean;
  showRecord?: boolean;
  onCloseChat?: (dialogPosition?: { x: number; y: number }) => void;
  onClose?: () => void;
  initialMessages?: messageProps[];
  onMessageSend?: (content: string) => void;
  onConfirmClick?: () => void;
  onConfirmProposal?: (proposalId: string) => void;
  pokePosition?: { x: number; y: number };
  draggable?: boolean;
  resizable?: boolean;
  onRecordDialogPositionChange?: (position: { x: number; y: number }) => void;
  streamingText?: string;
  proposal?: AAProposalEvent | null;
  isWaitingAA?: boolean;
}

export interface messageProps {
  id: number;
  content: string;
  sender: string;
  avatar?: string;
}

export interface DialogPositionProps {
  x: number;
  y: number;
}

export interface DialogSizeProps {
  width: number;
  height: number;
}
