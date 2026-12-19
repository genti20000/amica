import React from 'react';
import { ArrowUpRight } from 'lucide-react';

/** Shared by the public landing page and the unlocked home page. */
export function NyePromotion() {
  return (
    <aside className="amica-nye" aria-label="New Year's Eve 2026">
      <div className="amica-nye-inner">
        <div className="amica-nye-party">
          <p className="amica-nye-kicker">ONE NIGHT ONLY · THURSDAY 31 DECEMBER · FROM 10PM</p>
          <p className="amica-nye-title">New Year's Eve at AMICA Soho</p>
          <p className="amica-nye-description">DJ all night · Bubbly reception · Midnight countdown · Karaoke singalong</p>
          <p className="amica-nye-price">Early bird £20 · Over 21s</p>
        </div>
        <div className="amica-nye-actions">
          <a href="https://tickets.amicasoho.com" target="_blank" rel="noopener noreferrer"
            aria-label="Get NYE tickets directly from AMICA Soho (opens in a new tab)" className="amica-nye-primary">
            GET NYE TICKETS <ArrowUpRight size={16} aria-hidden="true" />
          </a>
          <div className="amica-nye-dinner">
            <p className="amica-nye-dinner-title">New Year's Eve Dinner</p>
            <p className="amica-nye-dinner-price">Thursday 31 December · Three courses &amp; a glass of Champagne · £55 per person</p>
            <div className="amica-nye-secondary-actions">
              <a href="/menus/amica-nye-2026.svg" target="_blank" rel="noopener noreferrer" aria-label="View NYE Menu (opens in a new tab)" className="amica-nye-menu">View NYE Menu</a>
              <a href="/tickets?kind=dinner#amica-group-tickets" className="amica-nye-secondary">Book NYE dinner</a>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
