import { render, screen } from '@testing-library/react';
import App from './App';

test('renders the heading and photos', () => {
  render(<App />);
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/love/i);
  expect(screen.getAllByRole('img')).toHaveLength(2);
});
