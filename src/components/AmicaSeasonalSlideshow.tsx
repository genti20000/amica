import React, { useEffect, useState } from 'react';

const slideDurations = [16000, 6000] as const;
const mobileQuery = '(max-width: 767px)';
const reducedMotionQuery = '(prefers-reduced-motion: reduce)';

function CocktailHero() {
  return (
    <picture className="amica-cocktail-frame">
      <source media={mobileQuery} srcSet="/images/amica-new-year-cocktails-mobile.webp" width={1024} height={1536} />
      <img
        src="/images/amica-new-year-cocktails-desktop.webp"
        alt="Happy New Year 2027 from AMICA Soho. Before the curtain rises, your evening begins. Pre-theatre dining, cocktails and music at 23 Frith Street, Soho."
        width={1672}
        height={941}
        fetchPriority="high"
        loading="eager"
      />
    </picture>
  );
}

export function AmicaSeasonalSlideshow() {
  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(() => typeof window !== 'undefined' && matchMedia(reducedMotionQuery).matches);
  const [interacting, setInteracting] = useState(false);
  const [hidden, setHidden] = useState(() => typeof document !== 'undefined' && document.hidden);

  useEffect(() => {
    const refresh = () => setHidden(document.hidden);
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, []);

  useEffect(() => {
    if (paused || interacting || hidden) return;
    const timer = window.setTimeout(() => setSlide((x) => (x + 1) % slideDurations.length), slideDurations[slide]);
    return () => clearTimeout(timer);
  }, [paused, interacting, hidden, slide]);

  const choose = (n: number) => {
    setSlide(n);
    setPaused(true);
  };
  const showCocktails = slide === 0;
  const showEntrance = slide === 1;

  return (
    <div
      className="amica-slideshow"
      role="region"
      aria-label="AMICA Soho highlights"
      onMouseEnter={() => setInteracting(true)}
      onMouseLeave={() => setInteracting(false)}
      onFocusCapture={() => setInteracting(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setInteracting(false);
      }}
    >
      <div className="amica-slide-stage">
        <div className={'amica-slide amica-slide-cocktails' + (showCocktails ? ' is-active' : '')} aria-hidden={!showCocktails} inert={!showCocktails}>
          <CocktailHero />
        </div>
        <div className={'amica-slide amica-slide-entrance' + (showEntrance ? ' is-active' : '')} aria-hidden={!showEntrance} inert={!showEntrance}>
          <figure className="amica-entrance-frame">
            <img
              src="/images/amica-entrance-retouched.jpg"
              alt="AMICA Soho’s burgundy canopy and entrance at 23 Frith Street, framed by plants and warm lights"
              width={1091}
              height={1441}
              loading="lazy"
              fetchPriority="low"
            />
            <figcaption>23 FRITH STREET · SOHO</figcaption>
          </figure>
        </div>
      </div>
      <div className="amica-slide-controls" aria-label="Slideshow controls">
        <button type="button" aria-pressed={showCocktails} onClick={() => choose(0)}>
          <span className="slide-dot" /> Happy New Year
        </button>
        <button type="button" aria-pressed={showEntrance} onClick={() => choose(1)}>
          <span className="slide-dot" /> Entrance
        </button>
        <button type="button" aria-label={paused ? 'Play slideshow' : 'Pause slideshow'} onClick={() => setPaused((x) => !x)}>
          {paused ? '▶' : 'Ⅱ'}
        </button>
      </div>
    </div>
  );
}
