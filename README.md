# Tony & Anna · Family Journal (`tonyanna.com`)

A quiet, responsive family photo and video journal built with React and a minimal serverless AWS backend.

---

## Architecture Overview

```
Browser (https://tonyanna.com, hosted on AWS Amplify / CloudFront)
  │
  ├── Static built-in photos ──▶ src/data/moments.js + public/photos/*
  │
  └── Dynamic media & metadata (REACT_APP_API_URL)
        │
        ├── GET  /moments        ──▶ Lambda ──▶ DynamoDB (lists uploaded moments)
        ├── POST /upload-url     ──▶ Lambda ──▶ Returns 5-min S3 presigned PUT URLs
        ├── PUT  <presignedUrl>  ──▶ Direct browser upload to Amazon S3 (/photos/*)
        ├── POST /moments        ──▶ Lambda ──▶ DynamoDB (saves caption, date, people, note)
        └── DELETE /moments/:id  ──▶ Lambda ──▶ Deletes S3 objects + DynamoDB item
```

---

## Frontend (`src/`)

- **`src/App.jsx` & `src/App.css`**
  - Fetches cloud moments from AWS on load (`fetchCloudMoments`) and merges them ahead of the built-in static moments in `src/data/moments.js`.
  - Picks the hero media (`featured: true`, or the newest moment if none is marked featured) and renders the split hero, year-grouped chapters (`2026`, `2025`, …), and optional people filter pills (shown automatically once there are 4+ moments).
- **`src/components/MomentPicture.jsx`**
  - Renders images with responsive `srcSet` (`800w` + full resolution).
  - Renders videos as muted, looping inline previews (`#t=0.5`, `playsInline`) with a `▶ Video` badge so video cards display motion immediately without clicking.
- **`src/components/Lightbox.jsx`**
  - Full-screen viewer with keyboard navigation (`Escape`, `ArrowLeft`, `ArrowRight`), scroll lock, focus restoration, HTML5 `<video controls autoPlay playsInline>` playback for videos, and a **Delete photo** action for cloud moments.
- **`src/components/UploadModal.jsx` & `src/utils/imageProcessor.js`**
  - Resizes photos in the browser via `<canvas>` into two progressive-ready JPEGs (`1600px` max edge + `800px` thumbnail) before uploading.
  - For `.mp4` videos (up to 100 MB), reads dimensions and captures a poster JPEG frame (with a 700 ms seek fallback and 3-second timeout fallback so preparation never hangs).
- **`src/utils/awsApi.js`**
  - Reads `process.env.REACT_APP_API_URL` (baked in at build time by Create React App).
  - Handles `GET /moments`, presigned S3 uploads (`POST /upload-url` → direct `PUT` to S3 → `POST /moments`), and `DELETE /moments/:id`.
  - Optionally remembers the family passcode in `localStorage` (`tonyanna-family-passcode`).

---

## Backend (`aws/template.yaml`)

Deployed as a single AWS CloudFormation stack (see [`aws/README.md`](./aws/README.md) for setup steps):

1. **Amazon S3 (`MediaBucket` — `tonyanna-photos-<account>-<region>`)**
   - Public read (`s3:GetObject`) is enabled **only** on `photos/*`; public ACLs are blocked.
   - CORS allows `GET`, `HEAD`, and `PUT` from `https://tonyanna.com`, `https://www.tonyanna.com`, and `http://localhost:3000`.
   - Uploaded files use `Cache-Control: public, max-age=31536000, immutable`.
2. **Amazon DynamoDB (`MomentsTable`)**
   - On-demand (`PAY_PER_REQUEST`) table keyed by `id` (`String`).
   - Stores `id`, `mediaType` (`image` or `video`), `src`, `src800` / `poster`, `width`, `height`, `year`, `date`, `place`, `people`, `note`, `alt`, `featured`, and `createdAt`.
3. **AWS Lambda Function URL (`ApiFunction` — `nodejs20.x`)**
   - `GET /moments` — Public; scans DynamoDB and returns moments sorted newest-first.
   - `POST /upload-url` — Passcode-protected; validates `id` and `mediaType`, returns 5-minute presigned S3 `PUT` URLs.
   - `POST /moments` — Passcode-protected; clears previous `featured` flags on cloud items if `featured: true`, and saves metadata to DynamoDB.
   - `DELETE /moments/:id` — Passcode-protected; deletes `.jpg`, `-800.jpg`, `.mp4`, `-poster.jpg` from S3 and removes the DynamoDB item.
   - **Auth:** Write/delete routes check the `x-admin-passcode` header against the stack's `ADMIN_PASSCODE` parameter using SHA-256 + `crypto.timingSafeEqual`. No AWS credentials are ever shipped to the browser.

---

## Local Development & Scripts

- `npm start` — Run locally at `http://localhost:3000` (set `REACT_APP_API_URL=...` in `.env.local` to connect to your AWS API).
- `npm test -- --watchAll=false` — Run the React Testing Library suite (`src/App.test.jsx`).
- `npm run build` — Build the production bundle into `build/`.

For step-by-step AWS CloudFormation & Amplify setup instructions, see [`aws/README.md`](./aws/README.md).
