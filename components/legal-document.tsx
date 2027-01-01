import Link from 'next/link';
import type { ReactNode } from 'react';

type LegalDocumentProps = {
  currentPage: 'privacy-policy' | 'terms-of-service';
  title: string;
  children: ReactNode;
};

export function LegalDocument({ currentPage, title, children }: LegalDocumentProps) {
  return (
    <div className="public-legal">
      <header className="legal-header">
        <div className="legal-header-inner">
          <Link className="legal-wordmark" href="/" aria-label="TMTR20 home">
            TMTR20
          </Link>
          <nav className="legal-nav" aria-label="Legal documents">
            <Link
              href="/privacy-policy"
              aria-current={currentPage === 'privacy-policy' ? 'page' : undefined}
            >
              Privacy Policy
            </Link>
            <Link
              href="/terms-of-service"
              aria-current={currentPage === 'terms-of-service' ? 'page' : undefined}
            >
              Terms of Service
            </Link>
          </nav>
        </div>
      </header>

      <main className="legal-main">
        <article className="legal-article">
          <header className="legal-title">
            <p className="legal-eyebrow">TMTR20-OS · Legal</p>
            <h1>{title}</h1>
            <p>Effective 1 January 2027</p>
          </header>
          <div className="legal-content">{children}</div>
        </article>
      </main>

      <footer className="legal-footer">
        <div className="legal-footer-inner">
          <span>© {new Date().getFullYear()} TMTR20</span>
          <nav aria-label="Footer links">
            <Link href="/">TMTR20 website</Link>
            <Link href="/privacy-policy">Privacy Policy</Link>
            <Link href="/terms-of-service">Terms of Service</Link>
            <a href="mailto:thabang@tmtr20.com">Contact</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
