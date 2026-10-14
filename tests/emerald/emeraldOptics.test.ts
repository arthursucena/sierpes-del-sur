import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { getEmeraldFacetPlanes } from '../../src/components/emerald/emeraldOptics';

const bytes = readFileSync(new URL('../../public/models/la-esmeralda.glb', import.meta.url));
const gltf = await new GLTFLoader().parseAsync(
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  '',
);
let body: THREE.Mesh | undefined;
gltf.scene.traverse((object) => {
  if (
    object instanceof THREE.Mesh &&
    !Array.isArray(object.material) &&
    object.material.name.includes('Esmeralda')
  )
    body = object;
});

describe('approved GLB optical volume', () => {
  it('recovers twenty large facets with the same inradius, excluding bevels', () => {
    expect(body).toBeDefined();
    const planes = getEmeraldFacetPlanes(body!.geometry);
    expect(planes).toHaveLength(20);
    planes.forEach((plane) => {
      expect(new THREE.Vector3(plane.x, plane.y, plane.z).length()).toBeCloseTo(1, 5);
      expect(plane.w).toBeCloseTo(1.589309, 5);
    });
    expect(
      new Set(
        planes.map((plane) =>
          plane
            .toArray()
            .map((value) => value.toFixed(3))
            .join(','),
        ),
      ).size,
    ).toBe(20);
  });

  it('bounds every original vertex and pairs each facet with its opposite', () => {
    const planes = getEmeraldFacetPlanes(body!.geometry);
    const positions = body!.geometry.getAttribute('position');
    const point = new THREE.Vector3();
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i);
      planes.forEach((plane) =>
        expect(plane.x * point.x + plane.y * point.y + plane.z * point.z).toBeLessThanOrEqual(
          plane.w + 1e-5,
        ),
      );
    }
    planes.forEach((plane) =>
      expect(
        planes.some(
          (opposite) =>
            Math.abs(plane.x + opposite.x) +
              Math.abs(plane.y + opposite.y) +
              Math.abs(plane.z + opposite.z) <
            1e-5,
        ),
      ).toBe(true),
    );
  });
});
