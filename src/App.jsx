import { useCallback, useMemo, useRef, useState } from 'react';
import moments from './data/moments';
import HeartIcon from './components/HeartIcon';
import MomentPicture from './components/MomentPicture';
import Lightbox from './components/Lightbox';
import './App.css';

function App() {
  const [activeIndex, setActiveIndex] = useState(null);
  const [selectedPerson, setSelectedPerson] = useState('All');
  const lastTriggerRef = useRef(null);

  const featuredMoment = useMemo(
    () => moments.find((m) => m.featured) || moments[0],
    []
  );

  const allPeople = useMemo(() => {
    const unique = new Set();
    moments.forEach((m) => (m.people || []).forEach((p) => unique.add(p)));
    return ['All', ...Array.from(unique)];
  }, []);

  // Show filter pills automatically once the album grows beyond a handful of photos
  const showFilters = moments.length >= 4 && allPeople.length > 2;

  const visibleMoments = useMemo(() => {
    if (!showFilters || selectedPerson === 'All') return moments;
    return moments.filter((m) => (m.people || []).includes(selectedPerson));
  }, [showFilters, selectedPerson]);

  const yearGroups = useMemo(() => {
    const grouped = new Map();
    visibleMoments.forEach((m) => {
      if (!grouped.has(m.year)) grouped.set(m.year, []);
      grouped.get(m.year).push(m);
    });
    return Array.from(grouped.entries()).sort(([a], [b]) => b - a);
  }, [visibleMoments]);

  const yearLabel = useMemo(() => {
    const years = Array.from(new Set(moments.map((m) => m.year))).sort((a, b) => a - b);
    if (years.length === 0) return '';
    return years.length === 1 ? `${years[0]}` : `${years[0]}–${years[years.length - 1]}`;
  }, []);

  const openLightbox = useCallback((momentId, event) => {
    const index = moments.findIndex((m) => m.id === momentId);
    if (index === -1) return;
    lastTriggerRef.current = event?.currentTarget || null;
    setActiveIndex(index);
  }, []);

  const closeLightbox = useCallback(() => {
    setActiveIndex(null);
    const trigger = lastTriggerRef.current;
    if (trigger) {
      requestAnimationFrame(() => trigger.focus());
    }
  }, []);

  const momentCountLabel = `${moments.length} ${moments.length === 1 ? 'moment' : 'moments'}`;

  return (
    <div className="App">
      <div className="paper-grain" aria-hidden="true" />

      <header className="hero">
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
        moments={moments}
        activeIndex={activeIndex}
        onClose={closeLightbox}
        onNavigate={setActiveIndex}
      />
    </div>
  );
}

export default App;
