import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { createBallMaterial } from '../render/TextureFactory.js';

export const BALL_RADIUS = 0.55;
export const BALL_MASS = 12.0;
export const CRUISE_SPEED = 6.8;
export const MAX_BOOST_SPEED = 11.5;

/**
 * Player-controlled heavy rolling ball entity synchronizing Three.js mesh and cannon-es sphere body.
 */
export class BallEntity {
  /**
   * @param {import('../core/PhysicsWorld.js').PhysicsWorld} physics
   * @param {THREE.Scene} scene
   * @param {string} [skinId='classic']
   */
  constructor(physics, scene, skinId = 'classic') {
    this.physics = physics;
    this.scene = scene;
    this.radius = BALL_RADIUS;

    this.body = new CANNON.Body({
      mass: BALL_MASS,
      shape: new CANNON.Sphere(this.radius),
      material: physics.ballMaterial,
      linearDamping: 0.2,
      angularDamping: 0.35,
    });
    this.physics.addBody(this.body, false);

    const geo = new THREE.SphereGeometry(this.radius, 32, 24);
    const mat = createBallMaterial(skinId);
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.scene.add(this.mesh);

    this.boostTimer = 0;
  }

  /**
   * @param {string} skinId
   */
  setSkin(skinId) {
    const oldMat = this.mesh.material;
    this.mesh.material = createBallMaterial(skinId);
    oldMat?.dispose();
  }

  /**
   * @param {{ x: number, y: number, z: number }} pos
   */
  resetAt(pos) {
    this.body.position.set(pos.x, pos.y + this.radius + 0.12, pos.z);
    this.body.velocity.set(0, 0, 0);
    this.body.angularVelocity.set(0, 0, 0);
    this.body.force.set(0, 0, 0);
    this.body.torque.set(0, 0, 0);
    this.boostTimer = 0;
    this.syncVisual();
  }

  /**
   * Applies gentle, fixed-speed forward cruise control, heavy ground adhesion, and lateral steering.
   * @param {{ forward: number, strafe: number, brake?: number }} axis
   * @param {number} cameraYaw
   * @param {boolean} grounded
   * @param {number} dt
   * @param {number} [trackYaw=cameraYaw]
   */
  applyControl(axis, cameraYaw, grounded, dt, trackYaw = cameraYaw) {
    if (this.boostTimer > 0) {
      this.boostTimer = Math.max(0, this.boostTimer - dt);
    }

    const fwdX = -Math.sin(cameraYaw);
    const fwdZ = -Math.cos(cameraYaw);
    const rightX = Math.cos(cameraYaw);
    const rightZ = -Math.sin(cameraYaw);

    const controlScale = grounded ? 1.0 : 0.45;
    const vel = this.body.velocity;
    const vFwd = vel.x * fwdX + vel.z * fwdZ;
    const vStrafe = vel.x * rightX + vel.z * rightZ;

    // Keep heavy ball planted on ramps/crests with very low jump height
    if (grounded) {
      this.body.applyForce(new CANNON.Vec3(0, -this.body.mass * 12, 0), this.body.position);
      if (vel.y > 2.0) {
        vel.y = 2.0;
      }
    } else if (vel.y > 2.6) {
      vel.y = 2.6;
    }

    // 1. Smooth fixed-speed cruise control (a single tap only nudges slightly; holding maintains steady speed)
    const forwardInput = Math.max(0, axis.forward || 0);
    if (forwardInput > 0 && this.boostTimer <= 0) {
      const targetSpeed = CRUISE_SPEED * forwardInput;
      if (vFwd < targetSpeed) {
        const accelForce = Math.min(18, (targetSpeed - vFwd) * 3.5) * this.body.mass * controlScale;
        this.body.applyForce(
          new CANNON.Vec3(fwdX * accelForce, 0, fwdZ * accelForce),
          this.body.position,
        );
      } else if (vFwd > targetSpeed) {
        // Gently govern downhill overspeed to maintain fixed cruise speed
        const excess = vFwd - targetSpeed;
        const damp = excess * (1 - Math.exp(-8 * dt));
        vel.x -= fwdX * damp;
        vel.z -= fwdZ * damp;
      }
    } else if ((axis.brake || 0) > 0 && vFwd > 0) {
      const drop = vFwd * (1 - Math.exp(-9 * dt));
      vel.x -= fwdX * drop;
      vel.z -= fwdZ * drop;
    } else if (this.boostTimer <= 0 && grounded && vFwd > 0) {
      // Smoothly coast to a stop when not holding forward
      const coastDrop = vFwd * (1 - Math.exp(-4.5 * dt));
      vel.x -= fwdX * coastDrop;
      vel.z -= fwdZ * coastDrop;
    }

    // 2. Crisp lateral steering with bounded sideways speed
    const strafeInput = axis.strafe || 0;
    if (Math.abs(strafeInput) > 0.01) {
      const strafeForce = 16 * strafeInput * this.body.mass * controlScale;
      this.body.applyForce(
        new CANNON.Vec3(rightX * strafeForce, 0, rightZ * strafeForce),
        this.body.position,
      );
    } else if (grounded && Math.abs(vStrafe) > 0.05) {
      const settle = vStrafe * (1 - Math.exp(-6 * dt));
      vel.x -= rightX * settle;
      vel.z -= rightZ * settle;
    }

    const maxStrafeSpeed = 6.0;
    if (Math.abs(vStrafe) > maxStrafeSpeed) {
      const excessS = (Math.abs(vStrafe) - maxStrafeSpeed) * Math.sign(vStrafe);
      vel.x -= rightX * excessS * 0.6;
      vel.z -= rightZ * excessS * 0.6;
    }

    // Hard speed ceiling
    const maxHorizSpeed = this.boostTimer > 0 ? MAX_BOOST_SPEED : CRUISE_SPEED + 1.0;
    const horizSpeed = Math.hypot(vel.x, vel.z);
    if (horizSpeed > maxHorizSpeed) {
      const factor = (maxHorizSpeed + (horizSpeed - maxHorizSpeed) * Math.exp(-10 * dt)) / horizSpeed;
      vel.x *= factor;
      vel.z *= factor;
    }

    this.enforceForwardOnly(trackYaw);
  }

  /**
   * Prevents backward rolling down ramps or after impacts along the active track heading.
   * @param {number} trackYaw
   */
  enforceForwardOnly(trackYaw) {
    const tFwdX = -Math.sin(trackYaw);
    const tFwdZ = -Math.cos(trackYaw);
    const tRightX = Math.cos(trackYaw);
    const tRightZ = -Math.sin(trackYaw);

    const vel = this.body.velocity;
    const trackFwdSpeed = vel.x * tFwdX + vel.z * tFwdZ;
    if (trackFwdSpeed < 0) {
      vel.x -= trackFwdSpeed * tFwdX;
      vel.z -= trackFwdSpeed * tFwdZ;
    }

    const ang = this.body.angularVelocity;
    const backPitchSpin = ang.x * tRightX + ang.z * tRightZ;
    if (backPitchSpin > 0) {
      ang.x -= backPitchSpin * tRightX;
      ang.z -= backPitchSpin * tRightZ;
    }
  }

  /**
   * Applies a controlled low-profile forward speed boost without launching the heavy ball upward.
   * @param {number} dirX
   * @param {number} dirZ
   * @param {number} [speed=11.5]
   */
  applyBoost(dirX, dirZ, speed = MAX_BOOST_SPEED) {
    const clampedSpeed = Math.min(speed, MAX_BOOST_SPEED);
    this.boostTimer = 0.65;
    this.body.velocity.x = dirX * clampedSpeed;
    this.body.velocity.z = dirZ * clampedSpeed;
    if (this.body.velocity.y > 0.25) {
      this.body.velocity.y = 0.25;
    }
  }

  getSpeed() {
    return this.body.velocity.length();
  }

  syncVisual() {
    this.mesh.position.set(this.body.position.x, this.body.position.y, this.body.position.z);
    this.mesh.quaternion.set(
      this.body.quaternion.x,
      this.body.quaternion.y,
      this.body.quaternion.z,
      this.body.quaternion.w,
    );
  }
}
