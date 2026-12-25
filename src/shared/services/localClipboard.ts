export type ClipboardWriteAdapter = (text: string) => Promise<boolean>;

let activeClipboardAdapter: ClipboardWriteAdapter | null = null;

export function setClipboardAdapter(
  adapter: ClipboardWriteAdapter | null,
): void {
  activeClipboardAdapter = adapter;
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!activeClipboardAdapter || !text) {
    return false;
  }
  try {
    return await activeClipboardAdapter(text);
  } catch {
    return false;
  }
}
