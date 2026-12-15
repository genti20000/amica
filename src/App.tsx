/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { PageId, BookingConfirmation } from './types';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { LoginModal } from './components/LoginModal';
import { AperitivoQuizModal } from './components/AperitivoQuizModal';
import { BookingConfirmationModal } from './components/BookingConfirmationModal';

import { ComingSoonPage } from './pages/ComingSoonPage';
import { HomePage } from './pages/HomePage';
import { DrinksFoodPage } from './pages/DrinksFoodPage';
import { VenuePage } from './pages/VenuePage';
import { PrivateHirePage } from './pages/PrivateHirePage';
import { WhatsOnPage } from './pages/WhatsOnPage';
import { VisitPage } from './pages/VisitPage';
import { BookPage } from './pages/BookPage';
import { AdminBookingsPage } from './pages/AdminBookingsPage';

export default function App() {
  // Lock the site: always default to locked (false)
  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => {
    try {
      // Clear any legacy permanent unlock
      localStorage.removeItem('amica_unlocked');
      return sessionStorage.getItem('amica_unlocked') === 'true';
    } catch {
      return false;
    }
  });

  // Default page: check for direct booking link (?book=true or #book), otherwise coming-soon
  const [currentPage, setCurrentPage] = useState<PageId>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const hash = window.location.hash;
      if (window.location.pathname.replace(/\/$/, '') === '/karaoke-booking') return 'book';
      if (params.get('book') === 'true' || params.get('page') === 'book' || hash === '#book' || hash === '#reserve') {
        return 'book';
      }
      if (params.get('page') === 'drinks-food') return 'drinks-food';
      const isSessionUnlocked = sessionStorage.getItem('amica_unlocked') === 'true';
      if (!isSessionUnlocked) {
        return 'coming-soon';
      }
      if (window.location.pathname.replace(/\/$/, '') === '/admin' || params.get('admin') === 'true' || hash === '#admin' || hash === '#admin-bookings') {
        return 'admin-bookings';
      }
      return 'home';
    } catch {
      return 'coming-soon';
    }
  });

  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [postLoginTarget, setPostLoginTarget] = useState<PageId>('home');
  const [savedPairings, setSavedPairings] = useState<string[]>([]);
  const [isQuizOpen, setIsQuizOpen] = useState(false);
  const [bookingConfirmation, setBookingConfirmation] = useState<BookingConfirmation | null>(null);
  const [bookingFormRevision, setBookingFormRevision] = useState(0);

  // Direct URL support for ?book=true, #book, ?admin=true, or #admin
  useEffect(() => {
    try {
      // Clear any cached localStorage unlock so the rest of the site stays locked
      localStorage.removeItem('amica_unlocked');

      const params = new URLSearchParams(window.location.search);
      const hash = window.location.hash;

      const isKaraokeBooking = window.location.pathname.replace(/\/$/, '') === '/karaoke-booking';
      const isDirectBook = isKaraokeBooking || params.get('book') === 'true' || params.get('page') === 'book' || hash === '#book' || hash === '#reserve';
      if (isDirectBook) {
        setCurrentPage('book');
        return;
      }

      const isDirectAdmin = window.location.pathname.replace(/\/$/, '') === '/admin' || params.get('admin') === 'true' || hash === '#admin' || hash === '#admin-bookings';
      if (isDirectAdmin) {
        setPostLoginTarget('admin-bookings');
        setIsLoginModalOpen(true);
      }
    } catch {
      // fallback
    }
  }, []);

  const handleNavigate = (page: PageId) => {
    if (page === 'coming-soon' || page === 'book' || page === 'drinks-food') {
      setCurrentPage(page);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (!isUnlocked || page === 'admin-bookings') {
      setPostLoginTarget(page);
      setIsLoginModalOpen(true);
      return;
    }

    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLoginSuccess = () => {
    setIsUnlocked(true);
    try {
      sessionStorage.setItem('amica_unlocked', 'true');
    } catch {
      // fallback if storage disabled
    }
    setIsLoginModalOpen(false);
    const target = postLoginTarget || 'home';
    setCurrentPage(target);
    setPostLoginTarget('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLockSite = () => {
    fetch('/api/admin/logout', {method:'POST'}).catch(() => {});
    setIsUnlocked(false);
    try {
      localStorage.removeItem('amica_unlocked');
      sessionStorage.removeItem('amica_unlocked');
    } catch {
      // fallback
    }
    setCurrentPage('coming-soon');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleSavedPairing = (id: string) => {
    setSavedPairings((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  };

  return (
    <div className="min-h-screen bg-[#000000] text-[#FDFBF7] font-sans selection:bg-[#C5A059] selection:text-[#150306] flex flex-col items-center justify-start overflow-x-hidden">
      {/* Header Bar (hidden only if on dedicated full-screen admin bookings page) */}
      {currentPage !== 'admin-bookings' && (
        <Header
          currentPage={currentPage}
          onNavigate={handleNavigate}
          savedPairingsCount={savedPairings.length}
          onOpenLogin={() => {
            setPostLoginTarget('home');
            setIsLoginModalOpen(true);
          }}
          isUnlocked={isUnlocked}
          onLockSite={handleLockSite}
        />
      )}

      {/* Temporary NYE ticket promotion; shown on both the public landing page and unlocked home. */}
      {/* Automatically disappears after the 3am closing time on 1 January 2027 (UK winter time). */}
      {(currentPage === 'coming-soon' || currentPage === 'home') &&
        Date.now() < Date.parse('2027-01-01T03:00:00Z') && (
          <aside
            aria-label="New Year's Eve 2026 ticket announcement"
            className="w-full border-y border-[#D4B887]/55 bg-gradient-to-r from-[#1B0810] via-[#35101D] to-[#1B0810] px-4 py-4 sm:px-8 sm:py-5"
          >
            <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 text-center md:flex-row md:gap-8 md:text-left">
              <div className="min-w-0">
                <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.26em] text-[#D4B887]">
                  ONE NIGHT ONLY · THURSDAY 31 DECEMBER · FROM 10PM
                </p>
                <h2 className="font-serif text-2xl font-light leading-tight text-[#FFF6E8] sm:text-3xl">
                  New Year's Eve at AMICA Soho
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#F1E2CE] sm:text-sm">
                  DJ all night · Bubbly reception · Midnight countdown · Karaoke singalong
                </p>
                <p className="mt-1 text-[11px] text-[#D4B887]">
                  Early bird £20 + £2 booking fee · Over 21s
                </p>
              </div>
              <a
                href="https://www.fatsoma.com/e/rc2z5yck/new-year-s-eve-at-amica-soho-thursday-31-december-2026"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Get New Year's Eve tickets at AMICA Soho on Fatsoma (opens in a new tab)"
                className="inline-flex min-h-12 w-full shrink-0 items-center justify-center gap-2 rounded-sm border border-[#FFE7B6]/70 bg-[#D4B887] px-7 py-3 text-xs font-bold uppercase tracking-[0.16em] text-[#250A10] shadow-[0_4px_20px_rgba(0,0,0,0.3)] transition-colors hover:bg-[#FFE2A7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFE2A7] sm:w-auto"
              >
                GET NYE TICKETS <span aria-hidden="true">↗</span>
              </a>
            </div>
          </aside>
        )}

      {/* Main Content Area */}
      <main className="w-full flex-1 bg-[#000000]">
        {currentPage === 'coming-soon' && (
          <ComingSoonPage
            onNavigate={handleNavigate}
            onOpenLogin={() => {
              setPostLoginTarget('home');
              setIsLoginModalOpen(true);
            }}
            isUnlocked={isUnlocked}
            onLockSite={handleLockSite}
          />
        )}

        {isUnlocked && currentPage === 'home' && (
          <HomePage
            onNavigate={handleNavigate}
            onOpenQuiz={() => setIsQuizOpen(true)}
          />
        )}

        {currentPage === 'drinks-food' && (
          <DrinksFoodPage
            onNavigate={handleNavigate}
            savedPairings={savedPairings}
            onToggleSavedPairing={handleToggleSavedPairing}
            onOpenQuiz={() => setIsQuizOpen(true)}
          />
        )}

        {isUnlocked && currentPage === 'venue' && (
          <VenuePage onNavigate={handleNavigate} />
        )}

        {isUnlocked && currentPage === 'private-hire' && (
          <PrivateHirePage onNavigate={handleNavigate} />
        )}

        {isUnlocked && currentPage === 'whats-on' && (
          <WhatsOnPage onNavigate={handleNavigate} />
        )}

        {isUnlocked && currentPage === 'visit' && (
          <VisitPage onNavigate={handleNavigate} />
        )}

        {currentPage === 'book' && (
          <BookPage
            isKaraokeBooking={window.location.pathname.replace(/\/$/, '') === '/karaoke-booking'}
            key={bookingFormRevision}
            onNavigate={handleNavigate}
            onBookingComplete={(confirmation) => setBookingConfirmation(confirmation)}
            savedPairingsCount={savedPairings.length}
          />
        )}

        {currentPage === 'admin-bookings' && (
          <AdminBookingsPage onNavigate={handleNavigate} />
        )}
      </main>

      {/* Show full footer when on unlocked main site pages or booking page */}
      {isUnlocked && !['coming-soon', 'book', 'drinks-food', 'admin-bookings'].includes(currentPage) && (
        <Footer onNavigate={handleNavigate} />
      )}

      {/* Login Modal with Password 'Joni' */}
      <LoginModal
        admin={postLoginTarget === 'admin-bookings'}
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
        onSuccess={handleLoginSuccess}
      />

      {/* Aperitivo Interactive Recommender Quiz Modal */}
      <AperitivoQuizModal
        isOpen={isQuizOpen}
        onClose={() => setIsQuizOpen(false)}
        onBookTable={() => {
          setIsQuizOpen(false);
          handleNavigate('book');
        }}
      />

      {/* Booking Confirmation Pass Modal */}
      <BookingConfirmationModal
        confirmation={bookingConfirmation}
        onClose={() => {
          setBookingConfirmation(null);
          setBookingFormRevision((revision) => revision + 1);
          setCurrentPage(isUnlocked ? 'home' : 'coming-soon');
          window.history.replaceState(null, '', '/');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    </div>
  );
}
