/**
 * Pixel size from an image header, so the rendered `img` gets `width` and
 * `height` and the layout does not jump while the picture loads. Only the
 * bytes at the start of the file are needed; the whole image is never decoded.
 * SVG is not accepted by the upload, and AVIF stores the size deep in its
 * metadata, so that format comes back undefined and keeps no attributes.
 */
export type ImageSize = { width: number; height: number };

function png(bytes: Uint8Array): ImageSize | undefined {
	// 8-byte signature, then the IHDR chunk: width and height as big-endian u32.
	if (bytes.length < 24) return undefined;
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	return { width: view.getUint32(16), height: view.getUint32(20) };
}

function gif(bytes: Uint8Array): ImageSize | undefined {
	if (bytes.length < 10) return undefined;
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	return { width: view.getUint16(6, true), height: view.getUint16(8, true) };
}

/** Every JPEG segment starts with 0xFF and a marker; SOFn holds the size. */
function jpeg(bytes: Uint8Array): ImageSize | undefined {
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	const isFrame = (marker: number) =>
		marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;

	let offset = 2;

	while (offset + 9 < bytes.length) {
		if (bytes[offset] !== 0xff) {
			offset += 1;
			continue;
		}

		const marker = bytes[offset + 1];
		// Padding bytes and markers without a length field.
		if (marker === 0xff) {
			offset += 1;
			continue;
		}
		if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
			offset += 2;
			continue;
		}

		const length = view.getUint16(offset + 2);
		if (length < 2) return undefined;

		if (isFrame(marker)) {
			return { height: view.getUint16(offset + 5), width: view.getUint16(offset + 7) };
		}

		offset += 2 + length;
	}

	return undefined;
}

function webp(bytes: Uint8Array): ImageSize | undefined {
	if (bytes.length < 30) return undefined;
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	const chunk = String.fromCharCode(...bytes.subarray(12, 16));

	// Lossy: the size sits after the 3-byte frame tag and the 3-byte signature.
	if (chunk === 'VP8 ') {
		return { width: view.getUint16(26, true) & 0x3fff, height: view.getUint16(28, true) & 0x3fff };
	}

	// Lossless: 14 bits of width, then 14 bits of height, both one less.
	if (chunk === 'VP8L') {
		const bits = view.getUint32(21, true);
		return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
	}

	// Extended: a 24-bit canvas size, one less again.
	if (chunk === 'VP8X') {
		const width = bytes[24] | (bytes[25] << 8) | (bytes[26] << 16);
		const height = bytes[27] | (bytes[28] << 8) | (bytes[29] << 16);
		return { width: width + 1, height: height + 1 };
	}

	return undefined;
}

export function imageSize(bytes: Uint8Array): ImageSize | undefined {
	const head = (length: number) =>
		bytes.length >= length ? String.fromCharCode(...bytes.subarray(0, length)) : '';

	if (head(8) === '\x89PNG\r\n\x1a\n') return png(bytes);
	if (/^GIF8[79]a$/.test(head(6))) return gif(bytes);
	if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8) return jpeg(bytes);
	if (head(4) === 'RIFF' && head(12).slice(8) === 'WEBP') return webp(bytes);

	return undefined;
}
