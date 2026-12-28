const MAX_FULL_EDGE = 1600;
const MAX_THUMB_EDGE = 800;

export function slugify(text) {
  return (text || 'moment')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32) || 'moment';
}

export function formatIsoDate(isoDate) {
  if (!isoDate) return '';
  const [year, month, day] = isoDate.split('-').map(Number);
  if (!year || !month || !day) return isoDate;
  const date = new Date(year, month - 1, day);
  return date.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function getDefaultIsoDate(file) {
  const d = file?.lastModified ? new Date(file.lastModified) : new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function createMomentId(place, isoDate) {
  const slug = slugify(place);
  const datePart = isoDate || getDefaultIsoDate();
  const rand = Math.random().toString(36).slice(2, 6);
  return `${slug}-${datePart}-${rand}`;
}

function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(
        new Error(
          'Could not read this image format. Please choose a JPEG, PNG, or WebP photo.'
        )
      );
    };
    img.src = objectUrl;
  });
}

function renderResizedBlob(img, maxEdge, quality) {
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  const scale = Math.min(1, maxEdge / Math.max(srcW, srcH));
  const targetW = Math.max(1, Math.round(srcW * scale));
  const targetH = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return Promise.reject(new Error('Canvas image processing is unavailable.'));
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Failed to encode resized image.'));
          return;
        }
        resolve({ blob, width: targetW, height: targetH });
      },
      'image/jpeg',
      quality
    );
  });
}

export async function processPhotoFile(file) {
  if (!file) throw new Error('Please choose a photo file.');
  const img = await loadImageFromFile(file);
  const [full, thumb] = await Promise.all([
    renderResizedBlob(img, MAX_FULL_EDGE, 0.84),
    renderResizedBlob(img, MAX_THUMB_EDGE, 0.8),
  ]);

  return {
    mediaType: 'image',
    width: full.width,
    height: full.height,
    fullBlob: full.blob,
    thumbBlob: thumb.blob,
  };
}

export function processVideoFile(file) {
  if (!file) return Promise.reject(new Error('Please choose a video file.'));
  if (file.size > 100 * 1024 * 1024) {
    return Promise.reject(new Error('Please choose a video under 100 MB.'));
  }

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    const cleanup = () => URL.revokeObjectURL(objectUrl);

    video.onerror = () => {
      cleanup();
      reject(new Error('Could not read this MP4 video in your browser.'));
    };

    video.onloadeddata = () => {
      try {
        video.currentTime = Math.min(0.25, (video.duration || 0) / 2);
      } catch {
        // Ignore seek error and capture current frame
      }
    };

    video.onseeked = async () => {
      try {
        const w = video.videoWidth || 1280;
        const h = video.videoHeight || 720;
        const poster = await renderResizedBlob(video, 1000, 0.82);
        cleanup();
        resolve({
          mediaType: 'video',
          width: w,
          height: h,
          videoFile: file,
          posterBlob: poster.blob,
        });
      } catch (err) {
        cleanup();
        reject(err);
      }
    };

    video.src = objectUrl;
  });
}

export async function processMediaFile(file) {
  if (!file) throw new Error('Please choose a photo or MP4 video.');
  const isVideo =
    file.type.startsWith('video/') || /\.mp4$/i.test(file.name || '');
  return isVideo ? processVideoFile(file) : processPhotoFile(file);
}

export function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to encode image for upload.'));
    reader.readAsDataURL(blob);
  });
}
