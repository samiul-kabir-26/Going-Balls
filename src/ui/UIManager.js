import * as THREE from 'three';
import { createBallMaterial, SKINS } from '../render/TextureFactory.js';

/**
 * Manages DOM HUD, modals, level selector, and the 3D rotating Skin Shop preview.
 */
export class UIManager {
  /**
   * @param {import('../core/SaveManager.js').SaveManager} save
   * @param {Array<object>} levels
   * @param {{
   *   onPlay: () => void,
   *   onResume: () => void,
   *   onPause: () => void,
   *   onRestart: () => void,
   *   onNextLevel: () => void,
   *   onSelectLevel: (idx: number) => void,
   *   onEquipSkin: (id: string) => void,
   *   onToggleMute: () => void,
   * }} handlers
   */
  constructor(save, levels, handlers) {
    this.save = save;
    this.levels = levels;
    this.handlers = handlers;

    this.els = {
      hud: document.getElementById('hud'),
      levelLabel: document.getElementById('hud-level-label'),
      progressFill: document.getElementById('hud-progress-fill'),
      lives: document.getElementById('hud-lives'),
      coins: document.getElementById('hud-coins'),
      muteIcon: document.getElementById('mute-icon'),
      tutorialHint: document.getElementById('tutorial-hint'),
      toast: document.getElementById('toast-banner'),
      screenReady: document.getElementById('screen-ready'),
      readyLevelName: document.getElementById('ready-level-name'),
      readyTotalCoins: document.getElementById('ready-total-coins'),
      readyLevelNum: document.getElementById('ready-level-num'),
      modalPause: document.getElementById('modal-pause'),
      pauseLevelName: document.getElementById('pause-level-name'),
      modalWin: document.getElementById('modal-win'),
      winTitle: document.getElementById('win-title'),
      winCollected: document.getElementById('win-collected'),
      winMult: document.getElementById('win-mult'),
      winBonus: document.getElementById('win-bonus'),
      winTotal: document.getElementById('win-total'),
      btnNextLevel: document.getElementById('btn-next-level'),
      modalFail: document.getElementById('modal-fail'),
      modalLevels: document.getElementById('modal-levels'),
      levelsGrid: document.getElementById('levels-grid'),
      modalShop: document.getElementById('modal-shop'),
      shopCoins: document.getElementById('shop-coins'),
      shopGrid: document.getElementById('shop-grid'),
      shopSelectedName: document.getElementById('shop-selected-name'),
      shopPreviewCanvas: document.getElementById('shop-preview-canvas'),
    };

    this.toastTimer = null;
    this.selectedPreviewSkin = this.save.data.equippedSkin;
    this.shopScene = null;
    this.shopCamera = null;
    this.shopRenderer = null;
    this.shopBallMesh = null;

    this._bindButtons();
    this._initShopPreview();
    this.updateMuteIcon();
  }

  _bindButtons() {
    document.getElementById('btn-play')?.addEventListener('click', () => this.handlers.onPlay());
    document.getElementById('btn-pause')?.addEventListener('click', () => this.handlers.onPause());
    document.getElementById('btn-mute')?.addEventListener('click', () => this.handlers.onToggleMute());
    document.getElementById('btn-resume')?.addEventListener('click', () => this.handlers.onResume());
    document.getElementById('btn-restart-pause')?.addEventListener('click', () => this.handlers.onRestart());
    document.getElementById('btn-retry-fail')?.addEventListener('click', () => this.handlers.onRestart());
    document.getElementById('btn-next-level')?.addEventListener('click', () => this.handlers.onNextLevel());
    document.getElementById('btn-replay-win')?.addEventListener('click', () => this.handlers.onRestart());

    document.getElementById('btn-open-shop')?.addEventListener('click', () => this.openShop());
    document.getElementById('btn-shop-pause')?.addEventListener('click', () => this.openShop());
    document.getElementById('btn-shop-win')?.addEventListener('click', () => this.openShop());
    document.getElementById('btn-close-shop')?.addEventListener('click', () => this.closeShop());

    document.getElementById('btn-open-levels')?.addEventListener('click', () => this.openLevels());
    document.getElementById('btn-levels-pause')?.addEventListener('click', () => this.openLevels());
    document.getElementById('btn-levels-fail')?.addEventListener('click', () => this.openLevels());
    document.getElementById('btn-close-levels')?.addEventListener('click', () => this.closeLevels());
  }

  _initShopPreview() {
    const canvas = this.els.shopPreviewCanvas;
    if (!canvas) return;
    try {
      this.shopRenderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
      this.shopRenderer.setSize(canvas.width, canvas.height, false);
      this.shopScene = new THREE.Scene();
      this.shopCamera = new THREE.PerspectiveCamera(40, canvas.width / canvas.height, 0.1, 20);
      this.shopCamera.position.set(0, 0.4, 2.7);

      const hemi = new THREE.HemisphereLight(0xffffff, 0x334155, 1.3);
      const dir = new THREE.DirectionalLight(0xffffff, 1.6);
      dir.position.set(3, 4, 4);
      this.shopScene.add(hemi, dir);

      const geo = new THREE.SphereGeometry(0.82, 32, 24);
      const mat = createBallMaterial(this.selectedPreviewSkin);
      this.shopBallMesh = new THREE.Mesh(geo, mat);
      this.shopScene.add(this.shopBallMesh);
    } catch {
      // Headless / WebGL-unavailable environment fallback
    }
  }

  updateShopPreview(dt) {
    if (
      !this.els.modalShop ||
      this.els.modalShop.classList.contains('hidden') ||
      !this.shopRenderer ||
      !this.shopBallMesh
    ) {
      return;
    }
    this.shopBallMesh.rotation.y += dt * 1.4;
    this.shopBallMesh.rotation.x = 0.22;
    this.shopRenderer.render(this.shopScene, this.shopCamera);
  }

  _setShopPreviewSkin(skinId) {
    this.selectedPreviewSkin = skinId;
    const skin = SKINS.find((s) => s.id === skinId) || SKINS[0];
    if (this.els.shopSelectedName) {
      this.els.shopSelectedName.textContent = skin.name;
    }
    if (this.shopBallMesh) {
      const old = this.shopBallMesh.material;
      this.shopBallMesh.material = createBallMaterial(skinId);
      old?.dispose();
    }
  }

  updateMuteIcon() {
    if (this.els.muteIcon) {
      this.els.muteIcon.textContent = this.save.data.muted ? '🔇' : '🔊';
    }
  }

  showReady(levelIndex) {
    const lvl = this.levels[levelIndex];
    this.hideAllModals();
    this.els.hud?.classList.add('hidden');
    this.els.tutorialHint?.classList.add('hidden');
    this.els.screenReady?.classList.remove('hidden');

    if (this.els.readyLevelName) {
      this.els.readyLevelName.textContent = `Level ${lvl.id} — ${lvl.name}`;
    }
    if (this.els.readyTotalCoins) {
      this.els.readyTotalCoins.textContent = String(this.save.data.coins);
    }
    if (this.els.readyLevelNum) {
      this.els.readyLevelNum.textContent = String(lvl.id);
    }
  }

  showPlaying(levelIndex, showTutorial) {
    const lvl = this.levels[levelIndex];
    this.hideAllModals();
    this.els.screenReady?.classList.add('hidden');
    this.els.hud?.classList.remove('hidden');
    if (this.els.levelLabel) {
      this.els.levelLabel.textContent = `LEVEL ${lvl.id} · ${lvl.name.toUpperCase()}`;
    }
    this.setTutorialVisible(showTutorial);
  }

  setTutorialVisible(visible) {
    if (!this.els.tutorialHint) return;
    this.els.tutorialHint.classList.toggle('hidden', !visible);
  }

  updateHud({ lives, maxLives = 3, sessionCoins, progress }) {
    if (this.els.lives) {
      const full = '❤️'.repeat(Math.max(0, lives));
      const empty = '🖤'.repeat(Math.max(0, maxLives - lives));
      this.els.lives.textContent = full + empty;
    }
    if (this.els.coins) {
      this.els.coins.textContent = String(this.save.data.coins + sessionCoins);
    }
    if (this.els.progressFill) {
      this.els.progressFill.style.width = `${Math.round(progress * 100)}%`;
    }
  }

  showToast(text) {
    if (!this.els.toast) return;
    this.els.toast.textContent = text;
    this.els.toast.classList.remove('hidden');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.els.toast?.classList.add('hidden');
    }, 1500);
  }

  showPause(levelIndex) {
    const lvl = this.levels[levelIndex];
    if (this.els.pauseLevelName) {
      this.els.pauseLevelName.textContent = `Level ${lvl.id} — ${lvl.name}`;
    }
    this.els.modalPause?.classList.remove('hidden');
  }

  showWin({ collected, multiplier, bonus, total, hasNextLevel }) {
    this.hideAllModals();
    if (this.els.winTitle) {
      this.els.winTitle.textContent = hasNextLevel ? 'Awesome Roll!' : 'All 10 Levels Mastered!';
    }
    if (this.els.winCollected) this.els.winCollected.textContent = `+${collected}`;
    if (this.els.winMult) this.els.winMult.textContent = `x${multiplier}`;
    if (this.els.winBonus) this.els.winBonus.textContent = `+${bonus}`;
    if (this.els.winTotal) this.els.winTotal.textContent = `+${total}`;
    if (this.els.btnNextLevel) {
      this.els.btnNextLevel.classList.toggle('hidden', !hasNextLevel);
    }
    this.els.modalWin?.classList.remove('hidden');
  }

  showFail() {
    this.hideAllModals();
    this.els.modalFail?.classList.remove('hidden');
  }

  openLevels() {
    this.renderLevelsGrid();
    this.els.modalLevels?.classList.remove('hidden');
  }

  closeLevels() {
    this.els.modalLevels?.classList.add('hidden');
  }

  renderLevelsGrid() {
    if (!this.els.levelsGrid) return;
    this.els.levelsGrid.innerHTML = '';

    this.levels.forEach((lvl, idx) => {
      const unlocked = idx <= this.save.data.unlockedLevel;
      const completed = this.save.data.completedLevels.includes(idx);

      const btn = document.createElement('button');
      btn.className = 'level-tile';
      if (idx === this.save.data.unlockedLevel) btn.classList.add('current');
      if (completed) btn.classList.add('completed');
      btn.disabled = !unlocked;

      btn.innerHTML = `
        <span class="level-tile-num">${unlocked ? lvl.id : '🔒'}</span>
        <span class="level-tile-name">${lvl.name}</span>
      `;
      btn.addEventListener('click', () => {
        this.closeLevels();
        this.handlers.onSelectLevel(idx);
      });
      this.els.levelsGrid.appendChild(btn);
    });
  }

  openShop() {
    this._setShopPreviewSkin(this.save.data.equippedSkin);
    this.renderShopGrid();
    this.els.modalShop?.classList.remove('hidden');
  }

  closeShop() {
    this.els.modalShop?.classList.add('hidden');
  }

  renderShopGrid() {
    if (this.els.shopCoins) {
      this.els.shopCoins.textContent = String(this.save.data.coins);
    }
    if (!this.els.shopGrid) return;
    this.els.shopGrid.innerHTML = '';

    SKINS.forEach((skin) => {
      const owned = this.save.hasSkin(skin.id);
      const equipped = this.save.data.equippedSkin === skin.id;
      const affordable = !owned && this.save.data.coins >= skin.price;

      const card = document.createElement('button');
      card.className = 'skin-card';
      if (skin.id === this.selectedPreviewSkin) card.classList.add('selected');
      if (equipped) card.classList.add('equipped');
      if (affordable) card.classList.add('affordable');

      let actionText = `${skin.price} 🪙`;
      if (equipped) actionText = 'EQUIPPED ✓';
      else if (owned) actionText = 'EQUIP';

      card.innerHTML = `
        <div class="skin-swatch" style="background: ${skin.swatch};"></div>
        <div class="skin-name">${skin.name}</div>
        <div class="skin-action">${actionText}</div>
      `;

      card.addEventListener('click', () => {
        this._setShopPreviewSkin(skin.id);
        if (owned) {
          this.save.equipSkin(skin.id);
          this.handlers.onEquipSkin(skin.id);
        } else if (this.save.buySkin(skin.id, skin.price)) {
          this.handlers.onEquipSkin(skin.id);
          this.showToast(`UNLOCKED ${skin.name.toUpperCase()}!`);
        } else {
          this.showToast(`NEED ${skin.price - this.save.data.coins} MORE COINS`);
        }
        this.renderShopGrid();
        if (this.els.readyTotalCoins) {
          this.els.readyTotalCoins.textContent = String(this.save.data.coins);
        }
      });

      this.els.shopGrid.appendChild(card);
    });
  }

  hideAllModals() {
    this.els.modalPause?.classList.add('hidden');
    this.els.modalWin?.classList.add('hidden');
    this.els.modalFail?.classList.add('hidden');
    this.els.modalLevels?.classList.add('hidden');
    this.els.modalShop?.classList.add('hidden');
  }
}
