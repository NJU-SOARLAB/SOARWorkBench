#!/usr/bin/env node
// Slim a SOAR Workbench `build/assembly.glb` for the web showcase.
//
// A workbench GLB carries, per geometry, the full-resolution solid, baked feature
// edges and up to two simplified levels. The showcase viewer needs one solid level
// and the edges, so this keeps the requested level, drops the rest, compacts the
// vertex buffers that the dropped levels no longer reference and re-compresses with
// EXT_meshopt_compression. Node names and `extras` (part id, assembly path, material)
// are preserved: the viewer reads them for the part label.
//
// `--only` keeps just the listed assembly paths (comma separated), for showing one
// sub-assembly of a large robot.
//
//   npm install --no-save @gltf-transform/cli@4
//   node showcase/tools/optimize_glb.mjs in.glb out.glb [--level 0|1|2] [--no-edges] [--only path,path]
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { prune, dedup, compactPrimitive, meshopt } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const args = process.argv.slice(2);
const flag = name => { const i = args.indexOf(name); return i < 0 ? null : args.splice(i, 2)[1]; };
const levelArg = flag('--level');
const level = levelArg === null ? 1 : Number(levelArg);
const only = (flag('--only') || '').split(',').filter(Boolean);
const noEdgesAt = args.indexOf('--no-edges');
const keepEdges = noEdgesAt < 0;
if (!keepEdges) args.splice(noEdgesAt, 1);
const [input, output] = args;
if (!input || !output || ![0, 1, 2].includes(level)) {
  console.error('usage: optimize_glb.mjs <in.glb> <out.glb> [--level 0|1|2] [--no-edges] [--only path,path]');
  process.exit(2);
}

await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
const io = new NodeIO()
  .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(input);

if (only.length) {
  const inside = path => only.some(o => path === o || path.startsWith(o + '/'));
  const around = path => only.some(o => o.startsWith(path + '/'));
  for (const node of doc.getRoot().listNodes()) {
    const extras = node.getExtras() || {};
    const path = extras.node_type === 'part' ? extras.part_id : extras.assembly_path;
    if (typeof path !== 'string' || path === '' || inside(path) || around(path)) continue;
    node.dispose();
  }
}

// `prune` keeps anything that carries extras, so meshes orphaned by `--only` go here.
const placed = new Set(doc.getRoot().listNodes().map(n => n.getMesh()).filter(Boolean));
for (const mesh of doc.getRoot().listMeshes()) {
  if (placed.has(mesh)) continue;
  for (const p of mesh.listPrimitives()) p.dispose();
  mesh.dispose();
}

let triangles = 0;
for (const mesh of doc.getRoot().listMeshes()) {
  const prims = mesh.listPrimitives();
  const role = p => (p.getExtras() || {}).role || (p.getMode() === 1 ? 'edges' : 'solid');
  const solids = prims.filter(p => role(p) === 'solid');
  const lods = prims.filter(p => role(p) === 'lod').sort((a, b) => a.getExtras().level - b.getExtras().level);
  // Requested level, or the closest coarser-or-equal level this geometry actually has.
  const ladder = [...solids.slice(0, 1), ...lods];
  const keep = ladder[Math.min(level, ladder.length - 1)];
  for (const p of prims) {
    const r = role(p);
    if (p === keep) {
      p.setExtras({ role: 'solid' });
      const count = (p.getIndices() ? p.getIndices().getCount() : p.getAttribute('POSITION').getCount()) / 3;
      triangles += count * mesh.listParents().filter(parent => parent.propertyType === 'Node').length;
    } else if (r === 'edges' && keepEdges) {
      p.setExtras({ role: 'edges' });
    } else {
      mesh.removePrimitive(p);
      p.dispose();
    }
  }
}

await doc.transform(prune({ keepAttributes: true, keepLeaves: true, keepExtras: true }));
for (const mesh of doc.getRoot().listMeshes()) {
  for (const p of mesh.listPrimitives()) if (p.getIndices()) compactPrimitive(p);
}
await doc.transform(
  dedup(),
  prune({ keepAttributes: true, keepLeaves: true, keepExtras: true }),
  meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
);
await io.write(output, doc);
const { statSync } = await import('node:fs');
console.log(JSON.stringify({
  output, level, edges: keepEdges, triangles: Math.round(triangles),
  parts: doc.getRoot().listNodes().filter(n => n.getMesh()).length, bytes: statSync(output).size,
}));
