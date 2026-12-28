const PASSCODE_STORAGE_KEY = 'tonyanna-family-passcode';
const CACHE_CONTROL = 'public, max-age=31536000, immutable';

export function getApiUrl() {
  return (process.env.REACT_APP_API_URL || '').trim().replace(/\/+$/, '');
}

export function isAwsConfigured() {
  return Boolean(getApiUrl());
}

export function loadSavedPasscode() {
  try {
    return window.localStorage.getItem(PASSCODE_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function savePasscode(passcode) {
  try {
    if (passcode) {
      window.localStorage.setItem(PASSCODE_STORAGE_KEY, passcode);
    } else {
      window.localStorage.removeItem(PASSCODE_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors (private browsing, etc.)
  }
}

export function clearPasscode() {
  savePasscode('');
}

async function parseErrorMessage(response, fallback) {
  try {
    const data = await response.json();
    if (data?.error) return data.error;
  } catch {
    // Keep fallback message
  }
  return fallback;
}

export async function fetchCloudMoments() {
  const apiUrl = getApiUrl();
  if (!apiUrl) return [];

  const response = await fetch(`${apiUrl}/moments`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'Could not load cloud media.'));
  }

  const data = await response.json();
  return Array.isArray(data.moments) ? data.moments : [];
}

async function putFileToS3(url, body, contentType) {
  const response = await fetch(url, {
    method: 'PUT',
    headers: {
      'Content-Type': contentType,
      'Cache-Control': CACHE_CONTROL,
    },
    body,
  });

  if (!response.ok) {
    throw new Error(`Direct upload to S3 failed (${response.status}).`);
  }
}

export async function uploadCloudMoment({
  moment,
  fullBlob,
  thumbBlob,
  videoFile,
  posterBlob,
  passcode,
  onProgress,
}) {
  const apiUrl = getApiUrl();
  if (!apiUrl) {
    throw new Error('AWS backend is not connected yet. See aws/README.md to finish setup.');
  }

  const mediaType = moment.mediaType === 'video' ? 'video' : 'image';

  onProgress?.('Preparing secure upload…');
  const signRes = await fetch(`${apiUrl}/upload-url`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-admin-passcode': passcode,
    },
    body: JSON.stringify({ id: moment.id, mediaType }),
  });

  if (!signRes.ok) {
    throw new Error(
      await parseErrorMessage(signRes, `Could not authorize upload (${signRes.status}).`)
    );
  }

  const signed = await signRes.json();

  onProgress?.(mediaType === 'video' ? 'Uploading MP4 to AWS…' : 'Uploading photo to AWS…');
  if (mediaType === 'video') {
    await Promise.all([
      putFileToS3(signed.videoPutUrl, videoFile, 'video/mp4'),
      putFileToS3(signed.posterPutUrl, posterBlob, 'image/jpeg'),
    ]);
  } else {
    await Promise.all([
      putFileToS3(signed.fullPutUrl, fullBlob, 'image/jpeg'),
      putFileToS3(signed.thumbPutUrl, thumbBlob, 'image/jpeg'),
    ]);
  }

  onProgress?.('Saving moment details…');
  const saveRes = await fetch(`${apiUrl}/moments`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-admin-passcode': passcode,
    },
    body: JSON.stringify({
      id: moment.id,
      mediaType,
      place: moment.place,
      date: moment.date,
      year: moment.year,
      people: moment.people,
      note: moment.note,
      alt: moment.alt,
      width: moment.width,
      height: moment.height,
      featured: Boolean(moment.featured),
    }),
  });

  if (!saveRes.ok) {
    throw new Error(
      await parseErrorMessage(saveRes, `Saving moment failed (${saveRes.status}).`)
    );
  }

  const data = await saveRes.json();
  return data.moment;
}

export async function deleteCloudMoment({ id, passcode }) {
  const apiUrl = getApiUrl();
  if (!apiUrl) {
    throw new Error('AWS backend is not connected yet.');
  }

  const response = await fetch(`${apiUrl}/moments/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: {
      'x-admin-passcode': passcode,
    },
  });

  if (!response.ok) {
    throw new Error(
      await parseErrorMessage(response, `Delete failed (${response.status}).`)
    );
  }

  return response.json();
}
