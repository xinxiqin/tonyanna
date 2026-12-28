import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import staticMoments from './data/moments';
import HeartIcon from './components/HeartIcon';
import MomentPicture from './components/MomentPicture';
import Lightbox from './components/Lightbox';
import UploadModal from './components/UploadModal';
import {
  deleteCloudMoment,
  fetchCloudMoments,
  isAwsConfigured,
  loadSavedPasscode,
} from './utils/awsApi';
import './App.css';

function App() {
  const [cloudMoments, setCloudMoments] = useState([]);
  const [activeIndex, setActiveIndex] = useState(null);
  const [selectedPerson, setSelectedPerson] = useState('All');
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isDeletingId, setIsDeletingId] = useState(null);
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
    };
  }, []);

  useEffect(() => {
    if (!isAwsConfigured()) return undefined;
    let cancelled = false;

    fetchCloudMoments()
      .then((items) => {
        if (!cancelled && items.length > 0) {
          setCloudMoments(items);
        }
      })
      .catch(() => {
        // Keep showing built-in photos silently if network is temporarily unavailable
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const allMoments = useMemo(() => {
    const cloudHydrated = cloudMoments.map((m) => ({ ...m, isCloud: true }));
    return [...cloudHydrated, ...staticMoments];
  }, [cloudMoments]);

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

  const handleUploaded = useCallback(
    (savedMoment) => {
      setCloudMoments((prev) => {
        const cleaned = savedMoment.featured
          ? prev.map((m) => ({ ...m, featured: false }))
          : prev;
        return [savedMoment, ...cleaned.filter((m) => m.id !== savedMoment.id)];
      });
      showToast(`Uploaded “${savedMoment.place}” — it is now live for everyone.`, 'success');
    },
    [showToast]
  );

  const handleDeleteCloud = useCallback(
    async (moment) => {
      const confirmed = window.confirm(
        `Delete “${moment.place}” (${moment.date}) from tonyanna.com for everyone?`
      );
      if (!confirmed) return;

      let passcode = loadSavedPasscode();
      if (!passcode) {
        passcode = window.prompt('Enter your family passcode to delete this photo:') || '';
      }
      if (!passcode.trim()) return;

      setIsDeletingId(moment.id);
      try {
        await deleteCloudMoment({ id: moment.id, passcode: passcode.trim() });
        setCloudMoments((prev) => prev.filter((m) => m.id !== moment.id));
        setActiveIndex(null);
        showToast(`Deleted “${moment.place}”.`);
      } catch (err) {
        showToast(err.message || 'Could not delete photo.', 'error');
      } finally {
        setIsDeletingId(null);
      }
    },
    [showToast]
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
            <figure
              className={`hero-feature ${
                featuredMoment.height > featuredMoment.width ? 'is-portrait' : 'is-landscape'
              }`}
            >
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
        onDeleteCloud={handleDeleteCloud}
        isDeletingId={isDeletingId}
      />

      <UploadModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        onUploaded={handleUploaded}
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
