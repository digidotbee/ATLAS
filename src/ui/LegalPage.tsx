import { useEffect } from 'react';
import privacy from '../../docs/legal/privacy.md?raw';
import terms from '../../docs/legal/terms.md?raw';
import { LEGAL_TITLES, legalHtml, type LegalName } from '../domain/legalHtml';
import { BASE } from './router';

const HTML = { privacy: legalHtml(privacy, BASE), terms: legalHtml(terms, BASE) };

/** The privacy policy or the terms (D14), drawn from docs/legal/. */
export function LegalPage({ name }: { name: LegalName }) {
  useEffect(() => {
    const before = document.title;
    document.title = `${LEGAL_TITLES[name]} · ifcancan`;
    return () => { document.title = before; };
  }, [name]);
  return <main className="page narrow legal-page" dangerouslySetInnerHTML={{ __html: HTML[name] }} />;
}
