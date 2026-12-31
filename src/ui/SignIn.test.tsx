import { readFileSync } from 'node:fs';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { fakeRepo, FAKE_CODE, type FakeRepo } from '../cloud/fakeRepo';
import { StoreProvider } from '../state/store';
import { takeJustSignedIn } from '../storage/local';
import { SignInScreen } from './SignIn';

async function open(repo: FakeRepo | null, next: string, google = false) {
  window.history.replaceState(null, '', `/login?next=${encodeURIComponent(next)}`);
  render(
    <StoreProvider repo={repo} google={google}>
      <SignInScreen next={next} />
    </StoreProvider>,
  );
  await act(async () => {});
}

async function askForCode(email = 'dot@example.test') {
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: email } });
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Email me a code' })));
}

afterEach(() => {
  cleanup();
  sessionStorage.clear();
});

describe('Log in or sign up screen (PRD v0.40)', () => {
  it('M1 says where it returns to, and asks for a real email address first', async () => {
    const repo = fakeRepo();
    await open(repo, '/settings');
    expect(screen.getByRole('heading', { name: 'Log in or sign up' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Back to Settings' }).getAttribute('href')).toBe('/settings');
    await askForCode('not-an-email');
    expect(screen.getByRole('alert').textContent).toBe('Enter an email address, like name@example.com.');
    expect(repo.sentCodes).toEqual([]);
  });

  it('M1 a wrong code says so at the field, a new code can be sent, and the email can change', async () => {
    const repo = fakeRepo();
    await open(repo, '/settings');
    await askForCode();
    expect(screen.getByRole('status').textContent).toBe('We sent a code to dot@example.test.');
    fireEvent.change(screen.getByLabelText('6-digit code'), { target: { value: '000000' } });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Log in' })));
    expect(screen.getByRole('alert').textContent).toBe('That code didn’t work. Check the newest email, or send a new code.');
    expect(screen.getByLabelText('6-digit code').getAttribute('aria-invalid')).toBe('true');

    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Send a new code' })));
    expect(repo.sentCodes).toEqual(['dot@example.test', 'dot@example.test']);
    expect(screen.getByRole('status').textContent).toBe('We sent a new code to dot@example.test.');
    expect(screen.queryByRole('alert')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Change email' }));
    expect((screen.getByLabelText('Email') as HTMLInputElement).value).toBe('dot@example.test');
  });

  it('M1 the code screen names the email people should look for', async () => {
    await open(fakeRepo(), '/');
    await askForCode();
    const subject = /subject = "(Your .+ code)"/.exec(readFileSync('supabase/config.toml', 'utf8'))?.[1];
    const help = screen.getByText(/Junk or Spam/).textContent;
    expect(subject).toBe('Your ifcancan code');
    expect(help).toContain(`“${subject}” from greetings@mail.ifcancan.app`);
  });

  it('M1 the right code signs in and returns to where the person came from', async () => {
    const repo = fakeRepo();
    repo.profiles.set('user-dot@example.test', { displayName: 'Dot', photoUrl: null });
    await open(repo, '/settings');
    await askForCode();
    fireEvent.change(screen.getByLabelText('6-digit code'), { target: { value: FAKE_CODE } });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Log in' })));
    expect(window.location.pathname + window.location.search).toBe('/settings');
    expect(takeJustSignedIn()).toBe(true);
  });

  it('M1 someone already signed in goes straight back', async () => {
    const repo = fakeRepo({ id: 'u1', email: 'dot@example.test' });
    repo.profiles.set('u1', { displayName: 'Dot', photoUrl: null });
    await open(repo, '/new');
    expect(window.location.pathname).toBe('/new');
  });

  it('M2 offers Continue with Google under the email code only when the build does, returning here', async () => {
    const repo = fakeRepo();
    await open(repo, '/new');
    expect(screen.queryByRole('button', { name: 'Continue with Google' })).toBeNull();
    cleanup();

    await open(repo, '/new', true);
    const buttons = screen.getAllByRole('button');
    const google = screen.getByRole('button', { name: 'Continue with Google' });
    expect(buttons.indexOf(google)).toBeGreaterThan(buttons.indexOf(screen.getByRole('button', { name: 'Email me a code' })));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Continue with Google' })));
    expect(repo.calls).toContain(`signInWithGoogle ${window.location.origin}/login?next=%2Fnew`);
  });

  it('M1 a build without accounts says so and offers the way back', async () => {
    await open(null, '/new');
    expect(screen.getByText(/has no account sign-in/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Back to your draft' })).toBeTruthy();
    expect(screen.queryByLabelText('Email')).toBeNull();
  });
});
