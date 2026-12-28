import { useEffect, useRef, useState } from 'react';
import {
  createMomentId,
  formatIsoDate,
  getDefaultIsoDate,
  processMediaFile,
} from '../utils/imageProcessor';
import {
  clearPasscode,
  isAwsConfigured,
  loadSavedPasscode,
  savePasscode,
  uploadCloudMoment,
} from '../utils/awsApi';

const DEFAULT_PEOPLE = ['Tony', 'Anna', 'Mom', 'Dad'];

function UploadModal({ isOpen, onClose, onUploaded }) {
  const fileInputRef = useRef(null);
  const awsReady = isAwsConfigured();

  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [error, setError] = useState('');

  const [processed, setProcessed] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');

  const [place, setPlace] = useState('');
  const [isoDate, setIsoDate] = useState(getDefaultIsoDate());
  const [people, setPeople] = useState([]);
  const [customPerson, setCustomPerson] = useState('');
  const [note, setNote] = useState('');
  const [featured, setFeatured] = useState(false);

  const [passcode, setPasscode] = useState(() => loadSavedPasscode());
  const [rememberPasscode, setRememberPasscode] = useState(() =>
    Boolean(loadSavedPasscode())
  );

  useEffect(() => {
    if (!isOpen) return undefined;
    const saved = loadSavedPasscode();
    setPasscode(saved);
    setRememberPasscode(Boolean(saved));

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, isSubmitting, onClose]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  if (!isOpen) return null;

  const resetForm = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setProcessed(null);
    setPreviewUrl('');
    setPlace('');
    setIsoDate(getDefaultIsoDate());
    setPeople([]);
    setCustomPerson('');
    setNote('');
    setFeatured(false);
    setError('');
    setStatusMessage('');
  };

  const handleFileSelected = async (file) => {
    if (!file) return;
    setError('');
    setIsProcessing(true);
    setStatusMessage('Preparing media…');

    try {
      const result = await processMediaFile(file);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      const previewBlob = result.mediaType === 'video' ? result.posterBlob : result.thumbBlob;
      const nextUrl = URL.createObjectURL(previewBlob);
      setProcessed(result);
      setPreviewUrl(nextUrl);
      setIsoDate(getDefaultIsoDate(file));
      setStatusMessage('');
    } catch (err) {
      setError(err.message || 'Could not process this file.');
      setStatusMessage('');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) handleFileSelected(file);
  };

  const togglePerson = (name) => {
    setPeople((prev) =>
      prev.includes(name) ? prev.filter((p) => p !== name) : [...prev, name]
    );
  };

  const handleAddCustomPerson = () => {
    const trimmed = customPerson.trim();
    if (!trimmed) return;
    if (!people.includes(trimmed)) {
      setPeople((prev) => [...prev, trimmed]);
    }
    setCustomPerson('');
  };

  const handleUpload = async () => {
    setError('');
    const cleanPlace = place.trim();

    if (!awsReady) {
      setError('AWS backend is not connected yet. Deploy aws/template.yaml and set REACT_APP_API_URL.');
      return;
    }
    if (!processed) {
      setError('Please choose a photo or MP4 video first.');
      return;
    }
    if (!cleanPlace) {
      setError('Please add a place or title for this moment.');
      return;
    }
    if (!passcode.trim()) {
      setError('Please enter the family passcode to upload.');
      return;
    }

    const displayDate = formatIsoDate(isoDate);
    const year = Number((isoDate || '').slice(0, 4)) || new Date().getFullYear();
    const id = createMomentId(cleanPlace, isoDate);
    const peopleText = people.length > 0 ? people.join(', ') : 'Family';
    const alt = note.trim()
      ? `${peopleText} at ${cleanPlace} — ${note.trim()}`
      : `${peopleText} at ${cleanPlace} on ${displayDate}`;

    setIsSubmitting(true);
    setStatusMessage('Starting upload…');

    try {
      const savedMoment = await uploadCloudMoment({
        moment: {
          id,
          mediaType: processed.mediaType,
          width: processed.width,
          height: processed.height,
          year,
          date: displayDate,
          place: cleanPlace,
          people,
          note: note.trim(),
          alt,
          featured,
        },
        fullBlob: processed.fullBlob,
        thumbBlob: processed.thumbBlob,
        videoFile: processed.videoFile,
        posterBlob: processed.posterBlob,
        passcode: passcode.trim(),
        onProgress: setStatusMessage,
      });

      if (rememberPasscode) {
        savePasscode(passcode.trim());
      } else {
        clearPasscode();
      }

      onUploaded?.(savedMoment);
      resetForm();
      onClose();
    } catch (err) {
      setError(err.message || 'Upload failed. Please try again.');
    } finally {
      setIsSubmitting(false);
      setStatusMessage('');
    }
  };

  const allChips = Array.from(new Set([...DEFAULT_PEOPLE, ...people]));
  const displayPlace = place.trim() || 'Place name';
  const displayDate = formatIsoDate(isoDate) || 'Date';

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div className="upload-modal">
        <div className="upload-header">
          <div>
            <p className="upload-eyebrow">Live AWS upload</p>
            <h2 id="upload-modal-title">Add a photo or video</h2>
          </div>
          <button
            type="button"
            className="upload-close"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close upload dialog"
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>

        {!awsReady && (
          <div className="setup-banner" role="note">
            <strong>Finish AWS setup once:</strong> deploy <code>aws/template.yaml</code> in
            CloudFormation and set <code>REACT_APP_API_URL</code> in Amplify Environment
            Variables (steps in <code>aws/README.md</code>). Uploads will appear instantly
            on every device once connected.
          </div>
        )}

        <div className="upload-body">
          <div className="upload-preview-col">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/mp4,.mp4"
              className="visually-hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) handleFileSelected(file);
                event.target.value = '';
              }}
            />

            {!previewUrl ? (
              <div
                className={`dropzone ${isDragging ? 'is-dragging' : ''}`}
                role="button"
                tabIndex={0}
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                onDragOver={(event) => {
                  event.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
              >
                <svg
                  width="28"
                  height="28"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="17 8 12 3 7 8" />
                  <line x1="12" y1="3" x2="12" y2="15" />
                </svg>
                <p className="dropzone-title">
                  {isProcessing ? 'Preparing media…' : 'Drop a photo or MP4 here'}
                </p>
                <p className="dropzone-sub">or click to choose from your device</p>
              </div>
            ) : (
              <div className="preview-print">
                <div className="print-media">
                  <img src={previewUrl} alt={place || 'Selected media preview'} />
                  {processed?.mediaType === 'video' && (
                    <span className="video-badge" aria-hidden="true">
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M8 5v14l11-7z" />
                      </svg>
                      <span>MP4</span>
                    </span>
                  )}
                </div>
                <div className="print-caption">
                  <div className="print-caption-top">
                    <span className="print-place">{displayPlace}</span>
                    <span className="print-date">{displayDate}</span>
                  </div>
                  {note.trim() && <p className="print-note">{note.trim()}</p>}
                </div>
                <button
                  type="button"
                  className="preview-change"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isSubmitting}
                >
                  Choose a different file
                </button>
              </div>
            )}
          </div>

          <div className="upload-form-col">
            <label className="field">
              <span className="field-label">Place</span>
              <input
                type="text"
                placeholder="e.g. Chapel Hill, Beach, Home"
                value={place}
                onChange={(event) => setPlace(event.target.value)}
                disabled={isSubmitting}
              />
            </label>

            <label className="field">
              <span className="field-label">Date</span>
              <input
                type="date"
                value={isoDate}
                onChange={(event) => setIsoDate(event.target.value)}
                disabled={isSubmitting}
              />
            </label>

            <div className="field">
              <span className="field-label">People</span>
              <div className="chip-row">
                {allChips.map((person) => {
                  const active = people.includes(person);
                  return (
                    <button
                      key={person}
                      type="button"
                      className={`chip ${active ? 'is-active' : ''}`}
                      onClick={() => togglePerson(person)}
                      aria-pressed={active}
                      disabled={isSubmitting}
                    >
                      {person}
                    </button>
                  );
                })}
              </div>
              <div className="custom-person-row">
                <input
                  type="text"
                  placeholder="Add someone else…"
                  value={customPerson}
                  onChange={(event) => setCustomPerson(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      handleAddCustomPerson();
                    }
                  }}
                  disabled={isSubmitting}
                />
                <button
                  type="button"
                  className="btn-inline"
                  onClick={handleAddCustomPerson}
                  disabled={isSubmitting || !customPerson.trim()}
                >
                  Add
                </button>
              </div>
            </div>

            <label className="field">
              <span className="field-label">Short note (optional)</span>
              <textarea
                rows="2"
                placeholder="A quick memory from this day…"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                disabled={isSubmitting}
              />
            </label>

            <label className="checkbox-field">
              <input
                type="checkbox"
                checked={featured}
                onChange={(event) => setFeatured(event.target.checked)}
                disabled={isSubmitting}
              />
              <span>Feature this photo in the hero</span>
            </label>

            <div className="passcode-box">
              <label className="field">
                <span className="field-label">Family passcode</span>
                <input
                  type="password"
                  placeholder="Enter your upload passcode"
                  value={passcode}
                  onChange={(event) => setPasscode(event.target.value)}
                  autoComplete="current-password"
                  disabled={isSubmitting}
                />
              </label>
              <label className="checkbox-field small-check">
                <input
                  type="checkbox"
                  checked={rememberPasscode}
                  onChange={(event) => {
                    const checked = event.target.checked;
                    setRememberPasscode(checked);
                    if (!checked) clearPasscode();
                  }}
                  disabled={isSubmitting}
                />
                <span>Remember passcode on this device</span>
              </label>
            </div>
          </div>
        </div>

        {(error || statusMessage) && (
          <div className={`upload-status ${error ? 'is-error' : ''}`} role="status">
            {error || statusMessage}
          </div>
        )}

        <div className="upload-footer">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleUpload}
            disabled={isSubmitting || isProcessing || !awsReady}
          >
            {isSubmitting && statusMessage ? statusMessage : 'Upload to tonyanna.com'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default UploadModal;
