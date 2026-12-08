import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ExternalLink, RotateCcw, Volume2, VolumeX, Zap } from 'lucide-react';
import { FloatingPopup, GoldCoinStage, RippleRing } from './components/GoldCoinStage';
import { playBoostSound, playTapSound, playWinSound } from './utils/sound';

const TARGET_POINTS = 10_000;
const BASE_TAP_POINTS = 10;
const BOOST_MULTIPLIER = 5;
const BOOST_DURATION_MS = 10_000;
const BOOST_COOLDOWN_MS = 6_000;
const STORAGE_KEY = 'rupee_tap_game_v1';
const WITHDRAW_URL = 'https://t.me/smt_giftcode';

interface PersistedState {
  points: number;
  totalTaps: number;
  boostsUsed: number;
  soundEnabled: boolean;
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { points: 0, totalTaps: 0, boostsUsed: 0, soundEnabled: true };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const points =
      typeof parsed.points === 'number' && Number.isFinite(parsed.points)
        ? Math.max(0, Math.min(TARGET_POINTS, Math.floor(parsed.points)))
        : 0;
    const totalTaps =
      typeof parsed.totalTaps === 'number' && Number.isFinite(parsed.totalTaps)
        ? Math.max(0, Math.floor(parsed.totalTaps))
        : 0;
    const boostsUsed =
      typeof parsed.boostsUsed === 'number' && Number.isFinite(parsed.boostsUsed)
        ? Math.max(0, Math.floor(parsed.boostsUsed))
        : 0;
    const soundEnabled = typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true;
    return { points, totalTaps, boostsUsed, soundEnabled };
  } catch {
    return { points: 0, totalTaps: 0, boostsUsed: 0, soundEnabled: true };
  }
}

export default function App() {
  const initial = useRef<PersistedState>(loadInitialState());

  const [points, setPoints] = useState<number>(initial.current.points);
  const [totalTaps, setTotalTaps] = useState<number>(initial.current.totalTaps);
  const [boostsUsed, setBoostsUsed] = useState<number>(initial.current.boostsUsed);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(initial.current.soundEnabled);

  const [boostEndsAt, setBoostEndsAt] = useState<number | null>(null);
  const [cooldownEndsAt, setCooldownEndsAt] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const [popups, setPopups] = useState<FloatingPopup[]>([]);
  const [ripples, setRipples] = useState<RippleRing[]>([]);

  const nextIdRef = useRef<number>(1);
  const timeoutsRef = useRef<number[]>([]);

  const isLocked = points >= TARGET_POINTS;
  const isBoostActive = !isLocked && boostEndsAt !== null && boostEndsAt > nowMs;
  const isCooldownActive =
    !isLocked && !isBoostActive && cooldownEndsAt !== null && cooldownEndsAt > nowMs;

  const boostRemainingMs = isBoostActive && boostEndsAt ? Math.max(0, boostEndsAt - nowMs) : 0;
  const cooldownRemainingMs =
    isCooldownActive && cooldownEndsAt ? Math.max(0, cooldownEndsAt - nowMs) : 0;

  const currentTapGain = isBoostActive ? BASE_TAP_POINTS * BOOST_MULTIPLIER : BASE_TAP_POINTS;
  const progressPct = Math.min(100, (points / TARGET_POINTS) * 100);
  const remainingPoints = Math.max(0, TARGET_POINTS - points);

  // Persist game state to localStorage
  useEffect(() => {
    try {
      const payload: PersistedState = {
        points,
        totalTaps,
        boostsUsed,
        soundEnabled,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [points, totalTaps, boostsUsed, soundEnabled]);

  // Smooth countdown ticker while boost or cooldown is active
  useEffect(() => {
    if (isLocked) {
      setBoostEndsAt(null);
      setCooldownEndsAt(null);
      return;
    }
    if (boostEndsAt === null && cooldownEndsAt === null) {
      return;
    }

    const intervalId = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);

      if (boostEndsAt !== null && current >= boostEndsAt) {
        setBoostEndsAt(null);
        setCooldownEndsAt(current + BOOST_COOLDOWN_MS);
      } else if (cooldownEndsAt !== null && current >= cooldownEndsAt) {
        setCooldownEndsAt(null);
      }
    }, 50);

    return () => window.clearInterval(intervalId);
  }, [boostEndsAt, cooldownEndsAt, isLocked]);

  // Clean up animation timeouts on unmount
  useEffect(() => {
    return () => {
      timeoutsRef.current.forEach((id) => window.clearTimeout(id));
      timeoutsRef.current = [];
    };
  }, []);

  const handleCoinTap = useCallback(
    (x: number, y: number) => {
      if (points >= TARGET_POINTS) return;

      const current = Date.now();
      const boostedNow = boostEndsAt !== null && boostEndsAt > current;
      const gain = boostedNow ? BASE_TAP_POINTS * BOOST_MULTIPLIER : BASE_TAP_POINTS;
      const nextPoints = Math.min(TARGET_POINTS, points + gain);
      const reachedGoalNow = nextPoints >= TARGET_POINTS;

      setPoints(nextPoints);
      setTotalTaps((prev) => prev + 1);

      if (soundEnabled) {
        if (reachedGoalNow) {
          playWinSound();
        } else {
          playTapSound(boostedNow);
        }
      }

      const id = nextIdRef.current++;
      const driftX = Math.round((Math.random() - 0.5) * 32);

      setPopups((prev) => [...prev.slice(-14), { id, x, y, amount: gain, isBoosted: boostedNow, driftX }]);
      setRipples((prev) => [...prev.slice(-6), { id }]);

      const popupTimer = window.setTimeout(() => {
        setPopups((prev) => prev.filter((item) => item.id !== id));
      }, 750);

      const rippleTimer = window.setTimeout(() => {
        setRipples((prev) => prev.filter((item) => item.id !== id));
      }, 550);

      timeoutsRef.current.push(popupTimer, rippleTimer);
    },
    [points, boostEndsAt, soundEnabled]
  );

  const handleActivateBoost = () => {
    if (isLocked || isBoostActive || isCooldownActive) return;

    const current = Date.now();
    setNowMs(current);
    setBoostEndsAt(current + BOOST_DURATION_MS);
    setCooldownEndsAt(null);
    setBoostsUsed((prev) => prev + 1);

    if (soundEnabled) {
      playBoostSound();
    }
  };

  const handleResetGame = () => {
    timeoutsRef.current.forEach((id) => window.clearTimeout(id));
    timeoutsRef.current = [];
    setPoints(0);
    setTotalTaps(0);
    setBoostsUsed(0);
    setBoostEndsAt(null);
    setCooldownEndsAt(null);
    setPopups([]);
    setRipples([]);
  };

  const boostButtonProgressPct = isBoostActive
    ? (boostRemainingMs / BOOST_DURATION_MS) * 100
    : isCooldownActive
      ? ((BOOST_COOLDOWN_MS - cooldownRemainingMs) / BOOST_COOLDOWN_MS) * 100
      : 100;

  return (
    <div className="relative min-h-[100dvh] w-full overflow-x-hidden bg-[radial-gradient(ellipse_at_top,_#10234F_0%,_#07122B_52%,_#040A18_100%)] text-slate-50 flex flex-col">
      {/* Compact Top Navigation Header */}
      <header className="w-full border-b border-amber-400/15 bg-[#060E1F]/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-amber-300 whitespace-nowrap shrink-0">
            Rupee Tap
          </span>

          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden sm:inline text-xs font-medium text-slate-300 whitespace-nowrap">
              Goal: 10,000 pts · Reward ₹100
            </span>

            <button
              type="button"
              onClick={() => setSoundEnabled((prev) => !prev)}
              aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-amber-400/20 bg-[#0D1C3D] text-amber-200 transition-colors hover:border-amber-300/45 hover:bg-[#132854] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
            >
              {soundEnabled ? (
                <Volume2 className="h-5 w-5" aria-hidden="true" />
              ) : (
                <VolumeX className="h-5 w-5 text-slate-400" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Arena */}
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-between gap-4 px-4 py-4 sm:px-6 sm:py-8 lg:grid lg:grid-cols-12 lg:items-center lg:gap-10">
        {/* Mobile Score Header / Desktop Right Control Panel */}
        <section
          aria-label="Score and milestone progress"
          className="order-1 lg:order-2 lg:col-span-5 flex flex-col gap-5 rounded-2xl border border-amber-400/20 bg-[#0B1734]/90 p-5 sm:p-6 shadow-[0_18px_50px_rgba(2,6,18,0.65)]"
        >
          {/* Score Balance & Tap Rate */}
          <div>
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-xs font-semibold tracking-wide text-slate-300">
                Total Balance
              </span>
              <span
                className={`font-mono text-xs font-semibold tabular-nums ${
                  isBoostActive ? 'text-yellow-300' : 'text-amber-300/90'
                }`}
              >
                {isLocked
                  ? 'Game Locked'
                  : isBoostActive
                    ? `5x Boost · +${currentTapGain} / tap`
                    : `+${currentTapGain} / tap`}
              </span>
            </div>

            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-amber-300 tabular-nums">
                {points.toLocaleString('en-IN')}
              </span>
              <span className="font-mono text-sm font-medium text-slate-400 tabular-nums">
                / {TARGET_POINTS.toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          {/* Milestone Progress Bar */}
          <div>
            <div className="mb-2 flex items-center justify-between text-xs text-slate-300 tabular-nums">
              <span>{progressPct.toFixed(1)}% complete</span>
              <span>
                {isLocked
                  ? 'Milestone unlocked'
                  : `${remainingPoints.toLocaleString('en-IN')} pts to ₹100`}
              </span>
            </div>
            <div
              role="progressbar"
              aria-valuenow={points}
              aria-valuemin={0}
              aria-valuemax={TARGET_POINTS}
              aria-label="Progress toward 10,000 points"
              className="h-3 w-full overflow-hidden rounded-full bg-[#060E1F] ring-1 ring-amber-400/20"
            >
              <div
                style={{ width: `${progressPct}%` }}
                className={`h-full rounded-full transition-[width] duration-150 ease-out ${
                  isBoostActive
                    ? 'bg-gradient-to-r from-amber-400 via-yellow-200 to-amber-400'
                    : 'bg-gradient-to-r from-amber-600 via-amber-400 to-yellow-300'
                }`}
              />
            </div>
          </div>

          {/* Unboxed Session Metadata */}
          <div className="flex items-center gap-3 border-t border-amber-400/15 pt-4 text-xs text-slate-300 tabular-nums">
            <span>{totalTaps.toLocaleString('en-IN')} taps</span>
            <span aria-hidden="true" className="text-amber-400/50">
              ·
            </span>
            <span>{boostsUsed} boosts used</span>
            <span aria-hidden="true" className="text-amber-400/50">
              ·
            </span>
            <span>Reward ₹100</span>
          </div>

          {/* Desktop Action Area (Hidden on mobile so coin stays above Boost in thumb zone) */}
          <div className="hidden lg:block pt-1">
            {isLocked ? (
              <WithdrawRewardBlock onReset={handleResetGame} />
            ) : (
              <BoostActionButton
                isBoostActive={isBoostActive}
                isCooldownActive={isCooldownActive}
                boostRemainingMs={boostRemainingMs}
                cooldownRemainingMs={cooldownRemainingMs}
                progressPct={boostButtonProgressPct}
                onActivate={handleActivateBoost}
              />
            )}
          </div>
        </section>

        {/* Centerpiece Glowing Gold Coin Stage */}
        <section
          aria-label="Tap to earn coin stage"
          className="order-2 lg:order-1 lg:col-span-7 flex flex-1 flex-col items-center justify-center"
        >
          <GoldCoinStage
            isBoosted={isBoostActive}
            isLocked={isLocked}
            popups={popups}
            ripples={ripples}
            onTap={handleCoinTap}
          />

          <p className="mt-1 text-center text-xs sm:text-sm font-medium text-slate-300">
            {isLocked
              ? '10,000 points reached — claim your reward below.'
              : isBoostActive
                ? `5x Surge active for ${(boostRemainingMs / 1000).toFixed(1)}s — tap rapidly!`
                : 'Tap the gold coin to earn points toward ₹100.'}
          </p>
        </section>

        {/* Mobile Bottom Thumb-Zone Action Area */}
        <section className="order-3 lg:hidden w-full pb-2">
          {isLocked ? (
            <WithdrawRewardBlock onReset={handleResetGame} />
          ) : (
            <BoostActionButton
              isBoostActive={isBoostActive}
              isCooldownActive={isCooldownActive}
              boostRemainingMs={boostRemainingMs}
              cooldownRemainingMs={cooldownRemainingMs}
              progressPct={boostButtonProgressPct}
              onActivate={handleActivateBoost}
            />
          )}
        </section>
      </main>
    </div>
  );
}

interface BoostActionButtonProps {
  isBoostActive: boolean;
  isCooldownActive: boolean;
  boostRemainingMs: number;
  cooldownRemainingMs: number;
  progressPct: number;
  onActivate: () => void;
}

function BoostActionButton({
  isBoostActive,
  isCooldownActive,
  boostRemainingMs,
  cooldownRemainingMs,
  progressPct,
  onActivate,
}: BoostActionButtonProps) {
  const isDisabled = isBoostActive || isCooldownActive;

  return (
    <button
      type="button"
      disabled={isDisabled}
      onClick={onActivate}
      className={`relative w-full min-h-[54px] overflow-hidden rounded-xl px-5 py-3.5 font-display text-base font-bold transition-all duration-150 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-300/60 ${
        isBoostActive
          ? 'cursor-default border border-yellow-200/70 bg-amber-400/20 text-yellow-200 shadow-[0_0_28px_rgba(255,216,117,0.35)]'
          : isCooldownActive
            ? 'cursor-not-allowed border border-slate-700 bg-[#081229] text-slate-400'
            : 'cursor-pointer bg-gradient-to-r from-[#D99B1C] via-[#F5C451] to-[#FFE08A] text-[#060E1F] shadow-[0_10px_28px_rgba(245,196,81,0.35)] hover:brightness-105 active:scale-[0.98]'
      }`}
    >
      {/* Subtle progress fill during active boost or cooldown */}
      {(isBoostActive || isCooldownActive) && (
        <span
          aria-hidden="true"
          style={{ width: `${progressPct}%` }}
          className={`pointer-events-none absolute inset-y-0 left-0 transition-[width] duration-75 ${
            isBoostActive ? 'bg-amber-400/25' : 'bg-slate-600/20'
          }`}
        />
      )}

      <span className="relative z-10 flex items-center justify-center gap-2.5 whitespace-nowrap">
        <Zap
          className={`h-5 w-5 shrink-0 ${
            isBoostActive
              ? 'fill-yellow-300 text-yellow-200'
              : isCooldownActive
                ? 'text-slate-500'
                : 'fill-[#060E1F] text-[#060E1F]'
          }`}
          aria-hidden="true"
        />
        {isBoostActive ? (
          <span className="tabular-nums">
            Boost Active · 5x Points ({(boostRemainingMs / 1000).toFixed(1)}s)
          </span>
        ) : isCooldownActive ? (
          <span className="tabular-nums">
            Boost Recharging ({Math.ceil(cooldownRemainingMs / 1000)}s)
          </span>
        ) : (
          <span>Boost · 5x Points for 10s</span>
        )}
      </span>
    </button>
  );
}

interface WithdrawRewardBlockProps {
  onReset: () => void;
}

function WithdrawRewardBlock({ onReset }: WithdrawRewardBlockProps) {
  return (
    <div className="flex flex-col items-center gap-3">
      <a
        href={WITHDRAW_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="animate-gold-glow flex w-full min-h-[58px] items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-[#D99B1C] via-[#FFE08A] to-[#F5C451] px-5 py-4 text-center font-display text-base sm:text-lg font-extrabold text-[#060E1F] shadow-[0_0_36px_rgba(245,196,81,0.55)] transition-transform duration-150 hover:scale-[1.01] hover:brightness-105 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-200"
      >
        <span>Congratulations! Withdraw your ₹100 now</span>
        <ExternalLink className="h-5 w-5 shrink-0" aria-hidden="true" />
      </a>

      <button
        type="button"
        onClick={onReset}
        className="inline-flex min-h-[40px] items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-400 transition-colors hover:text-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 rounded-lg"
      >
        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Play Again</span>
      </button>
    </div>
  );
}
