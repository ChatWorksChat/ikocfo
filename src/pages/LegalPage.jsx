import { useLocation } from 'react-router-dom';
import { Link } from 'react-router-dom';
import { termsParsed, privacyParsed, refundsParsed } from '../content/legal/index.js';
import { parseInline } from '../lib/legalMarkdown.js';

const DOCS = {
  '/terms': termsParsed,
  '/privacy': privacyParsed,
  '/refunds': refundsParsed,
};

function InlineContent({ text }) {
  const segments = parseInline(text);
  return segments.map((seg, i) => {
    if (seg.type === 'bold') return <strong key={i}>{seg.text}</strong>;
    if (seg.type === 'code') return <code key={i}>{seg.text}</code>;
    if (seg.type === 'link') {
      if (seg.href.startsWith('/')) {
        return <Link key={i} to={seg.href}>{seg.text}</Link>;
      }
      return <a key={i} href={seg.href} target="_blank" rel="noopener noreferrer">{seg.text}</a>;
    }
    return <span key={i}>{seg.text}</span>;
  });
}

function LegalBlock({ block }) {
  if (block.type === 'paragraph') {
    return <p><InlineContent text={block.text} /></p>;
  }
  if (block.type === 'list-item') {
    return <li><InlineContent text={block.text} /></li>;
  }
  if (block.type === 'blockquote') {
    return <blockquote><InlineContent text={block.text} /></blockquote>;
  }
  if (block.type === 'hr') {
    return <hr />;
  }
  if (block.type === 'table') {
    return (
      <div className="table-wrapper">
        <table>
          <thead>
            <tr>{block.headers.map((h, i) => <th key={i}><InlineContent text={h} /></th>)}</tr>
          </thead>
          <tbody>
            {block.rows.map((row, ri) => (
              <tr key={ri}>{row.map((cell, ci) => <td key={ci}><InlineContent text={cell} /></td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  return null;
}

export default function LegalPage() {
  const { pathname, hash } = useLocation();
  const doc = DOCS[pathname];

  if (!doc) {
    return (
      <div className="page-container-wide">
        <div className="glass-card" style={{ padding: 40, textAlign: 'center' }}>
          <h1>Page Not Found</h1>
          <p>The legal document you requested could not be found.</p>
        </div>
      </div>
    );
  }

  // Scroll to anchor after render
  if (hash) {
    setTimeout(() => {
      const el = document.getElementById(hash.slice(1));
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  }

  return (
    <div className="page-container-wide">
      <div className="glass-card legal-page">
        {doc.isDraft && (
          <div className="alert alert-warning" style={{ marginBottom: 24 }}>
            This document is a draft and has not been published.
          </div>
        )}

        <div className="legal-header">
          <h1>{doc.title}</h1>
          <div className="legal-meta">
            {doc.version && <span>Version {doc.version}</span>}
            {doc.effectiveDate && <span>Effective: {doc.effectiveDate}</span>}
          </div>
        </div>

        <div className="legal-body">
          {doc.sections.map(section => (
            <section key={section.id} id={section.id} className="legal-section">
              <h2>{section.heading}</h2>
              {section.blocks.map((block, bi) => (
                <LegalBlock key={bi} block={block} />
              ))}
            </section>
          ))}
        </div>

        <div style={{ marginTop: 40, textAlign: 'center' }}>
          <button
            className="btn btn-outline"
            onClick={() => window.print()}
          >
            Print this page
          </button>
        </div>
      </div>
    </div>
  );
}
