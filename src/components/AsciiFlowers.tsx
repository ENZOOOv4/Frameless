import React from 'react';

interface FlowerSpec {
  id: string;
  art: string;
  gradient: string;
  animation: 'float' | 'bloom' | 'spin' | 'hue';
  delay: string;
  className: string;
  sizeClass?: string;
}

const ASCII_LOTUS = [
  '    .  *  .    ',
  '  * \\ | / *  ',
  '   \\ \\|/ /   ',
  ' ── ✿ ❀ ✿ ── ',
  '   / /|\\ \\   ',
  '  * / | \\ *  ',
  "    '  *  '    ",
].join('\n');

const ASCII_COSMOS = [
  '     ❀  .     ',
  '   *  \\|/  *  ',
  '  ✽ ───◉─── ✽ ',
  '   *  /|\\  *  ',
  '     .  ✿     ',
].join('\n');

const ASCII_DAISY = [
  '   \\  |  /   ',
  '  . ✽ ❀ ✽ .  ',
  ' ── ( ✿ ) ── ',
  "  ' ✽ ❀ ✽ '  ",
  '   /  |  \\   ',
].join('\n');

const ASCII_GARLAND = '✿  ·  ✽  ·  ❀  ·  ✿  ·  ✽  ·  ❀';

const ASCII_ORCHID = [
  '    . ❀ .    ',
  '  ✿  \\|/  ✽  ',
  '   ─ {✦} ─   ',
  '  ✽  /|\\  ✿  ',
  "    ' ❀ '    ",
].join('\n');

const ASCII_MEADOW = [
  '  ✿    ✽    ❀  ',
  '  |   \\|/   |  ',
  ' \\|/   |   \\|/ ',
  '──┴────┴────┴──',
].join('\n');

function AsciiFlowerGlyph({ spec }: { spec: FlowerSpec }) {
  const animClass =
    spec.animation === 'spin'
      ? 'ascii-flower-spin'
      : spec.animation === 'bloom'
      ? 'ascii-flower-bloom'
      : spec.animation === 'hue'
      ? 'ascii-flower-hue ascii-flower-float'
      : 'ascii-flower-float';

  return (
    <pre
      aria-hidden="true"
      className={`pointer-events-none select-none font-mono leading-[1.15] bg-clip-text text-transparent font-medium ${animClass} ${spec.sizeClass || 'text-[11px] sm:text-xs'} ${spec.className}`}
      style={{
        backgroundImage: spec.gradient,
        animationDelay: spec.delay,
      }}
    >
      {spec.art}
    </pre>
  );
}

export function AsciiFlowerBackdrop({
  variant,
}: {
  variant: 'home' | 'camera' | 'gallery' | 'loading';
}) {
  if (variant === 'loading') {
    return (
      <div className="flex flex-col items-center justify-center gap-4">
        <div className="relative flex items-center justify-center">
          <AsciiFlowerGlyph
            spec={{
              id: 'load-main',
              art: ASCII_LOTUS,
              gradient: 'linear-gradient(135deg, #f472b6 0%, #c084fc 30%, #38bdf8 62%, #4ade80 100%)',
              animation: 'bloom',
              delay: '0s',
              className: 'text-center',
              sizeClass: 'text-sm sm:text-base',
            }}
          />
        </div>
        <div
          className="font-mono text-xs tracking-widest bg-clip-text text-transparent ascii-flower-hue"
          style={{
            backgroundImage: 'linear-gradient(90deg, #fb7185, #fbbf24, #4ade80, #22d3ee, #c084fc)',
          }}
        >
          {ASCII_GARLAND}
        </div>
      </div>
    );
  }

  if (variant === 'camera') {
    return (
      <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
        <AsciiFlowerGlyph
          spec={{
            id: 'cam-tl',
            art: ASCII_COSMOS,
            gradient: 'linear-gradient(135deg, #f472b6 0%, #fb923c 55%, #facc15 100%)',
            animation: 'bloom',
            delay: '0s',
            className: 'absolute top-2 left-2 opacity-35',
            sizeClass: 'text-[9px] sm:text-[10px]',
          }}
        />
        <AsciiFlowerGlyph
          spec={{
            id: 'cam-br',
            art: ASCII_ORCHID,
            gradient: 'linear-gradient(135deg, #22d3ee 0%, #818cf8 55%, #e879f9 100%)',
            animation: 'float',
            delay: '1.8s',
            className: 'absolute bottom-2 right-2 opacity-35',
            sizeClass: 'text-[9px] sm:text-[10px]',
          }}
        />
      </div>
    );
  }

  if (variant === 'gallery') {
    return (
      <div className="absolute inset-x-0 top-0 h-48 pointer-events-none overflow-hidden opacity-55" aria-hidden="true">
        <AsciiFlowerGlyph
          spec={{
            id: 'gal-r',
            art: ASCII_DAISY,
            gradient: 'linear-gradient(135deg, #38bdf8 0%, #34d399 50%, #facc15 100%)',
            animation: 'hue',
            delay: '0.4s',
            className: 'absolute top-2 right-6',
            sizeClass: 'text-[10px] sm:text-xs',
          }}
        />
        <AsciiFlowerGlyph
          spec={{
            id: 'gal-r2',
            art: ASCII_COSMOS,
            gradient: 'linear-gradient(135deg, #f472b6 0%, #a855f7 60%, #60a5fa 100%)',
            animation: 'bloom',
            delay: '1.4s',
            className: 'hidden sm:block absolute top-14 right-32 opacity-75',
            sizeClass: 'text-[10px]',
          }}
        />
      </div>
    );
  }

  // Home screen: rich, balanced multicolour ASCII flower arrangement
  const homeSpecs: FlowerSpec[] = [
    {
      id: 'home-tl',
      art: ASCII_LOTUS,
      gradient: 'linear-gradient(135deg, #f472b6 0%, #c084fc 48%, #38bdf8 100%)',
      animation: 'bloom',
      delay: '0s',
      className: 'absolute top-6 left-4 sm:left-10 opacity-80',
      sizeClass: 'text-[11px] sm:text-[13px]',
    },
    {
      id: 'home-tr',
      art: ASCII_ORCHID,
      gradient: 'linear-gradient(135deg, #facc15 0%, #fb923c 50%, #f472b6 100%)',
      animation: 'hue',
      delay: '1.2s',
      className: 'absolute top-10 right-4 sm:right-12 opacity-85',
      sizeClass: 'text-[10px] sm:text-xs',
    },
    {
      id: 'home-ml',
      art: ASCII_COSMOS,
      gradient: 'linear-gradient(135deg, #4ade80 0%, #22d3ee 55%, #60a5fa 100%)',
      animation: 'float',
      delay: '2.1s',
      className: 'hidden lg:block absolute top-52 left-16 opacity-65',
      sizeClass: 'text-[11px]',
    },
    {
      id: 'home-mr',
      art: ASCII_DAISY,
      gradient: 'linear-gradient(135deg, #a855f7 0%, #ec4899 52%, #fb923c 100%)',
      animation: 'spin',
      delay: '0.6s',
      className: 'hidden md:block absolute top-48 right-20 opacity-60',
      sizeClass: 'text-[11px]',
    },
    {
      id: 'home-bl',
      art: ASCII_MEADOW,
      gradient: 'linear-gradient(90deg, #4ade80 0%, #facc15 35%, #f472b6 70%, #22d3ee 100%)',
      animation: 'float',
      delay: '0.9s',
      className: 'absolute bottom-2 left-4 sm:left-14 opacity-55',
      sizeClass: 'text-[10px] sm:text-[11px]',
    },
    {
      id: 'home-br',
      art: ASCII_COSMOS,
      gradient: 'linear-gradient(135deg, #22d3ee 0%, #3b82f6 48%, #c084fc 100%)',
      animation: 'bloom',
      delay: '2.5s',
      className: 'hidden sm:block absolute bottom-6 right-10 opacity-65',
      sizeClass: 'text-[11px]',
    },
  ];

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
      {homeSpecs.map((spec) => (
        <AsciiFlowerGlyph key={spec.id} spec={spec} />
      ))}
    </div>
  );
}

export function AsciiGarlandDivider({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`font-mono text-xs sm:text-sm tracking-[0.22em] bg-clip-text text-transparent select-none ascii-flower-hue whitespace-nowrap overflow-hidden ${className}`}
      style={{
        backgroundImage:
          'linear-gradient(90deg, #f472b6 0%, #fb923c 22%, #facc15 44%, #4ade80 62%, #22d3ee 80%, #a855f7 100%)',
      }}
    >
      {ASCII_GARLAND}
    </div>
  );
}
