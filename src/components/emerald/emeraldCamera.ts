import * as THREE from 'three';

/**
 * Frames the entire D20 translation path without modifying animation state.
 * Rotation cannot increase the distance of a mesh vertex from its pivot,
 * so a conservative radius around the controller safely encloses every pose.
 */
export function createEmeraldCameraFraming(
  camera: THREE.OrthographicCamera,
  controller: THREE.Object3D,
  clip: THREE.AnimationClip,
): (aspect: number) => void {
  controller.updateWorldMatrix(true, true);
  const pivot = controller.getWorldPosition(new THREE.Vector3());
  const bounds = new THREE.Box3().setFromObject(controller, true);
  if (bounds.isEmpty()) throw new Error('D20 geometry is empty');

  const corner = new THREE.Vector3();
  let radius = 0;
  for (let x = 0; x < 2; x++) {
    for (let y = 0; y < 2; y++) {
      for (let z = 0; z < 2; z++) {
        corner.set(
          x ? bounds.max.x : bounds.min.x,
          y ? bounds.max.y : bounds.min.y,
          z ? bounds.max.z : bounds.min.z,
        );
        radius = Math.max(radius, corner.distanceTo(pivot));
      }
    }
  }

  const positionTrack = clip.tracks.find((track) => track.name === `${controller.name}.position`);
  // glTF translation tracks are linearly interpolated. Every segment's
  // projected extrema occur at its keyframes, so no mixer sampling is needed.
  const path: THREE.Vector3[] = [];
  if (positionTrack && positionTrack.getValueSize() === 3) {
    for (let i = 0; i < positionTrack.times.length; i++) {
      const point = new THREE.Vector3().fromArray(positionTrack.values, i * 3);
      if (controller.parent) controller.parent.localToWorld(point);
      path.push(point);
    }
  } else {
    path.push(controller.getWorldPosition(new THREE.Vector3()));
  }

  const pathBounds = new THREE.Box3().setFromPoints(path);
  const target = pathBounds.getCenter(new THREE.Vector3());
  const direction = new THREE.Vector3(-1, 1, -1).normalize();
  camera.position.copy(target).addScaledVector(direction, 50);
  camera.lookAt(target);
  camera.updateMatrixWorld();

  const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
  const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
  const relative = new THREE.Vector3();
  let extentX = radius;
  let extentY = radius;
  for (const point of path) {
    relative.subVectors(point, target);
    extentX = Math.max(extentX, Math.abs(relative.dot(right)) + radius);
    extentY = Math.max(extentY, Math.abs(relative.dot(up)) + radius);
  }

  return (aspect: number) => {
    const safeAspect = Math.max(aspect, 0.1);
    // Reserve 38% of the viewport for cinematic breathing room.
    const halfHeight = Math.max(extentY, extentX / safeAspect, 0.1) / 0.62;
    camera.left = -halfHeight * safeAspect;
    camera.right = halfHeight * safeAspect;
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.updateProjectionMatrix();
  };
}
