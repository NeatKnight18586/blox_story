// engine/fixtures/fleet/fleet.js — SHIP-1b FLEET KIT lookdev (farm job `fleet`; code = glue, shots.json = data). The 3 owner-picked Roblox ships UNTOUCHED
// (geometry + colours + maps exactly as digested from the farm cache, D6) at one uniform scale each (scripts/v2/fleet-prep.js → items/<id>.ship.json),
// on the parts/shipkit.js side-by-side spiral, floating on parts/ocean.js (floatPose + a varied bob), full model only for the ships nearest the camera
// (LOD = the same merged geometry, vertex-clustered), ADDED objects only (lanterns, rope lines, washing lines, net hammocks, flags, R6 placeholders).
// window.__fleet = {shots, stats, render(i, w, h) → ms, png(i, w, h), flight: {fps, frames, png(n, w, h)}, float(t), ready}
import {mountFleet} from './world.js';

window.__fleet = await mountFleet();
