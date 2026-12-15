const store = new Map<string, string>();

export function __resetAsyncStorage(): void {
  store.clear();
}

export function __seedAsyncStorage(data: Record<string, string>): void {
  store.clear();
  for (const [key, value] of Object.entries(data)) {
    store.set(key, value);
  }
}

export function __getAsyncStorageSnapshot(): Record<string, string> {
  return Object.fromEntries(store.entries());
}

const AsyncStorage = {
  async getItem(key: string): Promise<string | null> {
    return store.has(key) ? (store.get(key) ?? null) : null;
  },
  async setItem(key: string, value: string): Promise<void> {
    store.set(key, value);
  },
  async removeItem(key: string): Promise<void> {
    store.delete(key);
  },
  async clear(): Promise<void> {
    store.clear();
  },
};

export default AsyncStorage;
