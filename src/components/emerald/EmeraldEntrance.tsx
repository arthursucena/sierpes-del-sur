import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { configureEmeraldVolume } from './emeraldOptics';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import './EmeraldEntrance.css';
import { createEmeraldBackdrop } from './emeraldBackdrop';
import { createEmeraldCameraFraming } from './emeraldCamera';
import {
  createEmeraldBodyMaterial,
  createEmeraldEnvironment,
  createEmeraldGoldMaterial,
  createEmeraldLighting,
} from './emeraldLighting';

type EmeraldEntranceProps = {
  onComplete: () => void;
  modelUrl?: string;
};

/** Run this ONLY in response to a verified, fresh login. Never on auth rehydration. */
export function EmeraldEntrance({
  onComplete,
  modelUrl = '/models/la-esmeralda.glb',
}: EmeraldEntranceProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const completeRef = useRef(onComplete);
  const finishRef = useRef<() => void>(() => {});
  const [status, setStatus] = useState<
    'loading' | 'handoff' | 'playing' | 'holding' | 'exiting' | 'fallback'
  >('loading');
  useEffect(() => {
    completeRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const entranceStartedAt = performance.now();
    let disposed = false;
    let completed = false;
    let raf = 0;
    let revealElapsed: number | undefined;
    let renderer: THREE.WebGLRenderer | undefined;
    let mixer: THREE.AnimationMixer | undefined;
    let animationRoot: THREE.Object3D | undefined;
    let scene: THREE.Scene | undefined;
    let environmentTarget: THREE.WebGLRenderTarget | undefined;
    let timer: THREE.Timer | undefined;
    let resizeObserver: ResizeObserver | undefined;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const finish = () => {
      if (disposed || completed) return;
      completed = true;
      completeRef.current();
    };
    finishRef.current = finish;
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const reducedMotion = motionPreference.matches;
    if (reducedMotion) {
      finish();
      return () => {
        disposed = true;
      };
    }

    const handleMotionPreference = () => {
      if (motionPreference.matches) finish();
    };
    motionPreference.addEventListener('change', handleMotionPreference);

    // Cover model loading as well as playback so a stalled request cannot trap login.
    timeout = setTimeout(finish, 15000);

    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      // The background is smooth; half-resolution refraction keeps mobile GPU cost bounded.
      renderer.transmissionResolutionScale = 0.5;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.95;
      mount.appendChild(renderer.domElement);
      scene = new THREE.Scene();
      const camera = new THREE.OrthographicCamera(-5, 5, 5, -5, 0.1, 1000);
      scene.add(camera);
      const updateBackdrop = createEmeraldBackdrop(camera);
      const viewport = { aspect: 1 };
      let updateFraming: ((aspect: number) => void) | undefined;
      environmentTarget = createEmeraldEnvironment(renderer);
      scene.environment = environmentTarget.texture;
      const lighting = createEmeraldLighting();
      scene.add(lighting);
      const keyLight = lighting.getObjectByName('Emerald key') as THREE.DirectionalLight;
      const resize = () => {
        if (!renderer || !mount) return;
        const width = Math.max(1, mount.clientWidth);
        const height = Math.max(1, mount.clientHeight);
        viewport.aspect = width / height;
        updateFraming?.(viewport.aspect);
        updateBackdrop();
        renderer.setSize(width, height);
      };
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(mount);
      resize();
      timer = new THREE.Timer();
      timer.connect(document);
      const animate = () => {
        if (disposed || !renderer || !scene) return;
        raf = requestAnimationFrame(animate);
        timer?.update();
        const dt = Math.min(timer?.getDelta() ?? 0, 0.1);
        mixer?.update(dt);
        if (revealElapsed !== undefined) {
          revealElapsed += dt;
          const progress = Math.min(revealElapsed / 0.4, 1);
          keyLight.intensity = 1.4 + 0.12 * progress * progress * (3 - 2 * progress);
        }

        renderer.render(scene, camera);
      };
      const loader = new GLTFLoader();
      loader.load(
        modelUrl,
        (gltf) => {
          if (disposed || !scene) {
            gltf.scene.traverse((obj) => {
              if (obj instanceof THREE.Mesh) {
                obj.geometry.dispose();
                const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
                materials.forEach((material) => material.dispose());
              }
            });
            return;
          }
          // Identify the D20 by its exported mesh hierarchy, not by its name.
          // The controller contains the body followed by 20 numbered meshes.
          let controller: THREE.Object3D | undefined;

          gltf.scene.traverse((object) => {
            if (controller) return;

            const meshChildren = object.children.filter((child) => child instanceof THREE.Mesh);

            if (meshChildren.length === 21) {
              controller = object;
            }
          });

          const body = controller?.children.find(
            (child): child is THREE.Mesh => child instanceof THREE.Mesh,
          );

          if (body) {
            const originalMaterials = Array.isArray(body.material)
              ? body.material
              : [body.material];

            const size = new THREE.Box3().setFromObject(body, true).getSize(new THREE.Vector3());
            const crystal = createEmeraldBodyMaterial(Math.min(size.x, size.y, size.z));
            body.material = crystal;
            configureEmeraldVolume(body, crystal);

            originalMaterials.forEach((material) => material.dispose());
          } else {
            console.warn('Emerald body not found; preserving original materials.');
          }

          // All numbered meshes share one gold material; preserve their geometry and pose.
          if (controller) {
            const gold = createEmeraldGoldMaterial();
            const replaced = new Set<THREE.Material>();
            controller.children.forEach((child) => {
              if (!(child instanceof THREE.Mesh) || child === body) return;
              const materials = Array.isArray(child.material) ? child.material : [child.material];
              materials.forEach((material) => replaced.add(material));
              child.material = gold;
            });
            replaced.forEach((material) => material.dispose());
          }
          scene.add(gltf.scene);

          const clip = gltf.animations[0];
          if (!clip) {
            setStatus('fallback');
            finish();
            return;
          }
          updateFraming = createEmeraldCameraFraming(camera, controller ?? gltf.scene, clip);
          updateFraming(viewport.aspect);
          updateBackdrop();
          animationRoot = gltf.scene;
          mixer = new THREE.AnimationMixer(animationRoot);
          const action = mixer.clipAction(clip);
          action.setLoop(THREE.LoopOnce, 1);
          action.clampWhenFinished = true;
          mixer.addEventListener('finished', () => {
            if (!disposed && !completed) {
              revealElapsed = 0;
              setStatus('holding');
              if (timeout) clearTimeout(timeout);
              timeout = setTimeout(() => {
                if (disposed || completed) return;
                setStatus('exiting');
                timeout = setTimeout(finish, 550);
              }, 1200);
            }
          });
          const startPlayback = () => {
            if (disposed || completed) return;
            timer?.reset();
            action.play();
            setStatus('playing');
            // Bound playback independently from the emblem's opening beat.
            timeout = setTimeout(finish, Math.max(7000, (clip.duration + 3) * 1000));
          };
          // Give the official emblem a readable beat, then fully dissolve it before the D20 enters.
          if (timeout) clearTimeout(timeout);
          const emblemBeatRemaining = Math.max(0, 1500 - (performance.now() - entranceStartedAt));
          timeout = setTimeout(() => {
            if (disposed || completed) return;
            setStatus('handoff');
            timeout = setTimeout(startPlayback, 650);
          }, emblemBeatRemaining);
        },
        undefined,
        () => {
          if (!disposed) {
            setStatus('fallback');
            finish();
          }
        },
      );
      animate();
    } catch {
      finish();
    }

    return () => {
      disposed = true;
      if (timeout) clearTimeout(timeout);
      cancelAnimationFrame(raf);
      motionPreference.removeEventListener('change', handleMotionPreference);
      resizeObserver?.disconnect();
      timer?.dispose();
      mixer?.stopAllAction();
      const geometries = new Set<THREE.BufferGeometry>();
      const materials = new Set<THREE.Material>();
      scene?.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          geometries.add(obj.geometry);
          const meshMaterials = Array.isArray(obj.material) ? obj.material : [obj.material];
          meshMaterials.forEach((material) => materials.add(material));
        }
      });
      geometries.forEach((geometry) => geometry.dispose());
      materials.forEach((material) => material.dispose());
      if (animationRoot) mixer?.uncacheRoot(animationRoot);
      environmentTarget?.dispose();
      renderer?.dispose();
      if (renderer?.domElement.parentElement === mount) mount.removeChild(renderer.domElement);
    };
  }, [modelUrl]);

  return (
    <section
      className={`emerald-entrance${status === 'exiting' ? ' emerald-entrance--exiting' : ''}`}
      aria-label="La Esmeralda — acceso a la guarida"
      data-phase={status}
      aria-busy={status === 'loading'}
    >
      <div
        ref={mountRef}
        className={`emerald-entrance__canvas${status === 'playing' || status === 'holding' || status === 'exiting' ? ' emerald-entrance__canvas--visible' : ''}`}
        aria-hidden="true"
      />
      <div
        className={`emerald-entrance__emblem${status === 'handoff' || status === 'playing' || status === 'holding' || status === 'exiting' ? ' emerald-entrance__emblem--departing' : ''}`}
        aria-hidden="true"
      >
        <img src="/images/sierpes-dragon-transparent.png" alt="" />
      </div>
      <div className="emerald-entrance__caption">
        <h1>{status === 'loading' ? 'La Esmeralda' : 'El destino está en tus manos'}</h1>
        <span className="emerald-entrance__eyebrow">SIERPES DEL SUR</span>
      </div>
      <button type="button" className="emerald-entrance__skip" onClick={() => finishRef.current()}>
        Omitir animación
      </button>
    </section>
  );
}
