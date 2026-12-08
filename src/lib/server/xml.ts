const ESCAPES: Record<string, string> = {
	'&': '&amp;',
	'<': '&lt;',
	'>': '&gt;',
	'"': '&quot;',
	"'": '&apos;'
};

/** Escape a value for an XML text node or attribute. */
export function escapeXml(value: string): string {
	return value.replace(/[&<>"']/g, (char) => ESCAPES[char]);
}
