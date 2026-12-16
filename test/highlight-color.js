/* eslint-env mocha */

import { expect } from 'chai';
import { JSDOM } from 'jsdom';

import { schema, fromHTML } from '../src/core/schema/index.js';
import { buildClipboardSerializer } from '../src/core/schema/utils.js';
import { normalizeColor } from '../src/core/schema/colors.js';

describe('Highlight color', () => {
	let dom;
	let globals;

	beforeEach(() => {
		globals = { window: global.window, document: global.document };
		dom = new JSDOM('<!doctype html><body></body>');
		global.window = dom.window;
		global.document = dom.window.document;
	});

	afterEach(() => {
		dom.window.close();
		for (let [key, value] of Object.entries(globals)) {
			if (value === undefined) delete global[key];
			else global[key] = value;
		}
	});

	function colorOf(doc) {
		let colors = [];
		doc.descendants((node) => {
			let mark = node.marks.find(mark => mark.type === schema.marks.backgroundColor);
			if (mark) colors.push(mark.attrs.color);
		});
		return colors;
	}

	function copy(doc) {
		let serializer = buildClipboardSerializer({}, schema, { fillCitationItemsWithData() {} });
		let div = document.createElement('div');
		div.appendChild(serializer.serializeFragment(doc.content, { document }));
		return div.innerHTML;
	}

	describe('normalizeColor', () => {
		it('converts browser color forms to lowercase hex', () => {
			expect(normalizeColor('rgb(255, 102, 102)')).to.equal('#ff6666');
			expect(normalizeColor('rgba(255, 102, 102, 0.502)')).to.equal('#ff666680');
			expect(normalizeColor('rgb(255 102 102 / 50%)')).to.equal('#ff666680');
			expect(normalizeColor('rgba(255, 102, 102, 1)')).to.equal('#ff6666');
			expect(normalizeColor('#F66')).to.equal('#ff6666');
			expect(normalizeColor('#FF666680')).to.equal('#ff666680');
		});

		it('leaves other values alone', () => {
			expect(normalizeColor('Yellow')).to.equal('yellow');
			expect(normalizeColor('transparent')).to.equal('transparent');
			expect(normalizeColor('rgb(300, 0, 0)')).to.equal('rgb(300, 0, 0)');
		});
	});

	describe('parsing', () => {
		for (let [name, input] of [
			['a stored note', '#ff666680'],
			['an opaque native color', '#ff6666'],
			['an rgb() color', 'rgb(255, 102, 102)'],
			['an rgba() color', 'rgba(255, 102, 102, 0.502)']
		]) {
			it(`keeps the native red highlight for ${name}`, () => {
				let doc = fromHTML(`<p><span style="background-color: ${input}">x</span></p>`);
				expect(colorOf(doc)).to.deep.equal(['#ff666680']);
			});
		}

		it('keeps custom colors as they are', () => {
			let doc = fromHTML('<p><span style="background-color: rgb(153, 204, 0)">x</span></p>');
			expect(colorOf(doc)).to.deep.equal(['#99cc00']);
		});
	});

	describe('copy and paste', () => {
		it('copies an opaque color for other apps', () => {
			let doc = fromHTML('<p><span style="background-color: #ff666680">x</span></p>');
			expect(copy(doc)).to.match(/background-color: (#ff6666|rgb\(255, 102, 102\))[;"]/);
		});

		it('pastes a copied native highlight back as the native color', () => {
			let doc = fromHTML('<p><span style="background-color: #ff666680">x</span></p>');
			let pasted = fromHTML(copy(doc), true);
			expect(colorOf(pasted.content)).to.deep.equal(['#ff666680']);
		});
	});
});
