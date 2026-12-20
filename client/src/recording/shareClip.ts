// Handing a finished clip to the player: the system share sheet where the browser can share
// files (phones, and some desktops), a download otherwise. Nothing is uploaded anywhere.

/** How a clip can leave the browser here. Pure, so the choice is unit-tested. */
export function shareMethod(nav: { canShare?: (data: ShareData) => boolean; share?: unknown }, file: File): "share" | "download" {
  if (typeof nav.share !== "function" || typeof nav.canShare !== "function") return "download";
  try {
    return nav.canShare({ files: [file] }) ? "share" : "download";
  } catch {
    return "download";
  }
}

export function clipFile(blob: Blob, name: string): File {
  return new File([blob], name, { type: blob.type });
}

/** Save the clip as a file. */
export function downloadClip(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  // The download has its own copy once started; give the browser a moment before freeing.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Open the share sheet with the clip and a link to the game. Resolves false when the player
 *  dismissed the sheet. */
export async function shareClip(file: File, text: string, url: string): Promise<boolean> {
  try {
    await navigator.share({ files: [file], text, url });
    return true;
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") return false;
    throw e;
  }
}
