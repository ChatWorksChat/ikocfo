// Legal content — imports raw markdown, parses versions, exports for rendering
import { parseLegalMarkdown } from '../../lib/legalMarkdown.js';
import { TERMS_VERSION, PRIVACY_VERSION } from '../../lib/consent.js';

import termsRaw from '../../../docs/legal/TERMS.md?raw';
import privacyRaw from '../../../docs/legal/PRIVACY.md?raw';
import refundsRaw from '../../../docs/legal/REFUNDS.md?raw';

export { termsRaw, privacyRaw, refundsRaw };
export { TERMS_VERSION, PRIVACY_VERSION };

export const REFUNDS_VERSION = '1.0';

export const termsParsed = parseLegalMarkdown(termsRaw);
export const privacyParsed = parseLegalMarkdown(privacyRaw);
export const refundsParsed = parseLegalMarkdown(refundsRaw);
