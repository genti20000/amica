import React, { useEffect, useRef, useState } from 'react';

const slideDurations = [16000, 6000] as const;
const mobileQuery = '(max-width: 767px)';
const reducedMotionQuery = '(prefers-reduced-motion: reduce)';

function useMedia(query: string) {
  const [matches, setMatches] = useState(() => typeof window !== 'undefined' && matchMedia(query).matches);
  useEffect(() => {
    const media = matchMedia(query);
    const refresh = () => setMatches(media.matches);
    refresh();
    media.addEventListener('change', refresh);
    return () => media.removeEventListener('change', refresh);
  }, [query]);
  return matches;
}

function HatterHero({ active, paused }: { active: boolean; paused: boolean }) {
  const mobile = useMedia(mobileQuery);
  const reducedMotion = useMedia(reducedMotionQuery);
  const videoRef = useRef<HTMLVideoElement>(null);
  const poster = mobile ? '/images/amica-hatter-mobile.jpg' : '/images/amica-hatter-desktop.jpg';
  const webm = mobile ? '/videos/amica-hatter-mobile.webm' : '/videos/amica-hatter-desktop.webm';
  const mp4 = mobile ? '/videos/amica-hatter-mobile.mp4' : '/videos/amica-hatter-desktop.mp4';

  useEffect(() => {
    const video = videoRef.current;
    if (!video || reducedMotion) return;
    if (active && !paused) {
      video.play().catch(() => undefined);
    } else {
      video.pause();
    }
  }, [active, paused, reducedMotion, mobile]);

  return (
    <div className="amica-hatter-frame">
      {reducedMotion ? (
        <img
          src={poster}
          alt="The Mad Hatter cheering in AMICA Soho"
          width={mobile ? 720 : 1280}
          height={mobile ? 1280 : 720}
          fetchPriority="high"
        />
      ) : (
        <video
          key={mobile ? 'mobile' : 'desktop'}
          ref={videoRef}
          className="amica-hatter-video"
          poster={poster}
          muted
          playsInline
          loop
          autoPlay={active && !paused}
          preload={active ? 'auto' : 'metadata'}
          aria-label="The Mad Hatter cheering in AMICA Soho"
        >
          <source src={webm} type="video/webm" />
          <source src={mp4} type="video/mp4" />
        </video>
      )}
      <div className="amica-hatter-copy">
        <p className="amica-hatter-kicker">AMICA Soho</p>
        <p className="amica-hatter-title">Happy New Year</p>
        <p className="amica-hatter-from">from all of us at AMICA Soho</p>
      </div>
    </div>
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
  const showHatter = slide === 0;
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
        <div className={'amica-slide amica-slide-hatter' + (showHatter ? ' is-active' : '')} aria-hidden={!showHatter} inert={!showHatter}>
          <HatterHero active={showHatter} paused={paused} />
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
        <button type="button" aria-pressed={showHatter} onClick={() => choose(0)}>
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
