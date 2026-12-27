import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import staticMoments from './data/moments';
import HeartIcon from './components/HeartIcon';
import MomentPicture from './components/MomentPicture';
import Lightbox from './components/Lightbox';
import UploadModal from './components/UploadModal';
import {
  deleteLocalMoment,
  listLocalMoments,
  saveLocalMoment,
} from './utils/localMomentsStore';
import { loadPublishConfig, publishMomentToGitHub } from './utils/githubPublisher';
import './App.css';

function App() {
  const [localRecords, setLocalRecords] = useState([]);
  const [objectUrls, setObjectUrls] = useState({});
  const objectUrlsRef = useRef({});

  const [activeIndex, setActiveIndex] = useState(null);
  const [selectedPerson, setSelectedPerson] = useState('All');
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isPublishingId, setIsPublishingId] = useState(null);
  const [toast, setToast] = useState(null);

  const lastTriggerRef = useRef(null);
  const toastTimerRef = useRef(null);

  const showToast = useCallback((message, tone = 'info') => {
    setToast({ message, tone });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 5000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      Object.values(objectUrlsRef.current).forEach((entry) => {
        if (entry.full) URL.revokeObjectURL(entry.full);
        if (entry.thumb) URL.revokeObjectURL(entry.thumb);
      });
    };
  }, []);

  // Load any locally saved/pending photos from IndexedDB and drop copies now live in staticMoments
  useEffect(() => {
    let cancelled = false;
    const staticIds = new Set(staticMoments.map((m) => m.id));

    listLocalMoments().then(async (records) => {
      if (cancelled) return;
      const keep = [];
      for (const rec of records) {
        if (staticIds.has(rec.id)) {
          deleteLocalMoment(rec.id).catch(() => {});
        } else {
          keep.push(rec);
        }
      }
      if (keep.length > 0) {
        setLocalRecords(keep);
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  // Keep blob URLs in sync with localRecords
  useEffect(() => {
    if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
      return;
    }

    const nextMap = { ...objectUrlsRef.current };
    const activeIds = new Set(localRecords.map((r) => r.id));
    let changed = false;

    Object.keys(nextMap).forEach((id) => {
      if (!activeIds.has(id)) {
        if (nextMap[id].full) URL.revokeObjectURL(nextMap[id].full);
        if (nextMap[id].thumb) URL.revokeObjectURL(nextMap[id].thumb);
        delete nextMap[id];
        changed = true;
      }
    });

    localRecords.forEach((rec) => {
      if (!nextMap[rec.id] && rec.fullBlob) {
        const full = URL.createObjectURL(rec.fullBlob);
        const thumb = rec.thumbBlob ? URL.createObjectURL(rec.thumbBlob) : full;
        nextMap[rec.id] = { full, thumb };
        changed = true;
      }
    });

    if (changed) {
      objectUrlsRef.current = nextMap;
      setObjectUrls(nextMap);
    }
  }, [localRecords]);

  // Merge local drafts/pending publishes with static moments
  const allMoments = useMemo(() => {
    const localHydrated = localRecords.map((rec) => {
      const urls = objectUrls[rec.id] || {};
      return {
        id: rec.id,
        src: urls.full || '',
        src800: urls.thumb || urls.full || '',
        width: rec.width,
        height: rec.height,
        year: rec.year,
        date: rec.date,
        place: rec.place,
        people: rec.people || [],
        note: rec.note || '',
        alt: rec.alt || `${rec.place}, ${rec.date}`,
        featured: Boolean(rec.featured),
        isLocal: true,
        publishedCommit: rec.publishedCommit || null,
        fullBlob: rec.fullBlob,
        thumbBlob: rec.thumbBlob,
      };
    });

    return [...localHydrated, ...staticMoments];
  }, [localRecords, objectUrls]);

  const featuredMoment = useMemo(
    () => allMoments.find((m) => m.featured) || allMoments[0],
    [allMoments]
  );

  const allPeople = useMemo(() => {
    const unique = new Set();
    allMoments.forEach((m) => (m.people || []).forEach((p) => unique.add(p)));
    return ['All', ...Array.from(unique)];
  }, [allMoments]);

  const showFilters = allMoments.length >= 4 && allPeople.length > 2;

  const visibleMoments = useMemo(() => {
    if (!showFilters || selectedPerson === 'All') return allMoments;
    return allMoments.filter((m) => (m.people || []).includes(selectedPerson));
  }, [allMoments, showFilters, selectedPerson]);

  const yearGroups = useMemo(() => {
    const grouped = new Map();
    visibleMoments.forEach((m) => {
      if (!grouped.has(m.year)) grouped.set(m.year, []);
      grouped.get(m.year).push(m);
    });
    return Array.from(grouped.entries()).sort(([a], [b]) => b - a);
  }, [visibleMoments]);

  const yearLabel = useMemo(() => {
    const years = Array.from(new Set(allMoments.map((m) => m.year))).sort((a, b) => a - b);
    if (years.length === 0) return '';
    return years.length === 1 ? `${years[0]}` : `${years[0]}–${years[years.length - 1]}`;
  }, [allMoments]);

  const openLightbox = useCallback(
    (momentId, event) => {
      const index = allMoments.findIndex((m) => m.id === momentId);
      if (index === -1) return;
      lastTriggerRef.current = event?.currentTarget || null;
      setActiveIndex(index);
    },
    [allMoments]
  );

  const closeLightbox = useCallback(() => {
    setActiveIndex(null);
    const trigger = lastTriggerRef.current;
    if (trigger) {
      requestAnimationFrame(() => trigger.focus());
    }
  }, []);

  const handleSaveLocal = useCallback(
    async (record) => {
      await saveLocalMoment(record);
      setLocalRecords((prev) => {
        const filtered = prev.filter((r) => r.id !== record.id);
        return [record, ...filtered];
      });
      if (!record.publishedCommit) {
        showToast(`Saved “${record.place}” on this device.`, 'success');
      }
    },
    [showToast]
  );

  const handlePublished = useCallback(
    (moment) => {
      showToast(
        `Published “${moment.place}” to GitHub! It will appear for everyone after the site rebuilds (~1–2 min).`,
        'success'
      );
    },
    [showToast]
  );

  const handleDeleteLocal = useCallback(
    async (id) => {
      const target = localRecords.find((r) => r.id === id);
      await deleteLocalMoment(id);
      setLocalRecords((prev) => prev.filter((r) => r.id !== id));
      setActiveIndex(null);
      if (target) {
        showToast(`Removed “${target.place}” from this device.`);
      }
    },
    [localRecords, showToast]
  );

  const handlePublishLocal = useCallback(
    async (moment) => {
      const config = loadPublishConfig();
      if (!config.token.trim()) {
        setActiveIndex(null);
        setIsUploadOpen(true);
        showToast('Connect your GitHub token in Publishing settings to publish live.', 'info');
        return;
      }

      const rawRecord = localRecords.find((r) => r.id === moment.id);
      if (!rawRecord?.fullBlob) return;

      setIsPublishingId(moment.id);
      try {
        const result = await publishMomentToGitHub({
          config,
          moment: rawRecord,
          fullBlob: rawRecord.fullBlob,
          thumbBlob: rawRecord.thumbBlob || rawRecord.fullBlob,
        });
        const updated = { ...rawRecord, publishedCommit: result.commitSha };
        await saveLocalMoment(updated);
        setLocalRecords((prev) =>
          prev.map((r) => (r.id === moment.id ? updated : r))
        );
        handlePublished(rawRecord, result);
      } catch (err) {
        showToast(err.message || 'Could not publish photo.', 'error');
      } finally {
        setIsPublishingId(null);
      }
    },
    [localRecords, handlePublished, showToast]
  );

  const momentCountLabel = `${allMoments.length} ${allMoments.length === 1 ? 'moment' : 'moments'}`;

  return (
    <div className="App">
      <div className="paper-grain" aria-hidden="true" />

      <nav className="topbar" aria-label="Primary">
        <div className="topbar-inner">
          <a className="topbar-brand" href="#top">
            <span>Tony &amp; Anna</span>
          </a>
          <button
            type="button"
            className="add-photo-btn"
            onClick={() => setIsUploadOpen(true)}
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            <span>Add photo</span>
          </button>
        </div>
      </nav>

      <header id="top" className="hero">
        <div className="hero-inner">
          <div className="hero-copy">
            <p className="eyebrow">
              <span>Tony &amp; Anna</span>
              <span className="eyebrow-rule" aria-hidden="true" />
              <HeartIcon className="hero-heart" size={14} />
            </p>

            <h1>
              love<span className="dots">…</span>
              <br />
              peace<span className="dots">…</span>
            </h1>

            <p className="hero-lead">
              A quiet family journal of places we&rsquo;ve been and everyday moments worth keeping.
            </p>

            <div className="hero-meta">
              <span>{yearLabel}</span>
              <span className="meta-dot" aria-hidden="true">·</span>
              <span>{momentCountLabel}</span>
            </div>

            <div className="hero-actions">
              <a className="hero-cta" href="#journal">
                <span>Browse the journal</span>
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 5v14" />
                  <path d="M19 12l-7 7-7-7" />
                </svg>
              </a>
            </div>
          </div>

          {featuredMoment && (
            <figure className="hero-feature">
              <button
                type="button"
                className="print-button hero-frame"
                onClick={(event) => openLightbox(featuredMoment.id, event)}
                aria-label={`View larger photo: ${featuredMoment.place}, ${featuredMoment.date}`}
              >
                <div className="print-media">
                  <MomentPicture
                    moment={featuredMoment}
                    sizes="(max-width: 899px) 84vw, 400px"
                    priority
                  />
                </div>
                <div className="print-caption">
                  <span className="print-place">{featuredMoment.place}</span>
                  <span className="print-date">{featuredMoment.date}</span>
                </div>
              </button>
            </figure>
          )}
        </div>
      </header>

      <main id="journal" className="journal" aria-label="Family photo journal">
        {showFilters && (
          <nav className="filter-bar" aria-label="Filter moments by person">
            {allPeople.map((person) => (
              <button
                key={person}
                type="button"
                className={`filter-pill ${selectedPerson === person ? 'is-active' : ''}`}
                onClick={() => setSelectedPerson(person)}
                aria-pressed={selectedPerson === person}
              >
                {person}
              </button>
            ))}
          </nav>
        )}

        {yearGroups.map(([year, items]) => {
          const isDiptych =
            items.length === 2 &&
            items.some((i) => i.width >= i.height) &&
            items.some((i) => i.height > i.width);

          return (
            <section className="year-chapter" key={year} aria-labelledby={`year-${year}`}>
              <div className="chapter-header">
                <h2 id={`year-${year}`}>{year}</h2>
                <span className="chapter-rule" aria-hidden="true" />
                <span className="chapter-count">
                  {items.length} {items.length === 1 ? 'moment' : 'moments'}
                </span>
              </div>

              <div className={`chapter-grid ${isDiptych ? 'is-diptych' : ''}`}>
                {items.map((m, idx) => {
                  const isPortrait = m.height > m.width;
                  return (
                    <figure
                      className={`journal-card ${isPortrait ? 'is-portrait' : 'is-landscape'}`}
                      key={m.id}
                      style={{ '--stagger': idx }}
                    >
                      <button
                        type="button"
                        className="print-button journal-frame"
                        onClick={(event) => openLightbox(m.id, event)}
                        aria-label={`View larger photo: ${m.place}, ${m.date}`}
                      >
                        <div className="print-media">
                          <MomentPicture
                            moment={m}
                            sizes={
                              isPortrait
                                ? '(max-width: 767px) 90vw, 420px'
                                : '(max-width: 767px) 92vw, 600px'
                            }
                          />
                          {m.isLocal && (
                            <span className="local-badge">
                              {m.publishedCommit ? 'Publishing…' : 'On this device'}
                            </span>
                          )}
                        </div>
                        <figcaption className="print-caption">
                          <div className="print-caption-top">
                            <span className="print-place">{m.place}</span>
                            <span className="print-date">{m.date}</span>
                          </div>
                          {m.note && <p className="print-note">{m.note}</p>}
                        </figcaption>
                      </button>
                    </figure>
                  );
                })}
              </div>
            </section>
          );
        })}
      </main>

      <footer className="footer">
        <div className="footer-inner">
          <span className="footer-made">
            made with <HeartIcon className="footer-heart" size={12} /> · tonyanna.com
          </span>
          <span className="footer-est">Tony &amp; Anna · Est. 2025</span>
        </div>
      </footer>

      <Lightbox
        moments={allMoments}
        activeIndex={activeIndex}
        onClose={closeLightbox}
        onNavigate={setActiveIndex}
        onDeleteLocal={handleDeleteLocal}
        onPublishLocal={handlePublishLocal}
        isPublishingId={isPublishingId}
      />

      <UploadModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        onSaveLocal={handleSaveLocal}
        onPublished={handlePublished}
      />

      {toast && (
        <div
          className={`toast ${toast.tone === 'error' ? 'is-error' : ''}`}
          role="status"
          onClick={() => setToast(null)}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}

export default App;
