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
  const wrapRef = useRef(null);
  const mainRef = useRef(null);
  const auroraRef = useRef(null);

  useEffect(() => {
    let raf = 0;
    let engine = null;
    let resizeTimer = 0;
    let lastWidth = 0;
    let lastHeight = 0;
    const start = performance.now();
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const getBoxSize = () => {
      const rect = wrapRef.current?.getBoundingClientRect();
      return {
        width: Math.max(1, Math.round(rect?.width || window.innerWidth)),
        height: Math.max(1, Math.round(rect?.height || window.innerHeight)),
      };
    };

    const build = () => {
      if (!mainRef.current || !auroraRef.current || !wrapRef.current) return;
      const { width, height } = getBoxSize();
      lastWidth = width;
      lastHeight = height;

      engine = createCosmos({
        canvas: mainRef.current,
        aurora: auroraRef.current,
        width,
        height,
        dpr: 1,
        mobileMode,
        ...(hole ? { hole } : {}),
        ...(galaxy ? { galaxy } : {}),
        ...(companion ? { companion } : {}),
        ...(quasar ? { quasar } : {}),
        ...(planet ? { planet } : {}),
      });

      engine.render(reduced ? 9 : (performance.now() - start) / 1000);
    };

    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      if (document.hidden || !engine) return;
      engine.render((now - start) / 1000);
    };

    build();
    if (!reduced) raf = requestAnimationFrame(loop);

    const onResize = () => {
      const { width: nextWidth, height: nextHeight } = getBoxSize();
      // No mobile, ignora variações só de altura (barra do navegador abrindo/fechando ou teclado virtual)
      if (nextWidth === lastWidth && (nextWidth < 768 || Math.abs(nextHeight - lastHeight) < 120)) {
        return;
      }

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
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
    display: 'block',
  };

  return (
    <div ref={wrapRef} aria-hidden="true" className="cosmos-backdrop">
      <canvas ref={auroraRef} style={canvasStyle} />
      <canvas ref={mainRef} style={canvasStyle} />
    </div>
  );
}