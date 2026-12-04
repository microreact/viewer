import equal from "fast-deep-equal";
import { remapFileReferences } from "../schema";

async function sameFile(file, other) {
  if (
    file.type !== other.type
    || file.format !== other.format
    || file.name !== other.name
    || !equal(file.settings, other.settings)
  ) {
    return false;
  }
  if (file.url && other.url) {
    return file.url === other.url;
  }
  if (file.blob && other.blob) {
    if (typeof file.blob === "string" || typeof other.blob === "string") {
      return file.blob === other.blob;
    }
    if (typeof window !== "undefined" && typeof window.Blob !== "undefined") {
      const { default: blobCompare } = await import("blob-compare");
      return blobCompare.isEqual(file.blob, other.blob);
    }
    const { Buffer } = await import("buffer");
    const buffer = Buffer.from(await file.blob.arrayBuffer());
    return buffer.equals(Buffer.from(await other.blob.arrayBuffer()));
  }
  return false;
}

export async function compactMrDocument(doc) {
  const files = new Map();
  const fileIds = new Map();
  for (const [ id, file ] of Object.entries(doc.files)) {
    for (const [ keptId, keptFile ] of files) {
      if (await sameFile(keptFile, file)) {
        fileIds.set(id, keptId);
        break;
      }
    }
    if (!fileIds.has(id)) {
      files.set(id, file);
    }
  }

  return {
    ...remapFileReferences(doc, fileIds),
    files: Object.fromEntries(files),
    views: doc.views.map((view) => remapFileReferences(view, fileIds)),
  };
}
