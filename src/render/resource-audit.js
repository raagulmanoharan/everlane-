/** On-demand diagnostics. No traversal or strings are added to the driving loop. */
export function inspectRenderResources(scene) {
  const materials = new Map(), geometries = new Map(), textures = new Map(), arrays = new Set(), nodes = new Set();
  let sourceBufferBytes = 0;
  let objects = 0, instances = 0;
  const trackTexture = (value, source) => {
    if (!value?.isTexture) return;
    const entry = textures.get(value.uuid) || {id: value.uuid, name: value.name, type: value.type,
      format: value.format, colorSpace: value.colorSpace, channel: value.channel,
      size: [value.image?.width ?? null, value.image?.height ?? null, value.image?.depth ?? 1],
      mipmaps: value.generateMipmaps, sources: []};
    if (!entry.sources.includes(source)) entry.sources.push(source);
    textures.set(value.uuid, entry);
  };
  const trackNode = (node, source) => {
    if (!node?.isNode || nodes.has(node)) return;
    nodes.add(node);
    trackTexture(node.value, source);
    for (const child of node.getChildren()) trackNode(child, source);
  };
  const attributeInfo = a => {
    const array = a.data?.array || a.array;
    if (array && !arrays.has(array.buffer)) { arrays.add(array.buffer); sourceBufferBytes += array.buffer.byteLength; }
    return {components:a.itemSize, count:a.count, normalized:a.normalized,
      array:array?.constructor.name, bytes:array?.byteLength||0,
      interleaved:!!a.isInterleavedBufferAttribute, stride:a.data?.stride||a.itemSize};
  };
  scene.traverse(object => {
    objects++;
    if (object.isInstancedMesh || object.isBatchedMesh) instances += object.count ?? object.instanceCount ?? 0;
    if (object.geometry && !geometries.has(object.geometry.uuid)) {
      const g = object.geometry;
      geometries.set(g.uuid, {id: g.uuid, name: g.name, index: g.index?.count || 0,
        indexBuffer:g.index?attributeInfo(g.index):null,
        attributes: Object.fromEntries(Object.entries(g.attributes).map(([name, a]) => [name, attributeInfo(a)]))});
    }
    for (const m of Array.isArray(object.material) ? object.material : object.material ? [object.material] : []) {
      let entry = materials.get(m.uuid);
      if (!entry) {
        entry = {id: m.uuid, name: m.name, family: m.userData?.surfaceFamily || null,
          type: m.type, nodeMaterial: !!m.isNodeMaterial, side: m.side, alphaTest: m.alphaTest,
          alphaToCoverage: m.alphaToCoverage, transparent: m.transparent,
          depthWrite: m.depthWrite, depthTest: m.depthTest, users: [], maps: []};
        materials.set(m.uuid, entry);
        for (const [key, value] of Object.entries(m)) if (value?.isTexture) {
          trackTexture(value, m.uuid + ':' + key); entry.maps.push({key, id: value.uuid});
        }
        for (const [key, value] of Object.entries(m.uniforms || {})) trackTexture(value.value, m.uuid + ':uniform:' + key);
        for (const [key, value] of Object.entries(m)) if (value?.isNode) trackNode(value, m.uuid + ':node:' + key);
      }
      if (entry.users.length < 8) entry.users.push({name: object.name, type: object.type, castShadow: object.castShadow, receiveShadow: object.receiveShadow});
    }
  });
  trackTexture(scene.environment, 'scene.environment'); trackTexture(scene.background, 'scene.background');
  return {scope: 'resident scene including explicit node textures; deferred builder-only graph resources and GPU padding excluded. Not total device memory.', objects, instances,
    sourceBufferBytes,sourceBuffers:arrays.size,nodeCount:nodes.size,
    geometries: [...geometries.values()], materials: [...materials.values()], textures: [...textures.values()]};
}
