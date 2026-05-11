import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { z } from 'zod';

// 注：严格的 ModuleId union ('dialog' | 'requirements' | ...) 在 modules/types.ts (Task 6) 中定义。
// layoutStore 这层以 string 形态保存，方便未来加新模块时无需改 store schema。
type AnyModuleId = string;

const ModuleIdSchema = z.string();

const LayoutSchema = z.object({
  columnSizes: z.object({ left: z.number(), right: z.number() }),
  columns: z.object({
    left: z.array(ModuleIdSchema),
    right: z.array(ModuleIdSchema),
  }),
  heights: z.record(z.string(), z.number()),
});

export type LayoutSnapshot = z.infer<typeof LayoutSchema>;

export interface LayoutActions {
  setColumnSizes(left: number, right: number): void;
  setColumnOrder(col: 'left' | 'right', order: AnyModuleId[]): void;
  moveBetweenColumns(moduleId: AnyModuleId, toCol: 'left' | 'right', toIndex: number): void;
  setHeight(moduleId: AnyModuleId, weight: number): void;
  reset(): void;
}

export const DEFAULT_LAYOUT: LayoutSnapshot = {
  columnSizes: { left: 50, right: 50 },
  columns: {
    left: ['dialog', 'requirements'],
    right: ['tabs', 'coupling'],
  },
  heights: { dialog: 60, requirements: 40, tabs: 70, coupling: 30 },
};

const STORAGE_KEY = 'homev2:layout:v1';

export const useLayoutStore = create<LayoutSnapshot & LayoutActions>()(
  persist(
    (set) => ({
      ...DEFAULT_LAYOUT,

      setColumnSizes: (left, right) => set(() => ({
        columnSizes: { left, right },
      })),

      setColumnOrder: (col, order) => set((s) => ({
        columns: { ...s.columns, [col]: order },
      })),

      moveBetweenColumns: (moduleId: AnyModuleId, toCol, toIndex) => set((s) => {
        const fromCol: 'left' | 'right' = s.columns.left.includes(moduleId) ? 'left' : 'right';
        if (fromCol === toCol) return {};
        const newFrom = s.columns[fromCol].filter(id => id !== moduleId);
        const newTo = [...s.columns[toCol]];
        newTo.splice(toIndex, 0, moduleId);
        return { columns: { ...s.columns, [fromCol]: newFrom, [toCol]: newTo } };
      }),

      setHeight: (moduleId, weight) => set((s) => ({
        heights: { ...s.heights, [moduleId]: weight },
      })),

      reset: () => set(() => ({ ...DEFAULT_LAYOUT })),
    }),
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: (s): LayoutSnapshot => ({
        columnSizes: s.columnSizes,
        columns: s.columns,
        heights: s.heights,
      }),
      merge: (persisted, current) => {
        // 首次访问没有 localStorage,这是正常的,不需要 warn
        if (persisted === undefined || persisted === null) {
          return current;
        }
        // schema 校验 — 损坏才 warn 并 fallback
        const parsed = LayoutSchema.safeParse(persisted);
        if (!parsed.success) {
          console.warn('[layoutStore] persisted layout invalid, falling back to default', parsed.error);
          return { ...current, ...DEFAULT_LAYOUT };
        }
        // 兼容未知模块：保留 persisted，缺失字段用默认补
        return {
          ...current,
          columnSizes: parsed.data.columnSizes,
          columns: parsed.data.columns,
          heights: { ...DEFAULT_LAYOUT.heights, ...parsed.data.heights },
        };
      },
    },
  ),
);
