/// <reference lib="dom" />
import React from 'react';
import { createRoot } from 'react-dom/client';
import App from '../App';
import { setLocalFileExporterAdapter } from './shared/services/localFileExporter';
import { setLocalFilePickerAdapter } from './shared/services/localFilePicker';

// Browser-only test adapter using <input type="file"> (no native SDKs)
setLocalFilePickerAdapter(
  () =>
    new Promise(resolve => {
      const input = document.createElement('input');
      input.type = 'file';
      input.onchange = async () => {
        const file = input.files?.[0];
        if (!file) {
          resolve(null);
          return;
        }
        const buffer = await file.arrayBuffer();
        resolve({
          name: file.name,
          mimeType: file.type || 'application/octet-stream',
          sizeBytes: file.size,
          bytes: new Uint8Array(buffer),
        });
      };
      input.click();
    }),
);

// Browser-only export adapter using Blob + <a download>
setLocalFileExporterAdapter(async ({ fileName, mimeType, bytes }) => {
  const safeCopy = new Uint8Array(bytes.byteLength);
  safeCopy.set(bytes);
  const blob = new Blob([safeCopy], {
    type: mimeType || 'application/octet-stream',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
  return true;
});

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}
