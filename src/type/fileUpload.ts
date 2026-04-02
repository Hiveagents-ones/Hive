export interface FileUpLoadProps {
  onClose: () => void;
}

export interface FileMenuProps {
  onCheck: (e: React.MouseEvent) => void;
  onRename: (e: React.MouseEvent) => void;
  onMove: (e: React.MouseEvent) => void;
  onDelete: (e: React.MouseEvent) => void;
}

export interface FolderMenuProps {
  onRename: (e: React.MouseEvent) => void;
  onMove: (e: React.MouseEvent) => void;
  onDelete: (e: React.MouseEvent) => void;
}

export interface FileItemProps {
  id: number;
  name: string;
  size: number;
  date: string;
  isReName?: boolean;
  isFolder?: boolean;
}
