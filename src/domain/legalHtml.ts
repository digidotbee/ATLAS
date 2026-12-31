/**
 * The privacy policy and terms (docs/legal/) as HTML (D14). The app's page and the file the site serves before
 * any script runs (vite.config.ts) both use it, so neither can differ from the reviewed text. It reads only the
 * Markdown those two files use: headings, paragraphs, bullets one level deep inside another, bold and links.
 */
export const LEGAL_TITLES = { privacy: 'Privacy Policy', terms: 'Terms of Service' } as const;
export type LegalName = keyof typeof LEGAL_TITLES;

export function legalHtml(text: string, base = '/'): string {
  return text.replace(/<!--[\s\S]*?-->/g, '').trim().split(/\n{2,}/).map((block) => {
    const heading = /^(##?) (.+)$/.exec(block);
    if (heading) return `<h${heading[1].length}>${inline(heading[2], base)}</h${heading[1].length}>`;
    if (!block.startsWith('- ')) return `<p>${inline(block, base)}</p>`;
    return `<ul>${block.split(/\n(?=- )/).map((item) => {
      const [first, ...inner] = item.split(/\n {2}- /);
      return `<li>${inline(first.slice(2), base)}${inner.length ? `<ul>${inner.map((line) => `<li>${inline(line, base)}</li>`).join('')}</ul>` : ''}</li>`;
    }).join('')}</ul>`;
  }).join('\n');
}

/** Bold, links, addresses to write to, and in a draft whatever is still in [[brackets]]. */
function inline(text: string, base: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
    .replace(/\[\[[^\]]+\]\]/g, '<mark>$&</mark>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(?<!\[)\[([^[\]]+)\]\(([^)]+)\)/g, (_, words: string, to: string) => `<a href="${to === 'privacy.md' ? `${base}privacy` : to}">${words}</a>`)
    .replace(/[\w.]+@[\w.]+\w/g, '<a href="mailto:$&">$&</a>');
}
