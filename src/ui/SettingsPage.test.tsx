import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { fakeRepo } from '../cloud/fakeRepo';
import { StoreProvider, useVentures } from '../state/store';
import { ProfilePage } from './ProfilePage';
import { SettingsPage } from './SettingsPage';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

it('Settings keeps the GitHub Gist closed until it’s opened (PRD v0.84)', () => {
  render(<StoreProvider repo={fakeRepo()}><SettingsPage /></StoreProvider>);
  const gist = screen.getByRole('button', { name: /GitHub Gist/ });
  expect(gist.getAttribute('aria-expanded')).toBe('false');
  expect(screen.getByLabelText('GitHub token').closest('[inert]')).toBeTruthy();
  fireEvent.click(gist);
  expect(gist.getAttribute('aria-expanded')).toBe('true');
  expect(screen.getByLabelText('GitHub token').closest('[inert]')).toBeNull();
});

function SavedProfile() {
  return <output>{JSON.stringify(useVentures().data.profile)}</output>;
}

it('LAUNCH-04 Family profile asks only for the usual numbers and leaves earlier answers alone', () => {
  render(<StoreProvider repo={fakeRepo()}><ProfilePage /><SavedProfile /></StoreProvider>);
  const saved = () => JSON.parse(screen.getByRole('status').textContent ?? '{}');
  const { interests } = saved();
  fireEvent.change(screen.getByLabelText('Usual adults'), { target: { value: '3' } });
  expect(saved()).toMatchObject({ defaultAdults: 3, interests });
  expect(interests.length).toBeGreaterThan(0);
  expect(screen.queryByLabelText(/Family name|Home airport|Anything else/)).toBeNull();
});
