import React from 'react';

interface PageTransitionProps {
  routeKey: string;
  children: React.ReactNode;
  className?: string;
}

/**
 * Reusable Page Transition Wrapper
 * Provides smooth, fast, and deliberate entrance animations between application routes.
 * Uses hardware-accelerated transforms and opacity with zero layout shifts or flashing.
 * Respects user's prefers-reduced-motion settings.
 */
export function PageTransition({ routeKey, children, className = '' }: PageTransitionProps) {
  return (
    <div
      key={routeKey}
      className={`page-transition-wrapper ${className}`}
      data-route={routeKey}
    >
      {children}
    </div>
  );
}

interface InteractiveSnapshotCardProps {
  id: string;
  domainTag: string;
  domainTagClass?: string;
  title: string;
  signalBadge?: React.ReactNode;
  children: React.ReactNode;
  footerSource: React.ReactNode;
  ctaText: string;
  onNavigate: () => void;
  className?: string;
}

/**
 * Reusable Premium Interactive Snapshot Card
 * Provides tactile elevation on hover, subtle border/accent transitions,
 * animated navigation arrows, keyboard accessibility (Enter/Space),
 * and shared-feel click navigation into dedicated intelligence pages.
 */
export function InteractiveSnapshotCard({
  id,
  domainTag,
  domainTagClass = 'tag-price',
  title,
  signalBadge,
  children,
  footerSource,
  ctaText,
  onNavigate,
  className = ''
}: InteractiveSnapshotCardProps) {
  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onNavigate();
    }
  };

  return (
    <article
      id={id}
      className={`exec-card snapshot-card interactive-snapshot-card ${className}`}
      onClick={onNavigate}
      onKeyDown={handleKeyDown}
      role="button"
      tabIndex={0}
      aria-label={`${title} - Click to open full ${domainTag} page`}
    >
      <div className="snapshot-card-top-accent" aria-hidden="true" />
      
      <div className="snapshot-card-header">
        <div className="sch-title-group">
          <div className="snapshot-tag-row">
            <span className={`snapshot-domain-tag ${domainTagClass}`}>{domainTag}</span>
            {signalBadge}
          </div>
          <h3 className="snapshot-card-title">{title}</h3>
        </div>
      </div>

      <div className="snapshot-card-content">
        {children}
      </div>

      <div className="snapshot-card-footer">
        <div className="scf-source">{footerSource}</div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onNavigate();
          }}
          className="btn-snapshot-cta"
          aria-label={`${ctaText} - Navigate to ${domainTag}`}
        >
          <span>{ctaText}</span>
          <span className="btn-arr">→</span>
        </button>
      </div>
    </article>
  );
}

