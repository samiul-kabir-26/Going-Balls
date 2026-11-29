import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { LEVELS } from '../src/levels/index.js';
import { PhysicsWorld } from '../src/core/PhysicsWorld.js';
import { TrackBuilder } from '../src/world/TrackBuilder.js';

describe('Levels Integrity', () => {
  it('defines 10 unique escalating levels', () => {
    expect(LEVELS).toHaveLength(10);
    const ids = new Set(LEVELS.map((l) => l.id));
    expect(ids.size).toBe(10);
  });

  it('builds every level cleanly with valid geometry, finish gate, and coins', () => {
    for (const lvl of LEVELS) {
      const physics = new PhysicsWorld();
      const scene = new THREE.Scene();
      const builder = new TrackBuilder(physics, scene, lvl.theme);
      lvl.build(builder);

      expect(builder.totalLength).toBeGreaterThan(40);
      expect(builder.finishGate).not.toBeNull();
      expect(builder.multiplierPads.length).toBe(3);
      expect(builder.coins.length).toBeGreaterThan(0);

      for (const wp of builder.waypoints) {
        expect(Number.isFinite(wp.x)).toBe(true);
        expect(Number.isFinite(wp.y)).toBe(true);
        expect(Number.isFinite(wp.z)).toBe(true);
      }

      builder.dispose();
      physics.clearManaged();
    }
  });
});
