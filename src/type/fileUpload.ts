export interface FileMenuProps {
  onCheck: (e: React.MouseEvent) => void;
  onRename: (e: React.MouseEvent) => void;
  onMove: (e: React.MouseEvent) => void;
  onDelete: (e: React.MouseEvent) => void;
}
