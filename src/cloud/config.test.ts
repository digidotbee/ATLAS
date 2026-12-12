import { describe, expect, it } from 'vitest';
import { readCloudConfig } from './config';

describe('M1 cloud settings', () => {
  it('M1 stays browser-only when the build has no Supabase project', () => {
    expect(readCloudConfig({})).toEqual({ state: 'off' });
    expect(readCloudConfig({ VITE_SUPABASE_URL: ' ', VITE_SUPABASE_PUBLISHABLE_KEY: '' })).toEqual({ state: 'off' });
  });

  it('M1 accepts the project URL with its publishable key', () => {
    expect(readCloudConfig({ VITE_SUPABASE_URL: 'http://127.0.0.1:54321', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_abc' })).toEqual({
      state: 'on',
      url: 'http://127.0.0.1:54321',
      publishableKey: 'sb_publishable_abc',
      google: false,
    });
  });

  it('M2 offers Continue with Google only when the build turns it on (PRD v0.40)', () => {
    const base = { VITE_SUPABASE_URL: 'https://x.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_abc' };
    expect(readCloudConfig({ ...base, VITE_GOOGLE_SIGN_IN: 'on' })).toMatchObject({ state: 'on', google: true });
    expect(readCloudConfig({ ...base, VITE_GOOGLE_SIGN_IN: 'yes' })).toMatchObject({ state: 'on', google: false });
  });

  it('M1 refuses the legacy anon key, secret keys and half-set builds', () => {
    const anon = readCloudConfig({ VITE_SUPABASE_URL: 'https://x.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'eyJhbGciOi.legacy' });
    expect(anon).toMatchObject({ state: 'invalid', message: expect.stringContaining('publishable key') });
    expect(readCloudConfig({ VITE_SUPABASE_URL: 'https://x.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_abc' }).state).toBe('invalid');
    expect(readCloudConfig({ VITE_SUPABASE_URL: 'https://x.supabase.co' }).state).toBe('invalid');
    expect(readCloudConfig({ VITE_SUPABASE_URL: 'not a url', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_abc' }).state).toBe('invalid');
  });
});
