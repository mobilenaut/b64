/// <reference lib="dom" />
import { setClipboardAdapter } from './localClipboard';
import { setLocalFileExporterAdapter } from './localFileExporter';
import {
  setLocalFilePickerAdapter,
  setMultiLocalFilePickerAdapter,
  type PickedLocalFile,
} from './localFilePicker';
import { setLocalFileSharerAdapter } from './localSharer';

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

async function copyTextInBrowser(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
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
    window.setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1500);
    return true;
  });

  setClipboardAdapter(copyTextInBrowser);

  setLocalFileSharerAdapter(async ({ fileName, mimeType, bytes }) => {
    if (
      typeof navigator === 'undefined' ||
      typeof navigator.share !== 'function' ||
      typeof File === 'undefined'
    ) {
      return false;
    }

    const safeCopy = new Uint8Array(bytes.byteLength);
    safeCopy.set(bytes);
    const shareFile = new File([safeCopy], fileName, {
      type: mimeType || 'application/octet-stream',
    });

    if (
      typeof navigator.canShare === 'function' &&
      !navigator.canShare({ files: [shareFile] })
    ) {
      return false;
    }

    try {
      await navigator.share({ files: [shareFile], title: fileName });
      return true;
    } catch {
      return false;
    }
  });
}
