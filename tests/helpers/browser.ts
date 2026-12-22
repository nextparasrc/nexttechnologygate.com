// Minimal browser globals for testing browser modules in Node.
export interface BrowserShim {
  store: Map<string, string>;
  setIndex(index: unknown): void;
  failWrites(fail: boolean): void;
}

export function installBrowserShim(): BrowserShim {
  const store = new Map<string, string>();
  const listeners = new Map<string, Set<(event: unknown) => void>>();
  let indexJson: string | null = null;
  let failWrites = false;

  const g = globalThis as Record<string, unknown>;
  g.window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        if (failWrites && !k.endsWith('.probe')) throw new Error('QuotaExceededError');
        store.set(k, v);
      },
      removeItem: (k: string) => void store.delete(k),
    },
    addEventListener: (type: string, fn: (e: unknown) => void) => {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(fn);
    },
    removeEventListener: (type: string, fn: (e: unknown) => void) => listeners.get(type)?.delete(fn),
    dispatchEvent: (event: { type: string }) => {
      listeners.get(event.type)?.forEach((fn) => fn(event));
      return true;
    },
  };
  g.CustomEvent = class {
    type: string;
    constructor(type: string) {
      this.type = type;
    }
  };
  g.document = { getElementById: () => (indexJson ? { textContent: indexJson } : null) };

  return {
    store,
    setIndex: (index) => (indexJson = index === null ? null : JSON.stringify(index)),
    failWrites: (fail) => (failWrites = fail),
  };
}
