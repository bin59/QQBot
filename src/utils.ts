export class Dedupe {
  private readonly items = new Map<string, number>();

  constructor(private readonly ttlMs = 5 * 60 * 1000) {}

  /** 返回 true 表示这是新事件，false 表示重复事件。 */
  check(key: string): boolean {
    const now = Date.now();
    for (const [itemKey, expiresAt] of this.items) {
      if (expiresAt <= now) this.items.delete(itemKey);
    }
    if (this.items.has(key)) return false;
    this.items.set(key, now + this.ttlMs);
    return true;
  }

  get size(): number {
    return this.items.size;
  }
}

export function parseExt(ext: string[] | undefined, key: string): string | undefined {
  if (!ext) return undefined;
  const prefix = `${key}=`;
  for (const item of ext) {
    if (item.startsWith(prefix)) return item.slice(prefix.length);
  }
  return undefined;
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
