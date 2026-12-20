import { inferMimeTypeFromFileName } from '../models/base64CodecModel';
import type { LoadedBinaryFile } from '../features/codec/CodecTab';

export interface PickedLocalFile {
  name: string;
  mimeType: string;
  sizeBytes: number;
  bytes: Uint8Array;
}

export type LocalFilePickerAdapter = () => Promise<PickedLocalFile | null>;

let activePicker: LocalFilePickerAdapter | null = null;

export function setLocalFilePickerAdapter(
  adapter: LocalFilePickerAdapter | null,
): void {
  activePicker = adapter;
}

export async function pickLocalFile(): Promise<PickedLocalFile | null> {
  if (!activePicker) {
    return null;
  }
  const picked = await activePicker();
  if (!picked) {
    return null;
  }
  const mimeType =
    picked.mimeType.trim() || inferMimeTypeFromFileName(picked.name);
  return {
    ...picked,
    mimeType,
  };
}

export function toLoadedBinaryFile(file: PickedLocalFile): LoadedBinaryFile {
  return {
    name: file.name,
    mimeType: file.mimeType,
    bytes: file.bytes,
  };
}
