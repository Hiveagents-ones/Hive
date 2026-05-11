import FilesTab from "./FilesTab";
import type { TabDescriptor } from "../types";

export const filesTab: TabDescriptor = {
  id: "files",
  title: "交付文件",
  Component: FilesTab,
  visibleWhen: (s) =>
    s.blueprint.ready &&
    s.blueprint.deliverables &&
    s.blueprint.deliverables.length > 0,
  order: 3,
};
