export interface ExportableFile {
  fileName: string;
  mimeType: string;
  bytes: Uint8Array;
}

export type LocalFileExporterAdapter = (
  file: ExportableFile,
) => Promise<boolean>;

let activeExporterAdapter: LocalFileExporterAdapter | null = null;

export function setLocalFileExporterAdapter(
  adapter: LocalFileExporterAdapter | null,
): void {
  activeExporterAdapter = adapter;
}

export async function exportLocalFile(file: ExportableFile): Promise<boolean> {
  if (!activeExporterAdapter) {
    return false;
  }
  return activeExporterAdapter(file);
}
