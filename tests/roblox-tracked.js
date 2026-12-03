// R1 ROBLOX (owner D6, the repo is public): FAIL if any file under assets/roblox/ is tracked by git, or if .gitignore stops ignoring it.
// Roblox meshes, textures, animations and models live only in the farm cache and the gitignored assets/roblox/.
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const git = (...a) => execFileSync('git', a, {encoding: 'utf8'});
const tracked = git('ls-files', '--', 'assets/roblox').split('\n').filter(Boolean);
assert.deepEqual(tracked, [], `Roblox files are tracked (D6): ${tracked.slice(0, 5).join(', ')}`);
assert.equal(git('check-ignore', 'assets/roblox/cache/1.bin').trim(), 'assets/roblox/cache/1.bin', 'assets/roblox/ must be gitignored (D6)');
// no Roblox file kinds smuggled in elsewhere: .rbxm / .rbxmx / .mesh files anywhere in the tree
const kinds = git('ls-files').split('\n').filter(f => /\.(rbxm|rbxmx|rbxl|mesh)$/i.test(f));
assert.deepEqual(kinds, [], `Roblox model / mesh files are tracked (D6): ${kinds.slice(0, 5).join(', ')}`);
console.log('PASS no Roblox files tracked (D6)');
