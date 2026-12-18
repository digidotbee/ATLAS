import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { fakeRepo } from '../cloud/fakeRepo';
import { StoreProvider } from '../state/store';
import { TripList } from './TripList';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('Homepage', () => {
  it('LAUNCH-05 signed out, offers Log in beside Start a Venture', async () => {
    render(<StoreProvider repo={fakeRepo()}><TripList /></StoreProvider>);
    await act(async () => {});
    expect(screen.getByRole('link', { name: /Start a Venture/ }).getAttribute('href')).toBe('/new');
    expect(screen.getByRole('link', { name: 'Log in' }).getAttribute('href')).toMatch(/^\/login/);
  });

  it('LAUNCH-05 signed in, shows no Log in', async () => {
    render(<StoreProvider repo={fakeRepo({ id: 'u1', email: 'dot@example.test' })}><TripList /></StoreProvider>);
    await act(async () => {});
    expect(screen.getByRole('link', { name: /Start a Venture/ })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Log in' })).toBeNull();
  });
});
