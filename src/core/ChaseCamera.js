import * as THREE from 'three';

/**
 * Smooth third-person follow camera aligned to the active track yaw,
 * with speed-sensitive FOV and impact screen shake.
 */
export class ChaseCamera {
  /**
   * @param {THREE.PerspectiveCamera} camera
   */
  constructor(camera) {
    this.camera = camera;
    this.currentPos = new THREE.Vector3(0, 6, 8);
    this.currentLook = new THREE.Vector3(0, 0, 0);
    this.currentYaw = 0;
    this.shakeAmount = 0;
    this.orbitAngle = 0;
  }

  /**
   * @param {THREE.Vector3} ballPos
   * @param {number} yaw
   */
  snap(ballPos, yaw = 0) {
    this.currentYaw = yaw;
    this.shakeAmount = 0;
    const backX = Math.sin(yaw);
    const backZ = Math.cos(yaw);
    this.currentPos.set(ballPos.x + backX * 7.8, ballPos.y + 4.8, ballPos.z + backZ * 7.8);
    this.currentLook.set(ballPos.x - backX * 3.5, ballPos.y + 0.6, ballPos.z - backZ * 3.5);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
    this.camera.fov = 60;
    this.camera.updateProjectionMatrix();
  }

  /**
   * @param {number} intensity
   */
  addShake(intensity) {
    this.shakeAmount = Math.min(0.85, Math.max(this.shakeAmount, intensity));
  }

  /**
   * @param {number} dt
   * @param {{ x: number, y: number, z: number }} ballPos
   * @param {{ x: number, y: number, z: number }} ballVel
   * @param {number} targetYaw
   * @param {boolean} [celebrate=false]
   */
  update(dt, ballPos, ballVel, targetYaw, celebrate = false) {
    if (celebrate) {
      this.orbitAngle += dt * 0.85;
      const dist = 7.5;
      const targetPos = new THREE.Vector3(
        ballPos.x + Math.sin(this.orbitAngle) * dist,
        ballPos.y + 4.2,
        ballPos.z + Math.cos(this.orbitAngle) * dist,
      );
      this.currentPos.lerp(targetPos, 1 - Math.exp(-4 * dt));
      this.currentLook.lerp(new THREE.Vector3(ballPos.x, ballPos.y + 0.5, ballPos.z), 1 - Math.exp(-6 * dt));
      this.camera.position.copy(this.currentPos);
      this.camera.lookAt(this.currentLook);
      return;
    }

    // Shortest-angle yaw interpolation
    let deltaYaw = ((targetYaw - this.currentYaw + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
    this.currentYaw += deltaYaw * (1 - Math.exp(-5 * dt));

    const speed = Math.hypot(ballVel.x, ballVel.z);
    const speedFactor = Math.min(1, speed / 26);

    const backX = Math.sin(this.currentYaw);
    const backZ = Math.cos(this.currentYaw);

    const followDist = 7.6 + speedFactor * 1.4;
    const followHeight = 4.7 + speedFactor * 0.7;

    const desiredPos = new THREE.Vector3(
      ballPos.x + backX * followDist,
      Math.max(ballPos.y + followHeight, -4),
      ballPos.z + backZ * followDist,
    );

    const desiredLook = new THREE.Vector3(
      ballPos.x - backX * 3.8,
      ballPos.y + 0.45,
      ballPos.z - backZ * 3.8,
    );

    const posAlpha = 1 - Math.exp(-8.5 * dt);
    const lookAlpha = 1 - Math.exp(-12 * dt);

    this.currentPos.lerp(desiredPos, posAlpha);
    this.currentLook.lerp(desiredLook, lookAlpha);

    // Dynamic FOV
    const targetFov = 60 + speedFactor * 11;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-5 * dt));
      this.camera.updateProjectionMatrix();
    }

    this.camera.position.copy(this.currentPos);
    if (this.shakeAmount > 0.005) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeAmount;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeAmount;
      this.shakeAmount *= Math.exp(-10 * dt);
    }

    this.camera.lookAt(this.currentLook);
  }
}
