// stories/sea-rope/world.js — the open sea: the ocean kit (spec.ocean, parts/ocean.js) is the whole world (sea, sky, fog wall, underwater medium); this module adds nothing visible,
// so the episode builds no stage floor. groundY far below = the flight rail may dip under the surface (F10); spec.fleet / kraken / whirl / knots / props come from parts/seawire.js.
export const LOOK = () => ({fog: {color: '#8f9fb4', near: 20000, far: 40000, height: {amount: 0}}, envPreset: 'day', envIntensity: .3, cloudCover: 0, hemiGround: '#5a5a5a', sunColor: '#ffe2b8'});
export function build(scene, {look} = {}) {   // the engine look's own sky dome would hide the ocean's sky + fog wall: hidden here (opt-in world, this story only)
  if (look?.sky) look.sky.visible = false; if (look?.stars) look.stars.visible = false; scene.background = null;
  return {update() { if (look?.sky) look.sky.visible = false; }, groundY: () => -1000}; }
