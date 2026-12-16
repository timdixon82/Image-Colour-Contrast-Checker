/**
 * The page footer: version and links.
 *
 * @module ui/footer
 */

import { FOOTER_TEXT, REPO_URL } from '../export/strings.js';

const separator = () => {
  const s = document.createElement('span');
  s.className = 'sep';
  s.setAttribute('aria-hidden', 'true');
  s.textContent = '·';
  return s;
};

// sendReferrer drops `noreferrer` (keeping `noopener`) so the destination
// sees this site as the referrer — used for the timdixon.net links.
const link = (href, text, sendReferrer) => Object.assign(document.createElement('a'),
  { href, target: '_blank', rel: sendReferrer ? 'noopener' : 'noopener noreferrer', textContent: text });
const sameTabLink = (href, text) => Object.assign(document.createElement('a'), { href, textContent: text });

export function renderFooter(el, version) {
  if (!el) return;
  el.append(
    `v${version}`,
    separator(), link(REPO_URL, FOOTER_TEXT.source),
    separator(), link(`${REPO_URL}/blob/main/LICENSE`, FOOTER_TEXT.licence),
    separator(), link(`${REPO_URL}#dependencies-and-licensing`, FOOTER_TEXT.thirdParty),
    separator(), sameTabLink('./privacy.html', FOOTER_TEXT.privacy), /* same-site: no new tab (finding 10) */
    separator(), link('https://www.timdixon.net/contact/', FOOTER_TEXT.contact, true),
    separator(), link('https://timdixon.net', FOOTER_TEXT.owner, true)
  );
}
