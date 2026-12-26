import React from 'react';
import { ArrowUpRight } from 'lucide-react';

/** Shared by the public landing page and the unlocked home page. */
export function NyePromotion() {
  return (
    <aside className="amica-nye amica-nye-dinner-first" aria-label="New Year's Eve party at AMICA Soho">
      <div className="amica-nye-inner">
        <div>
          <p className="amica-nye-kicker">NEW YEAR’S EVE PARTY IN SOHO · THURSDAY 31 DECEMBER</p>
          <h2 className="amica-nye-title">Down the rabbit hole. Up past midnight.</h2>
          <p className="amica-nye-includes"><strong>£20 per person · Party from 10pm.</strong> Dinner ticket sales are closed.</p>
        </div>
        <div className="amica-nye-actions">
          <a href="/tickets?kind=party#amica-group-tickets" className="amica-nye-primary">
            Buy party tickets · £20 <ArrowUpRight size={16} aria-hidden="true" />
          </a>
          <div className="amica-nye-secondary-actions">
            <a href="/menus/amica-nye-2026.svg" className="amica-nye-menu">View the NYE menu</a>
          </div>
        </div>
      </div>
    </aside>
  );
}
