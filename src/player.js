/** Lightweight first-person controller. Terrain is sampled in world coordinates. */
export class Player {
  constructor(camera, domElement, world) {
    this.camera = camera;
    this.domElement = domElement;
    this.world = world;
    this.position = camera.position;
    this.eyeHeight = 1.7;
    this.velocityY = 0;
    this.grounded = false;
    this.keys = new Set();
    this.jumpRequested = false;
    this.initialized = false;
    this.camera.rotation.order = 'YXZ';
    this.onKeyDown = (event) => {
      if (document.pointerLockElement !== this.domElement) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
      if (event.code === 'Space' && !event.repeat) this.jumpRequested = true;
      this.keys.add(event.code);
    };
    this.onKeyUp = (event) => this.keys.delete(event.code);
    this.onBlur = () => { this.keys.clear(); this.jumpRequested = false; };
    this.onLockChange = () => { if (document.pointerLockElement !== this.domElement) this.onBlur(); };
    this.onMouseMove = (event) => {
      if (document.pointerLockElement !== this.domElement) return;
      this.camera.rotation.y -= event.movementX * 0.002;
      this.camera.rotation.x = Math.max(-Math.PI / 2 + 0.01, Math.min(Math.PI / 2 - 0.01, this.camera.rotation.x - event.movementY * 0.002));
    };
    this.onClick = () => {
      if (document.pointerLockElement !== this.domElement) {
        const request = this.domElement.requestPointerLock?.();
        if (request?.catch) request.catch(() => {});
      }
    };
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('pointerlockchange', this.onLockChange);
    document.addEventListener('mousemove', this.onMouseMove);
    this.domElement.addEventListener('click', this.onClick);
  }

  update(dt) {
    dt = Math.max(0, Math.min(dt || 0, 0.05));
    const groundAt = (x, z) => {
      const h = this.world.heightAt(x, z);
      return Number.isFinite(h) ? h : 0;
    };
    let ground = groundAt(this.position.x, this.position.z);
    if (!this.initialized) {
      this.position.y = Math.max(this.position.y, ground + this.eyeHeight);
      this.initialized = true;
    }
    const locked = document.pointerLockElement === this.domElement;
    let forward = locked ? Number(this.keys.has('KeyW') || this.keys.has('ArrowUp')) - Number(this.keys.has('KeyS') || this.keys.has('ArrowDown')) : 0;
    let right = locked ? Number(this.keys.has('KeyD') || this.keys.has('ArrowRight')) - Number(this.keys.has('KeyA') || this.keys.has('ArrowLeft')) : 0;
    const length = Math.hypot(forward, right);
    if (length > 0) { forward /= length; right /= length; }
    const seaLevel = Number.isFinite(this.world.seaLevel) ? this.world.seaLevel : 0;
    const swimming = this.position.y - this.eyeHeight < seaLevel - 0.3 && ground < seaLevel - 0.3;
    const speed = swimming ? 2.5 : (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 8 : 4.5);
    const yaw = this.camera.rotation.y;
    const dx = (right * Math.cos(yaw) - forward * Math.sin(yaw)) * speed * dt;
    const dz = (-right * Math.sin(yaw) - forward * Math.cos(yaw)) * speed * dt;
    const nextGround = groundAt(this.position.x + dx, this.position.z + dz);
    // Block steep uphill steps, while allowing the player to walk off a ledge.
    const maxRise = Math.max(0.35, Math.hypot(dx, dz) * 1.0);
    if (nextGround - ground <= maxRise || swimming) {
      this.position.x += dx;
      this.position.z += dz;
      ground = nextGround;
    }
    if (swimming) {
      const targetY = Math.max(ground + this.eyeHeight, seaLevel + 0.7);
      this.velocityY += (targetY - this.position.y) * 5 * dt;
      this.velocityY *= Math.exp(-3 * dt);
      if (this.jumpRequested) this.velocityY = Math.max(this.velocityY, 2);
    } else {
      if (this.jumpRequested && this.grounded) { this.velocityY = 5.8; this.grounded = false; }
      this.velocityY -= 18 * dt;
    }
    this.jumpRequested = false;
    this.position.y += this.velocityY * dt;
    const floor = ground + this.eyeHeight;
    if (this.position.y <= floor) { this.position.y = floor; this.velocityY = 0; this.grounded = true; }
    else this.grounded = false;
  }

  dispose() {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('pointerlockchange', this.onLockChange);
    document.removeEventListener('mousemove', this.onMouseMove);
    this.domElement.removeEventListener('click', this.onClick);
    if (document.pointerLockElement === this.domElement) document.exitPointerLock();
  }
}
