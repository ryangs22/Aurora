// src/components/StarfieldBackground.jsx
import { useEffect, useRef } from 'react';
import { createCosmos } from './cosmosEngine';

export default function StarfieldBackground({
  hole,
  galaxy,
  companion,
  quasar,
  planet,
  mobileMode = 'balanced',
}) {
  const mainRef = useRef(null);
  const auroraRef = useRef(null);

  useEffect(() => {
    let raf = 0;
    let engine = null;
    let resizeTimer = 0;
    let lastWidth = window.innerWidth;
    let lastHeight = window.innerHeight;
    const start = performance.now();
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const build = () => {
      if (!mainRef.current || !auroraRef.current) return;
      lastWidth = window.innerWidth;
      lastHeight = window.innerHeight;

      engine = createCosmos({
        canvas: mainRef.current,
        aurora: auroraRef.current,
        width: lastWidth,
        height: lastHeight,
        dpr: 1,
        mobileMode,
        ...(hole ? { hole } : {}),
        ...(galaxy ? { galaxy } : {}),
        ...(companion ? { companion } : {}),
        ...(quasar ? { quasar } : {}),
        ...(planet ? { planet } : {}),
      });

      engine.render(reduced ? 9 : (performance.now() - start) / 1000, true);
    };

    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      if (document.hidden || !engine) return;
      engine.render((now - start) / 1000);
    };

    build();
    if (!reduced) raf = requestAnimationFrame(loop);

    const onResize = () => {
      const nextWidth = window.innerWidth;
      const nextHeight = window.innerHeight;
      if (nextWidth === lastWidth && Math.abs(nextHeight - lastHeight) < 120) return;

      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(build, 220);
    };

    window.addEventListener('resize', onResize, { passive: true });

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(resizeTimer);
      window.removeEventListener('resize', onResize);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mobileMode]);

  const canvasStyle = {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
  };

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none"
      style={{
        zIndex: 0,
        backgroundColor: '#0c061c',
        contain: 'strict',
        transform: 'translate3d(0, 0, 0)',
        backfaceVisibility: 'hidden',
        willChange: 'transform',
      }}
    >
      <canvas ref={auroraRef} style={canvasStyle} />
      <canvas ref={mainRef} style={canvasStyle} />
    </div>
  );
}