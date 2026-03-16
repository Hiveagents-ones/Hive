export type ToolType =
  | "setting"
  | "history"
  | "home"
  | "theme"
  | "reset"
  | "help"
  | "";

export type ToolModelType = "edit" | "view";

export interface BottomToolbarProps {
  defaultSelectedTool?: ToolType;
  selectedTool?: ToolType;
  sliderValue?: number;
  onToolClick?: (toolName: ToolType) => void;
  onSelectedToolChange?: (toolName: ToolType) => void;
  onToolModelChange?: (model: ToolModelType) => void;
  onSliderChange?: (value: number) => void;
  onConfirmClick?: () => void;
  showConfirmButton?: boolean;
  confirmButtonText?: string;
  confirmButtonDisabled?: boolean;
  allowDeselect?: boolean;
  zIndex?: number;
  iconSize?: number;
  iconMagnification?: number;
  iconDistance?: number;
  model?: ToolModelType;
}

export interface BottomToolbarRef {
  getModelSwitchRect: () => DOMRect | null;
}
