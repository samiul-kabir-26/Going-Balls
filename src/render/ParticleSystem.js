import * as THREE from 'three';

/**
 * Pooled 3D particle emitter for coin sparkles, crate splinters, boost trails, and confetti.
 */
export class ParticleSystem {
  /**
   * @param {THREE.Scene} scene
   */
  constructor(scene) {
    this.scene = scene;
    this.particles = [];
    this.sharedGeo = new THREE.BoxGeometry(1, 1, 1);
  }

  /**
   * @param {{ x: number, y: number, z: number }} origin
   * @param {number|number[]} colors
   * @param {number} [count=14]
   * @param {number} [speed=7]
   * @param {number} [scale=0.18]
   * @param {number} [gravity=16]
   */
  emitBurst(origin, colors, count = 14, speed = 7, scale = 0.18, gravity = 16) {
    const palette = Array.isArray(colors) ? colors : [colors];
    for (let i = 0; i < count; i += 1) {
      const color = palette[i % palette.length];
      const mat = new THREE.MeshBasicMaterial({ color });
      const mesh = new THREE.Mesh(this.sharedGeo, mat);
      mesh.position.set(origin.x, origin.y, origin.z);
      mesh.scale.setScalar(scale * (0.7 + Math.random() * 0.6));
      this.scene.add(mesh);

      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.65;
      const spd = speed * (0.45 + Math.random() * 0.75);

      this.particles.push({
        mesh,
        vx: Math.sin(phi) * Math.cos(theta) * spd,
        vy: Math.cos(phi) * spd + 1.5,
        vz: Math.sin(phi) * Math.sin(theta) * spd,
        gravity,
        life: 0.45 + Math.random() * 0.45,
        maxLife: 0.9,
        baseScale: mesh.scale.x,
      });
    }
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += dt * 7;
      p.mesh.rotation.y += dt * 9;
      const ratio = Math.max(0.01, p.life / p.maxLife);
      p.mesh.scale.setScalar(p.baseScale * ratio);
    }
  }

  clear() {
    for (const p of this.particles) {
      this.scene.remove(p.mesh);
      p.mesh.material.dispose();
    }
    this.particles = [];
  }
}
