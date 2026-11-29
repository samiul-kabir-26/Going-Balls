import * as THREE from 'three';
import { LEVELS } from '../levels/index.js';
import { SaveManager } from './SaveManager.js';
import { SoundEngine } from './SoundEngine.js';
import { InputController } from './InputController.js';
import { PhysicsWorld } from './PhysicsWorld.js';
import { ChaseCamera } from './ChaseCamera.js';
import { ParticleSystem } from '../render/ParticleSystem.js';
import { BallEntity } from '../world/BallEntity.js';
import { LevelManager } from '../world/LevelManager.js';
import { UIManager } from '../ui/UIManager.js';

const STATE = {
  READY: 'READY',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  BONUS_RUNWAY: 'BONUS_RUNWAY',
  LEVEL_COMPLETE: 'LEVEL_COMPLETE',
  LEVEL_FAILED: 'LEVEL_FAILED',
};

/**
 * Top-level game application coordinating rendering, physics, levels, audio, and UI.
 */
export class GameApp {
  /**
   * @param {HTMLCanvasElement} canvas
   */
  constructor(canvas) {
    this.canvas = canvas;
    this.save = new SaveManager();
    this.sound = new SoundEngine(this.save.data.muted);

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x38bdf8);
    this.scene.fog = new THREE.FogExp2(0xbae6fd, 0.008);

    this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 220);
    this.chaseCam = new ChaseCamera(this.camera);

    this._setupLights();

    this.physics = new PhysicsWorld();
    this.particles = new ParticleSystem(this.scene);
    this.ball = new BallEntity(this.physics, this.scene, this.save.data.equippedSkin);
    this.levelManager = new LevelManager(this.physics, this.scene, this.particles, this.sound);

    this.currentLevelIndex = Math.min(this.save.data.unlockedLevel, LEVELS.length - 1);
    this.state = STATE.READY;
    this.lives = 3;
    this.maxLives = 3;
    this.sessionCoins = 0;
    this.bonusTimer = 0;
    this.lastTime = 0;

    this.ui = new UIManager(this.save, LEVELS, {
      onPlay: () => this.startPlaying(),
      onResume: () => this.resumeGame(),
      onPause: () => this.pauseGame(),
      onRestart: () => this.loadLevel(this.currentLevelIndex, true),
      onNextLevel: () => {
        const nextIdx = Math.min(LEVELS.length - 1, this.currentLevelIndex + 1);
        this.loadLevel(nextIdx, true);
      },
      onSelectLevel: (idx) => this.loadLevel(idx, true),
      onEquipSkin: (skinId) => this.ball.setSkin(skinId),
      onToggleMute: () => this.toggleMute(),
    });

    this.input = new InputController(canvas, {
      onFirstInput: () => {
        this.sound.unlock();
        this.ui.setTutorialVisible(false);
      },
      onQuickRestart: () => {
        if (this.state === STATE.PLAYING || this.state === STATE.PAUSED) {
          this.loadLevel(this.currentLevelIndex, true);
        }
      },
      onPauseToggle: () => {
        if (this.state === STATE.PLAYING) this.pauseGame();
        else if (this.state === STATE.PAUSED) this.resumeGame();
      },
    });

    this._onResize = this._onResize.bind(this);
    window.addEventListener('resize', this._onResize);

    // Unlock audio on any pointer press
    window.addEventListener('pointerdown', () => this.sound.unlock(), { passive: true });

    this.loadLevel(this.currentLevelIndex, false);
    this._loop = this._loop.bind(this);
    requestAnimationFrame(this._loop);
  }

  _setupLights() {
    this.hemiLight = new THREE.HemisphereLight(0xffffff, 0x334155, 0.95);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xfffbeb, 1.5);
    this.dirLight.position.set(16, 28, 18);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(1024, 1024);
    this.dirLight.shadow.camera.near = 1;
    this.dirLight.shadow.camera.far = 90;
    const d = 24;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);
  }

  _onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  toggleMute() {
    const nextMuted = !this.save.data.muted;
    this.save.setMuted(nextMuted);
    this.sound.setMuted(nextMuted);
    this.ui.updateMuteIcon();
  }

  loadLevel(index, autoPlay = false) {
    this.currentLevelIndex = Math.max(0, Math.min(LEVELS.length - 1, index));
    const levelDef = LEVELS[this.currentLevelIndex];

    // Update sky & fog colors
    this.scene.background = new THREE.Color(levelDef.skyTop);
    this.scene.fog = new THREE.FogExp2(levelDef.skyBottom, 0.0075);

    this.particles.clear();
    this.levelManager.load(levelDef);

    this.lives = this.maxLives;
    this.sessionCoins = 0;
    this.bonusTimer = 0;
    this.ball.resetAt({ x: 0, y: 0, z: 0 });
    this.chaseCam.snap(this.ball.mesh.position, 0);
    this.input.clearPointer();
    this.input.resetHint();

    this.ui.updateHud({ lives: this.lives, maxLives: this.maxLives, sessionCoins: 0, progress: 0 });

    if (autoPlay) {
      this.startPlaying();
    } else {
      this.state = STATE.READY;
      this.ui.showReady(this.currentLevelIndex);
    }
  }

  startPlaying() {
    this.sound.unlock();
    this.input.clearPointer();
    this.state = STATE.PLAYING;
    const showHint = this.currentLevelIndex === 0 && !this.input.hasMoved;
    this.ui.showPlaying(this.currentLevelIndex, showHint);
  }

  pauseGame() {
    if (this.state !== STATE.PLAYING) return;
    this.state = STATE.PAUSED;
    this.sound.updateRoll(0, false);
    this.ui.showPause(this.currentLevelIndex);
  }

  resumeGame() {
    if (this.state !== STATE.PAUSED) return;
    this.state = STATE.PLAYING;
    this.ui.showPlaying(this.currentLevelIndex, false);
  }

  _handleFallOut() {
    this.lives -= 1;
    this.sound.playLoseLife();
    this.sound.updateRoll(0, false);
    this.chaseCam.addShake(0.45);

    if (this.lives > 0) {
      const rp = this.levelManager.respawnPoint;
      this.ball.resetAt(rp);
      this.chaseCam.snap(this.ball.mesh.position, rp.yaw);
      this.ui.showToast(`RESPAWN! ${this.lives} ${this.lives === 1 ? 'LIFE' : 'LIVES'} LEFT`);
    } else {
      // Bank coins earned during the attempt even on fail
      if (this.sessionCoins > 0) {
        this.save.addCoins(this.sessionCoins);
      }
      this.state = STATE.LEVEL_FAILED;
      this.ui.showFail();
    }
  }

  _enterBonusRunway() {
    this.state = STATE.BONUS_RUNWAY;
    this.bonusTimer = 2.4;
    const fg = this.levelManager.builder.finishGate;
    const dirX = -Math.sin(fg.yaw);
    const dirZ = -Math.cos(fg.yaw);
    this.ball.applyBoost(dirX, dirZ, 26);
    this.ui.showToast('FINISH! BONUS RUNWAY!');
  }

  _completeLevel() {
    this.state = STATE.LEVEL_COMPLETE;
    this.sound.updateRoll(0, false);

    const mult = this.levelManager.getRunwayMultiplier(this.ball.body.position);
    const baseFinishBonus = 20;
    const bonus = baseFinishBonus * mult;
    const total = this.sessionCoins + bonus;

    this.save.addCoins(total);
    this.save.completeLevel(this.currentLevelIndex, LEVELS.length);

    this.particles.emitBurst(
      {
        x: this.ball.body.position.x,
        y: this.ball.body.position.y + 2,
        z: this.ball.body.position.z,
      },
      [0xfacc15, 0x38bdf8, 0x22c55e, 0xec4899],
      45,
      12,
      0.24,
    );

    this.ui.showWin({
      collected: this.sessionCoins,
      multiplier: mult,
      bonus,
      total,
      hasNextLevel: this.currentLevelIndex < LEVELS.length - 1,
    });
  }

  _loop(timestamp) {
    requestAnimationFrame(this._loop);
    const rawDt = this.lastTime ? (timestamp - this.lastTime) / 1000 : 1 / 60;
    this.lastTime = timestamp;
    const dt = Math.min(rawDt, 0.05);

    this.ui.updateShopPreview(dt);

    if (this.state === STATE.PLAYING || this.state === STATE.BONUS_RUNWAY) {
      const groundInfo = this.physics.getBallGroundInfo(this.ball.body);
      const trackProg = this.levelManager.getTrackProgress(this.ball.body.position);

      if (this.state === STATE.PLAYING) {
        const axis = this.input.getAxis();
        this.ball.applyControl(axis, this.chaseCam.currentYaw, groundInfo.grounded, dt, trackProg.yaw);
      } else {
        this.bonusTimer -= dt;
        if (this.bonusTimer <= 0 || this.ball.getSpeed() < 1.2) {
          this._completeLevel();
        }
      }

      this.physics.step(dt);
      this.ball.enforceForwardOnly(trackProg.yaw);
      this.ball.syncVisual();
      this.levelManager.update(dt);

      this.levelManager.checkInteractions(this.ball, {
        onCoin: (amt) => {
          this.sessionCoins += amt;
        },
        onCheckpoint: () => {
          this.ui.showToast('CHECKPOINT SAVED!');
        },
        onFinishGate: () => {
          this._enterBonusRunway();
        },
        onCrateBreak: () => {
          this.chaseCam.addShake(0.22);
        },
        onBumperHit: () => {
          this.chaseCam.addShake(0.28);
        },
      });

      this.sound.updateRoll(this.ball.getSpeed(), groundInfo.grounded);

      if (this.ball.body.position.y < this.levelManager.killY) {
        if (this.state === STATE.BONUS_RUNWAY) {
          this._completeLevel();
        } else {
          this._handleFallOut();
        }
      }

      this.chaseCam.update(
        dt,
        this.ball.body.position,
        this.ball.body.velocity,
        trackProg.yaw,
        false,
      );

      this.ui.updateHud({
        lives: this.lives,
        maxLives: this.maxLives,
        sessionCoins: this.sessionCoins,
        progress: trackProg.progress,
      });
    } else if (this.state === STATE.LEVEL_COMPLETE) {
      this.physics.step(dt);
      this.ball.syncVisual();
      this.levelManager.update(dt);
      this.chaseCam.update(dt, this.ball.body.position, this.ball.body.velocity, 0, true);
    } else if (this.state === STATE.READY) {
      this.levelManager.update(dt);
    }

    // Keep shadow frustum centered near ball
    this.dirLight.position.set(
      this.ball.mesh.position.x + 16,
      this.ball.mesh.position.y + 26,
      this.ball.mesh.position.z + 16,
    );
    this.dirLight.target.position.copy(this.ball.mesh.position);

    this.particles.update(dt);
    this.renderer.render(this.scene, this.camera);
  }
}
