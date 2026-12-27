import { useEffect, useRef, useState } from 'react';
import {
  createMomentId,
  formatIsoDate,
  getDefaultIsoDate,
  processPhotoFile,
} from '../utils/imageProcessor';
import {
  clearPublishConfig,
  loadPublishConfig,
  publishMomentToGitHub,
  savePublishConfig,
} from '../utils/githubPublisher';

const DEFAULT_PEOPLE = ['Tony', 'Anna', 'Mom', 'Dad'];

function UploadModal({ isOpen, onClose, onSaveLocal, onPublished }) {
  const fileInputRef = useRef(null);
  const dialogRef = useRef(null);

  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [error, setError] = useState('');

  const [processed, setProcessed] = useState(null); // { width, height, fullBlob, thumbBlob }
  const [previewUrl, setPreviewUrl] = useState('');

  const [place, setPlace] = useState('');
  const [isoDate, setIsoDate] = useState(getDefaultIsoDate());
  const [people, setPeople] = useState([]);
  const [customPerson, setCustomPerson] = useState('');
  const [note, setNote] = useState('');
  const [featured, setFeatured] = useState(false);

  const [showPublishSettings, setShowPublishSettings] = useState(false);
  const [publishConfig, setPublishConfig] = useState(() => loadPublishConfig());

  useEffect(() => {
    if (!isOpen) return undefined;
    setPublishConfig(loadPublishConfig());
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
    setStatusMessage('Resizing photo…');

    try {
      const result = await processPhotoFile(file);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      const nextUrl = URL.createObjectURL(result.thumbBlob);
      setProcessed(result);
      setPreviewUrl(nextUrl);
      setIsoDate(getDefaultIsoDate(file));
      setStatusMessage('');
    } catch (err) {
      setError(err.message || 'Could not process this image.');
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

  const buildMomentData = () => {
    const cleanPlace = place.trim();
    if (!processed) {
      setError('Please choose a photo first.');
      return null;
    }
    if (!cleanPlace) {
      setError('Please add a place or title for this moment.');
      return null;
    }

    const displayDate = formatIsoDate(isoDate);
    const year = Number((isoDate || '').slice(0, 4)) || new Date().getFullYear();
    const id = createMomentId(cleanPlace, isoDate);
    const peopleText = people.length > 0 ? people.join(', ') : 'Family';
    const alt = note.trim()
      ? `${peopleText} at ${cleanPlace} — ${note.trim()}`
      : `${peopleText} at ${cleanPlace} on ${displayDate}`;

    return {
      id,
      width: processed.width,
      height: processed.height,
      year,
      date: displayDate,
      place: cleanPlace,
      people,
      note: note.trim(),
      alt,
      featured,
      createdAt: Date.now(),
    };
  };

  const handleSaveLocal = async () => {
    setError('');
    const moment = buildMomentData();
    if (!moment) return;

    setIsSubmitting(true);
    setStatusMessage('Saving on this device…');
    try {
      await onSaveLocal({
        ...moment,
        fullBlob: processed.fullBlob,
        thumbBlob: processed.thumbBlob,
      });
      resetForm();
      onClose();
    } catch (err) {
      setError(err.message || 'Could not save photo.');
    } finally {
      setIsSubmitting(false);
      setStatusMessage('');
    }
  };

  const handlePublish = async () => {
    setError('');
    const moment = buildMomentData();
    if (!moment) return;

    if (!publishConfig.token.trim()) {
      setShowPublishSettings(true);
      setError('Add your GitHub token below once to publish directly to tonyanna.com.');
      return;
    }

    setIsSubmitting(true);
    try {
      savePublishConfig(publishConfig);
      const result = await publishMomentToGitHub({
        config: publishConfig,
        moment,
        fullBlob: processed.fullBlob,
        thumbBlob: processed.thumbBlob,
        onProgress: setStatusMessage,
      });

      // Keep it visible locally immediately while the live site rebuilds
      await onSaveLocal({
        ...moment,
        fullBlob: processed.fullBlob,
        thumbBlob: processed.thumbBlob,
        publishedCommit: result.commitSha,
      });
      onPublished?.(moment, result);
      resetForm();
      onClose();
    } catch (err) {
      setError(err.message || 'Could not publish photo to GitHub.');
    } finally {
      setIsSubmitting(false);
      setStatusMessage('');
    }
  };

  const handleForgetToken = () => {
    clearPublishConfig();
    setPublishConfig((prev) => ({ ...prev, token: '' }));
  };

  const allChips = Array.from(new Set([...DEFAULT_PEOPLE, ...people]));
  const hasToken = Boolean(publishConfig.token.trim());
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
      <div className="upload-modal" ref={dialogRef}>
        <div className="upload-header">
          <div>
            <p className="upload-eyebrow">New moment</p>
            <h2 id="upload-modal-title">Add a photo</h2>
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

        <div className="upload-body">
          <div className="upload-preview-col">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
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
                  {isProcessing ? 'Preparing photo…' : 'Drop a photo here'}
                </p>
                <p className="dropzone-sub">or click to choose from your device</p>
              </div>
            ) : (
              <div className="preview-print">
                <div className="print-media">
                  <img src={previewUrl} alt={place || 'Selected photo preview'} />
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
                  Choose a different photo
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

            <div className="publish-settings">
              <button
                type="button"
                className="settings-toggle"
                onClick={() => setShowPublishSettings((prev) => !prev)}
                aria-expanded={showPublishSettings}
              >
                <span>
                  Publishing settings {hasToken ? '· Connected' : '· Not connected'}
                </span>
                <span aria-hidden="true">{showPublishSettings ? '−' : '+'}</span>
              </button>

              {showPublishSettings && (
                <div className="settings-panel">
                  <p className="settings-help">
                    To publish straight to <strong>tonyanna.com</strong> for everyone, paste a
                    fine-grained GitHub token with <strong>Contents: Read and write</strong>{' '}
                    access to <code>{publishConfig.owner}/{publishConfig.repo}</code>. It stays
                    only in this browser.
                  </p>
                  <label className="field">
                    <span className="field-label">GitHub Token</span>
                    <input
                      type="password"
                      placeholder="github_pat_..."
                      value={publishConfig.token}
                      onChange={(event) => {
                        const next = { ...publishConfig, token: event.target.value };
                        setPublishConfig(next);
                        savePublishConfig(next);
                      }}
                      autoComplete="off"
                    />
                  </label>
                  <div className="settings-row">
                    <label className="field">
                      <span className="field-label">Owner</span>
                      <input
                        type="text"
                        value={publishConfig.owner}
                        onChange={(event) => {
                          const next = { ...publishConfig, owner: event.target.value };
                          setPublishConfig(next);
                          savePublishConfig(next);
                        }}
                      />
                    </label>
                    <label className="field">
                      <span className="field-label">Repo</span>
                      <input
                        type="text"
                        value={publishConfig.repo}
                        onChange={(event) => {
                          const next = { ...publishConfig, repo: event.target.value };
                          setPublishConfig(next);
                          savePublishConfig(next);
                        }}
                      />
                    </label>
                    <label className="field">
                      <span className="field-label">Branch</span>
                      <input
                        type="text"
                        value={publishConfig.branch}
                        onChange={(event) => {
                          const next = { ...publishConfig, branch: event.target.value };
                          setPublishConfig(next);
                          savePublishConfig(next);
                        }}
                      />
                    </label>
                  </div>
                  {hasToken && (
                    <button
                      type="button"
                      className="btn-link"
                      onClick={handleForgetToken}
                    >
                      Forget saved token
                    </button>
                  )}
                </div>
              )}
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
            onClick={handleSaveLocal}
            disabled={isSubmitting || isProcessing}
          >
            Save on this device
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handlePublish}
            disabled={isSubmitting || isProcessing}
          >
            {isSubmitting && statusMessage ? statusMessage : 'Publish to tonyanna.com'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default UploadModal;
