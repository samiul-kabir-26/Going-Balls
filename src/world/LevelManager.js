import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { TrackBuilder } from './TrackBuilder.js';

/**
 * Instantiates levels from data definitions, ticks dynamic obstacles,
 * checks sensor triggers, and tracks player progress along the track.
 */
export class LevelManager {
  /**
   * @param {import('../core/PhysicsWorld.js').PhysicsWorld} physics
   * @param {THREE.Scene} scene
   * @param {import('../render/ParticleSystem.js').ParticleSystem} particles
   * @param {import('../core/SoundEngine.js').SoundEngine} sound
   */
  constructor(physics, scene, particles, sound) {
    this.physics = physics;
    this.scene = scene;
    this.particles = particles;
    this.sound = sound;
    this.builder = null;
    this.elapsed = 0;
    this.respawnPoint = { x: 0, y: 0, z: 0, yaw: 0 };
    this.killY = -14;
    this.lastFinishCrossTime = 0;
  }

  /**
   * @param {{ name: string, theme: object, build: (b: TrackBuilder) => void }} levelDef
   */
  load(levelDef) {
    this.unload();
    this.elapsed = 0;
    this.respawnPoint = { x: 0, y: 0, z: 0, yaw: 0 };

    const builder = new TrackBuilder(this.physics, this.scene, levelDef.theme);
    levelDef.build(builder);
    builder.addDecor();

    this.builder = builder;
    this.killY = builder.minY - 14;
    return builder;
  }

  unload() {
    if (this.builder) {
      this.builder.dispose();
      this.builder = null;
    }
    this.physics.clearManaged();
  }

  /**
   * Advances oscillating platforms, swinging pendulums, sweepers, pistons, and prop sync.
   * @param {number} dt
   */
  update(dt) {
    if (!this.builder) return;
    this.elapsed += dt;
    const t = this.elapsed;

    // Spin coins
    for (const c of this.builder.coins) {
      if (c.collected) continue;
      c.mesh.rotation.x += dt * 3.2;
      c.mesh.position.y = c.pos.y + Math.sin(t * 3 + c.phase) * 0.14;
    }

    // Scroll boost pad textures
    for (const pad of this.builder.boostPads) {
      if (pad.cooldown > 0) pad.cooldown = Math.max(0, pad.cooldown - dt);
      if (pad.texture) {
        pad.texture.offset.y -= dt * 1.8;
      }
    }

    // Moving platforms
    for (const mp of this.builder.movingPlatforms) {
      const offset = Math.sin(t * mp.speed + mp.phase) * mp.amplitude;
      const nx = mp.origin.x + mp.dir.x * offset;
      const ny = mp.origin.y + mp.dir.y * offset;
      const nz = mp.origin.z + mp.dir.z * offset;
      mp.body.position.set(nx, ny, nz);
      mp.mesh.position.set(nx, ny, nz);
    }

    // Pendulums
    for (const pen of this.builder.pendulums) {
      const swing = Math.sin(t * pen.speed + pen.phase) * pen.maxAngle;
      pen.pivotGroup.rotation.z = swing;

      const localX = Math.sin(swing) * pen.armLen;
      const localY = -Math.cos(swing) * pen.armLen;
      const cosY = Math.cos(pen.yaw);
      const sinY = Math.sin(pen.yaw);
      const wx = pen.pivot.x + localX * cosY;
      const wy = pen.pivot.y + localY;
      const wz = pen.pivot.z - localX * sinY;
      pen.body.position.set(wx, wy, wz);
    }

    // Sweepers
    for (const sw of this.builder.sweepers) {
      const angle = t * sw.speed + sw.phase;
      sw.mesh.rotation.y = angle;
      sw.body.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), angle);
    }

    // Pistons
    for (const ps of this.builder.pistons) {
      const offset = Math.sin(t * ps.speed + ps.phase) * ps.amplitude;
      const nx = ps.origin.x + ps.dir.x * offset;
      const nz = ps.origin.z + ps.dir.z * offset;
      ps.body.position.set(nx, ps.origin.y, nz);
      ps.mesh.position.set(nx, ps.origin.y, nz);
    }

    // Dynamic seesaws & pins & crates visual sync
    for (const ss of this.builder.seesaws) {
      ss.mesh.position.copy(ss.body.position);
      ss.mesh.quaternion.copy(ss.body.quaternion);
    }
    for (const pin of this.builder.pins) {
      pin.mesh.position.copy(pin.body.position);
      pin.mesh.quaternion.copy(pin.body.quaternion);
      if (!pin.knocked && pin.body.quaternion.toEuler) {
        const upDot = Math.abs(1 - 2 * (pin.body.quaternion.x ** 2 + pin.body.quaternion.z ** 2));
        if (upDot < 0.72) {
          pin.knocked = true;
          this.sound.playPinHit();
        }
      }
    }
    for (const crate of this.builder.crates) {
      if (crate.destroyed) continue;
      crate.mesh.position.copy(crate.body.position);
      crate.mesh.quaternion.copy(crate.body.quaternion);
    }
  }

  /**
   * Evaluates sensor pickups, crate breaks, checkpoints, boost pads, and finish gate.
   * @param {import('./BallEntity.js').BallEntity} ball
   * @param {{ onCoin: (amt: number) => void, onCheckpoint: () => void, onFinishGate: () => void, onCrateBreak: () => void, onBumperHit: () => void }} handlers
   */
  checkInteractions(ball, handlers) {
    if (!this.builder) return;
    const bp = ball.body.position;
    const ballSpeed = ball.getSpeed();

    // Coins
    for (const c of this.builder.coins) {
      if (c.collected) continue;
      const dist = Math.hypot(bp.x - c.pos.x, bp.y - c.pos.y, bp.z - c.pos.z);
      if (dist < 1.15) {
        c.collected = true;
        c.mesh.visible = false;
        this.particles.emitBurst(c.pos, [0xffd23f, 0xffffff], 10, 5.5, 0.14);
        this.sound.playCoin();
        handlers.onCoin(c.value);
      }
    }

    // Boost pads
    for (const pad of this.builder.boostPads) {
      if (pad.cooldown > 0) continue;
      const dist = Math.hypot(bp.x - pad.pos.x, bp.y - pad.pos.y, bp.z - pad.pos.z);
      if (dist < pad.radius) {
        pad.cooldown = 0.6;
        ball.applyBoost(pad.dirX, pad.dirZ, pad.speed);
        this.particles.emitBurst(bp, [0x34d399, 0xa7f3d0], 14, 7, 0.16);
        this.sound.playBoost();
      }
    }

    // Crates (smash if ball hits fast enough or pushes into them)
    for (const crate of this.builder.crates) {
      if (crate.destroyed) continue;
      const cp = crate.body.position;
      const dist = Math.hypot(bp.x - cp.x, bp.y - cp.y, bp.z - cp.z);
      if (dist < 1.3 && ballSpeed > 4.5) {
        crate.destroyed = true;
        crate.mesh.visible = false;
        this.physics.world.removeBody(crate.body);
        this.particles.emitBurst(cp, [0xd97706, 0x92400e, 0xfcd34d], 18, 9, 0.22);
        this.sound.playCrateSmash();
        handlers.onCrateBreak?.();
        handlers.onCoin(crate.reward);
      }
    }

    // Bumpers feedback
    for (const bumper of this.builder.bumpers) {
      const dist = Math.hypot(bp.x - bumper.pos.x, bp.z - bumper.pos.z);
      if (dist < bumper.radius + ball.radius + 0.12 && Math.abs(bp.y - bumper.pos.y) < 1.2) {
        this.sound.playBumper();
        handlers.onBumperHit?.();
      }
    }

    // Checkpoints
    for (const cp of this.builder.checkpoints) {
      if (cp.triggered) continue;
      const dist = Math.hypot(bp.x - cp.pos.x, bp.y - cp.pos.y, bp.z - cp.pos.z);
      if (dist < cp.radius) {
        cp.triggered = true;
        cp.material.color.setHex(0x22c55e);
        cp.material.emissive.setHex(0x16a34a);
        this.respawnPoint = { ...cp.pos, yaw: cp.yaw };
        this.particles.emitBurst(
          { x: cp.pos.x, y: cp.pos.y + 1, z: cp.pos.z },
          [0x22c55e, 0xfacc15],
          20,
          8,
          0.18,
        );
        this.sound.playCheckpoint();
        handlers.onCheckpoint();
      }
    }

    // Finish gate
    if (this.builder.finishGate && !this.builder.finishGate.triggered) {
      const fg = this.builder.finishGate;
      const dist = Math.hypot(bp.x - fg.pos.x, bp.y - fg.pos.y, bp.z - fg.pos.z);
      if (dist < fg.radius) {
        fg.triggered = true;
        this.lastFinishCrossTime = this.elapsed;
        this.particles.emitBurst(
          { x: fg.pos.x, y: fg.pos.y + 2, z: fg.pos.z },
          [0xfacc15, 0x38bdf8, 0xec4899, 0x22c55e],
          36,
          11,
          0.22,
        );
        this.sound.playWin();
        handlers.onFinishGate();
      }
    }
  }

  /**
   * Computes highest multiplier reached on the bonus runway.
   * @param {{ x: number, y: number, z: number }} ballPos
   * @returns {number}
   */
  getRunwayMultiplier(ballPos) {
    if (!this.builder) return 1;
    let best = 1;
    for (const pad of this.builder.multiplierPads) {
      const dist = Math.hypot(ballPos.x - pad.pos.x, ballPos.z - pad.pos.z);
      if (dist < pad.radius + 1.5) {
        best = Math.max(best, pad.mult);
      }
    }
    return best;
  }

  /**
   * Finds the nearest track waypoint to determine camera target yaw and level completion %.
   * @param {{ x: number, y: number, z: number }} ballPos
   * @returns {{ yaw: number, progress: number }}
   */
  getTrackProgress(ballPos) {
    if (!this.builder || this.builder.waypoints.length === 0) {
      return { yaw: 0, progress: 0 };
    }
    let closest = this.builder.waypoints[0];
    let bestDistSq = Infinity;
    for (const wp of this.builder.waypoints) {
      const dx = ballPos.x - wp.x;
      const dy = ballPos.y - wp.y;
      const dz = ballPos.z - wp.z;
      const dSq = dx * dx + dy * dy * 0.25 + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        closest = wp;
      }
    }
    const finishDist = this.builder.finishGate
      ? Math.max(1, this.builder.totalLength - 32)
      : Math.max(1, this.builder.totalLength);
    return {
      yaw: closest.yaw,
      progress: Math.max(0, Math.min(1, closest.dist / finishDist)),
    };
  }
}
