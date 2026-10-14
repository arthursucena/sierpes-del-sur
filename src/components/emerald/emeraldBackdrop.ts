import * as THREE from 'three';

/** The approved radial background, rendered behind the stone for physical refraction. */
export function createEmeraldBackdrop(camera: THREE.OrthographicCamera) {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      centerColor: { value: new THREE.Color(0x10251f) },
      middleColor: { value: new THREE.Color(0x070e10) },
      edgeColor: { value: new THREE.Color(0x030608) },
    },
    vertexShader: `
      varying vec2 backdropUv;
      void main() {
        backdropUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 backdropUv;
      uniform vec3 centerColor;
      uniform vec3 middleColor;
      uniform vec3 edgeColor;
      void main() {
        float radius = length((backdropUv - vec2(0.5, 0.57)) / vec2(0.707107, 0.806102));
        vec3 color = radius < 0.55
          ? mix(centerColor, middleColor, clamp(radius / 0.55, 0.0, 1.0))
          : mix(middleColor, edgeColor, clamp((radius - 0.55) / 0.45, 0.0, 1.0));
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }
    `,
    depthWrite: false,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  mesh.name = 'La Esmeralda | refractive backdrop';
  mesh.position.z = -100;
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;
  camera.add(mesh);
  return () => mesh.scale.set(camera.right - camera.left, camera.top - camera.bottom, 1);
}
