/// <reference lib="dom" />
import { setLocalFileExporterAdapter } from './localFileExporter';
import {
  setLocalFilePickerAdapter,
  setMultiLocalFilePickerAdapter,
  type PickedLocalFile,
} from './localFilePicker';

let webAdaptersRegistered = false;

function pickFilesFromBrowser(multiple: boolean): Promise<PickedLocalFile[]> {
  return new Promise(resolve => {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = multiple;
    input.value = '';
    input.style.position = 'fixed';
    input.style.top = '0';
    input.style.left = '0';
    input.style.width = '1px';
    input.style.height = '1px';
    input.style.opacity = '0.001';
    input.style.pointerEvents = 'none';

    let settled = false;
    const cleanup = () => {
      window.removeEventListener('focus', handleWindowFocus);
      if (input.parentNode) {
        input.parentNode.removeChild(input);
      }
    };
    const finish = (files: PickedLocalFile[]) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(files);
    };

    const handleWindowFocus = () => {
      window.setTimeout(() => {
        if (!settled && (!input.files || input.files.length === 0)) {
          finish([]);
        }
      }, 300);
    };

    input.addEventListener('cancel', () => finish([]));
    input.addEventListener('change', () => {
      void (async () => {
        const files = Array.from(input.files ?? []);
        if (files.length === 0) {
          finish([]);
          return;
        }

        const picked = await Promise.all(
          files.map(async file => {
            const buffer = await file.arrayBuffer();
            return {
              name: file.name,
              mimeType: file.type || 'application/octet-stream',
              sizeBytes: file.size,
              bytes: new Uint8Array(buffer),
            };
          }),
        );
        finish(picked);
      })();
    });

    document.body.appendChild(input);
    window.addEventListener('focus', handleWindowFocus, { once: true });
    input.click();
  });
}

export function registerWebFileAdapters(): void {
  if (
    webAdaptersRegistered ||
    typeof document === 'undefined' ||
    typeof window === 'undefined'
  ) {
    return;
  }
  webAdaptersRegistered = true;

  setMultiLocalFilePickerAdapter(() => pickFilesFromBrowser(true));
  setLocalFilePickerAdapter(async () => {
    const files = await pickFilesFromBrowser(false);
    return files[0] ?? null;
  });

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
}
