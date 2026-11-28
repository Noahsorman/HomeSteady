import { mountApp } from './app.js';

const root = document.getElementById('app');
if (!root) throw new Error('Missing #app element');

await mountApp(root);

// Ask the browser to keep this origin's data instead of clearing it under storage pressure.
if (navigator.storage?.persist) {
  void navigator.storage.persist();
}

const isLocal = ['localhost', '127.0.0.1'].includes(location.hostname);
if ('serviceWorker' in navigator && !isLocal) {
  navigator.serviceWorker.register('./sw.js').catch((error: unknown) => console.error(error));
}
