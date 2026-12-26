import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { fakeRepo, FAKE_CODE, type FakeRepo } from '../cloud/fakeRepo';
import { StoreProvider } from '../state/store';
import { takeJustSignedIn } from '../storage/local';
import { SettingsPage } from './SettingsPage';
import { SignInScreen } from './SignIn';

// jsdom has no image decoding or canvas: the photo helpers stand in with small JPEG blobs.
vi.mock('./photo', () => {
  class PhotoError extends Error {}
  return {
    PhotoError,
    PHOTO_SIZE: 256,
    squarePhoto: vi.fn(async (file: Blob) => {
      if ((file as File).name === 'notes.txt') throw new PhotoError('That file isn’t a photo ifcancan can read. Try a JPEG or PNG.');
      return new Blob(['jpeg'.repeat(10)], { type: 'image/jpeg' });
    }),
    photoFromUrl: vi.fn(async () => new Blob(['google'.repeat(5)], { type: 'image/jpeg' })),
  };
});

beforeAll(() => {
  let n = 0;
  URL.createObjectURL = () => `blob:preview-${++n}`;
  URL.revokeObjectURL = () => undefined;
});

afterEach(() => {
  cleanup();
  sessionStorage.clear();
});

async function signUp(repo: FakeRepo, next = '/settings', email = 'new@example.test') {
  window.history.replaceState(null, '', `/login?next=${encodeURIComponent(next)}`);
  render(
    <StoreProvider repo={repo}>
      <SignInScreen next={next} />
    </StoreProvider>,
  );
  await act(async () => {});
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: email } });
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Email me a code' })));
  fireEvent.change(screen.getByLabelText('6-digit code'), { target: { value: FAKE_CODE } });
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Log in' })));
}

describe('The sign-up step, What should we call you? (M2, PRD v0.40)', () => {
  it('CREW-01 a new account is asked for a name and an optional photo, then returns where it came from', async () => {
    const repo = fakeRepo();
    await signUp(repo, '/new');
    expect(screen.getByRole('heading', { name: 'What should we call you?' })).toBeTruthy();
    expect(window.location.pathname).toBe('/login');
    expect((screen.getByLabelText('Display name') as HTMLInputElement).value).toBe('');
    expect(screen.getByRole('button', { name: 'Add a photo (optional)' })).toBeTruthy();
    expect(screen.getByLabelText('Display name').getAttribute('aria-describedby')).toContain('guide');
    expect(screen.getByText(/Your Crew sees your name and any photo you add\. If you plan a Venture, your first name also appears in invitation previews and shared calendars\./)).toBeTruthy();

    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Return to my Venture' })));
    expect(screen.getByRole('alert').textContent).toBe('Enter your name.');
    expect(screen.getByLabelText('Display name').getAttribute('aria-invalid')).toBe('true');
    expect(repo.profiles.size).toBe(0);

    fireEvent.change(screen.getByLabelText('Display name'), { target: { value: '  Linda  ' } });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Return to my Venture' })));
    expect(repo.profiles.get('user-new@example.test')).toEqual({ displayName: 'Linda', photoUrl: null });
    expect(window.location.pathname).toBe('/new');
    expect(takeJustSignedIn()).toBe(true);
  });

  it('CREW-01 an account that already has a name skips the step', async () => {
    const repo = fakeRepo();
    repo.profiles.set('user-new@example.test', { displayName: 'Linda', photoUrl: null });
    await signUp(repo);
    expect(screen.queryByRole('heading', { name: 'What should we call you?' })).toBeNull();
    expect(window.location.pathname).toBe('/settings');
  });

  it('CREW-01 Google’s name and photo are suggestions the person can keep', async () => {
    const repo = fakeRepo();
    repo.nextUser = { suggestedName: 'Dot Beene', suggestedPhotoUrl: 'https://lh3.googleusercontent.com/a/x=s96-c' };
    await signUp(repo);
    expect((screen.getByLabelText('Display name') as HTMLInputElement).value).toBe('Dot Beene');
    expect(document.querySelector('.profile-preview-avatar img')?.getAttribute('src')).toMatch(/^blob:preview-/);
    expect(screen.getByRole('button', { name: 'Change photo' })).toBeTruthy();
    // Nothing is kept until the person continues.
    expect(repo.profiles.size).toBe(0);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save and continue' })));
    expect(repo.profiles.get('user-new@example.test')).toEqual({ displayName: 'Dot Beene', photoUrl: 'blob:30' });
  });

  it('CREW-01 Google’s photo is dropped when the person removes it, and the name can change', async () => {
    const repo = fakeRepo();
    repo.nextUser = { suggestedName: 'Dot Beene', suggestedPhotoUrl: 'https://lh3.googleusercontent.com/a/x=s96-c' };
    await signUp(repo);
    fireEvent.click(screen.getByRole('button', { name: 'Remove photo' }));
    expect(document.querySelector('.profile-preview-avatar img')).toBeNull();
    expect(document.querySelector('.profile-preview-avatar')?.textContent).toBe('D');
    // The initial follows the name as it's typed.
    fireEvent.change(screen.getByLabelText('Display name'), { target: { value: 'linda' } });
    expect(document.querySelector('.profile-preview-avatar')?.textContent).toBe('L');
    // With no name and no photo, the avatar shows the wave gradient and no letter.
    fireEvent.change(screen.getByLabelText('Display name'), { target: { value: '  ' } });
    expect(document.querySelector('.profile-preview-avatar')?.textContent).toBe('');
    expect(document.querySelector('.profile-preview-avatar')?.classList.contains('is-blank')).toBe(true);
    fireEvent.change(screen.getByLabelText('Display name'), { target: { value: 'Dot' } });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save and continue' })));
    expect(repo.profiles.get('user-new@example.test')).toEqual({ displayName: 'Dot', photoUrl: null });
  });

  it('CREW-01 a chosen photo is shown before saving, and a file that isn’t a photo says so', async () => {
    const repo = fakeRepo();
    await signUp(repo);
    const input = screen.getByLabelText('Choose a photo');
    await act(async () => fireEvent.change(input, { target: { files: [new File(['x'], 'notes.txt', { type: 'text/plain' })] } }));
    expect(screen.getByRole('alert').textContent).toBe('That file isn’t a photo ifcancan can read. Try a JPEG or PNG.');
    expect(document.querySelector('.profile-preview-avatar img')).toBeNull();

    await act(async () => fireEvent.change(input, { target: { files: [new File(['x'], 'me.heic', { type: 'image/heic' })] } }));
    expect(document.querySelector('.profile-preview-avatar img')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.change(screen.getByLabelText('Display name'), { target: { value: 'Linda' } });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save and continue' })));
    expect(repo.profiles.get('user-new@example.test')).toEqual({ displayName: 'Linda', photoUrl: 'blob:40' });
  });

  it('CREW-01 a failed save stays on the step with the reason', async () => {
    const repo = fakeRepo();
    await signUp(repo);
    fireEvent.change(screen.getByLabelText('Display name'), { target: { value: 'Linda' } });
    repo.failNext = true;
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save and continue' })));
    expect(screen.getByRole('alert').textContent).toMatch(/Couldn't save your name and photo/);
    expect(window.location.pathname).toBe('/login');
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save and continue' })));
    expect(window.location.pathname).toBe('/settings');
  });
});

describe('Use another account (M2)', () => {
  it('CREW-01 signs out on this device and returns to the email step, keeping where to go back to', async () => {
    const repo = fakeRepo();
    await signUp(repo, '/new');
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Use another account' })));
    expect(repo.calls).toContain('signOut');
    expect(screen.getByRole('heading', { name: 'Log in or sign up' })).toBeTruthy();
    expect((screen.getByLabelText('Email') as HTMLInputElement).value).toBe('');
    expect(screen.getByRole('link', { name: 'Back to your draft' })).toBeTruthy();
    expect(repo.profiles.size).toBe(0);
  });
});

describe('Your account in Settings (M2)', () => {
  async function openSettings(repo: FakeRepo) {
    window.history.replaceState(null, '', '/settings');
    render(
      <StoreProvider repo={repo}>
        <SettingsPage />
      </StoreProvider>,
    );
    await act(async () => {});
  }

  it('CREW-01 shows the account’s name and lets the person change it and their photo', async () => {
    const repo = fakeRepo({ id: 'u1', email: 'linda@example.test' });
    repo.profiles.set('u1', { displayName: 'Linda', photoUrl: 'https://storage.example/u1/a.jpg' });
    await openSettings(repo);
    expect(screen.getByText('Linda')).toBeTruthy();
    expect(document.querySelector('.profile-avatar img')?.getAttribute('src')).toBe('https://storage.example/u1/a.jpg');

    fireEvent.click(screen.getByRole('button', { name: 'Change name or photo' }));
    expect((screen.getByLabelText('Display name') as HTMLInputElement).value).toBe('Linda');
    fireEvent.change(screen.getByLabelText('Display name'), { target: { value: 'Linda K' } });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save' })));
    // The photo was kept as it was.
    expect(repo.profiles.get('u1')).toEqual({ displayName: 'Linda K', photoUrl: 'https://storage.example/u1/a.jpg' });
    expect(screen.getByText('Linda K')).toBeTruthy();
    expect(screen.queryByLabelText('Your name')).toBeNull();
  });

  it('CREW-01 an account that skipped the step can add its name there', async () => {
    const repo = fakeRepo({ id: 'u1', email: 'linda@example.test' });
    await openSettings(repo);
    fireEvent.click(screen.getByRole('button', { name: 'Add your name and photo' }));
    fireEvent.change(screen.getByLabelText('Display name'), { target: { value: 'Linda' } });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save' })));
    expect(repo.profiles.get('u1')).toEqual({ displayName: 'Linda', photoUrl: null });
  });
});
