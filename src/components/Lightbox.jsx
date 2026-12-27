import { useEffect, useRef } from 'react';
import MomentPicture from './MomentPicture';

function Lightbox({
  moments,
  activeIndex,
  onClose,
  onNavigate,
  onDeleteLocal,
  onPublishLocal,
  isPublishingId,
}) {
  const closeButtonRef = useRef(null);
  const isOpen = activeIndex !== null && activeIndex >= 0 && activeIndex < moments.length;
  const moment = isOpen ? moments[activeIndex] : null;
  const total = moments.length;

  useEffect(() => {
    if (!isOpen) return undefined;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      } else if (event.key === 'ArrowRight' && total > 1) {
        onNavigate((activeIndex + 1) % total);
      } else if (event.key === 'ArrowLeft' && total > 1) {
        onNavigate((activeIndex - 1 + total) % total);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, activeIndex, total, onClose, onNavigate]);

  if (!isOpen || !moment) return null;

  const isPortrait = moment.height > moment.width;
  const counterLabel = `${String(activeIndex + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
  const isBusy = isPublishingId === moment.id;

  return (
    <div
      className="lightbox"
      role="dialog"
      aria-modal="true"
      aria-label={`${moment.place}, ${moment.date}`}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="lightbox-topbar">
        <span className="lightbox-counter">
          {counterLabel}
          {moment.isLocal && !moment.publishedCommit && ' · Saved on this device'}
          {moment.isLocal && moment.publishedCommit && ' · Publishing…'}
        </span>
        <button
          ref={closeButtonRef}
          type="button"
          className="lightbox-close"
          onClick={onClose}
          aria-label="Close photo viewer"
        >
          <span aria-hidden="true">×</span>
        </button>
      </div>

      <div className="lightbox-stage">
        {total > 1 && (
          <button
            type="button"
            className="lightbox-nav lightbox-prev"
            onClick={() => onNavigate((activeIndex - 1 + total) % total)}
            aria-label="Previous photo"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </button>
        )}

        <figure className={`lightbox-figure ${isPortrait ? 'is-portrait' : 'is-landscape'}`}>
          <MomentPicture
            moment={moment}
            sizes={
              isPortrait ? '(max-width: 768px) 90vw, 72vh' : '(max-width: 768px) 92vw, 82vw'
            }
            priority
            className="lightbox-image"
          />
          <figcaption className="lightbox-caption">
            <div className="lightbox-meta">
              <span className="lightbox-place">{moment.place}</span>
              <span className="lightbox-dot" aria-hidden="true">·</span>
              <span className="lightbox-date">{moment.date}</span>
            </div>
            {moment.note && <p className="lightbox-note">{moment.note}</p>}

            {moment.isLocal && (
              <div className="lightbox-actions">
                {!moment.publishedCommit && onPublishLocal && (
                  <button
                    type="button"
                    className="lightbox-action-btn is-primary"
                    onClick={() => onPublishLocal(moment)}
                    disabled={isBusy}
                  >
                    {isBusy ? 'Publishing…' : 'Publish to tonyanna.com'}
                  </button>
                )}
                {onDeleteLocal && (
                  <button
                    type="button"
                    className="lightbox-action-btn"
                    onClick={() => onDeleteLocal(moment.id)}
                    disabled={isBusy}
                  >
                    Delete
                  </button>
                )}
              </div>
            )}
          </figcaption>
        </figure>

        {total > 1 && (
          <button
            type="button"
            className="lightbox-nav lightbox-next"
            onClick={() => onNavigate((activeIndex + 1) % total)}
            aria-label="Next photo"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M9 18l6-6-6-6" />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
}

export default Lightbox;
