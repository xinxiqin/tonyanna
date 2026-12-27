import { blobToBase64 } from './imageProcessor';

const PASSCODE_STORAGE_KEY = 'tonyanna-family-passcode';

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
    throw new Error(await parseErrorMessage(response, 'Could not load cloud photos.'));
  }

  const data = await response.json();
  return Array.isArray(data.moments) ? data.moments : [];
}

export async function uploadCloudMoment({ moment, fullBlob, thumbBlob, passcode }) {
  const apiUrl = getApiUrl();
  if (!apiUrl) {
    throw new Error('AWS backend is not connected yet. See aws/README.md to finish setup.');
  }

  const [fullBase64, thumbBase64] = await Promise.all([
    blobToBase64(fullBlob),
    blobToBase64(thumbBlob),
  ]);

  const response = await fetch(`${apiUrl}/moments`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-admin-passcode': passcode,
    },
    body: JSON.stringify({
      id: moment.id,
      place: moment.place,
      date: moment.date,
      year: moment.year,
      people: moment.people,
      note: moment.note,
      alt: moment.alt,
      width: moment.width,
      height: moment.height,
      featured: Boolean(moment.featured),
      fullBase64,
      thumbBase64,
    }),
  });

  if (!response.ok) {
    throw new Error(
      await parseErrorMessage(response, `Upload failed (${response.status}).`)
    );
  }

  const data = await response.json();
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
