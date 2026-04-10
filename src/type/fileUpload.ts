import type { QuotaInfo, File, FileType, FileSource } from "@/api";

export interface FileUpLoadProps {
  onClose: () => void;
}

export interface UserQuotaInfo extends QuotaInfo {
  storage: {
    usedBytes: number;
    limitBytes: number;
    fileCount: number;
    limitBytesStr: string;
    usedBytesStr: string;
  };
}

export interface FileItemProps extends File {
  sizeStr: string;
  imgSrc?: string;
  isReName?: boolean;
  isFolder?: boolean;
  projectId?: number | null;
  projectName?: string | null;
  fileCount?: number;
}

export interface QuickAccessItemProps {
  id: number;
  name: string;
  count: number;
  icon: string;
  activeIcon: string;
  fileType: FileType | "all";
  isShowMore?: boolean;
  children?: Array<FolderItemProps>;
}

export interface FolderItemProps {
  id: number;
  name: string;
  count: number;
  icon: string;
  source: FileSource;
}
export interface FileMenuProps {
  onPreview: (e: React.MouseEvent) => void;
  onCheck: (e: React.MouseEvent) => void;
  onRename: (e: React.MouseEvent) => void;
  onMove: (e: React.MouseEvent) => void;
  onDelete: (e: React.MouseEvent) => void;
}

// export interface FolderMenuProps {
//   onRename: (e: React.MouseEvent) => void;
//   onMove: (e: React.MouseEvent) => void;
//   onDelete: (e: React.MouseEvent) => void;
// }
