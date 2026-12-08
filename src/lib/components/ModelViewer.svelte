<script lang="ts">
	import { onMount } from 'svelte';
	import type { ModelReport, ModelScene, ModelSettings } from './model/scene';

	interface Props {
		/** A glTF/GLB file under static/. Swap in any export you like. */
		src?: string;
	}

	// "Snake Plant" by Grab3D — https://grab3d.com/models/nature/snake-plant/
	// Released under CC0 1.0: free for any use, no attribution required.
	let { src = '/models/snake-plant.glb' }: Props = $props();

	let host: HTMLDivElement;

	onMount(() => {
		if (!host) return;

		const element = host;
		const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
		const wide = window.matchMedia('(min-width: 64rem)');
		// A phone screen packs three pixels per CSS pixel; 1.5 keeps the model
		// crisp without tripling the painted pixels.
		const dpr = Math.min(window.devicePixelRatio, wide.matches ? 2 : 1.5);

		let disposed = false;
		let booted = false;
		let pressed = false;
		let onScreen = false;
		let worker: Worker | undefined;
		let scene: ModelScene | undefined;

		// The plant carries no information, so it stays out of the accessibility
		// tree: the wrapper is hidden and the canvas repeats that, so a later
		// markup change cannot leave an empty, unlabelled canvas behind.
		const createCanvas = () => {
			const created = document.createElement('canvas');
			created.className = 'block h-full w-full';
			created.setAttribute('aria-hidden', 'true');
			created.setAttribute('role', 'presentation');
			return created;
		};

		let canvas = createCanvas();
		element.append(canvas);

		const width = () => Math.max(1, element.clientWidth);
		const height = () => Math.max(1, element.clientHeight);
		const animate = () => onScreen && !document.hidden && !reducedMotion.matches;
		const ready = () => (element.dataset.state = 'ready');
		const unavailable = () => (element.dataset.state = 'unavailable');

		const applyAnimate = () => {
			if (scene) scene.setAnimated(animate());
			else worker?.postMessage({ type: 'animate', animate: animate() } satisfies ModelSettings);
		};

		const setPressed = (next: boolean) => {
			if (pressed === next) return;
			pressed = next;
			if (scene) scene.setPressed(next);
			else worker?.postMessage({ type: 'press', pressed: next } satisfies ModelSettings);
		};

		const activate = () => setPressed(true);
		const deactivate = () => setPressed(false);

		element.addEventListener('pointerenter', activate);
		element.addEventListener('pointerdown', activate);
		element.addEventListener('pointerleave', deactivate);
		element.addEventListener('pointerup', deactivate);
		element.addEventListener('pointercancel', deactivate);
		document.addEventListener('visibilitychange', applyAnimate);
		reducedMotion.addEventListener('change', applyAnimate);

		const observer = new ResizeObserver(() => {
			if (scene) scene.resize(width(), height());
			else worker?.postMessage({ type: 'size', width: width(), height: height() } satisfies ModelSettings);
		});
		observer.observe(element);

		// Off-screen or in a hidden tab nothing moves, so no frames are drawn.
		const visibility = new IntersectionObserver(
			([entry]) => {
				onScreen = entry.isIntersecting;
				applyAnimate();
			},
			{ threshold: 0.05 }
		);
		visibility.observe(element);

		const startMain = async () => {
			try {
				const { createModelScene } = await import('./model/scene');
				if (disposed) return;

				scene = createModelScene({ canvas, src, dpr, onReady: ready, onError: unavailable });
				scene.resize(width(), height());
				scene.setPressed(pressed);
				scene.setAnimated(animate());
			} catch {
				unavailable();
			}
		};

		// The worker draws into an OffscreenCanvas, which keeps the main thread
		// free; when a browser cannot do that, the page renders it itself.
		const startWorker = () => {
			let offscreen: OffscreenCanvas;

			try {
				offscreen = canvas.transferControlToOffscreen();
			} catch {
				void startMain();
				return;
			}

			try {
				const instance = new Worker(new URL('./model/model.worker.ts', import.meta.url), { type: 'module' });
				worker = instance;

				instance.onmessage = (event: MessageEvent<ModelReport>) => {
					if (event.data.type === 'ready') {
						ready();
						return;
					}

					// The worker has no usable WebGL: draw on the page instead.
					instance.terminate();
					worker = undefined;
					canvas.remove();
					canvas = createCanvas();
					element.append(canvas);
					void startMain();
				};

				instance.postMessage(
					{ type: 'init', canvas: offscreen, src, dpr, width: width(), height: height(), animate: animate() },
					[offscreen]
				);
			} catch {
				unavailable();
			}
		};

		const supportsWorkerCanvas = () => {
			try {
				return (
					typeof Worker !== 'undefined' &&
					typeof OffscreenCanvas !== 'undefined' &&
					!!new OffscreenCanvas(1, 1).getContext('webgl2')
				);
			} catch {
				return false;
			}
		};

		// Neither the model nor three.js loads until the canvas comes near the
		// viewport, so a post page never pays for them.
		const boot = () => {
			if (booted || disposed) return;
			booted = true;
			if (supportsWorkerCanvas()) startWorker();
			else void startMain();
		};

		const scheduleIdle = (callback: () => void) => {
			if (typeof requestIdleCallback === 'function') {
				requestIdleCallback(callback, { timeout: 2000 });
			} else {
				setTimeout(callback, 200);
			}
		};

		// The plant is decoration and the hero heading is the LCP element, so the
		// model bundle (~600 kB of three.js in the worker) should not compete with
		// the first render. It waits for `load` and an idle slot instead. Cold-cache
		// runs put the chunk after the LCP paint either way (about 7 ms later with
		// this gate), so the deferral buys a quiet main thread, not an earlier LCP.
		let idleTimer: ReturnType<typeof setTimeout> | undefined;

		const whenIdle = (callback: () => void) => {
			if (document.readyState === 'complete') {
				scheduleIdle(callback);
				return;
			}

			// One resource that never finishes keeps `load` from firing, and the
			// plant would stay empty forever. The timer boots it anyway.
			const run = () => {
				clearTimeout(idleTimer);
				scheduleIdle(callback);
			};

			idleTimer = setTimeout(run, 3000);
			window.addEventListener('load', run, { once: true });
		};

		const proximity = new IntersectionObserver(
			([entry]) => {
				if (entry.isIntersecting) {
					proximity.disconnect();
					whenIdle(boot);
				}
			},
			{ rootMargin: '120px' }
		);
		proximity.observe(element);

		return () => {
			disposed = true;
			clearTimeout(idleTimer);
			proximity.disconnect();
			visibility.disconnect();
			observer.disconnect();
			document.removeEventListener('visibilitychange', applyAnimate);
			reducedMotion.removeEventListener('change', applyAnimate);
			element.removeEventListener('pointerenter', activate);
			element.removeEventListener('pointerdown', activate);
			element.removeEventListener('pointerleave', deactivate);
			element.removeEventListener('pointerup', deactivate);
			element.removeEventListener('pointercancel', deactivate);
			worker?.terminate();
			scene?.dispose();
			canvas.remove();
		};
	});
</script>

<!-- Decorative: a hover or a held finger speeds the spin up, and no
     information sits here. `touch-pan-y` keeps the page scrollable. -->
<div
	bind:this={host}
	class="h-full w-full touch-pan-y select-none"
	aria-hidden="true"
	data-state="loading"
></div>
