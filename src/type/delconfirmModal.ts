export interface DelConfirmModalProps {
  name: string; // 文件夹名称
  isFolder: boolean; // 是否为文件夹
  onCancel: () => void; // 取消删除的回调函数
  onConfirm: () => void; // 确认删除的回调函数
}
