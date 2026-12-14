const SAVE_KEY = 'going_balls_save_v1';

/**
 * Creates an in-memory fallback storage when localStorage is unavailable (e.g. unit tests).
 * @returns {{ getItem: (k: string) => string|null, setItem: (k: string, v: string) => void }}
 */
function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
  };
}

/**
 * Persists player coins, level progression, unlocked skins, and audio preferences.
 */
export class SaveManager {
  /**
   * @param {{ getItem: (k: string) => string|null, setItem: (k: string, v: string) => void }} [storage]
   */
  constructor(storage) {
    if (storage) {
      this.storage = storage;
    } else {
      let winStorage = null;
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          winStorage = window.localStorage;
        }
      } catch {
        // Sandboxed iframes without allow-same-origin throw SecurityError on localStorage
      }
      this.storage = winStorage || createMemoryStorage();
    }

    this.data = this._load();
  }

  _defaultData() {
    return {
      coins: 0,
      unlockedLevel: 0, // 0-indexed (Level 1 = 0)
      completedLevels: [],
      unlockedSkins: ['classic'],
      equippedSkin: 'classic',
      muted: false,
    };
  }

  _load() {
    try {
      const raw = this.storage.getItem(SAVE_KEY);
      if (!raw) return this._defaultData();
      const parsed = JSON.parse(raw);
      return {
        ...this._defaultData(),
        ...parsed,
        unlockedSkins: Array.isArray(parsed.unlockedSkins) && parsed.unlockedSkins.length
          ? Array.from(new Set(['classic', ...parsed.unlockedSkins]))
          : ['classic'],
        completedLevels: Array.isArray(parsed.completedLevels) ? parsed.completedLevels : [],
      };
    } catch {
      return this._defaultData();
    }
  }

  save() {
    try {
      this.storage.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore storage quota errors in restricted iframe environments.
    }
  }

  /**
   * @param {number} amount
   */
  addCoins(amount) {
    const safeAmount = Math.max(0, Math.floor(amount));
    this.data.coins += safeAmount;
    this.save();
    return this.data.coins;
  }

  /**
   * @param {string} skinId
   */
  hasSkin(skinId) {
    return this.data.unlockedSkins.includes(skinId);
  }

  /**
   * Purchases and equips a skin if affordable and not already owned.
   * @param {string} skinId
   * @param {number} price
   * @returns {boolean}
   */
  buySkin(skinId, price) {
    if (this.hasSkin(skinId)) {
      this.equipSkin(skinId);
      return true;
    }
    if (this.data.coins < price) {
      return false;
    }
    this.data.coins -= price;
    this.data.unlockedSkins.push(skinId);
    this.data.equippedSkin = skinId;
    this.save();
    return true;
  }

  /**
   * @param {string} skinId
   * @returns {boolean}
   */
  equipSkin(skinId) {
    if (!this.hasSkin(skinId)) return false;
    this.data.equippedSkin = skinId;
    this.save();
    return true;
  }

  /**
   * Marks a level completed and unlocks the next level up to totalLevels - 1.
   * @param {number} levelIndex
   * @param {number} totalLevels
   */
  completeLevel(levelIndex, totalLevels) {
    if (!this.data.completedLevels.includes(levelIndex)) {
      this.data.completedLevels.push(levelIndex);
    }
    const nextIndex = Math.min(totalLevels - 1, levelIndex + 1);
    if (nextIndex > this.data.unlockedLevel) {
      this.data.unlockedLevel = nextIndex;
    }
    this.save();
  }

  /**
   * @param {boolean} muted
   */
  setMuted(muted) {
    this.data.muted = Boolean(muted);
    this.save();
  }
}
