import '@testing-library/jest-dom/vitest';
import { afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';

// jsdom ships no ``matchMedia`` — antd components (Avatar, Grid, …) register a
// responsive observer against it on mount and otherwise throw. Provide an
// inert stub so any antd-rendering test can mount cleanly.
if (!window.matchMedia) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
}

// jsdom ships no ``URL.createObjectURL`` / ``revokeObjectURL`` — HtmlPageRenderer
// loads the finalized preview via a blob: URL. Provide deterministic stubs so
// components that create object URLs on mount render cleanly under test.
if (typeof URL.createObjectURL !== 'function') {
  let n = 0;
  URL.createObjectURL = vi.fn(() => `blob:mock/${n++}`);
  URL.revokeObjectURL = vi.fn();
}

// jsdom ships no ``DOMMatrix`` — some canvas/flow libraries reference it at
// module-eval time (e.g. @xyflow/react pulled in via the team canvas). Tests
// that import the full module manifest (manifest.test.ts) otherwise crash at
// collect with "DOMMatrix is not defined". Provide a minimal inert stub.
if (typeof globalThis.DOMMatrix === 'undefined') {
  class DOMMatrixStub {
    a = 1;
    b = 0;
    c = 0;
    d = 1;
    e = 0;
    f = 0;
    constructor(_init?: unknown) {}
    multiply() {
      return this;
    }
    translate() {
      return this;
    }
    scale() {
      return this;
    }
    inverse() {
      return this;
    }
  }
  (globalThis as unknown as { DOMMatrix: unknown }).DOMMatrix = DOMMatrixStub;
  (globalThis as unknown as { DOMMatrixReadOnly: unknown }).DOMMatrixReadOnly =
    DOMMatrixStub;
}

afterEach(() => {
  cleanup();
});
