/**
 * Normalizes touch/mouse hold+drag gestures and keyboard input into a forward-only
 * control vector `{ forward: [0..1], strafe: [-1..1], brake: [0..1] }`.
 */
export class InputController {
  /**
   * @param {HTMLElement|null} [targetElement]
   * @param {{ onFirstInput?: () => void, onQuickRestart?: () => void, onPauseToggle?: () => void }} [callbacks]
   */
  constructor(targetElement = null, callbacks = {}) {
    this.target = targetElement;
    this.callbacks = callbacks;

    this.keys = new Set();
    this.pointerActive = false;
    this.pointerId = null;
    this.anchorX = 0;
    this.anchorY = 0;
    this.dragX = 0;
    this.dragY = 0;
    this.hasMoved = false;

    this._onPointerDown = this._onPointerDown.bind(this);
    this._onPointerMove = this._onPointerMove.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);
    this._onBlur = this.clearPointer.bind(this);
    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);

    if (this.target) {
      this.target.addEventListener('pointerdown', this._onPointerDown);
      window.addEventListener('pointermove', this._onPointerMove);
      window.addEventListener('pointerup', this._onPointerUp);
      window.addEventListener('pointercancel', this._onPointerUp);
      window.addEventListener('blur', this._onBlur);
      this.target.addEventListener('contextmenu', this._onBlur);
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this._onKeyDown);
      window.addEventListener('keyup', this._onKeyUp);
    }
  }

  _notifyMoved() {
    if (!this.hasMoved) {
      this.hasMoved = true;
      this.callbacks.onFirstInput?.();
    }
  }

  resetHint() {
    this.hasMoved = false;
  }

  clearPointer() {
    this.pointerActive = false;
    this.pointerId = null;
    this.dragX = 0;
    this.dragY = 0;
  }

  _onPointerDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (this.pointerActive) return;
    this.pointerActive = true;
    this.pointerId = e.pointerId;
    this.anchorX = e.clientX;
    this.anchorY = e.clientY;
    this.dragX = 0;
    this.dragY = 0;
    this._notifyMoved();
  }

  _onPointerMove(e) {
    if (!this.pointerActive || e.pointerId !== this.pointerId) return;

    const dx = e.clientX - this.anchorX;
    const dy = e.clientY - this.anchorY;

    // Virtual steering sensitivity in pixels
    const maxRadius = 65;
    this.dragX = Math.max(-1, Math.min(1, dx / maxRadius));
    this.dragY = Math.max(-1, Math.min(1, -dy / maxRadius));

    // Gently re-center horizontal anchor so continuous steering stays responsive
    if (Math.abs(dx) > maxRadius * 1.35) {
      this.anchorX += dx - Math.sign(dx) * maxRadius * 1.35;
    }
  }

  _onPointerUp(e) {
    if (!this.pointerActive || e.pointerId !== this.pointerId) return;
    this.clearPointer();
  }

  _onKeyDown(e) {
    const code = e.code;
    if (code === 'KeyR') {
      this.callbacks.onQuickRestart?.();
      return;
    }
    if (code === 'Escape') {
      this.callbacks.onPauseToggle?.();
      return;
    }
    if (['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      this.keys.add(code);
      this._notifyMoved();
    }
  }

  _onKeyUp(e) {
    this.keys.delete(e.code);
  }

  /**
   * Programmatic key state helper (useful for automated tests).
   * @param {string} code
   * @param {boolean} pressed
   */
  setKey(code, pressed) {
    if (pressed) {
      this.keys.add(code);
    } else {
      this.keys.delete(code);
    }
  }

  /**
   * Programmatic pointer hold helper (useful for automated tests).
   * @param {boolean} active
   * @param {number} [dragX=0]
   * @param {number} [dragY=0]
   */
  setPointerHold(active, dragX = 0, dragY = 0) {
    this.pointerActive = Boolean(active);
    this.dragX = Math.max(-1, Math.min(1, dragX));
    this.dragY = Math.max(-1, Math.min(1, dragY));
  }

  /**
   * Computes forward-only normalized `{ forward, strafe, brake }` vector.
   * Clicking & holding rolls forward at steady cruise input; backward input brakes.
   * @returns {{ forward: number, strafe: number, brake: number }}
   */
  getAxis() {
    let keyForward = 0;
    let keyStrafe = 0;
    let keyBrake = 0;

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) keyForward = 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) keyBrake = 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) keyStrafe += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) keyStrafe -= 1;

    const pointerBraking = this.pointerActive && this.dragY < -0.4;
    const pointerForward = this.pointerActive && !pointerBraking ? 1 : 0;

    const forward = keyBrake > 0 || pointerBraking ? 0 : Math.min(1, Math.max(0, keyForward + pointerForward));
    const brake = Math.min(1, Math.max(keyBrake, pointerBraking ? 1 : 0));
    const strafe = Math.max(-1, Math.min(1, keyStrafe + this.dragX));

    return { forward, strafe, brake };
  }

  dispose() {
    if (this.target) {
      this.target.removeEventListener('pointerdown', this._onPointerDown);
      window.removeEventListener('pointermove', this._onPointerMove);
      window.removeEventListener('pointerup', this._onPointerUp);
      window.removeEventListener('pointercancel', this._onPointerUp);
      window.removeEventListener('blur', this._onBlur);
      this.target.removeEventListener('contextmenu', this._onBlur);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this._onKeyDown);
      window.removeEventListener('keyup', this._onKeyUp);
    }
  }
}
