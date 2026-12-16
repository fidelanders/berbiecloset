/**
 * Image hosting via Cloudinary's free tier, using an UNSIGNED upload preset.
 *
 * Unsigned presets are designed to be used from the browser, so the cloud name and
 * preset name are public values, not secrets. Protect the account by configuring the
 * preset in the Cloudinary console (see README): restrict allowed formats, set a
 * maximum file size, and put uploads in a fixed folder.
 */

const CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME as string | undefined;
const UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET as string | undefined;

export const isCloudinaryConfigured = Boolean(CLOUD_NAME && UPLOAD_PRESET);

export async function uploadImageToCloudinary(file: Blob, fileName: string): Promise<string> {
  if (!CLOUD_NAME || !UPLOAD_PRESET) {
    throw new Error(
      'Image hosting is not configured. Set VITE_CLOUDINARY_CLOUD_NAME and VITE_CLOUDINARY_UPLOAD_PRESET, then rebuild.'
    );
  }

  const form = new FormData();
  form.append('file', file, fileName);
  form.append('upload_preset', UPLOAD_PRESET);

  const response = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`, {
    method: 'POST',
    body: form,
  });

  let payload: { secure_url?: string; error?: { message?: string } } = {};
  try {
    payload = await response.json();
  } catch {
    // Non-JSON response; handled below.
  }

  if (!response.ok || !payload.secure_url) {
    throw new Error(payload.error?.message || `Image upload failed (HTTP ${response.status}).`);
  }
  return payload.secure_url;
}
