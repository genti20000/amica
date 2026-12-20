import React from 'react';
import { ArrowUpRight } from 'lucide-react';

/** Shared by the public landing page and the unlocked home page. */
export function NyePromotion() {
  return (
    <aside className="amica-nye amica-nye-dinner-first" aria-label="New Year's Eve dinner at AMICA Soho">
      <div className="amica-nye-inner">
        <div>
          <p className="amica-nye-kicker">NEW YEAR’S EVE DINNER IN SOHO · THURSDAY 31 DECEMBER</p>
          <h2 className="amica-nye-title">Three courses. Champagne. Then Wonderland.</h2>
          <p className="amica-nye-includes"><strong>£55 per person</strong> · Three-course dinner, a glass of Champagne and entry to AMICA’s midnight party.</p>
        </div>
        <div className="amica-nye-actions">
          <a href="/?book=true&occasion=nye" className="amica-nye-primary">
            Book NYE dinner · £55 <ArrowUpRight size={16} aria-hidden="true" />
          </a>
          <div className="amica-nye-secondary-actions">
            <a href="/menus/amica-nye-2026.svg" className="amica-nye-menu">View the NYE menu</a>
            <a href="/tickets?kind=party#amica-group-tickets" className="amica-nye-secondary">Party only · £20</a>
          </div>
        </div>
      </div>
    </aside>
  );
}
