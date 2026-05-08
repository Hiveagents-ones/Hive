export interface FileModalProps {
  fileCount: number;
  folders: { id: number; name: string }[];
  onClose: () => void;
  onConfirm: (folderId: number | null) => void;
}
