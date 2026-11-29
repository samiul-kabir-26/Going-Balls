import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { InputController } from '../src/core/InputController.js';
import { PhysicsWorld } from '../src/core/PhysicsWorld.js';
import { BALL_MASS, BallEntity, CRUISE_SPEED } from '../src/world/BallEntity.js';
import { TrackBuilder } from '../src/world/TrackBuilder.js';
import { LevelManager } from '../src/world/LevelManager.js';
import { SoundEngine } from '../src/core/SoundEngine.js';
import { ParticleSystem } from '../src/render/ParticleSystem.js';
import { LEVELS } from '../src/levels/index.js';

describe('InputController & PhysicsWorld', () => {
  it('supports click-and-hold forward rolling and prevents reverse on S/down', () => {
    const input = new InputController(null);
    input.setPointerHold(true, 0.4, 0);
    const holdAxis = input.getAxis();
    expect(holdAxis.forward).toBe(1);
    expect(holdAxis.strafe).toBeCloseTo(0.4);
    expect(holdAxis.brake).toBe(0);

    input.setPointerHold(false);
    input.setKey('KeyS', true);
    const brakeAxis = input.getAxis();
    expect(brakeAxis.forward).toBe(0);
    expect(brakeAxis.brake).toBe(1);
    input.dispose();
  });

  it('uses heavy ball mass, keeps vertical pop low, maintains cruise speed, and never rolls backward', () => {
    const physics = new PhysicsWorld();
    const scene = new THREE.Scene();
    const particles = new ParticleSystem(scene);
    const sound = new SoundEngine(true);
    const levelManager = new LevelManager(physics, scene, particles, sound);

    levelManager.load(LEVELS[0]);
    const ball = new BallEntity(physics, scene, 'classic');
    expect(ball.body.mass).toBe(BALL_MASS);
    expect(BALL_MASS).toBeGreaterThanOrEqual(12);
    ball.resetAt({ x: 0, y: 0, z: 0 });

    for (let i = 0; i < 30; i += 1) {
      physics.step(1 / 60);
    }

    const groundInfo = physics.getBallGroundInfo(ball.body);
    expect(groundInfo.grounded).toBe(true);

    // Boost stays low-profile
    ball.applyBoost(0, -1, 22);
    expect(ball.body.velocity.y).toBeLessThanOrEqual(0.25);

    // Reset to rest before testing single brief click
    ball.resetAt({ x: 0, y: 0, z: 0 });
    for (let i = 0; i < 15; i += 1) {
      physics.step(1 / 60);
    }

    // Single brief click (~100ms = 6 frames) should only nudge gently, not launch fast
    for (let i = 0; i < 6; i += 1) {
      ball.applyControl({ forward: 1, strafe: 0, brake: 0 }, 0, true, 1 / 60, 0);
      physics.step(1 / 60);
    }
    expect(-ball.body.velocity.z).toBeLessThan(3.5);

    // Accelerate continuously for 3 seconds: speed should plateau near CRUISE_SPEED (6.8)
    for (let i = 0; i < 180; i += 1) {
      ball.applyControl({ forward: 1, strafe: 0, brake: 0 }, 0, true, 1 / 60, 0);
      physics.step(1 / 60);
      ball.enforceForwardOnly(0);
    }

    const forwardSpeed = -ball.body.velocity.z;
    expect(forwardSpeed).toBeGreaterThan(4.5);
    expect(forwardSpeed).toBeLessThanOrEqual(CRUISE_SPEED + 0.5);

    // Inject backward velocity and verify anti-rollback cancels it
    ball.body.velocity.set(0, 0, 10);
    ball.enforceForwardOnly(0);
    expect(ball.body.velocity.z).toBeLessThanOrEqual(0);

    levelManager.unload();
  });

  it('adds protective railings on straight, ramp, turn, and safety bridges across gaps', () => {
    const physics = new PhysicsWorld();
    const scene = new THREE.Scene();
    const builder = new TrackBuilder(physics, scene);
    builder
      .straight({ length: 10 })
      .ramp({ length: 8, deltaY: 2 })
      .turn({ angleDeg: 45, steps: 4 })
      .gap({ distance: 3 });

    // 1 straight (3) + 1 ramp (3) + 4 turn steps (12) + 1 bridged gap (3) = 21 bodies
    expect(physics.managedBodies.length).toBe(21);
    builder.dispose();
    physics.clearManaged();
  });
});
