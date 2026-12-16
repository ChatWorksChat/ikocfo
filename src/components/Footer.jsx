import { Link } from 'react-router-dom';
import { isAuthenticated } from '../lib/auth.js';

export default function Footer() {
  const authed = isAuthenticated();

  return (
    <footer className="footer">
      <div className="footer-inner">
        <div className="footer-grid">
          <div className="footer-brand">
            <img src="/logo.png" alt="IKO CFO" className="footer-logo-img" />
            <h3>IKO CFO</h3>
            <p>
              Expert financial advisory with 20+ years of experience.
              Helping businesses and individuals understand their true
              cost of borrowing.
            </p>
          </div>

          <div className="footer-col">
            <h4>Product</h4>
            <Link to="/calculator">Overdraft Audit</Link>
            <Link to="/pricing">Pricing</Link>
            {authed ? (
              <Link to="/dashboard">Dashboard</Link>
            ) : (
              <Link to="/register">Get Started</Link>
            )}
          </div>

          <div className="footer-col">
            <h4>Legal</h4>
            <Link to="/terms">Terms &amp; Conditions</Link>
            <Link to="/privacy">Privacy Notice</Link>
            <Link to="/refunds">Refunds &amp; Cancellation</Link>
          </div>

          <div className="footer-col">
            <h4>Company</h4>
            <a href="https://ikocfo.com" target="_blank" rel="noopener noreferrer">
              ikocfo.com
            </a>
            <a href="https://ikocfo.com" target="_blank" rel="noopener noreferrer">
              Book a Consultation
            </a>
          </div>
        </div>

        <div className="footer-bottom">
          <span>&copy; {new Date().getFullYear()} IKO CFO. All rights reserved.</span>
          <span>IKO CFO is not a bank and is not licensed by the Central Bank of Kenya.</span>
        </div>
      </div>
    </footer>
  );
}
