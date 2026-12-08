import React, { useRef, useState } from 'react';
import { Lock } from 'lucide-react';

export interface FloatingPopup {
  id: number;
  x: number;
  y: number;
  amount: number;
  isBoosted: boolean;
  driftX: number;
}

export interface RippleRing {
  id: number;
}

interface GoldCoinStageProps {
  isBoosted: boolean;
  isLocked: boolean;
  popups: FloatingPopup[];
  ripples: RippleRing[];
  onTap: (x: number, y: number) => void;
}

const COIN_IMAGE_SRC = '/src/assets/images/gold_tap_coin_1796746029348.jpg';

export const GoldCoinStage: React.FC<GoldCoinStageProps> = ({
  isBoosted,
  isLocked,
  popups,
  ripples,
  onTap,
}) => {
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const [imgFailed, setImgFailed] = useState(false);
  const [tilt, setTilt] = useState<{ rx: number; ry: number; pressed: boolean }>({
    rx: 0,
    ry: 0,
    pressed: false,
  });

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (isLocked) return;
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;

    const relX = e.clientX - rect.left;
    const relY = e.clientY - rect.top;

    // Normalized [-1, 1] from coin center for tactile 3D tilt
    const nx = ((relX / rect.width) - 0.5) * 2;
    const ny = ((relY / rect.height) - 0.5) * 2;

    setTilt({
      rx: -ny * 10,
      ry: nx * 10,
      pressed: true,
    });

    onTap(relX, relY);
  };

  const resetTilt = () => {
    setTilt({ rx: 0, ry: 0, pressed: false });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (isLocked) return;
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      const rect = buttonRef.current?.getBoundingClientRect();
      const cx = rect ? rect.width / 2 : 140;
      const cy = rect ? rect.height / 2 : 140;
      setTilt({ rx: 0, ry: 0, pressed: true });
      onTap(cx, cy);
    }
  };

  const handleKeyUp = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === ' ' || e.key === 'Enter') {
      resetTilt();
    }
  };

  return (
    <div className="relative flex items-center justify-center select-none py-4 sm:py-6">
      {/* Ambient Royal Navy & Gold Aura behind the coin */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute rounded-full transition-all duration-300 ${
          isLocked
            ? 'h-64 w-64 sm:h-80 sm:w-80 bg-amber-500/10 blur-3xl'
            : isBoosted
              ? 'h-80 w-80 sm:h-[26rem] sm:w-[26rem] bg-[radial-gradient(circle,rgba(255,216,117,0.45)_0%,rgba(245,196,81,0.18)_45%,transparent_72%)] blur-2xl scale-105'
              : 'h-72 w-72 sm:h-96 sm:w-96 bg-[radial-gradient(circle,rgba(245,196,81,0.28)_0%,rgba(29,78,216,0.18)_52%,transparent_74%)] blur-2xl'
        }`}
      />

      {/* Interactive Coin Container */}
      <div className="relative flex items-center justify-center">
        {/* Tap Ripples */}
        {ripples.map((ring) => (
          <span
            key={ring.id}
            aria-hidden="true"
            className={`animate-coin-ripple pointer-events-none absolute inset-0 rounded-full border-2 ${
              isBoosted ? 'border-amber-200/80' : 'border-amber-400/60'
            }`}
          />
        ))}

        {/* Main Tap Target */}
        <button
          ref={buttonRef}
          type="button"
          disabled={isLocked}
          onPointerDown={handlePointerDown}
          onPointerUp={resetTilt}
          onPointerCancel={resetTilt}
          onPointerLeave={resetTilt}
          onKeyDown={handleKeyDown}
          onKeyUp={handleKeyUp}
          aria-label={isLocked ? 'Coin locked — 10,000 points reached' : 'Tap gold coin to earn points'}
          style={{
            touchAction: 'manipulation',
            transform: isLocked
              ? 'perspective(800px) scale(0.96)'
              : tilt.pressed
                ? `perspective(800px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(0.94)`
                : 'perspective(800px) rotateX(0deg) rotateY(0deg) scale(1)',
          }}
          className={`group relative h-60 w-60 sm:h-72 sm:w-72 md:h-80 md:w-80 rounded-full transition-transform duration-100 ease-out focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-300/70 ${
            isLocked
              ? 'cursor-not-allowed opacity-75 grayscale-[25%]'
              : 'cursor-pointer active:brightness-110'
          } ${!isLocked ? 'animate-gold-glow' : ''}`}
        >
          {/* Outer Metallic Bezel Ring */}
          <span
            aria-hidden="true"
            className={`absolute -inset-1.5 rounded-full transition-opacity duration-200 ${
              isBoosted
                ? 'bg-gradient-to-tr from-amber-600 via-yellow-200 to-amber-500 opacity-95'
                : 'bg-gradient-to-tr from-amber-700/80 via-amber-300/70 to-amber-600/80 opacity-80'
            }`}
          />

          {/* Circular Coin Art Mask */}
          <span className="relative block h-full w-full overflow-hidden rounded-full bg-[#0A1633] shadow-[inset_0_2px_16px_rgba(255,230,150,0.45)]">
            {!imgFailed ? (
              <img
                src={COIN_IMAGE_SRC}
                alt="Glowing 24k Rupee Gold Coin"
                referrerPolicy="no-referrer"
                draggable={false}
                onError={() => setImgFailed(true)}
                className="h-full w-full scale-[1.41] object-cover pointer-events-none select-none"
              />
            ) : (
              /* Resilient SVG Fallback Coin */
              <svg
                viewBox="0 0 200 200"
                className="h-full w-full"
                aria-hidden="true"
              >
                <defs>
                  <radialGradient id="coinGoldGrad" cx="35%" cy="30%" r="70%">
                    <stop offset="0%" stopColor="#FFF0B3" />
                    <stop offset="45%" stopColor="#F5C451" />
                    <stop offset="85%" stopColor="#C98A15" />
                    <stop offset="100%" stopColor="#8F5D08" />
                  </radialGradient>
                </defs>
                <circle cx="100" cy="100" r="96" fill="url(#coinGoldGrad)" />
                <circle
                  cx="100"
                  cy="100"
                  r="82"
                  fill="none"
                  stroke="#784D06"
                  strokeWidth="2.5"
                  strokeDasharray="4 4"
                />
                <circle
                  cx="100"
                  cy="100"
                  r="74"
                  fill="none"
                  stroke="#FFE699"
                  strokeWidth="1.5"
                  opacity="0.7"
                />
                <text
                  x="100"
                  y="118"
                  textAnchor="middle"
                  fill="#5E3A03"
                  fontSize="68"
                  fontWeight="800"
                  fontFamily="Outfit, sans-serif"
                >
                  ₹
                </text>
              </svg>
            )}

            {/* Specular Sheen Overlay */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full bg-gradient-to-br from-white/20 via-transparent to-black/25"
            />

            {/* Locked Overlay Badge inside Coin */}
            {isLocked && (
              <span className="absolute inset-0 flex flex-col items-center justify-center bg-[#060E1F]/60 backdrop-blur-[2px]">
                <span className="flex h-14 w-14 items-center justify-center rounded-full border border-amber-300/50 bg-[#0B1733]/90 text-amber-300 shadow-lg">
                  <Lock className="h-6 w-6" aria-hidden="true" />
                </span>
                <span className="mt-2 font-display text-sm font-bold tracking-wide text-amber-200">
                  Target Reached
                </span>
              </span>
            )}
          </span>
        </button>

        {/* Floating +10 / +50 Tap Popups */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-visible"
        >
          {popups.map((popup) => (
            <span
              key={popup.id}
              style={{
                left: `${popup.x + popup.driftX}px`,
                top: `${popup.y}px`,
              }}
              className={`animate-float-point absolute z-20 font-display font-extrabold tracking-tight drop-shadow-[0_4px_12px_rgba(6,14,31,0.95)] select-none ${
                popup.isBoosted
                  ? 'text-3xl sm:text-4xl text-yellow-200'
                  : 'text-2xl sm:text-3xl text-amber-300'
              }`}
            >
              +{popup.amount}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};
