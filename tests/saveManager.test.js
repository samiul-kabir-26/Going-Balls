import { describe, expect, it } from 'vitest';
import { SaveManager } from '../src/core/SaveManager.js';

function makeMockStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
  };
}

describe('SaveManager', () => {
  it('initializes with default progress and classic skin', () => {
    const save = new SaveManager(makeMockStorage());
    expect(save.data.coins).toBe(0);
    expect(save.data.unlockedLevel).toBe(0);
    expect(save.data.equippedSkin).toBe('classic');
    expect(save.hasSkin('classic')).toBe(true);
  });

  it('persists coins, skin purchases, and prevents unaffordable buys', () => {
    const storage = makeMockStorage();
    const save = new SaveManager(storage);

    expect(save.buySkin('basketball', 40)).toBe(false);
    expect(save.hasSkin('basketball')).toBe(false);

    save.addCoins(60);
    expect(save.buySkin('basketball', 40)).toBe(true);
    expect(save.data.coins).toBe(20);
    expect(save.data.equippedSkin).toBe('basketball');

    // Re-load from same storage
    const reloaded = new SaveManager(storage);
    expect(reloaded.data.coins).toBe(20);
    expect(reloaded.hasSkin('basketball')).toBe(true);
    expect(reloaded.data.equippedSkin).toBe('basketball');
  });

  it('tracks completed levels and unlocks up to totalLevels - 1', () => {
    const save = new SaveManager(makeMockStorage());
    save.completeLevel(0, 10);
    expect(save.data.unlockedLevel).toBe(1);
    expect(save.data.completedLevels).toContain(0);

    save.completeLevel(9, 10);
    expect(save.data.unlockedLevel).toBe(9);
  });
});
