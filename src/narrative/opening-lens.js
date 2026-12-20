import {CubicInterpolant, Euler, MathUtils, Quaternion, Vector3} from 'three';

// One continuous dolly, in metres in the uploaded sedan's coordinate frame.
// The glass planes are oblique. Pass below and left of the mirror, stay out
// of the driver's head cull radius, then slip between the two headrests.
// Time    x       y      z     pitch   yaw   roll   vertical angle (degrees)
const marks = [
  [ 0,   -1.13,  4.52, -19.20, -12.1, -4.8, -.65,  39],
  [ 4,    -.67,  2.49,  -7.86,  -8.3, -3.4, -.39,  41],
  [ 7,    -.34,  1.63,  -3.34,  -5.6, -1.6, -.16,  44],
  [ 9.5,  -.246, 1.36,  -1.73,  -4.8,  -.6,  .03,  47],
  [12.1,  -.19,  1.215, -1.065, -5.8,  -.1,  .10,  48],
  [14.3,  -.153, 1.178,  -.732, -6.7, -1.0,  .08,  49],
  [15.4,  -.13,  1.165,  -.554, -8.3, -2.7,  .01,  51],
  [17,    -.084, 1.160,  -.236,-11.2, -5.1, -.22,  56],
  [18.9,  -.044, 1.176,   .152,-10.3, -5.6, -.32,  59],
  [20.5,  -.012, 1.191,   .46,  -6.2, -3.1, -.14,  55],
  [23,     .013, 1.195,   .94,  -3.4,  -.6,  .03,  50],
  [25,     .022, 1.195,  1.36,  -1.9,   .6,  .14,  46],
  [26.5,   .023, 1.222,  1.86,  -1.7,   .6,  .10,  45],
  [28,     .012, 1.387,  2.93,  -3.6,   .2,  .04,  48],
  [30,     0,    1.856,  5.27,  -5.4,    0,    0,  54],
  [31.9,   0,    2.08,   6.60,  -4.5,    0,    0,  58]
];
const {DEG2RAD, smootherstep, lerp, clamp} = MathUtils;

export function createOpeningLens() {
  // Mirror the penultimate mark in time to land at zero velocity. The
  // virtual neighbour supplies a tangent only, never a frame of movement.
  const last = marks.at(-1), previous = marks.at(-2);
  const track = new CubicInterpolant(
    [...marks.map(m => m[0]), 2 * last[0] - previous[0]],
    [...marks.flatMap(m => m.slice(1)), ...previous.slice(1)], 7
  );
  const eye = new Vector3(), boom = new Vector3(), rotation = new Quaternion(), angles = new Euler(0, 0, 0, 'YXZ');
  return (camera, car, t, replay) => {
    // The ordinary camera has already resolved the real slope, look direction
    // and boom collisions. End exactly on it, even after an in-world replay.
    const [x, y, z, pitch, yaw, roll, fov] = track.evaluate(t);
    const settle = smootherstep(t, 26.5, last[0]);
    if (settle === 1) return;
    // A replay can be parked facing a wall. Start over the bonnet in that
    // case and smoothly rejoin the same track before crossing the screen.
    const close = replay ? 1 - smootherstep(z, -3.5, -.95) : 0;
    const back = replay && z < -.95 ? -.95 + 1.35 * Math.tanh((z + .95) / 1.35) : z;
    eye.set(lerp(x, -.18, close), lerp(y, 1.38, close), back);
    eye.applyQuaternion(car.quaternion).add(car.position);
    rotation.setFromEuler(angles.set(pitch * DEG2RAD, yaw * DEG2RAD, roll * DEG2RAD));
    rotation.premultiply(car.quaternion);
    // Past the rear glass, travel along the collision-tested boom. A short
    // boom must never cause the lens to sail through its destination and back.
    if (z > 1.86) {
      const along = clamp((z - 1.86) / (6.60 - 1.86), 0, 1);
      boom.set(.023, 1.222, 1.86).applyQuaternion(car.quaternion).add(car.position);
      boom.lerp(camera.position, along);
      eye.lerp(boom, smootherstep(z, 1.86, 2.25));
    }
    camera.position.copy(eye);
    camera.quaternion.slerp(rotation, 1 - settle);
    const near = lerp(.18, .024, smootherstep(t, 4, 9));
    camera.near = lerp(near, camera.near, settle);
    camera.fov = lerp(fov * clamp(1.45 / camera.aspect, 1, 1.19), camera.fov, settle);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
  };
}
