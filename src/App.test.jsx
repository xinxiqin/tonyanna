import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';

test('renders the hero heading, year chapter, and framed photos', () => {
  render(<App />);
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/love/i);
  expect(screen.getByRole('heading', { level: 2, name: '2025' })).toBeInTheDocument();
  expect(screen.getAllByRole('img')).toHaveLength(3);
  expect(screen.getByRole('button', { name: /add photo/i })).toBeInTheDocument();
});

test('opens lightbox, navigates between unique moments, and closes on Escape', () => {
  render(<App />);

  userEvent.click(
    screen.getByRole('button', { name: /view larger photo: enson/i })
  );

  const dialog = screen.getByRole('dialog');
  expect(dialog).toBeInTheDocument();
  expect(within(dialog).getByText('01 / 02')).toBeInTheDocument();

  userEvent.click(within(dialog).getByRole('button', { name: /next photo/i }));
  expect(within(dialog).getByText('02 / 02')).toBeInTheDocument();
  expect(within(dialog).getByText('UNC')).toBeInTheDocument();

  userEvent.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('opens upload modal, expands publishing settings, and closes on Escape', () => {
  render(<App />);

  userEvent.click(screen.getByRole('button', { name: /add photo/i }));
  const modal = screen.getByRole('dialog', { name: /add a photo/i });
  expect(modal).toBeInTheDocument();
  expect(within(modal).getByText(/drop a photo here/i)).toBeInTheDocument();
  expect(
    within(modal).getByRole('button', { name: /save on this device/i })
  ).toBeInTheDocument();
  expect(
    within(modal).getByRole('button', { name: /publish to tonyanna\.com/i })
  ).toBeInTheDocument();

  userEvent.click(within(modal).getByRole('button', { name: /publishing settings/i }));
  expect(within(modal).getByLabelText(/github token/i)).toBeInTheDocument();

  userEvent.keyboard('{Escape}');
  expect(screen.queryByRole('dialog', { name: /add a photo/i })).not.toBeInTheDocument();
});
