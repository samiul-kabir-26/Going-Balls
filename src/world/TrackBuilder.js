import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import {
  getBoostPadTexture,
  getCheckerTexture,
  getHazardTexture,
  getTrackWoodTexture,
} from '../render/TextureFactory.js';

const TRACK_THICKNESS = 0.6;

/**
 * Fluent cursor-based 3D track & obstacle builder.
 * Starts at (0, 0, 0) heading along -Z (yaw = 0).
 */
export class TrackBuilder {
  /**
   * @param {import('../core/PhysicsWorld.js').PhysicsWorld} physics
   * @param {THREE.Scene} scene
   * @param {{ trackColor?: number, accentColor?: number }} [theme]
   */
  constructor(physics, scene, theme = {}) {
    this.physics = physics;
    this.scene = scene;
    this.theme = {
      trackColor: theme.trackColor ?? 0xffffff,
      accentColor: theme.accentColor ?? 0x38bdf8,
    };

    this.cursor = { x: 0, y: 0, z: 0, yaw: 0 };
    this.totalLength = 0;
    this.minY = 0;

    this.meshes = [];
    this.geometries = [];
    this.materials = [];

    this.waypoints = [{ x: 0, y: 0, z: 0, yaw: 0, dist: 0 }];
    this.coins = [];
    this.checkpoints = [];
    this.boostPads = [];
    this.movingPlatforms = [];
    this.pendulums = [];
    this.sweepers = [];
    this.pistons = [];
    this.crates = [];
    this.pins = [];
    this.seesaws = [];
    this.bumpers = [];
    this.multiplierPads = [];
    this.finishGate = null;
    this.runwayEndZ = null;
  }

  _trackGeo(geo) {
    this.geometries.push(geo);
    return geo;
  }

  _trackMat(mat) {
    this.materials.push(mat);
    return mat;
  }

  _addMesh(mesh) {
    this.scene.add(mesh);
    this.meshes.push(mesh);
    return mesh;
  }

  _basis(yaw = this.cursor.yaw) {
    const fwdX = -Math.sin(yaw);
    const fwdZ = -Math.cos(yaw);
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);
    return { fwdX, fwdZ, rightX, rightZ };
  }

  _recordWaypoint(stepDist) {
    this.totalLength += Math.max(0, stepDist);
    this.minY = Math.min(this.minY, this.cursor.y);
    this.waypoints.push({
      x: this.cursor.x,
      y: this.cursor.y,
      z: this.cursor.z,
      yaw: this.cursor.yaw,
      dist: this.totalLength,
    });
  }

  /**
   * Places a static oriented box (both Three.js visual + Cannon physics).
   */
  _placeStaticBox({ cx, cy, cz, w, h, d, yaw, pitch = 0, material, castShadow = false }) {
    const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'));

    const geo = this._trackGeo(new THREE.BoxGeometry(w, h, d));
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(cx, cy, cz);
    mesh.quaternion.copy(quat);
    mesh.receiveShadow = true;
    mesh.castShadow = castShadow;
    this._addMesh(mesh);

    const body = new CANNON.Body({
      mass: 0,
      material: this.physics.trackMaterial,
      shape: new CANNON.Box(new CANNON.Vec3(w / 2, h / 2, d / 2)),
      position: new CANNON.Vec3(cx, cy, cz),
      quaternion: new CANNON.Quaternion(quat.x, quat.y, quat.z, quat.w),
    });
    this.physics.addBody(body);
    return { mesh, body };
  }

  _makeTrackMat(repeatX = 1, repeatY = 1) {
    const baseTex = getTrackWoodTexture();
    let map = null;
    if (baseTex) {
      map = baseTex.clone();
      map.needsUpdate = true;
      map.repeat.set(repeatX, repeatY);
    }
    return this._trackMat(
      new THREE.MeshStandardMaterial({
        map,
        color: this.theme.trackColor,
        roughness: 0.55,
        metalness: 0.08,
      }),
    );
  }

  _placeRails(start, length, width, yaw, pitch = 0, railHeight = 1.35) {
    const { fwdX, fwdZ, rightX, rightZ } = this._basis(yaw);
    const railMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        color: this.theme.accentColor,
        roughness: 0.35,
        metalness: 0.25,
      }),
    );
    const midX = start.x + fwdX * (length / 2);
    const midZ = start.z + fwdZ * (length / 2);
    const halfOffset = width / 2 + 0.19;

    for (const side of [-1, 1]) {
      this._placeStaticBox({
        cx: midX + rightX * halfOffset * side,
        cy: start.y + railHeight / 2,
        cz: midZ + rightZ * halfOffset * side,
        w: 0.38,
        h: railHeight,
        d: length + 0.35,
        yaw,
        pitch,
        material: railMat,
        castShadow: true,
      });
    }
  }

  /**
   * Adds a straight track segment.
   */
  straight(opts = {}) {
    const {
      length = 12,
      width = 4.6,
      rails = true,
      narrow = false,
      coins = null,
      crates = [],
      bumpers = [],
      sweepers = [],
      pistons = [],
      pendulums = [],
      boostPads = [],
      pins = [],
    } = opts;

    const effectiveWidth = narrow ? Math.max(2.0, Math.min(width, 2.2)) : width;
    const { fwdX, fwdZ, rightX, rightZ } = this._basis();
    const start = { ...this.cursor };
    const cx = start.x + fwdX * (length / 2);
    const cy = start.y - TRACK_THICKNESS / 2;
    const cz = start.z + fwdZ * (length / 2);

    const mat = this._makeTrackMat(Math.max(1, effectiveWidth / 3), Math.max(1, length / 4));
    this._placeStaticBox({
      cx,
      cy,
      cz,
      w: effectiveWidth,
      h: TRACK_THICKNESS,
      d: length + 0.2,
      yaw: start.yaw,
      material: mat,
    });

    if (rails) {
      this._placeRails(start, length, effectiveWidth, start.yaw);
    }

    // Place segment props
    if (coins) {
      this._spawnCoinPattern(start, length, start.yaw, coins);
    }
    for (const pad of boostPads) {
      this._spawnBoostPad(start, pad.at ?? length * 0.4, pad.offset ?? 0, start.yaw, pad.speed ?? 26);
    }
    for (const c of crates) {
      this._spawnCrate(
        start.x + fwdX * c.at + rightX * (c.offset ?? 0),
        start.y + (c.y ?? 0),
        start.z + fwdZ * c.at + rightZ * (c.offset ?? 0),
        c.reward ?? 3,
      );
    }
    for (const b of bumpers) {
      this._spawnBumper(
        start.x + fwdX * b.at + rightX * (b.offset ?? 0),
        start.y,
        start.z + fwdZ * b.at + rightZ * (b.offset ?? 0),
        b.radius ?? 0.75,
      );
    }
    for (const p of pendulums) {
      this._spawnPendulum(
        start.x + fwdX * p.at + rightX * (p.offset ?? 0),
        start.y,
        start.z + fwdZ * p.at + rightZ * (p.offset ?? 0),
        start.yaw,
        p,
      );
    }
    for (const s of sweepers) {
      this._spawnSweeper(
        start.x + fwdX * s.at,
        start.y,
        start.z + fwdZ * s.at,
        s.width ?? effectiveWidth * 0.9,
        s.speed ?? 2.0,
        s.phase ?? 0,
      );
    }
    for (const ps of pistons) {
      this._spawnPiston(
        start.x + fwdX * ps.at,
        start.y,
        start.z + fwdZ * ps.at,
        start.yaw,
        effectiveWidth,
        ps,
      );
    }
    for (const pc of pins) {
      this._spawnPinCluster(
        start.x + fwdX * pc.at + rightX * (pc.offset ?? 0),
        start.y,
        start.z + fwdZ * pc.at + rightZ * (pc.offset ?? 0),
        start.yaw,
        pc.rows ?? 3,
      );
    }

    this.cursor.x = start.x + fwdX * length;
    this.cursor.z = start.z + fwdZ * length;
    this._recordWaypoint(length);
    return this;
  }

  /**
   * Adds an inclined uphill or downhill ramp segment.
   */
  ramp(opts = {}) {
    const { length = 10, deltaY = 2.5, width = 4.6, rails = true, coins = null, boostPads = [] } = opts;
    const { fwdX, fwdZ } = this._basis();
    const start = { ...this.cursor };
    const slopeLen = Math.hypot(length, deltaY);
    const pitch = Math.atan2(deltaY, length);

    const cx = start.x + fwdX * (length / 2);
    const cy = start.y + deltaY / 2 - TRACK_THICKNESS / 2;
    const cz = start.z + fwdZ * (length / 2);

    const mat = this._makeTrackMat(Math.max(1, width / 3), Math.max(1, slopeLen / 4));
    this._placeStaticBox({
      cx,
      cy,
      cz,
      w: width,
      h: TRACK_THICKNESS,
      d: slopeLen + 0.16,
      yaw: start.yaw,
      pitch,
      material: mat,
    });

    if (rails) {
      const railHeight = 1.35;
      const railMat = this._trackMat(
        new THREE.MeshStandardMaterial({ color: this.theme.accentColor, roughness: 0.35 }),
      );
      const { rightX, rightZ } = this._basis();
      const halfOffset = width / 2 + 0.19;
      for (const side of [-1, 1]) {
        this._placeStaticBox({
          cx: cx + rightX * halfOffset * side,
          cy: start.y + deltaY / 2 + railHeight / 2,
          cz: cz + rightZ * halfOffset * side,
          w: 0.38,
          h: railHeight,
          d: slopeLen + 0.4,
          yaw: start.yaw,
          pitch,
          material: railMat,
        });
      }
    }

    if (coins) {
      const count = coins.count ?? 5;
      const offset = coins.offset ?? 0;
      const { rightX, rightZ } = this._basis();
      for (let i = 0; i < count; i += 1) {
        const t = (i + 1) / (count + 1);
        this._spawnCoin(
          start.x + fwdX * (length * t) + rightX * offset,
          start.y + deltaY * t + 0.75,
          start.z + fwdZ * (length * t) + rightZ * offset,
        );
      }
    }

    for (const pad of boostPads) {
      const t = (pad.at ?? length * 0.4) / length;
      this._spawnBoostPad(
        { x: start.x, y: start.y + deltaY * t, z: start.z },
        pad.at ?? length * 0.4,
        pad.offset ?? 0,
        start.yaw,
        pad.speed ?? 27,
        pitch,
      );
    }

    this.cursor.x = start.x + fwdX * length;
    this.cursor.y = start.y + deltaY;
    this.cursor.z = start.z + fwdZ * length;
    this._recordWaypoint(slopeLen);
    return this;
  }

  /**
   * Adds a curved turn segment (+angleDeg turns left, -angleDeg turns right).
   */
  turn(opts = {}) {
    const {
      angleDeg = 90,
      radius = 8,
      steps = 8,
      width = 4.8,
      rails = true,
      coins = null,
    } = opts;

    const totalRad = (angleDeg * Math.PI) / 180;
    const stepRad = totalRad / steps;
    const arcStepLen = Math.abs(radius * stepRad);

    for (let i = 0; i < steps; i += 1) {
      const segStartYaw = this.cursor.yaw;
      const midYaw = segStartYaw + stepRad * 0.5;
      const { fwdX, fwdZ } = this._basis(midYaw);

      const cx = this.cursor.x + fwdX * (arcStepLen / 2);
      const cy = this.cursor.y - TRACK_THICKNESS / 2;
      const cz = this.cursor.z + fwdZ * (arcStepLen / 2);

      const mat = this._makeTrackMat(1.2, 0.8);
      this._placeStaticBox({
        cx,
        cy,
        cz,
        w: width,
        h: TRACK_THICKNESS,
        d: arcStepLen + 0.45,
        yaw: midYaw,
        material: mat,
      });

      if (rails) {
        this._placeRails(
          { x: this.cursor.x, y: this.cursor.y, z: this.cursor.z },
          arcStepLen + 0.65,
          width,
          midYaw,
        );
      }

      if (coins && i % 2 === 1) {
        const { rightX, rightZ } = this._basis(midYaw);
        const offset = coins.offset ?? 0;
        this._spawnCoin(cx + rightX * offset, this.cursor.y + 0.75, cz + rightZ * offset);
      }

      this.cursor.x += fwdX * arcStepLen;
      this.cursor.z += fwdZ * arcStepLen;
      this.cursor.yaw = segStartYaw + stepRad;
      this._recordWaypoint(arcStepLen);
    }

    return this;
  }

  /**
   * Connects across a span with a safe railed bridge deck so a heavy low-jump ball cannot fall off.
   */
  gap(opts = {}) {
    const { distance = 3.2, deltaY = 0, coinsArc = false, bridge = true } = opts;
    const { fwdX, fwdZ, rightX, rightZ } = this._basis();
    const start = { ...this.cursor };

    if (bridge) {
      const bridgeWidth = 4.2;
      const slopeLen = Math.hypot(distance, deltaY);
      const pitch = Math.atan2(deltaY, distance);
      const cx = start.x + fwdX * (distance / 2);
      const cy = start.y + deltaY / 2 - TRACK_THICKNESS / 2;
      const cz = start.z + fwdZ * (distance / 2);

      const bridgeMat = this._trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x93c5fd,
          roughness: 0.25,
          metalness: 0.15,
        }),
      );
      this._placeStaticBox({
        cx,
        cy,
        cz,
        w: bridgeWidth,
        h: TRACK_THICKNESS,
        d: slopeLen + 0.3,
        yaw: start.yaw,
        pitch,
        material: bridgeMat,
      });

      const railHeight = 1.35;
      const railMat = this._trackMat(
        new THREE.MeshStandardMaterial({ color: this.theme.accentColor, roughness: 0.35 }),
      );
      const halfOffset = bridgeWidth / 2 + 0.19;
      for (const side of [-1, 1]) {
        this._placeStaticBox({
          cx: cx + rightX * halfOffset * side,
          cy: start.y + deltaY / 2 + railHeight / 2,
          cz: cz + rightZ * halfOffset * side,
          w: 0.38,
          h: railHeight,
          d: slopeLen + 0.35,
          yaw: start.yaw,
          pitch,
          material: railMat,
        });
      }
    }

    if (coinsArc) {
      for (let i = 1; i <= 3; i += 1) {
        const t = i / 4;
        const arcH = bridge ? 0.15 : Math.sin(t * Math.PI) * 1.6;
        this._spawnCoin(
          start.x + fwdX * (distance * t),
          start.y + deltaY * t + arcH + 0.7,
          start.z + fwdZ * (distance * t),
        );
      }
    }

    this.cursor.x += fwdX * distance;
    this.cursor.y += deltaY;
    this.cursor.z += fwdZ * distance;
    this._recordWaypoint(distance);
    return this;
  }

  /**
   * Adds an oscillating kinematic platform with attached side rails.
   */
  movingPlatform(opts = {}) {
    const {
      length = 5.5,
      width = 4.2,
      moveAxis = 'x',
      amplitude = 1.2,
      speed = 1.6,
      phase = 0,
      gapBefore = 0.15,
      gapAfter = 0.15,
    } = opts;

    if (gapBefore > 0) this.gap({ distance: gapBefore });

    const { fwdX, fwdZ, rightX, rightZ } = this._basis();
    const start = { ...this.cursor };
    const cx = start.x + fwdX * (length / 2);
    const cy = start.y - TRACK_THICKNESS / 2;
    const cz = start.z + fwdZ * (length / 2);

    const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, start.yaw, 0));
    const geo = this._trackGeo(new THREE.BoxGeometry(width, TRACK_THICKNESS, length + 0.25));
    const mat = this._trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        roughness: 0.35,
        metalness: 0.25,
      }),
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(cx, cy, cz);
    mesh.quaternion.copy(quat);
    mesh.receiveShadow = true;
    mesh.castShadow = true;

    const railHeight = 1.35;
    const railGeo = this._trackGeo(new THREE.BoxGeometry(0.38, railHeight, length + 0.25));
    const railMat = this._trackMat(
      new THREE.MeshStandardMaterial({ color: this.theme.accentColor, roughness: 0.35 }),
    );
    const railOffset = width / 2 + 0.19;

    const body = new CANNON.Body({
      mass: 0,
      type: CANNON.Body.KINEMATIC,
      material: this.physics.trackMaterial,
      position: new CANNON.Vec3(cx, cy, cz),
      quaternion: new CANNON.Quaternion(quat.x, quat.y, quat.z, quat.w),
    });
    body.addShape(new CANNON.Box(new CANNON.Vec3(width / 2, TRACK_THICKNESS / 2, (length + 0.25) / 2)));

    for (const side of [-1, 1]) {
      const rMesh = new THREE.Mesh(railGeo, railMat);
      rMesh.position.set(railOffset * side, TRACK_THICKNESS / 2 + railHeight / 2, 0);
      mesh.add(rMesh);

      body.addShape(
        new CANNON.Box(new CANNON.Vec3(0.19, railHeight / 2, (length + 0.25) / 2)),
        new CANNON.Vec3(railOffset * side, TRACK_THICKNESS / 2 + railHeight / 2, 0),
      );
    }

    this._addMesh(mesh);
    this.physics.addBody(body);

    let dirVec = { x: rightX, y: 0, z: rightZ };
    const safeAmplitude = moveAxis === 'y' ? Math.min(amplitude, 1.0) : Math.min(amplitude, 1.35);
    if (moveAxis === 'y') dirVec = { x: 0, y: 1, z: 0 };
    if (moveAxis === 'z') dirVec = { x: fwdX, y: 0, z: fwdZ };

    this.movingPlatforms.push({
      mesh,
      body,
      origin: { x: cx, y: cy, z: cz },
      dir: dirVec,
      amplitude: safeAmplitude,
      speed,
      phase,
    });

    this.cursor.x = start.x + fwdX * length;
    this.cursor.z = start.z + fwdZ * length;
    this._recordWaypoint(length);

    if (gapAfter > 0) this.gap({ distance: gapAfter });
    return this;
  }

  /**
   * Adds a dynamic hinged seesaw plank with protective side rails.
   */
  seesaw(opts = {}) {
    const { length = 8.5, width = 4.2, gapBefore = 0.15, gapAfter = 0.15 } = opts;
    if (gapBefore > 0) this.gap({ distance: gapBefore });

    const { fwdX, fwdZ, rightX, rightZ } = this._basis();
    const start = { ...this.cursor };
    const cx = start.x + fwdX * (length / 2);
    const cy = start.y - TRACK_THICKNESS / 2;
    const cz = start.z + fwdZ * (length / 2);

    const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, start.yaw, 0));
    const geo = this._trackGeo(new THREE.BoxGeometry(width, TRACK_THICKNESS, length + 0.2));
    const mat = this._trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45, metalness: 0.15 }),
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(cx, cy, cz);
    mesh.quaternion.copy(quat);
    mesh.receiveShadow = true;
    mesh.castShadow = true;

    const anchorBody = new CANNON.Body({
      mass: 0,
      position: new CANNON.Vec3(cx, cy, cz),
      collisionResponse: false,
    });
    this.physics.addBody(anchorBody);

    const plankBody = new CANNON.Body({
      mass: 45,
      material: this.physics.trackMaterial,
      position: new CANNON.Vec3(cx, cy, cz),
      quaternion: new CANNON.Quaternion(quat.x, quat.y, quat.z, quat.w),
      angularDamping: 0.5,
    });
    plankBody.addShape(
      new CANNON.Box(new CANNON.Vec3(width / 2, TRACK_THICKNESS / 2, (length + 0.2) / 2)),
    );

    const railHeight = 1.35;
    const railGeo = this._trackGeo(new THREE.BoxGeometry(0.38, railHeight, length + 0.2));
    const railMat = this._trackMat(
      new THREE.MeshStandardMaterial({ color: this.theme.accentColor, roughness: 0.35 }),
    );
    const railOffset = width / 2 + 0.19;
    for (const side of [-1, 1]) {
      const rMesh = new THREE.Mesh(railGeo, railMat);
      rMesh.position.set(railOffset * side, TRACK_THICKNESS / 2 + railHeight / 2, 0);
      mesh.add(rMesh);

      plankBody.addShape(
        new CANNON.Box(new CANNON.Vec3(0.19, railHeight / 2, (length + 0.2) / 2)),
        new CANNON.Vec3(railOffset * side, TRACK_THICKNESS / 2 + railHeight / 2, 0),
      );
    }

    this._addMesh(mesh);
    this.physics.addBody(plankBody);

    const hinge = new CANNON.HingeConstraint(anchorBody, plankBody, {
      pivotA: new CANNON.Vec3(0, 0, 0),
      axisA: new CANNON.Vec3(rightX, 0, rightZ),
      pivotB: new CANNON.Vec3(0, 0, 0),
      axisB: new CANNON.Vec3(1, 0, 0),
    });
    this.physics.addConstraint(hinge);

    this.seesaws.push({ mesh, body: plankBody });

    this.cursor.x = start.x + fwdX * length;
    this.cursor.z = start.z + fwdZ * length;
    this._recordWaypoint(length);

    if (gapAfter > 0) this.gap({ distance: gapAfter });
    return this;
  }

  /**
   * Adds a glowing checkpoint archway and respawn anchor.
   */
  checkpoint() {
    const start = { ...this.cursor };
    const { rightX, rightZ } = this._basis();

    const padGeo = this._trackGeo(new THREE.CylinderGeometry(1.5, 1.5, 0.12, 24));
    const padMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.65,
        roughness: 0.25,
      }),
    );
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.position.set(start.x, start.y + 0.06, start.z);
    this._addMesh(pad);

    const pillarGeo = this._trackGeo(new THREE.BoxGeometry(0.32, 3.0, 0.32));
    const leftPillar = new THREE.Mesh(pillarGeo, padMat);
    leftPillar.position.set(start.x - rightX * 1.9, start.y + 1.5, start.z - rightZ * 1.9);
    const rightPillar = new THREE.Mesh(pillarGeo, padMat);
    rightPillar.position.set(start.x + rightX * 1.9, start.y + 1.5, start.z + rightZ * 1.9);
    this._addMesh(leftPillar);
    this._addMesh(rightPillar);

    this.checkpoints.push({
      pos: { x: start.x, y: start.y, z: start.z },
      yaw: start.yaw,
      radius: 2.3,
      triggered: false,
      material: padMat,
    });

    return this;
  }

  /**
   * Places the Finish Arch followed by the Bonus Multiplier Runway with bowling pins.
   */
  finishRunway() {
    const gatePos = { ...this.cursor };
    const { fwdX, fwdZ, rightX, rightZ } = this._basis();

    // Checkered Finish Gate
    const checkerMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        map: getCheckerTexture(),
        roughness: 0.35,
      }),
    );
    const pillarMat = this._trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3, metalness: 0.4 }),
    );

    const pillarGeo = this._trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 4.2, 16));
    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(pillarGeo, pillarMat);
      pillar.position.set(
        gatePos.x + rightX * 2.2 * side,
        gatePos.y + 2.1,
        gatePos.z + rightZ * 2.2 * side,
      );
      pillar.castShadow = true;
      this._addMesh(pillar);
    }

    const bannerGeo = this._trackGeo(new THREE.BoxGeometry(4.8, 1.1, 0.35));
    const banner = new THREE.Mesh(bannerGeo, checkerMat);
    banner.position.set(gatePos.x, gatePos.y + 3.8, gatePos.z);
    banner.rotation.y = gatePos.yaw;
    banner.castShadow = true;
    this._addMesh(banner);

    this.finishGate = {
      pos: { x: gatePos.x, y: gatePos.y, z: gatePos.z },
      yaw: gatePos.yaw,
      radius: 2.8,
      triggered: false,
    };

    // Bonus Runway (32 units long with x2, x3, x5 multiplier zones + bowling pins)
    const runwayLen = 32;
    this.straight({
      length: runwayLen,
      width: 5.4,
      rails: true,
      pins: [{ at: 9, rows: 3 }, { at: 19, rows: 4 }],
    });

    const multipliers = [
      { dist: 7, mult: 2, color: 0x38bdf8 },
      { dist: 16, mult: 3, color: 0xa855f7 },
      { dist: 25, mult: 5, color: 0xfacc15 },
    ];

    for (const m of multipliers) {
      const mx = gatePos.x + fwdX * m.dist;
      const mz = gatePos.z + fwdZ * m.dist;
      const padGeo = this._trackGeo(new THREE.BoxGeometry(5.0, 0.08, 6.2));
      const padMat = this._trackMat(
        new THREE.MeshStandardMaterial({
          color: m.color,
          emissive: m.color,
          emissiveIntensity: 0.35,
          roughness: 0.3,
        }),
      );
      const padMesh = new THREE.Mesh(padGeo, padMat);
      padMesh.position.set(mx, gatePos.y + 0.05, mz);
      padMesh.rotation.y = gatePos.yaw;
      this._addMesh(padMesh);

      this.multiplierPads.push({
        pos: { x: mx, y: gatePos.y, z: mz },
        mult: m.mult,
        radius: 3.3,
      });
    }

    // End wall bumper so ball stops cleanly at runway end
    const endMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 }));
    this._placeStaticBox({
      cx: this.cursor.x,
      cy: this.cursor.y + 0.8,
      cz: this.cursor.z,
      w: 5.8,
      h: 1.6,
      d: 0.8,
      yaw: this.cursor.yaw,
      material: endMat,
      castShadow: true,
    });

    this.runwayEndZ = { x: this.cursor.x, z: this.cursor.z };
    return this;
  }

  _spawnCoinPattern(start, length, yaw, cfg) {
    const count = cfg.count ?? 5;
    const offset = cfg.offset ?? 0;
    const startAt = cfg.from ?? 2;
    const endAt = cfg.to ?? length - 2;
    const { fwdX, fwdZ, rightX, rightZ } = this._basis(yaw);

    for (let i = 0; i < count; i += 1) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const dist = startAt + (endAt - startAt) * t;
      this._spawnCoin(
        start.x + fwdX * dist + rightX * offset,
        start.y + 0.75,
        start.z + fwdZ * dist + rightZ * offset,
      );
    }
  }

  _spawnCoin(x, y, z, value = 1) {
    const geo = this._trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 18));
    const mat = this._trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffd23f,
        emissive: 0xb45309,
        emissiveIntensity: 0.35,
        metalness: 0.75,
        roughness: 0.2,
      }),
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.z = Math.PI / 2;
    mesh.castShadow = true;
    this._addMesh(mesh);

    this.coins.push({
      mesh,
      pos: { x, y, z },
      value,
      collected: false,
      phase: Math.random() * Math.PI * 2,
    });
  }

  _spawnBoostPad(start, at, offset, yaw, speed = 26, pitch = 0) {
    const { fwdX, fwdZ, rightX, rightZ } = this._basis(yaw);
    const px = start.x + fwdX * at + rightX * offset;
    const py = start.y + 0.06;
    const pz = start.z + fwdZ * at + rightZ * offset;

    const baseTex = getBoostPadTexture();
    let map = null;
    if (baseTex) {
      map = baseTex.clone();
      map.needsUpdate = true;
    }
    const geo = this._trackGeo(new THREE.BoxGeometry(2.1, 0.08, 3.4));
    const mat = this._trackMat(
      new THREE.MeshStandardMaterial({
        map,
        emissive: 0x10b981,
        emissiveIntensity: 0.4,
        roughness: 0.25,
      }),
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(px, py, pz);
    mesh.rotation.set(pitch, yaw, 0, 'YXZ');
    this._addMesh(mesh);

    this.boostPads.push({
      pos: { x: px, y: py, z: pz },
      dirX: fwdX,
      dirZ: fwdZ,
      speed,
      radius: 1.75,
      texture: map,
      cooldown: 0,
    });
  }

  _spawnCrate(x, y, z, reward = 3) {
    const size = 1.05;
    const geo = this._trackGeo(new THREE.BoxGeometry(size, size, size));
    const mat = this._trackMat(
      new THREE.MeshStandardMaterial({
        map: getTrackWoodTexture(),
        color: 0xb45309,
        roughness: 0.7,
      }),
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y + size / 2 + 0.02, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this._addMesh(mesh);

    const body = new CANNON.Body({
      mass: 0.9,
      material: this.physics.propMaterial,
      shape: new CANNON.Box(new CANNON.Vec3(size / 2, size / 2, size / 2)),
      position: new CANNON.Vec3(x, y + size / 2 + 0.02, z),
    });
    this.physics.addBody(body);

    this.crates.push({ mesh, body, destroyed: false, reward });
  }

  _spawnPinCluster(cx, y, cz, yaw, rows = 3) {
    const { fwdX, fwdZ, rightX, rightZ } = this._basis(yaw);
    const geo = this._trackGeo(new THREE.CylinderGeometry(0.14, 0.22, 1.05, 12));
    const mat = this._trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 }),
    );

    for (let r = 0; r < rows; r += 1) {
      const count = r + 1;
      for (let c = 0; c < count; c += 1) {
        const lateral = (c - (count - 1) / 2) * 0.65;
        const depth = r * 0.65;
        const px = cx + fwdX * depth + rightX * lateral;
        const pz = cz + fwdZ * depth + rightZ * lateral;
        const py = y + 0.54;

        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(px, py, pz);
        mesh.castShadow = true;
        this._addMesh(mesh);

        const body = new CANNON.Body({
          mass: 0.35,
          material: this.physics.propMaterial,
          shape: new CANNON.Cylinder(0.14, 0.22, 1.05, 8),
          position: new CANNON.Vec3(px, py, pz),
        });
        this.physics.addBody(body);

        this.pins.push({ mesh, body, knocked: false });
      }
    }
  }

  _spawnBumper(x, y, z, radius = 0.75) {
    const geo = this._trackGeo(new THREE.CylinderGeometry(radius, radius * 1.1, 1.1, 20));
    const mat = this._trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xec4899,
        emissive: 0x9d174d,
        emissiveIntensity: 0.55,
        roughness: 0.2,
      }),
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y + 0.55, z);
    mesh.castShadow = true;
    this._addMesh(mesh);

    const body = new CANNON.Body({
      mass: 0,
      material: this.physics.bumperMaterial,
      shape: new CANNON.Cylinder(radius, radius * 1.1, 1.1, 14),
      position: new CANNON.Vec3(x, y + 0.55, z),
    });
    this.physics.addBody(body);

    this.bumpers.push({ mesh, body, pos: { x, y: y + 0.55, z }, radius });
  }

  _spawnPendulum(x, y, z, yaw, cfg = {}) {
    const armLen = cfg.armLength ?? 4.6;
    const pivotY = y + armLen + 0.85;
    const speed = cfg.speed ?? 2.2;
    const maxAngle = cfg.maxAngle ?? 0.95;
    const phase = cfg.phase ?? 0;

    // Visual crossbar support
    const supportGeo = this._trackGeo(new THREE.BoxGeometry(0.35, 0.35, 0.35));
    const supportMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x475569 }));
    const pivotMesh = new THREE.Mesh(supportGeo, supportMat);
    pivotMesh.position.set(x, pivotY, z);
    this._addMesh(pivotMesh);

    const pivotGroup = new THREE.Group();
    pivotGroup.position.set(x, pivotY, z);
    pivotGroup.rotation.y = yaw;

    const rodGeo = this._trackGeo(new THREE.CylinderGeometry(0.1, 0.1, armLen, 10));
    const rodMesh = new THREE.Mesh(rodGeo, supportMat);
    rodMesh.position.set(0, -armLen / 2, 0);
    pivotGroup.add(rodMesh);

    const headGeo = this._trackGeo(new THREE.CylinderGeometry(0.55, 0.55, 1.5, 14));
    const headMat = this._trackMat(
      new THREE.MeshStandardMaterial({ map: getHazardTexture(), color: 0xfef08a, roughness: 0.4 }),
    );
    const headMesh = new THREE.Mesh(headGeo, headMat);
    headMesh.rotation.z = Math.PI / 2;
    headMesh.position.set(0, -armLen, 0);
    headMesh.castShadow = true;
    pivotGroup.add(headMesh);
    this._addMesh(pivotGroup);

    const body = new CANNON.Body({
      mass: 0,
      type: CANNON.Body.KINEMATIC,
      material: this.physics.bumperMaterial,
      shape: new CANNON.Sphere(0.75),
      position: new CANNON.Vec3(x, y + 0.85, z),
    });
    this.physics.addBody(body);

    this.pendulums.push({
      pivotGroup,
      body,
      pivot: { x, y: pivotY, z },
      armLen,
      yaw,
      speed,
      maxAngle,
      phase,
    });
  }

  _spawnSweeper(x, y, z, width = 4.2, speed = 2.0, phase = 0) {
    const geo = this._trackGeo(new THREE.BoxGeometry(width, 0.55, 0.55));
    const mat = this._trackMat(
      new THREE.MeshStandardMaterial({
        map: getHazardTexture(),
        color: 0xf97316,
        roughness: 0.35,
      }),
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y + 0.52, z);
    mesh.castShadow = true;
    this._addMesh(mesh);

    const body = new CANNON.Body({
      mass: 0,
      type: CANNON.Body.KINEMATIC,
      material: this.physics.bumperMaterial,
      shape: new CANNON.Box(new CANNON.Vec3(width / 2, 0.28, 0.28)),
      position: new CANNON.Vec3(x, y + 0.52, z),
    });
    this.physics.addBody(body);

    this.sweepers.push({ mesh, body, speed, phase });
  }

  _spawnPiston(x, y, z, yaw, trackWidth, cfg = {}) {
    const width = cfg.width ?? trackWidth * 0.45;
    const amplitude = cfg.amplitude ?? trackWidth * 0.32;
    const speed = cfg.speed ?? 2.4;
    const phase = cfg.phase ?? 0;

    const { rightX, rightZ } = this._basis(yaw);
    const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0));

    const geo = this._trackGeo(new THREE.BoxGeometry(width, 1.1, 0.85));
    const mat = this._trackMat(
      new THREE.MeshStandardMaterial({
        map: getHazardTexture(),
        color: 0xef4444,
        roughness: 0.35,
      }),
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y + 0.55, z);
    mesh.quaternion.copy(quat);
    mesh.castShadow = true;
    this._addMesh(mesh);

    const body = new CANNON.Body({
      mass: 0,
      type: CANNON.Body.KINEMATIC,
      material: this.physics.bumperMaterial,
      shape: new CANNON.Box(new CANNON.Vec3(width / 2, 0.55, 0.42)),
      position: new CANNON.Vec3(x, y + 0.55, z),
      quaternion: new CANNON.Quaternion(quat.x, quat.y, quat.z, quat.w),
    });
    this.physics.addBody(body);

    this.pistons.push({
      mesh,
      body,
      origin: { x, y: y + 0.55, z },
      dir: { x: rightX, z: rightZ },
      amplitude,
      speed,
      phase,
    });
  }

  /**
   * Builds scenic floating clouds/islands around the course for spatial depth.
   */
  addDecor() {
    const cloudMat = this._trackMat(
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true }),
    );
    const islandMat = this._trackMat(
      new THREE.MeshStandardMaterial({ color: this.theme.accentColor, roughness: 0.7, flatShading: true }),
    );
    const step = Math.max(1, Math.floor(this.waypoints.length / 8));
    for (let i = 0; i < this.waypoints.length; i += step) {
      const wp = this.waypoints[i];
      for (const side of [-1, 1]) {
        const dist = 16 + ((i * 7) % 14);
        const geo = this._trackGeo(new THREE.DodecahedronGeometry(2.2 + (i % 3) * 0.9, 0));
        const mesh = new THREE.Mesh(geo, i % 2 === 0 ? cloudMat : islandMat);
        mesh.position.set(
          wp.x + Math.cos(wp.yaw) * dist * side,
          wp.y + ((i % 3) - 1) * 4.5 - 3,
          wp.z - Math.sin(wp.yaw) * dist * side,
        );
        mesh.scale.set(1.8, 0.7, 1.3);
        this._addMesh(mesh);
      }
    }
    return this;
  }

  dispose() {
    for (const m of this.meshes) {
      this.scene.remove(m);
    }
    for (const g of this.geometries) g.dispose();
    for (const mat of this.materials) {
      mat.map?.dispose?.();
      mat.dispose();
    }
    this.meshes = [];
    this.geometries = [];
    this.materials = [];
  }
}
