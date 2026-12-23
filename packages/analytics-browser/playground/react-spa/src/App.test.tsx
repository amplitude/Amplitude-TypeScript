import { fireEvent, render, screen } from '@testing-library/react';
import App from './App';

test('navigates between the playground hash routes', async () => {
  window.location.hash = '#/home';
  render(<App />);
  expect(screen.getByRole('button', { name: 'Track' })).toBeInTheDocument();

  fireEvent.click(screen.getByRole('link', { name: 'Other' }));
  expect(await screen.findByRole('button', { name: 'Identify' })).toBeInTheDocument();
  expect(window.location.hash).toBe('#/other');
});
