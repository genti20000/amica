import React from 'react';
import { Calendar } from 'lucide-react';
import { PageId } from '../types';
interface ComingSoonPageProps { onNavigate?: (page: PageId) => void; onOpenLogin?: () => void; isUnlocked?: boolean; onLockSite?: () => void; }
export const ComingSoonPage: React.FC<ComingSoonPageProps> = ({ onNavigate }) => {
  return <div className="amica-landing">
    <section className="amica-landing-hero" aria-label="AMICA Soho entrance and menus">
      <h1 className="sr-only">AMICA Soho — 23 Frith Street</h1>
      <figure className="amica-entrance-frame">
        <img
          src="/images/amica-entrance-retouched.jpg"
          alt="AMICA Soho’s burgundy canopy and entrance at 23 Frith Street, framed by plants and warm lights"
          width={1091}
          height={1441}
          sizes="(min-width: 768px) 44vw, calc(100vw - 32px)"
          fetchPriority="high"
        />
      </figure>
      <div className="amica-entrance-actions">
      <div className="amica-christmas-menu">
        <a href="/menus/amica-christmas-set-menu.pdf" target="_blank" rel="noopener noreferrer"
          aria-label="Christmas Menu (PDF, opens in a new tab)"
          aria-describedby="christmas-preorder-note" className="amica-christmas-link">
          Christmas Menu
        </a>
        <p id="christmas-preorder-note">Pre-order only</p>
      </div>
      <nav aria-label="Social links and food menu" className="amica-landing-social">
            <a href="https://instagram.com/amicasoho" target="_blank" rel="noopener noreferrer" aria-label="AMICA Soho on Instagram" className="amica-social-link">
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <defs><linearGradient id="instagram-brand-gradient" x1="3" y1="21" x2="21" y2="3" gradientUnits="userSpaceOnUse"><stop stopColor="#FFDC80"/><stop offset=".32" stopColor="#F77737"/><stop offset=".68" stopColor="#E1306C"/><stop offset="1" stopColor="#833AB4"/></linearGradient></defs>
                <rect x="3" y="3" width="18" height="18" rx="5" stroke="url(#instagram-brand-gradient)" strokeWidth="2"/>
                <circle cx="12" cy="12" r="4.2" stroke="url(#instagram-brand-gradient)" strokeWidth="2"/>
                <circle cx="17.7" cy="6.5" r="1.15" fill="#E1306C"/>
              </svg>
              <span>Instagram</span>
            </a>
            <a href="/menus" className="amica-food-menu">View Food and Drinks Menu</a>
            <a href="https://www.tiktok.com/@amicasoho" target="_blank" rel="noopener noreferrer" aria-label="AMICA Soho on TikTok" className="amica-social-link">
              <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#25F4EE" d="M14.2 3h3.1c.3 1.8 1.3 3.2 3 4.1v3.2a10 10 0 0 1-6.1-2v7.2a6.2 6.2 0 1 1-6.2-6.2c.4 0 .9 0 1.3.1v3.4a2.8 2.8 0 1 0 1.9 2.7V3h3z" transform="translate(-1.1 .35)"/>
                <path fill="#FE2C55" d="M14.2 3h3.1c.3 1.8 1.3 3.2 3 4.1v3.2a10 10 0 0 1-6.1-2v7.2a6.2 6.2 0 1 1-6.2-6.2c.4 0 .9 0 1.3.1v3.4a2.8 2.8 0 1 0 1.9 2.7V3h3z" transform="translate(.8 -.3)"/>
                <path fill="#FFFFFF" d="M14.2 3h3.1c.3 1.8 1.3 3.2 3 4.1v3.2a10 10 0 0 1-6.1-2v7.2a6.2 6.2 0 1 1-6.2-6.2c.4 0 .9 0 1.3.1v3.4a2.8 2.8 0 1 0 1.9 2.7V3h3z"/>
              </svg>
              <span>TikTok</span>
            </a>
      </nav>
      </div>
    </section>
    <section className="mx-auto max-w-3xl px-6 py-8 text-center" aria-labelledby="amica-dining-heading">
      <h2 id="amica-dining-heading" className="text-xl font-serif text-[#C5A059]">Italian-inspired dining &amp; cocktails in Soho</h2>
      <p className="mt-3 text-sm leading-relaxed">AMICA Soho is at 23 Frith Street, London W1D 4RR, near the Prince Edward Theatre, Palace Theatre and Ronnie Scott’s. Join us for pre-theatre dining, signature cocktails or a private celebration.</p>
      <nav aria-label="Explore AMICA" className="mt-4 flex flex-wrap justify-center gap-x-5 gap-y-3 text-sm underline underline-offset-4">
        <a href="/tickets">New Year’s Eve dinner &amp; party tickets</a>
        <a href="/pre-theatre">Pre-theatre dining</a>
        <a href="/menus">Food &amp; drinks menus</a>
        <a href="/private-hire">Private dining &amp; venue hire</a>
      </nav>
    </section>
    <footer className="amica-landing-footer">
      <div className="amica-footer-links">
        <a href="mailto:info@amicasoho.com">info@amicasoho.com</a>
        <a href="/membership">Apply for Membership</a>
      </div>
      <p>© {new Date().getFullYear()} AMICA SOHO</p>
    </footer>
    <nav aria-label="Booking and WhatsApp" className="amica-landing-dock">
      <div className="amica-dock-inner">
        <button onClick={() => onNavigate?.('book')} className="amica-dock-book"><Calendar aria-hidden="true" className="w-4 h-4 shrink-0" />BOOK A TABLE</button>
        <a href="https://wa.me/447459959699" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp AMICA Soho (opens in a new tab)" className="amica-dock-whatsapp">
          <svg className="w-[18px] h-[18px] shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#25D366" d="M12.04 2a9.9 9.9 0 0 0-8.49 15l-1.2 4.38 4.5-1.18A9.9 9.9 0 1 0 12.04 2Z"/>
            <path fill="#fff" d="M17.5 14.3c-.3-.16-1.72-.85-1.99-.95-.27-.1-.46-.16-.65.16-.19.3-.75.95-.92 1.15-.17.2-.34.22-.63.07-.3-.15-1.25-.46-2.38-1.46-.88-.78-1.47-1.74-1.65-2.04-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.38-.03-.53-.07-.15-.65-1.58-.9-2.16-.24-.58-.48-.5-.65-.5h-.55c-.2 0-.52.08-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.87 1.22 3.07c.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.69.62.71.22 1.35.19 1.86.11.57-.08 1.72-.7 1.96-1.39.24-.68.24-1.27.17-1.39-.07-.13-.26-.2-.55-.35Z" transform="translate(2.7 1.1) scale(.82)"/>
          </svg>
          WHATSAPP
        </a>
      </div>
    </nav>
  </div>;
};
