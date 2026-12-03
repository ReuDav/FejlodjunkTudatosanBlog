// Renders the model on a worker thread, so a phone's main thread stays free
// (Lighthouse's TBT counts only main-thread long tasks).
import { createModelScene, type ModelInit, type ModelReport, type ModelScene, type ModelSettings } from './scene';

type Scope = {
	onmessage: ((event: MessageEvent<ModelInit | ModelSettings>) => void) | null;
	postMessage: (message: ModelReport) => void;
};

const scope = self as unknown as Scope;

let scene: ModelScene | undefined;

scope.onmessage = (event) => {
	const message = event.data;

	if (message.type === 'init') {
		scene = createModelScene({
			canvas: message.canvas,
			src: message.src,
			dpr: message.dpr,
			onReady: () => scope.postMessage({ type: 'ready' }),
			onError: () => scope.postMessage({ type: 'unavailable' })
		});
		scene.resize(message.width, message.height);
		scene.setAnimated(message.animate);
		return;
	}

	if (!scene) return;

	if (message.type === 'size') scene.resize(message.width, message.height);
	else if (message.type === 'press') scene.setPressed(message.pressed);
	else scene.setAnimated(message.animate);
};
