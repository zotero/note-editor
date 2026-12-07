import React from 'react';
import { createRoot } from 'react-dom/client';

import './fluent';
import Editor from './ui/editor';
import EditorCore from './core/editor-core';

let currentInstance = null;
let port = null;

// The Android app hands over a MessagePort through window.postMessage('initPort', ports).
// Everything sent to the app goes through that port as { handlerName, message }.
function sendToPort(handlerName, message) {
	if (!port) {
		return;
	}
	port.postMessage(JSON.stringify({ handlerName, message }));
}

function log(message) {
	sendToPort('logHandler', message);
}

function decodeBase64(base64) {
	const text = atob(base64);
	const length = text.length;
	const bytes = new Uint8Array(length);
	for (let i = 0; i < length; i++) {
		bytes[i] = text.charCodeAt(i);
	}
	return new TextDecoder().decode(bytes);
}

class EditorInstance {
	constructor(options) {
		window._currentEditorInstance = this;
		this.instanceID = options.instanceID;
		this._readOnly = options.readOnly;
		this._showIndentButtons = options.showIndentButtons;
		this._editorCore = null;
		this._reactRoot = null;

		this._init(options.value);
	}

	_postMessage(message) {
		sendToPort('messageHandler', message);
	}

	_init(value) {
		this._editorCore = new EditorCore({
			value,
			mode: 'android',
			readOnly: this._readOnly,
			unsaved: false,
			placeholder: '',
			isAttachmentNote: false,
			onSubscribe: (subscription) => {
				let { id, type, data } = subscription;
				subscription = { id, type, data };
				this._postMessage({ action: 'subscribe', subscription });
			},
			onUnsubscribe: (subscription) => {
				let { id, type } = subscription;
				this._postMessage({ action: 'unsubscribe', id, type });
			},
			onImportImages: (images) => {
				this._postMessage({ action: 'importImages', images });
			},
			onUpdate: () => {
				let data = this._editorCore.getData();
				if (data) {
					this._postMessage({ action: 'update', value: data.html });
				}
			},
			onInsertObject: (type, data, pos) => {
				// this._postMessage({ action: 'insertObject', type, data, pos });
			},
			onUpdateCitationItemsList: (list) => {
				// this._postMessage({ action: 'updateCitationItemsList', list });
			},
			onOpenURL: (url) => {
				this._postMessage({ action: 'openURL', url });
			},
			onOpenAnnotation: (annotation) => {
				this._postMessage({
					action: 'openAnnotation',
					attachmentURI: annotation.attachmentURI,
					position: annotation.position
				});
			},
			onOpenCitationPage: (citation) => {
				this._postMessage({ action: 'openCitationPage', citation });
			},
			onShowCitationItem: (citation) => {
				this._postMessage({ action: 'showCitationItem', citation });
			},
			onOpenCitationPopup: (nodeID, citation) => {
				// this._postMessage({ action: 'openCitationPopup', nodeID, citation });
			},
			onOpenContextMenu: (pos, node, x, y) => {
				// this._postMessage({ action: 'openContextMenu', x, y, pos, itemGroups: this._getContextMenuItemGroups(node) });
			}
		});

		if (this._editorCore.unsupportedSchema) {
			this._readOnly = true;
		}

		this._reactRoot = createRoot(document.getElementById('editor-container'));
		this._reactRoot.render(
			<Editor
				readOnly={this._readOnly}
				disableUI={false}
				enableReturnButton={false}
				showIndentButtons={this._showIndentButtons}
				viewMode="android"
				showUpdateNotice={this._editorCore.unsupportedSchema}
				editorCore={this._editorCore}
				onClickReturn={() => {
				}}
				onShowNote={() => {
					this._postMessage({ action: 'showNote' });
				}}
				onOpenWindow={() => {

				}}
			/>
		);
		this._postMessage({ action: 'readerInitialized' });
	}

	uninit() {
		this._reactRoot.unmount();
	}
}

window.addEventListener('message', (event) => {
	if (event.data === 'initPort' && event.ports && event.ports.length) {
		port = event.ports[0];
		sendToPort('messageHandler', { action: 'initialized' });
	}
});

// Called by the app, with a base64 encoded JSON payload: { value, readOnly, showIndentButtons }
window.start = encodedMessage => {
	let message = JSON.parse(decodeBase64(encodedMessage));
	if (currentInstance) {
		currentInstance.uninit();
	}
	currentInstance = new EditorInstance({ instanceID: 1, ...message });
};

window.attachImportedImage = encodedMessage => {
	if (!currentInstance) {
		return;
	}
	let message = JSON.parse(decodeBase64(encodedMessage));
	let { nodeID, attachmentKey } = message;
	log('Attach imported node: ' + nodeID + '; key: ' + attachmentKey);
	currentInstance._editorCore.attachImportedImage(nodeID, attachmentKey);
};

window.notifySubscription = encodedMessage => {
	if (!currentInstance) {
		return;
	}
	let message = JSON.parse(decodeBase64(encodedMessage));
	let { id, data } = message;
	log('Notify subscription: ' + id);
	currentInstance._editorCore.provider.notify(id, data);
};

// Flushes unsent changes. Always answers with an `update` message (value is null when there is nothing
// to save), so the app can wait for the answer before it leaves the screen.
window.forceSave = () => {
	if (!currentInstance) {
		return;
	}
	let data = currentInstance._editorCore.getData(true);
	currentInstance._postMessage({ action: 'update', value: data ? data.html : null });
};