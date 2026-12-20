// Geometry in range is an opportunity. Only a draw in the car's main view
// can turn it into a witnessed change. Three's query returns asynchronously.
// Wait for several primary draws and stop querying as soon as we have a result.
// No extra scene pass, render target or synchronous pixel read.
export function createPresentation(camera) {
  let subject, kind, original, previousQuery;
  let drawn = false, visible = false, samples = 0, elapsed = 0, shown = 0;
  let retry = 0;

  function after(renderer, scene, view, geometry, material, group) {
    original.call(this, renderer, scene, view, geometry, material, group);
    // Ignore shadow, mirror, depth override and offscreen cameras.
    if (view !== camera || material !== this.material || scene.overrideMaterial ||
        !this.visible || !material.visible || drawn) return;
    drawn = true;
    visible = renderer.isOccluded?.(this) === false;
  }

  function detach() {
    if (subject) {
      subject.onAfterRender = original;
      subject.occlusionTest = previousQuery;
    }
    subject = kind = original = null;
    drawn = visible = false;
    samples = elapsed = shown = 0;
  }

  function interrupt() {
    detach();
    retry = 0;
  }

  function observe(mesh, name, dt, witness) {
    if (!camera || !witness || !mesh?.visible || !name) {
      if (subject) detach();
      retry = Math.max(0, retry - dt);
      return;
    }
    if (retry > 0) { retry -= dt; return; }
    if (subject !== mesh || name !== kind) {
      detach();
      kind = name;
      subject = mesh;
      previousQuery = mesh.occlusionTest;
      original = mesh.onAfterRender;
      mesh.onAfterRender = after;
      mesh.occlusionTest = true;
      return;
    }
    elapsed += dt;
    if (drawn && visible) {
      if (++samples > 2) shown += Math.min(dt, .08);
    } else {
      samples = shown = 0;
    }
    drawn = visible = false;
    if (shown >= .12) {
      detach();
      witness(name);
    } else if (elapsed >= .8) {
      // A stationary camera can stay behind a wall for minutes.
      detach();
      retry = 1.5;
    }
  }
  return {observe, interrupt};
}
