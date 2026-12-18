export function filenameFromDisposition(
  header: unknown,
  fallback: string,
): string {
  if (typeof header !== "string") return fallback;
  const match = /filename="([^"]+)"/i.exec(header);
  const candidate = match?.[1]?.replace(/[^a-zA-Z0-9._-]/g, "_");
  return candidate && candidate.length <= 120 ? candidate : fallback;
}

export function saveBlob(blob: Blob, filename: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = filename;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}
