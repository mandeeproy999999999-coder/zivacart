import { v2 as cloudinary } from 'cloudinary';

let configured = false;

function ensureConfigured() {
  if (configured) return;

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error(
      'Missing Cloudinary environment variables (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET).'
    );
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });

  configured = true;
}

const UPLOAD_PRESETS = {
  product: {
    folder: 'zivacart/products',
    transformation: [
      { width: 800, height: 800, crop: 'limit', quality: 'auto:good' },
    ],
  },
  logo: {
    folder: 'zivacart/branding',
    transformation: [
      { width: 512, height: 512, crop: 'limit', quality: 'auto:good' },
    ],
  },
  banner: {
    folder: 'zivacart/branding',
    transformation: [
      { width: 1400, height: 900, crop: 'limit', quality: 'auto:good' },
    ],
  },
};

/**
 * Extracts a Cloudinary public_id from a Cloudinary delivery URL as a fallback
 * when imagePublicId was not stored on older documents.
 * Example: https://res.cloudinary.com/demo/image/upload/v1234/zivacart/products/abc.webp
 *          -> "zivacart/products/abc"
 */
export function extractCloudinaryPublicId(url) {
  if (!url || typeof url !== 'string') return '';
  if (!url.includes('res.cloudinary.com')) return '';
  try {
    const clean = url.split('?')[0];
    const marker = '/upload/';
    const idx = clean.indexOf(marker);
    if (idx === -1) return '';
    let afterUpload = clean.slice(idx + marker.length);
    // Strip optional transformation segments before version / folder
    const segments = afterUpload.split('/').filter(Boolean);
    const versionIdx = segments.findIndex((seg) => /^v\d+$/.test(seg));
    const publicParts =
      versionIdx !== -1 ? segments.slice(versionIdx + 1) : segments;
    if (publicParts.length === 0) return '';
    const joined = publicParts.join('/');
    // Remove file extension (.webp, .jpg, .png, etc.)
    return decodeURIComponent(joined.replace(/\.[^/.]+$/, ''));
  } catch {
    return '';
  }
}

/**
 * Uploads an image buffer directly to Cloudinary.
 * @param {Buffer} buffer
 * @param {'product' | 'logo' | 'banner'} [uploadType='product']
 * @returns {Promise<{ imageUrl: string, imagePublicId: string }>}
 */
export async function uploadBufferToCloudinary(buffer, uploadType = 'product') {
  ensureConfigured();
  const preset = UPLOAD_PRESETS[uploadType] || UPLOAD_PRESETS.product;

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: preset.folder,
        resource_type: 'image',
        format: 'webp',
        transformation: preset.transformation,
      },
      (error, result) => {
        if (error || !result) {
          return reject(error || new Error('Cloudinary upload failed'));
        }
        resolve({
          imageUrl: result.secure_url,
          imagePublicId: result.public_id,
        });
      }
    );

    stream.end(buffer);
  });
}

/**
 * Deletes an image asset from Cloudinary by its public_id (with CDN invalidation).
 * @param {string} publicId
 */
export async function deleteFromCloudinary(publicId) {
  if (!publicId) return { result: 'skipped' };
  ensureConfigured();
  return cloudinary.uploader.destroy(publicId, {
    resource_type: 'image',
    invalidate: true,
  });
}

export default cloudinary;
