/** Bounded, in-memory authorization reuse. No tokens or PDFs are stored here. */
export class AuthorizationWindow {
  private readonly entries = new Map<string, { expires: number; pending: Promise<void> }>();
  private readonly now: () => number;

  constructor(now: () => number = Date.now) {
    this.now = now;
  }

  async verify(key: string, validUntil: number, check: () => Promise<void>): Promise<void> {
    const current = this.entries.get(key);
    if (current && current.expires > this.now()) return current.pending;
    this.entries.delete(key);
    if (validUntil <= this.now()) return check();
    if (this.entries.size >= 128) this.entries.delete(this.entries.keys().next().value!);
    const entry = { expires: Math.min(this.now() + 15000, validUntil), pending: check() };
    this.entries.set(key, entry);
    try {
      await entry.pending;
    } catch (error) {
      if (this.entries.get(key) === entry) this.entries.delete(key);
      throw error;
    }
  }
}
