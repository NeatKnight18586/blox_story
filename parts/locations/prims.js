// parts/locations/prims.js — GREEK-5 shared primitive builder for the agora + house kits: world-planar UVs baked per mesh (a `tile`-stud texture repeat), every mesh casts + receives shadow.
// makePrims(T, group, {tile}) -> {box, cyl, sph, prism, add}; coordinates are WORLD (centre-based boxes, base-based cylinders). A mat may be a MeshStandardMaterial or any material.
export function makePrims(T, group, {tile = 7} = {}) {
  const E = new T.Euler(), M = new T.Matrix4(), Q = new T.Quaternion();
  const planar = geo => { const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); const u = ay >= ax && ay >= az ? [p.getX(i), p.getZ(i)] : ax >= az ? [p.getZ(i), p.getY(i)] : [p.getX(i), p.getY(i)]; uv[i * 2] = u[0] / tile; uv[i * 2 + 1] = u[1] / tile; }
    geo.setAttribute('uv', new T.BufferAttribute(uv, 2)); return geo; };
  const finish = (geo, mat, o = {}) => { geo = geo.index ? geo.toNonIndexed() : geo; if (!geo.attributes.normal) geo.computeVertexNormals(); if (o.tiled !== false) planar(geo);
    const m = new T.Mesh(geo, mat); m.castShadow = o.shadow !== false; m.receiveShadow = true; if (o.name) m.name = o.name; if (o.cls) m.userData.cls = o.cls; (o.to ?? group).add(m); return m; };
  const xf = (geo, x, y, z, {rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1} = {}) => { E.set(rx, ry, rz, 'YXZ'); Q.setFromEuler(E); M.compose(new T.Vector3(x, y, z), Q, new T.Vector3(sx, sy, sz)); return geo.applyMatrix4(M); };
  return {
    box: (cx, cy, cz, w, h, d, mat, o = {}) => finish(xf(new T.BoxGeometry(w, h, d), cx, cy, cz, o), mat, o),
    cyl: (x, y0, z, r, h, mat, o = {}) => finish(xf(new T.CylinderGeometry(o.rt ?? r, r, h, o.seg ?? 14), x, y0 + h / 2, z, o), mat, o),
    sph: (x, y, z, r, mat, o = {}) => finish(xf(new T.SphereGeometry(r, o.seg ?? 16, o.seg ?? 12), x, y, z, o), mat, o),
    // a triangular prism (pediment / roof): base w wide, h tall, d deep (extruded along z), base at y0, centred on x, z0..z0+d
    prism: (x, y0, z0, w, h, d, mat, o = {}) => { const s = new T.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath(); return finish(xf(new T.ExtrudeGeometry(s, {depth: d, bevelEnabled: false}), x, y0, z0, o), mat, o); },
    add: finish, group,
  };
}
