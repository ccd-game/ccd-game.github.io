
import React, { useMemo } from 'react';

interface InkSplashProps {
  active: boolean;
}

const INK_IMAGE = `${import.meta.env.BASE_URL}resources/effect/ink_splash.webp`;

/**
 * 墨染組件 V5.3 - 無額外 state 同步、樣式外移至 src/index.css
 */
const InkSplash: React.FC<InkSplashProps> = React.memo(({ active }) => {
  const drops = useMemo(() => [
    { tx: '-20px', ty: '-85px', scale: 0.75, delay: 0 },
    { tx: '95px',  ty: '15px',  scale: 0.85, delay: 0.15 },
    { tx: '-75px', ty: '90px',  scale: 0.65, delay: 0.30 }
  ], []);

  if (!active) return null;

  return (
    <div className="ink-master-layer active">
      <div className="ink-filter-wrapper">
        {drops.map((drop, i) => (
          <div
            key={i}
            className="ink-particle"
            style={{
              '--tx': drop.tx,
              '--ty': drop.ty,
              '--s': drop.scale,
              animationDelay: `${drop.delay}s`,
              backgroundImage: `url("${INK_IMAGE}")`,
            } as React.CSSProperties}
          />
        ))}
        <div
          className="ink-expansion-core"
          style={{ backgroundImage: `url("${INK_IMAGE}")` }}
        />
      </div>
      <div className="ink-final-shroud" />
    </div>
  );
});

export default InkSplash;
