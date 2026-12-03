# BlockRig readers (vendored)
Source: https://github.com/dimasma0305/blockrig (MIT, LICENSE in this folder), commit c44baf214dff5fab679ff35336efc7a334fdffb4.
BlockRig is not on the npm registry, so only the readers R1 needs are copied here, byte for byte from `src/`:
binary.js, mesh.js (.mesh v1–v7), rbxm.js (binary .rbxm, describeAccessory), rbxmx.js (XML models), csg.js (union meshes), brickcolor.js.
Do not edit these files; our glue lives in engine/roblox.js and scripts/v2/roblox-fetch.js.
