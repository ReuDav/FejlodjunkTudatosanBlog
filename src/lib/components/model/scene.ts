import {
	AmbientLight,
	DirectionalLight,
	Group,
	Mesh,
	MeshStandardMaterial,
	PerspectiveCamera,
	Scene,
	WebGLRenderer
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const IDLE_SPEED = 0.16; // rad/s while nothing is pressed
const HOVER_SPEED = 1.1; // rad/s while a pointer or finger is down

export type ModelInit = {
	type: 'init';
	canvas: OffscreenCanvas;
	src: string;
	dpr: number;
	width: number;
	height: number;
	animate: boolean;
};

export type ModelSettings =
	| { type: 'size'; width: number; height: number }
	| { type: 'press'; pressed: boolean }
	| { type: 'animate'; animate: boolean };

export type ModelReport = { type: 'ready' } | { type: 'unavailable' };

export interface ModelScene {
	resize(width: number, height: number): void;
	setPressed(pressed: boolean): void;
	setAnimated(animated: boolean): void;
	dispose(): void;
}

// A worker has no requestAnimationFrame; a plain timer keeps the same loop.
const schedule = (callback: (now: number) => void): number => {
	if (typeof requestAnimationFrame === 'function') return requestAnimationFrame(callback);
	// Node's timer type shows up through @types/node; the browser returns a number.
	return setTimeout(() => callback(performance.now()), 16) as unknown as number;
};

const unschedule = (handle: number) => {
	if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(handle);
	else clearTimeout(handle);
};

/** Builds the renderer, camera and model; shared by the worker and the page. */
export function createModelScene(options: {
	canvas: HTMLCanvasElement | OffscreenCanvas;
	src: string;
	dpr: number;
	onReady?: () => void;
	onError?: () => void;
}): ModelScene {
	const renderer = new WebGLRenderer({ canvas: options.canvas, alpha: true, antialias: true });
	renderer.setPixelRatio(options.dpr);

	const scene = new Scene();
	const camera = new PerspectiveCamera(38, 1, 0.1, 30);
	camera.position.set(1.9, 1.7, 2.1);
	camera.lookAt(0, 0, 0);

	const group = new Group();
	scene.add(group);

	scene.add(new AmbientLight(0xfff3e6, 1.2));
	const key = new DirectionalLight(0xfffaf2, 2);
	key.position.set(3, 4.5, 2.5);
	const rim = new DirectionalLight(0xf0e2d6, 0.8);
	rim.position.set(-3.5, -1.5, -2.5);
	scene.add(key, rim);

	const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

	let pressed = false;
	let animated = false;
	let speed = 0;
	let frame = 0;
	let last = 0;
	let disposed = false;

	const render = (now: number) => {
		const step = Math.min((now - last) / 1000, 0.1);
		last = now;

		const target = pressed ? HOVER_SPEED : IDLE_SPEED;
		speed += (target - speed) * Math.min(1, step * 6);
		group.rotation.y += speed * step;
		renderer.render(scene, camera);

		frame = schedule(render);
	};

	const start = () => {
		if (frame || disposed || !animated) return;
		last = performance.now();
		frame = schedule(render);
	};

	const stop = () => {
		if (!frame) return;
		unschedule(frame);
		frame = 0;
	};

	const resize = (width: number, height: number) => {
		const nextWidth = Math.max(1, width);
		const nextHeight = Math.max(1, height);
		renderer.setSize(nextWidth, nextHeight, false);
		camera.aspect = nextWidth / nextHeight;
		camera.updateProjectionMatrix();
		renderer.render(scene, camera);
	};

	new GLTFLoader().load(
		options.src,
		(gltf) => {
			if (disposed) return;

			gltf.scene.traverse((child) => {
				if (!(child instanceof Mesh)) return;

				// Normalise whatever file is dropped in, so any export fits.
				const geometry = child.geometry;
				geometry.center();
				geometry.computeBoundingSphere();
				const radius = geometry.boundingSphere?.radius || 1;
				geometry.scale(1 / radius, 1 / radius, 1 / radius);

				const materials = Array.isArray(child.material) ? child.material : [child.material];
				for (const material of materials) {
					if (!(material instanceof MeshStandardMaterial)) continue;

					const textures = [
						material.map,
						material.normalMap,
						material.roughnessMap,
						material.metalnessMap,
						material.aoMap
					];
					for (const texture of textures) {
						if (texture) texture.anisotropy = maxAnisotropy;
					}
				}
			});

			group.add(gltf.scene);
			renderer.render(scene, camera);
			options.onReady?.();
			start();
		},
		undefined,
		() => options.onError?.()
	);

	return {
		resize,
		setPressed: (next) => {
			pressed = next;
		},
		setAnimated: (next) => {
			if (animated === next) return;
			animated = next;
			if (next) start();
			else stop();
		},
		dispose: () => {
			disposed = true;
			stop();
			group.traverse((child) => {
				if (!(child instanceof Mesh)) return;

				child.geometry.dispose();
				const materials = Array.isArray(child.material) ? child.material : [child.material];
				for (const material of materials) {
					if (material instanceof MeshStandardMaterial) {
						const textures = [
							material.map,
							material.normalMap,
							material.roughnessMap,
							material.metalnessMap,
							material.aoMap
						];
						for (const texture of textures) texture?.dispose();
					}
					material.dispose();
				}
			});
			renderer.dispose();
		}
	};
}
