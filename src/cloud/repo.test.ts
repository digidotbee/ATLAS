import { describe, expect, it } from 'vitest';
import { toUser } from './repo';

describe('Accounts from Supabase (PRD v0.40)', () => {
  it('CREW-01 a Google account brings its name and photo only as suggestions', () => {
    expect(
      toUser({
        id: 'u1',
        email: 'dot@example.test',
        app_metadata: { provider: 'google', providers: ['google'] },
        user_metadata: { full_name: ' Dot Beene ', avatar_url: 'https://lh3.googleusercontent.com/a/x=s96-c', email: 'dot@example.test' },
      }),
    ).toEqual({ id: 'u1', email: 'dot@example.test', suggestedName: 'Dot Beene', suggestedPhotoUrl: 'https://lh3.googleusercontent.com/a/x=s96-c' });
  });

  it('CREW-01 an email-code account has no suggestions, and odd metadata is ignored', () => {
    expect(toUser({ id: 'u2', email: 'a@example.test', app_metadata: { provider: 'email', providers: ['email'] }, user_metadata: { name: 'Typed' } })).toEqual({
      id: 'u2',
      email: 'a@example.test',
    });
    expect(
      toUser({ id: 'u3', app_metadata: { providers: ['email', 'google'] }, user_metadata: { name: 'x'.repeat(80), picture: 'http://insecure.example/p.jpg' } }),
    ).toEqual({ id: 'u3', email: '', suggestedName: 'x'.repeat(60) });
    expect(toUser(null)).toBeNull();
  });
});
