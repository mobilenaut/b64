export interface ShareableFile {
  fileName: string;
  mimeType: string;
  bytes: Uint8Array;
}

export type LocalFileSharerAdapter = (file: ShareableFile) => Promise<boolean>;

let activeSharerAdapter: LocalFileSharerAdapter | null = null;

export function setLocalFileSharerAdapter(
  adapter: LocalFileSharerAdapter | null,
): void {
  activeSharerAdapter = adapter;
}

export async function shareLocalFile(file: ShareableFile): Promise<boolean> {
  if (!activeSharerAdapter) {
    return false;
  }
  try {
    return await activeSharerAdapter(file);
  } catch {
    return false;
  }
}
