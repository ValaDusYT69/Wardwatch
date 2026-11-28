export const MEDIA_BUCKET = "report-media";
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const MAX_INITIAL_IMAGES = 10;

export function validateImage(file: File) {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type as (typeof ACCEPTED_IMAGE_TYPES)[number])) {
    throw new Error(`${file.name}: use a JPEG, PNG, or WebP image.`);
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error(`${file.name}: images must be 5 MB or smaller.`);
  }
}

export function validateInitialImages(files: File[]) {
  if (!files.length) throw new Error("Select at least one incident photograph.");
  if (files.length > MAX_INITIAL_IMAGES) throw new Error(`Select up to ${MAX_INITIAL_IMAGES} photographs.`);
  files.forEach(validateImage);
}

export function safeImageName(file: File) {
  const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  return `${crypto.randomUUID()}.${extension}`;
}
