import { inferMimeTypeFromFileName } from '../models/base64CodecModel';
import type { LoadedBinaryFile } from '../features/codec/CodecTab';

export interface PickedLocalFile {
  name: string;
  mimeType: string;
  sizeBytes: number;
  bytes: Uint8Array;
}

export type LocalFilePickerAdapter = () => Promise<PickedLocalFile | null>;
export type MultiLocalFilePickerAdapter = () => Promise<PickedLocalFile[]>;

let activeSinglePicker: LocalFilePickerAdapter | null = null;
let activeMultiPicker: MultiLocalFilePickerAdapter | null = null;

export function setLocalFilePickerAdapter(
  adapter: LocalFilePickerAdapter | null,
): void {
  activeSinglePicker = adapter;
}

export function setMultiLocalFilePickerAdapter(
  adapter: MultiLocalFilePickerAdapter | null,
): void {
  activeMultiPicker = adapter;
}

function normalizePickedFile(picked: PickedLocalFile): PickedLocalFile {
  const mimeType =
    picked.mimeType.trim() || inferMimeTypeFromFileName(picked.name);
  return {
    ...picked,
    mimeType,
  };
}

export async function pickLocalFile(): Promise<PickedLocalFile | null> {
  if (activeSinglePicker) {
    const picked = await activeSinglePicker();
    return picked ? normalizePickedFile(picked) : null;
  }
  if (activeMultiPicker) {
    const files = await activeMultiPicker();
    const first = files[0];
    return first ? normalizePickedFile(first) : null;
  }
  return null;
}

export async function pickLocalFiles(): Promise<PickedLocalFile[]> {
  if (activeMultiPicker) {
    const files = await activeMultiPicker();
    return files.map(normalizePickedFile);
  }
  if (activeSinglePicker) {
    const single = await activeSinglePicker();
    return single ? [normalizePickedFile(single)] : [];
  }
  return [];
}

export function toLoadedBinaryFile(file: PickedLocalFile): LoadedBinaryFile {
  return {
    name: file.name,
    mimeType: file.mimeType,
    bytes: file.bytes,
  };
}
