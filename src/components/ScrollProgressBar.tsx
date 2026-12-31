import React, { useEffect, useRef } from 'react';

/**
 * Razor-thin GPU-accelerated liquid-gold scroll progress indicator pinned at top edge.
 */
export const ScrollProgressBar: React.FC = () => {
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let rafId = 0;
    const update = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = docHeight > 0 ? Math.min(1, Math.max(0, scrollTop / docHeight)) : 0;
      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${ratio})`;
      }
    };
    const onScroll = () => {
      window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="no-print fixed top-0 inset-x-0 h-[2.5px] z-[65] pointer-events-none bg-transparent"
    >
      <div
        ref={barRef}
        className="h-full origin-left rounded-r-full"
        style={{
          transform: 'scaleX(0)',
          background:
            'linear-gradient(90deg, var(--theme-accent), var(--theme-accent-bright), #FFF3C4)',
          boxShadow: '0 0 12px rgba(240, 213, 140, 0.75)',
        }}
      />
    </div>
  );
};
