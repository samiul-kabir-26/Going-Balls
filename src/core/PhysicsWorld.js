import * as CANNON from 'cannon-es';

/**
 * Wraps cannon-es simulation with arcade-tuned contact materials and fixed-timestep stepping.
 */
export class PhysicsWorld {
  constructor() {
    this.world = new CANNON.World({
      gravity: new CANNON.Vec3(0, -45, 0),
    });
    this.world.broadphase = new CANNON.SAPBroadphase(this.world);
    this.world.allowSleep = false;

    this.ballMaterial = new CANNON.Material('ball');
    this.trackMaterial = new CANNON.Material('track');
    this.bumperMaterial = new CANNON.Material('bumper');
    this.propMaterial = new CANNON.Material('prop');

    // Seam-friendly zero-bounce rolling contact
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.ballMaterial, this.trackMaterial, {
        friction: 0.5,
        restitution: 0.0,
        contactEquationStiffness: 1e7,
        contactEquationRelaxation: 3,
      }),
    );

    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.ballMaterial, this.bumperMaterial, {
        friction: 0.2,
        restitution: 0.35,
      }),
    );

    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.ballMaterial, this.propMaterial, {
        friction: 0.35,
        restitution: 0.15,
      }),
    );

    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.propMaterial, this.trackMaterial, {
        friction: 0.55,
        restitution: 0.05,
      }),
    );

    this.fixedTimeStep = 1 / 60;
    this.managedBodies = [];
    this.managedConstraints = [];
  }

  /**
   * @param {CANNON.Body} body
   * @param {boolean} [managed=true]
   */
  addBody(body, managed = true) {
    this.world.addBody(body);
    if (managed) {
      this.managedBodies.push(body);
    }
    return body;
  }

  /**
   * @param {CANNON.Constraint} constraint
   */
  addConstraint(constraint) {
    this.world.addConstraint(constraint);
    this.managedConstraints.push(constraint);
    return constraint;
  }

  /**
   * Removes all level bodies and constraints while keeping persistent bodies (e.g. player ball).
   */
  clearManaged() {
    for (const c of this.managedConstraints) {
      this.world.removeConstraint(c);
    }
    this.managedConstraints = [];

    for (const b of this.managedBodies) {
      this.world.removeBody(b);
    }
    this.managedBodies = [];
  }

  /**
   * @param {number} dt
   */
  step(dt) {
    const clampedDt = Math.min(dt, 0.05);
    this.world.step(this.fixedTimeStep, clampedDt, 4);
  }

  /**
   * Inspects active contact equations to determine whether the ball is touching a surface
   * and returns the average upward-facing contact normal.
   * @param {CANNON.Body} ballBody
   * @returns {{ grounded: boolean, normal: { x: number, y: number, z: number } }}
   */
  getBallGroundInfo(ballBody) {
    let grounded = false;
    let nx = 0;
    let ny = 0;
    let nz = 0;
    let count = 0;

    for (const contact of this.world.contacts) {
      if (contact.bi !== ballBody && contact.bj !== ballBody) continue;
      // contact.ni points from bi to bj
      const sign = contact.bi === ballBody ? -1 : 1;
      const cny = contact.ni.y * sign;
      if (cny > 0.35) {
        grounded = true;
        nx += contact.ni.x * sign;
        ny += cny;
        nz += contact.ni.z * sign;
        count += 1;
      }
    }

    if (!grounded || count === 0) {
      return { grounded: false, normal: { x: 0, y: 1, z: 0 } };
    }

    const len = Math.hypot(nx, ny, nz) || 1;
    return {
      grounded: true,
      normal: { x: nx / len, y: ny / len, z: nz / len },
    };
  }
}
