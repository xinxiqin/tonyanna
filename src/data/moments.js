// Add new family moments here — the journal groups entries by year automatically
// and adapts each print frame to portrait or landscape orientation.
const moments = [
  // @moments-entries
  {
    id: 'enson-2025-06-06',
    src: '/photos/enson-2025-06-06.jpg',
    src800: '/photos/enson-2025-06-06-800.jpg',
    width: 1600,
    height: 1200,
    year: 2025,
    date: 'June 6, 2025',
    place: 'Enson',
    people: ['Anna', 'Dad'],
    note: 'Anna and Dad in aisle 3.',
    alt: 'Anna and Dad standing together in a grocery store aisle at Enson',
    featured: false,
  },
  {
    id: 'unc-2025-04-08',
    src: '/photos/unc-2025-04-08.jpg',
    src800: '/photos/unc-2025-04-08-800.jpg',
    width: 1200,
    height: 1600,
    year: 2025,
    date: 'April 8, 2025',
    place: 'UNC',
    people: ['Tony', 'Mom', 'Dad'],
    note: 'Late afternoon light in front of Wilson Library.',
    alt: 'Tony with Mom and Dad on the lawn in front of Wilson Library at UNC',
    featured: true,
  },
];

export default moments;
