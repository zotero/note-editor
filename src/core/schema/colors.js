
export const TEXT_COLORS = [
	['red', '#ff2020'],
	['orange', '#ff7700'],
	['yellow', '#ffcb00'],
	['green', '#4eb31c'],
	['purple', '#7953e3'],
	['magenta', '#eb52f7'],
	['blue', '#05a2ef'],
	['gray', '#7e8386'],
];

export const HIGHLIGHT_COLORS = [
	['red', '#ff666680'],
	['orange', '#f1983780'],
	['yellow', '#ffd40080'],
	['green', '#5fb23680'],
	['purple', '#a28ae580'],
	['magenta', '#e56eee80'],
	['blue', '#2ea8e580'],
	['gray', '#aaaaaa80'],
];

// Browsers hand colors over in different forms (`rgb(255, 102, 102)`,
// `rgba(255, 102, 102, 0.502)`, `#F66`, `#ff666680`). Convert them to
// lowercase `#rrggbb` or `#rrggbbaa`, so the same color always compares equal.
// Values that can't be parsed are returned lowercased and otherwise unchanged
export function normalizeColor(value) {
	if (typeof value !== 'string') {
		return value;
	}
	let color = value.trim().toLowerCase();
	let toHex = n => Math.round(n).toString(16).padStart(2, '0');
	let hex;
	let match = color.match(/^#([0-9a-f]{3,4})$/);
	if (match) {
		hex = '#' + match[1].split('').map(c => c + c).join('');
	}
	else if (/^#[0-9a-f]{6}([0-9a-f]{2})?$/.test(color)) {
		hex = color;
	}
	else if ((match = color.match(/^rgba?\(([^)]*)\)$/))) {
		let parts = match[1].trim().split(/\s*[\s,/]\s*/);
		if (parts.length !== 3 && parts.length !== 4) {
			return color;
		}
		let rgb = parts.slice(0, 3).map(Number);
		if (rgb.some(x => !Number.isInteger(x) || x < 0 || x > 255)) {
			return color;
		}
		hex = '#' + rgb.map(toHex).join('');
		if (parts.length === 4) {
			let alpha = parts[3].endsWith('%') ? parseFloat(parts[3]) / 100 : Number(parts[3]);
			if (!(alpha >= 0 && alpha <= 1)) {
				return color;
			}
			hex += toHex(alpha * 255);
		}
	}
	else {
		return color;
	}
	// Fully opaque alpha adds nothing
	if (hex.length === 9 && hex.endsWith('ff')) {
		hex = hex.slice(0, 7);
	}
	return hex;
}
