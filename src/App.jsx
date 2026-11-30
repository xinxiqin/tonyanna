import './App.css';

const moments = [
  {
    src: '/photos/enson-2025-06-06.jpg',
    width: 1600,
    height: 1200,
    place: 'Enson',
    date: 'June 6, 2025',
    alt: 'Anna and Dad standing together in a grocery store aisle',
  },
  {
    src: '/photos/unc-2025-04-08.jpg',
    width: 1200,
    height: 1600,
    place: 'UNC',
    date: 'April 8, 2025',
    alt: 'Tony with Mom and Dad on the lawn in front of Wilson Library at UNC',
  },
];

function App() {
  return (
    <div className="App">
      <header className="hero">
        <p className="eyebrow">Tony &amp; Anna</p>
        <h1>
          love<span className="dots">…</span> peace<span className="dots">…</span>
        </h1>
        <span className="heart" aria-hidden="true">♥</span>
      </header>

      <main className="album">
        {moments.map((m) => (
          <figure className="photo" key={m.src}>
            <div className="frame">
              <img
                src={m.src}
                width={m.width}
                height={m.height}
                alt={m.alt}
                loading="lazy"
              />
            </div>
            <figcaption>
              <span className="place">{m.place}</span>
              <span className="date">{m.date}</span>
            </figcaption>
          </figure>
        ))}
      </main>

      <footer className="footer">made with ♥ · tonyanna.com</footer>
    </div>
  );
}

export default App;
