import { legalReady } from './legal';
import { href } from './router';

/**
 * What logging in or answering agrees to, beside the button that does it (D14). The links open a
 * new tab, so nobody loses what they've typed.
 */
export function AgreeNote({ doing }: { doing: 'continuing' | 'answering' }) {
  if (!legalReady) return null;
  const link = (page: 'terms' | 'privacy', words: string) => <a href={href({ page })} target="_blank" rel="noopener">{words}</a>;
  return <p className="agree-note">By {doing}, you agree to the {link('terms', 'Terms')} and {link('privacy', 'Privacy Policy')}.</p>;
}
