import * as THREE from 'three';

/** The twenty large facet planes bound the optical volume; tiny bevels stay in the geometry. */
export function getEmeraldFacetPlanes(geometry: THREE.BufferGeometry): THREE.Vector4[] {
  const positions = geometry.getAttribute('position');
  const index = geometry.index;
  const planes = new Map<string, { plane: THREE.Vector4; area: number }>();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const edge = new THREE.Vector3();
  for (let i = 0; i < (index?.count ?? positions.count); i += 3) {
    a.fromBufferAttribute(positions, index ? index.getX(i) : i);
    b.fromBufferAttribute(positions, index ? index.getX(i + 1) : i + 1);
    c.fromBufferAttribute(positions, index ? index.getX(i + 2) : i + 2);
    normal.subVectors(b, a).cross(edge.subVectors(c, a));
    const area = normal.length() / 2;
    if (area < 1e-8) continue;
    normal.normalize();
    const plane = new THREE.Vector4(normal.x, normal.y, normal.z, normal.dot(a));
    const key = plane
      .toArray()
      .map((value) => value.toFixed(4))
      .join(',');
    const entry = planes.get(key);
    if (entry) entry.area += area;
    else planes.set(key, { plane, area });
  }
  return [...planes.values()]
    .sort((a, b) => b.area - a.area)
    .slice(0, 20)
    .map(({ plane }) => plane);
}

/** Replace constant slab thickness with the distance to the next facet along the refracted ray. */
export function configureEmeraldVolume(
  body: THREE.Mesh,
  material: THREE.MeshPhysicalMaterial,
): void {
  const planes = getEmeraldFacetPlanes(body.geometry);
  if (planes.length !== 20) return;
  const inverseWorld = { value: new THREE.Matrix4() };
  const viewDirection = { value: new THREE.Vector3() };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.emeraldPlanes = { value: planes };
    shader.uniforms.emeraldInverseWorld = inverseWorld;
    shader.uniforms.emeraldViewDirection = viewDirection;
    shader.fragmentShader =
      `
      uniform vec4 emeraldPlanes[20];
      uniform mat4 emeraldInverseWorld;
      uniform vec3 emeraldViewDirection;
    ` + shader.fragmentShader;
    const transmission = THREE.ShaderChunk.transmission_fragment
      .replace('vec3 v = normalize( cameraPosition - pos );', 'vec3 v = emeraldViewDirection;')
      .replace(
        'vec4 transmitted = getIBLVolumeRefraction(',
        `
        vec3 volumePoint = (emeraldInverseWorld * vec4(pos, 1.0)).xyz;
        vec3 volumeRay = normalize(mat3(emeraldInverseWorld) * refract(-v, n, 1.0 / material.ior));
        float exitDistance = 1e4;
        for (int facet = 0; facet < 20; facet++) {
          vec4 plane = emeraldPlanes[facet];
          float denominator = dot(plane.xyz, volumeRay);
          if (denominator > 1e-5) {
            float distanceToFacet = (plane.w - dot(plane.xyz, volumePoint)) / denominator;
            exitDistance = min(exitDistance, max(distanceToFacet, 0.0));
          }
        }
        material.thickness = clamp(exitDistance, 0.001, thickness * 2.0);
        vec4 transmitted = getIBLVolumeRefraction(
      `,
      );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <transmission_fragment>',
      transmission,
    );
  };
  material.customProgramCacheKey = () => 'emerald-facet-volume-v1';
  body.onBeforeRender = (_renderer, _scene, camera) => {
    inverseWorld.value.copy(body.matrixWorld).invert();
    camera.getWorldDirection(viewDirection.value).negate();
  };
}
