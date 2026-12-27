import { blobToBase64 } from './imageProcessor';

const CONFIG_KEY = 'tonyanna-publish-config';
export const DEFAULT_REPO_CONFIG = {
  owner: 'xinxiqin',
  repo: 'tonyanna',
  branch: 'main',
  token: '',
};

export function loadPublishConfig() {
  try {
    const raw = window.localStorage.getItem(CONFIG_KEY);
    if (!raw) return { ...DEFAULT_REPO_CONFIG };
    const parsed = JSON.parse(raw);
    return {
      owner: parsed.owner || DEFAULT_REPO_CONFIG.owner,
      repo: parsed.repo || DEFAULT_REPO_CONFIG.repo,
      branch: parsed.branch || DEFAULT_REPO_CONFIG.branch,
      token: parsed.token || '',
    };
  } catch {
    return { ...DEFAULT_REPO_CONFIG };
  }
}

export function savePublishConfig(config) {
  try {
    window.localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage errors (private browsing, quota, etc.)
  }
}

export function clearPublishConfig() {
  try {
    window.localStorage.removeItem(CONFIG_KEY);
  } catch {
    // Ignore storage errors
  }
}

function escapeJsString(value) {
  return String(value || '')
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\r?\n/g, ' ')
    .trim();
}

function formatMomentEntry(moment) {
  const peopleArray = (moment.people || [])
    .map((p) => `'${escapeJsString(p)}'`)
    .join(', ');

  return `  {
    id: '${escapeJsString(moment.id)}',
    src: '/photos/${escapeJsString(moment.id)}.jpg',
    src800: '/photos/${escapeJsString(moment.id)}-800.jpg',
    width: ${moment.width},
    height: ${moment.height},
    year: ${moment.year},
    date: '${escapeJsString(moment.date)}',
    place: '${escapeJsString(moment.place)}',
    people: [${peopleArray}],
    note: '${escapeJsString(moment.note)}',
    alt: '${escapeJsString(moment.alt)}',
    featured: ${Boolean(moment.featured)},
  },`;
}

export function insertMomentIntoSource(sourceCode, moment) {
  const entry = formatMomentEntry(moment);
  let updated = sourceCode;

  if (moment.featured) {
    updated = updated.replace(/featured:\s*true/g, 'featured: false');
  }

  const marker = '// @moments-entries';
  if (updated.includes(marker)) {
    return updated.replace(marker, `${marker}\n${entry}`);
  }

  const arrayMatch = updated.match(/const\s+moments\s*=\s*\[\s*\n/);
  if (arrayMatch) {
    const idx = arrayMatch.index + arrayMatch[0].length;
    return `${updated.slice(0, idx)}${entry}\n${updated.slice(idx)}`;
  }

  throw new Error('Could not locate moments array in src/data/moments.js.');
}

async function githubRequest(path, token, options = {}) {
  const response = await fetch(`https://api.github.com${path}`, {
    ...options,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  if (!response.ok) {
    let message = `GitHub request failed (${response.status}).`;
    try {
      const data = await response.json();
      if (data?.message) message = data.message;
    } catch {
      // Keep default error message
    }
    if (response.status === 401 || response.status === 403) {
      message = `GitHub rejected the token (${message}). Check that it has Contents: Read and write access.`;
    }
    throw new Error(message);
  }

  return response.json();
}

function decodeBase64Utf8(base64) {
  const binary = atob(base64.replace(/\n/g, ''));
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/**
 * Publishes a moment in ONE atomic Git commit via GitHub's Git Data API,
 * triggering a single site rebuild on Amplify/CloudFront.
 */
export async function publishMomentToGitHub({
  config,
  moment,
  fullBlob,
  thumbBlob,
  onProgress,
}) {
  const { owner, repo, branch, token } = config || {};
  if (!owner || !repo || !branch || !token) {
    throw new Error('Please enter your GitHub repository token in Publishing settings.');
  }

  const base = `/repos/${owner}/${repo}`;

  onProgress?.('Preparing photo files…');
  const [fullB64, thumbB64] = await Promise.all([
    blobToBase64(fullBlob),
    blobToBase64(thumbBlob),
  ]);

  onProgress?.('Checking latest journal version…');
  const ref = await githubRequest(`${base}/git/ref/heads/${branch}`, token);
  const latestCommitSha = ref.object.sha;

  const latestCommit = await githubRequest(`${base}/git/commits/${latestCommitSha}`, token);
  const baseTreeSha = latestCommit.tree.sha;

  const momentsFile = await githubRequest(
    `${base}/contents/src/data/moments.js?ref=${encodeURIComponent(branch)}`,
    token
  );
  const currentSource = decodeBase64Utf8(momentsFile.content);
  const nextSource = insertMomentIntoSource(currentSource, moment);

  onProgress?.('Uploading photo to GitHub…');
  const [fullBlobObj, thumbBlobObj] = await Promise.all([
    githubRequest(`${base}/git/blobs`, token, {
      method: 'POST',
      body: JSON.stringify({ content: fullB64, encoding: 'base64' }),
    }),
    githubRequest(`${base}/git/blobs`, token, {
      method: 'POST',
      body: JSON.stringify({ content: thumbB64, encoding: 'base64' }),
    }),
  ]);

  onProgress?.('Committing journal update…');
  const newTree = await githubRequest(`${base}/git/trees`, token, {
    method: 'POST',
    body: JSON.stringify({
      base_tree: baseTreeSha,
      tree: [
        {
          path: `public/photos/${moment.id}.jpg`,
          mode: '100644',
          type: 'blob',
          sha: fullBlobObj.sha,
        },
        {
          path: `public/photos/${moment.id}-800.jpg`,
          mode: '100644',
          type: 'blob',
          sha: thumbBlobObj.sha,
        },
        {
          path: 'src/data/moments.js',
          mode: '100644',
          type: 'blob',
          content: nextSource,
        },
      ],
    }),
  });

  const newCommit = await githubRequest(`${base}/git/commits`, token, {
    method: 'POST',
    body: JSON.stringify({
      message: `Add photo: ${moment.place} (${moment.date})`,
      tree: newTree.sha,
      parents: [latestCommitSha],
    }),
  });

  await githubRequest(`${base}/git/refs/heads/${branch}`, token, {
    method: 'PATCH',
    body: JSON.stringify({ sha: newCommit.sha }),
  });

  return {
    commitSha: newCommit.sha,
    commitUrl: `https://github.com/${owner}/${repo}/commit/${newCommit.sha}`,
  };
}
