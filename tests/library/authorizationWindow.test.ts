import { describe, expect, it, vi } from 'vitest';
import { AuthorizationWindow } from '../../server/library/authorizationWindow';

describe('short authorization window', () => {
  it('reuses successful checks, isolates identities and rechecks after 15 seconds', async () => {
    let now = 1000;
    const window = new AuthorizationWindow(() => now);
    const check = vi.fn(async () => {});
    await window.verify('member-a', 100000, check);
    await window.verify('member-a', 100000, check);
    expect(check).toHaveBeenCalledTimes(1);
    await window.verify('member-b', 100000, check);
    expect(check).toHaveBeenCalledTimes(2);
    now += 15000;
    await window.verify('member-a', 100000, check);
    expect(check).toHaveBeenCalledTimes(3);
  });

  it('never extends reuse beyond token expiration', async () => {
    let now = 1000;
    const window = new AuthorizationWindow(() => now);
    const check = vi.fn(async () => {});
    await window.verify('member', 2000, check);
    now = 2000;
    await window.verify('member', 2000, check);
    expect(check).toHaveBeenCalledTimes(2);
  });

  it('rechecks rejected permissions instead of caching them', async () => {
    const window = new AuthorizationWindow(() => 1000);
    const check = vi.fn(async () => {
      throw new Error('denied');
    });
    await expect(window.verify('visitor', 100000, check)).rejects.toThrow('denied');
    await expect(window.verify('visitor', 100000, check)).rejects.toThrow('denied');
    expect(check).toHaveBeenCalledTimes(2);
  });

  it('coalesces concurrent checks without granting access before verification completes', async () => {
    const window = new AuthorizationWindow(() => 1000);
    let release: () => void = () => {};
    const check = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          release = resolve;
        }),
    );
    const first = window.verify('member', 100000, check);
    const second = window.verify('member', 100000, check);
    expect(check).toHaveBeenCalledTimes(1);
    release();
    await Promise.all([first, second]);
  });

  it('bounds retained entries', async () => {
    const window = new AuthorizationWindow(() => 1000);
    const check = vi.fn(async () => {});
    for (let i = 0; i < 129; i++) await window.verify(String(i), 100000, check);
    await window.verify('0', 100000, check);
    expect(check).toHaveBeenCalledTimes(130);
  });
});
