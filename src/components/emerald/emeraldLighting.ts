import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';

/** A restrained studio rig aligned with the approved Blender viewing axis. */
export function createEmeraldLighting(): THREE.Group {
  RectAreaLightUniformsLib.init();
  const rig = new THREE.Group();
  rig.name = 'La Esmeralda | studio lighting';
  const front = new THREE.Vector3(-1, 1, -1).normalize();
  const right = new THREE.Vector3(-1, 0, 1).normalize();
  const up = new THREE.Vector3().crossVectors(front, right).normalize();

  const light = (
    color: number,
    intensity: number,
    forward: number,
    horizontal: number,
    vertical: number,
  ) => {
    const source = new THREE.DirectionalLight(color, intensity);
    source.position
      .copy(front)
      .multiplyScalar(forward)
      .addScaledVector(right, horizontal)
      .addScaledVector(up, vertical);
    rig.add(source, source.target);
    return source;
  };

  rig.add(new THREE.AmbientLight(0xe0f6e9, 0.12));
  // Warm key, quiet cool fill and an emerald rim separate the facets.
  light(0xffeed5, 1.4, 6, -5, 7).name = 'Emerald key';
  light(0xd2e8ee, 0.6, 5, 6, 1);
  light(0x92d6b5, 1.8, -4, 3, 5);
  // Finite softboxes create spatial highlights on flat facets, even with an orthographic camera.
  const softbox = (
    name: string,
    color: number,
    intensity: number,
    width: number,
    height: number,
    forward: number,
    horizontal: number,
    vertical: number,
  ) => {
    const source = new THREE.RectAreaLight(color, intensity, width, height);
    source.name = name;
    source.position
      .copy(front)
      .multiplyScalar(forward)
      .addScaledVector(right, horizontal)
      .addScaledVector(up, vertical);
    source.up.copy(up);
    source.lookAt(0, 0, 0);
    rig.add(source);
  };
  softbox('Emerald | vertical reflection', 0xe8fff4, 9, 0.55, 5, 4, -1.1, 0.6);
  softbox('Emerald | lower reflection', 0xc3e9da, 4.5, 5, 0.35, 3.5, 0, -2.1);
  softbox('Emerald | gold fill', 0xffe4b2, 1.7, 5, 5, 6, 3.5, 0.5);
  return rig;
}

/** Absorption is calibrated to the body's world-space diameter. */
export function createEmeraldBodyMaterial(diameter: number): THREE.MeshPhysicalMaterial {
  const thickness = Math.max(diameter * 0.85, 0.01);
  return new THREE.MeshPhysicalMaterial({
    color: 0x087e55,
    metalness: 0,
    roughness: 0.075,
    transmission: 0.68,
    thickness,
    ior: 1.58,
    attenuationColor: new THREE.Color(0x076a40),
    attenuationDistance: thickness * 1.2,
    clearcoat: 0.38,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.65,
    side: THREE.FrontSide,
  });
}

export function createEmeraldGoldMaterial(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: 0xf1cc78,
    metalness: 0.84,
    roughness: 0.23,
    envMapIntensity: 2.3,
    // Render inscriptions after the transmission capture to avoid ghosted rear numerals.
    transparent: true,
    opacity: 1,
    side: THREE.DoubleSide,
  });
}

/** Reflection cards give the polished stone defined highlights without a white floor. */
export function createEmeraldEnvironment(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const studio = new THREE.Scene();
  studio.background = new THREE.Color(0x263c30);
  const cards: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = [];
  const card = (
    width: number,
    height: number,
    position: [number, number, number],
    color: number,
    intensity: number,
  ) => {
    const material = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
    material.color.multiplyScalar(intensity);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
    panel.position.set(...position);
    panel.lookAt(0, 0, 0);
    studio.add(panel);
    cards.push(panel);
  };
  card(10, 10, [-6, 6, -6], 0xfff3df, 0.85);
  card(3, 8, [-8, 8, -4], 0xe3fff1, 2.2);
  card(4, 10, [-8, 7, -3], 0xffeedc, 3);
  card(2, 8, [2, 4, -10], 0xd4e8e4, 2);
  card(6, 3, [-2, -6, -8], 0xc3ceca, 1.2);
  card(3, 8, [6, 4, 7], 0xa2d8c3, 2);
  const generator = new THREE.PMREMGenerator(renderer);
  try {
    return generator.fromScene(studio, 0.015);
  } finally {
    cards.forEach((panel) => {
      panel.geometry.dispose();
      panel.material.dispose();
    });
    generator.dispose();
  }
}
