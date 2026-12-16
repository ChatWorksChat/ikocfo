import { Link } from 'react-router-dom';
import { CONSENT_BOXES } from '../lib/consent.js';

/** Render markdown-style links as React Router Links that open in new tabs. */
function LabelWithLinks({ text }) {
  const parts = text.split(/(\[[^\]]+\]\([^)]+\))/g);
  return parts.map((part, i) => {
    const m = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (m) {
      return (
        <Link
          key={i}
          to={m[2]}
          target="_blank"
          rel="noopener noreferrer"
          onClick={e => e.stopPropagation()}
        >
          {m[1]}
        </Link>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

/**
 * Reusable consent checkboxes for registration and invitation forms.
 * Props: values, onChange, errors, isCorporate
 */
export default function ConsentFields({ values, onChange, errors, isCorporate }) {
  function handleCheck(field) {
    return (e) => {
      // Prevent link clicks from toggling checkbox
      if (e.target.tagName === 'A') return;
      onChange({ ...values, [field]: !values[field] });
    };
  }

  return (
    <div className="consent-fields">
      {/* Box 1: Terms */}
      <div className="checkbox-group">
        <input
          type="checkbox"
          id="consent-acceptTerms"
          checked={!!values.acceptTerms}
          onChange={() => onChange({ ...values, acceptTerms: !values.acceptTerms })}
        />
        <label htmlFor="consent-acceptTerms" onClick={handleCheck('acceptTerms')}>
          <LabelWithLinks text={CONSENT_BOXES[0].label} />
        </label>
      </div>
      {errors?.acceptTerms && <div className="form-error consent-error">{errors.acceptTerms}</div>}

      {/* Privacy notice line */}
      <div className="consent-notice">
        <LabelWithLinks text={`Our [Privacy Notice](/privacy) explains what we collect and why. Your bank statements are processed in your browser and are never sent to us.`} />
      </div>

      {/* Box 2: Transfer */}
      <div className="checkbox-group">
        <input
          type="checkbox"
          id="consent-consentTransfer"
          checked={!!values.consentTransfer}
          onChange={() => onChange({ ...values, consentTransfer: !values.consentTransfer })}
        />
        <label htmlFor="consent-consentTransfer" onClick={handleCheck('consentTransfer')}>
          <LabelWithLinks text={CONSENT_BOXES[1].label} />
        </label>
      </div>
      {errors?.consentTransfer && <div className="form-error consent-error">{errors.consentTransfer}</div>}

      {/* Box 3: Marketing (optional) */}
      <div className="checkbox-group">
        <input
          type="checkbox"
          id="consent-marketingOptIn"
          checked={!!values.marketingOptIn}
          onChange={() => onChange({ ...values, marketingOptIn: !values.marketingOptIn })}
        />
        <label htmlFor="consent-marketingOptIn" onClick={handleCheck('marketingOptIn')}>
          <LabelWithLinks text={CONSENT_BOXES[2].label} />
        </label>
      </div>
    </div>
  );
}
