import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import type { AppSettings, Direction, GameState } from '../types/app';
import { playTone, triggerHaptic } from '../utils/sound';

interface Point {
  x: number;
  y: number;
}

interface SnakeArenaProps {
  settings: AppSettings;
  highScore: number;
  onHighScoreChange: (nextScore: number) => void;
}

const GRID_SIZE = 16;

const SPEED_MS: Record<AppSettings['speed'], number> = {
  relaxed: 165,
  standard: 120,
  turbo: 85,
};

const INITIAL_SNAKE: Point[] = [
  { x: 8, y: 8 },
  { x: 7, y: 8 },
  { x: 6, y: 8 },
];

const INITIAL_DIRECTION: Direction = 'RIGHT';

function isOpposite(a: Direction, b: Direction): boolean {
  return (
    (a === 'UP' && b === 'DOWN') ||
    (a === 'DOWN' && b === 'UP') ||
    (a === 'LEFT' && b === 'RIGHT') ||
    (a === 'RIGHT' && b === 'LEFT')
  );
}

function spawnFood(occupied: Point[]): Point {
  const occupiedSet = new Set(occupied.map((p) => `${p.x},${p.y}`));
  const freeCells: Point[] = [];
  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      if (!occupiedSet.has(`${x},${y}`)) {
        freeCells.push({ x, y });
      }
    }
  }
  if (freeCells.length === 0) return { x: 0, y: 0 };
  return freeCells[Math.floor(Math.random() * freeCells.length)];
}

export const SnakeArena: React.FC<SnakeArenaProps> = ({
  settings,
  highScore,
  onHighScoreChange,
}) => {
  const [gameState, setGameState] = useState<GameState>('IDLE');
  const [score, setScore] = useState(0);
  const [snake, setSnake] = useState<Point[]>(INITIAL_SNAKE);
  const [food, setFood] = useState<Point>(() => spawnFood(INITIAL_SNAKE));

  const directionRef = useRef<Direction>(INITIAL_DIRECTION);
  const inputQueueRef = useRef<Direction[]>([]);
  const snakeRef = useRef<Point[]>(INITIAL_SNAKE);
  const foodRef = useRef<Point>(food);
  const scoreRef = useRef<number>(0);
  const highScoreRef = useRef<number>(highScore);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    highScoreRef.current = highScore;
  }, [highScore]);

  const queueDirection = useCallback(
    (nextDir: Direction) => {
      if (gameState !== 'PLAYING') return;
      const queue = inputQueueRef.current;
      const lastPlanned = queue.length > 0 ? queue[queue.length - 1] : directionRef.current;
      if (nextDir === lastPlanned || isOpposite(nextDir, lastPlanned)) {
        return;
      }
      if (queue.length < 2) {
        queue.push(nextDir);
        playTone('turn', settings.soundEnabled);
      }
    },
    [gameState, settings.soundEnabled]
  );

  const startNewGame = useCallback(() => {
    const startSnake = [...INITIAL_SNAKE];
    const nextFood = spawnFood(startSnake);
    snakeRef.current = startSnake;
    foodRef.current = nextFood;
    directionRef.current = INITIAL_DIRECTION;
    inputQueueRef.current = [];
    scoreRef.current = 0;

    setSnake(startSnake);
    setFood(nextFood);
    setScore(0);
    setGameState('PLAYING');
    playTone('start', settings.soundEnabled);
    triggerHaptic(12, settings.hapticsEnabled);
  }, [settings.hapticsEnabled, settings.soundEnabled]);

  const togglePause = useCallback(() => {
    if (gameState === 'PLAYING') {
      setGameState('PAUSED');
    } else if (gameState === 'PAUSED') {
      setGameState('PLAYING');
    } else {
      startNewGame();
    }
  }, [gameState, startNewGame]);

  // Game tick loop
  useEffect(() => {
    if (gameState !== 'PLAYING') return;

    const tickMs = Math.max(
      62,
      SPEED_MS[settings.speed] - Math.floor(scoreRef.current / 50) * 4
    );

    const interval = window.setInterval(() => {
      const nextQueued = inputQueueRef.current.shift();
      if (nextQueued && !isOpposite(nextQueued, directionRef.current)) {
        directionRef.current = nextQueued;
      }

      const currentSnake = snakeRef.current;
      const head = currentSnake[0];
      const dir = directionRef.current;

      let nextX = head.x + (dir === 'RIGHT' ? 1 : dir === 'LEFT' ? -1 : 0);
      let nextY = head.y + (dir === 'DOWN' ? 1 : dir === 'UP' ? -1 : 0);

      if (settings.wrapWalls) {
        nextX = (nextX + GRID_SIZE) % GRID_SIZE;
        nextY = (nextY + GRID_SIZE) % GRID_SIZE;
      } else if (nextX < 0 || nextX >= GRID_SIZE || nextY < 0 || nextY >= GRID_SIZE) {
        setGameState('GAME_OVER');
        playTone('gameover', settings.soundEnabled);
        triggerHaptic([35, 30, 50], settings.hapticsEnabled);
        return;
      }

      const ateFood = nextX === foodRef.current.x && nextY === foodRef.current.y;
      const bodyToCheck = ateFood ? currentSnake : currentSnake.slice(0, -1);

      const hitSelf = bodyToCheck.some((seg) => seg.x === nextX && seg.y === nextY);
      if (hitSelf) {
        setGameState('GAME_OVER');
        playTone('gameover', settings.soundEnabled);
        triggerHaptic([35, 30, 50], settings.hapticsEnabled);
        return;
      }

      const nextSnake = [{ x: nextX, y: nextY }, ...bodyToCheck];
      snakeRef.current = nextSnake;
      setSnake(nextSnake);

      if (ateFood) {
        const nextScore = scoreRef.current + 10;
        scoreRef.current = nextScore;
        setScore(nextScore);
        if (nextScore > highScoreRef.current) {
          onHighScoreChange(nextScore);
        }
        const nextFood = spawnFood(nextSnake);
        foodRef.current = nextFood;
        setFood(nextFood);
        playTone('eat', settings.soundEnabled);
        triggerHaptic(18, settings.hapticsEnabled);
      }
    }, tickMs);

    return () => window.clearInterval(interval);
  }, [
    gameState,
    onHighScoreChange,
    settings.hapticsEnabled,
    settings.soundEnabled,
    settings.speed,
    settings.wrapWalls,
  ]);

  // Keyboard support for desktop testing
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }

      switch (e.key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
          e.preventDefault();
          queueDirection('UP');
          break;
        case 'ArrowDown':
        case 's':
        case 'S':
          e.preventDefault();
          queueDirection('DOWN');
          break;
        case 'ArrowLeft':
        case 'a':
        case 'A':
          e.preventDefault();
          queueDirection('LEFT');
          break;
        case 'ArrowRight':
        case 'd':
        case 'D':
          e.preventDefault();
          queueDirection('RIGHT');
          break;
        case ' ':
          e.preventDefault();
          togglePause();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [queueDirection, togglePause]);

  // Render crisp high-DPI canvas board
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const size = Math.max(240, Math.floor(rect.width));
    if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
      canvas.width = size * dpr;
      canvas.height = size * dpr;
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    // Arena surface
    ctx.fillStyle = '#0F151E';
    ctx.fillRect(0, 0, size, size);

    const cell = size / GRID_SIZE;

    // Subtle grid hairlines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
    ctx.lineWidth = 1;
    for (let i = 1; i < GRID_SIZE; i++) {
      const pos = Math.round(i * cell) + 0.5;
      ctx.beginPath();
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, size);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, pos);
      ctx.lineTo(size, pos);
      ctx.stroke();
    }

    // Food orb
    const fx = food.x * cell + cell / 2;
    const fy = food.y * cell + cell / 2;
    const foodRadius = cell * 0.34;

    ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
    ctx.beginPath();
    ctx.arc(fx, fy, foodRadius * 1.45, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.arc(fx, fy, foodRadius, 0, Math.PI * 2);
    ctx.fill();

    // Snake segments
    snake.forEach((seg, index) => {
      const isHead = index === 0;
      const pad = isHead ? cell * 0.08 : cell * 0.13;
      const x = seg.x * cell + pad;
      const y = seg.y * cell + pad;
      const w = cell - pad * 2;
      const radius = isHead ? cell * 0.28 : cell * 0.22;

      const fade = Math.max(0.42, 1 - index * 0.035);
      ctx.fillStyle = isHead ? '#10B981' : `rgba(16, 185, 129, ${fade.toFixed(2)})`;

      ctx.beginPath();
      ctx.roundRect(x, y, w, w, radius);
      ctx.fill();

      if (isHead) {
        // Subtle directional eyes
        ctx.fillStyle = '#06281E';
        const eyeR = Math.max(1.6, cell * 0.08);
        const cx = seg.x * cell + cell / 2;
        const cy = seg.y * cell + cell / 2;
        const offset = cell * 0.16;
        const dir = directionRef.current;

        let e1 = { x: cx + offset, y: cy - offset };
        let e2 = { x: cx + offset, y: cy + offset };

        if (dir === 'LEFT') {
          e1 = { x: cx - offset, y: cy - offset };
          e2 = { x: cx - offset, y: cy + offset };
        } else if (dir === 'UP') {
          e1 = { x: cx - offset, y: cy - offset };
          e2 = { x: cx + offset, y: cy - offset };
        } else if (dir === 'DOWN') {
          e1 = { x: cx - offset, y: cy + offset };
          e2 = { x: cx + offset, y: cy + offset };
        }

        ctx.beginPath();
        ctx.arc(e1.x, e1.y, eyeR, 0, Math.PI * 2);
        ctx.arc(e2.x, e2.y, eyeR, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    ctx.restore();
  }, [snake, food]);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!touchStartRef.current || gameState !== 'PLAYING') return;
    const touch = e.touches[0];
    if (!touch) return;

    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;
    const threshold = 22;

    if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;

    if (Math.abs(dx) > Math.abs(dy)) {
      queueDirection(dx > 0 ? 'RIGHT' : 'LEFT');
    } else {
      queueDirection(dy > 0 ? 'DOWN' : 'UP');
    }

    // Reset origin so continuous swipes work without lifting thumb
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = () => {
    touchStartRef.current = null;
  };

  return (
    <div className="flex flex-col lg:grid lg:grid-cols-12 gap-5 lg:gap-8 items-center lg:items-start w-full">
      {/* Left / Primary Column: Score Bar + Board */}
      <div className="w-full max-w-[420px] lg:max-w-none lg:col-span-7 flex flex-col gap-3">
        {/* Clean unboxed HUD */}
        <div className="flex items-center justify-between px-1">
          <div className="flex items-baseline gap-4">
            <div>
              <span className="text-xs text-slate-400 block">Score</span>
              <span className="font-mono text-2xl font-bold tabular-nums text-slate-50">
                {score}
              </span>
            </div>
            <div className="h-7 w-px bg-slate-800" aria-hidden="true" />
            <div>
              <span className="text-xs text-slate-400 block">Best</span>
              <span className="font-mono text-lg font-semibold tabular-nums text-emerald-400">
                {highScore}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {gameState === 'PLAYING' || gameState === 'PAUSED' ? (
              <button
                type="button"
                onClick={togglePause}
                className="min-h-[44px] px-4 rounded-xl bg-[#131922] border border-slate-800 text-slate-200 hover:bg-[#1C2533] active:scale-[0.97] transition-all flex items-center gap-2 text-sm font-medium whitespace-nowrap shrink-0"
              >
                {gameState === 'PAUSED' ? (
                  <>
                    <Play className="w-4 h-4 text-emerald-400" />
                    Resume
                  </>
                ) : (
                  <>
                    <Pause className="w-4 h-4 text-slate-300" />
                    Pause
                  </>
                )}
              </button>
            ) : null}
            <button
              type="button"
              onClick={startNewGame}
              aria-label="Restart game"
              className="min-h-[44px] min-w-[44px] px-3 rounded-xl bg-[#131922] border border-slate-800 text-slate-300 hover:text-white hover:bg-[#1C2533] active:scale-[0.97] transition-all flex items-center justify-center"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Game Canvas Container */}
        <div
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className="relative w-full aspect-square rounded-2xl overflow-hidden border border-slate-800 bg-[#0F151E] touch-none select-none shadow-xl shadow-black/40"
        >
          <canvas ref={canvasRef} className="w-full h-full block" />

          {gameState !== 'PLAYING' && (
            <div className="absolute inset-0 bg-[#0B0F14]/80 backdrop-blur-[2px] flex flex-col items-center justify-center p-6 text-center">
              <h2 className="font-display text-2xl font-bold tracking-tight text-white">
                {gameState === 'IDLE' && 'Ready to Play'}
                {gameState === 'PAUSED' && 'Game Paused'}
                {gameState === 'GAME_OVER' && 'Run Ended'}
              </h2>
              <p className="mt-1.5 text-sm text-slate-400 max-w-[240px]">
                {gameState === 'GAME_OVER'
                  ? `Final score ${score} · Best ${highScore}`
                  : 'Swipe on the grid or use the thumb pad below.'}
              </p>
              <button
                type="button"
                onClick={gameState === 'PAUSED' ? togglePause : startNewGame}
                className="mt-5 min-h-[48px] px-7 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm flex items-center gap-2 active:scale-[0.97] transition-all whitespace-nowrap shrink-0"
              >
                <Play className="w-4 h-4 fill-current" />
                {gameState === 'IDLE' && 'Start Game'}
                {gameState === 'PAUSED' && 'Resume'}
                {gameState === 'GAME_OVER' && 'Play Again'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Right / Bottom Thumb-Zone Column: Tactile D-Pad + Rules */}
      <div className="w-full max-w-[420px] lg:max-w-none lg:col-span-5 flex flex-col items-center lg:items-stretch gap-5 lg:pt-12">
        {/* Thumb-Ergonomic D-Pad */}
        <div className="w-full rounded-2xl bg-[#131922] border border-slate-800/90 p-4 flex flex-col items-center gap-3">
          <div className="grid grid-cols-3 gap-2.5 w-full max-w-[228px]">
            <div />
            <button
              type="button"
              aria-label="Move Up"
              onPointerDown={(e) => {
                e.preventDefault();
                queueDirection('UP');
              }}
              className="min-h-[54px] rounded-xl bg-[#1C2533] hover:bg-slate-700/80 active:bg-emerald-500/20 active:border-emerald-500/50 active:scale-95 border border-slate-700/70 text-slate-100 flex items-center justify-center transition-all touch-manipulation"
            >
              <ChevronUp className="w-6 h-6" />
            </button>
            <div />

            <button
              type="button"
              aria-label="Move Left"
              onPointerDown={(e) => {
                e.preventDefault();
                queueDirection('LEFT');
              }}
              className="min-h-[54px] rounded-xl bg-[#1C2533] hover:bg-slate-700/80 active:bg-emerald-500/20 active:border-emerald-500/50 active:scale-95 border border-slate-700/70 text-slate-100 flex items-center justify-center transition-all touch-manipulation"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <button
              type="button"
              aria-label="Move Down"
              onPointerDown={(e) => {
                e.preventDefault();
                queueDirection('DOWN');
              }}
              className="min-h-[54px] rounded-xl bg-[#1C2533] hover:bg-slate-700/80 active:bg-emerald-500/20 active:border-emerald-500/50 active:scale-95 border border-slate-700/70 text-slate-100 flex items-center justify-center transition-all touch-manipulation"
            >
              <ChevronDown className="w-6 h-6" />
            </button>
            <button
              type="button"
              aria-label="Move Right"
              onPointerDown={(e) => {
                e.preventDefault();
                queueDirection('RIGHT');
              }}
              className="min-h-[54px] rounded-xl bg-[#1C2533] hover:bg-slate-700/80 active:bg-emerald-500/20 active:border-emerald-500/50 active:scale-95 border border-slate-700/70 text-slate-100 flex items-center justify-center transition-all touch-manipulation"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>Speed: {settings.speed}</span>
            <span aria-hidden="true">·</span>
            <span>Walls: {settings.wrapWalls ? 'Wrap' : 'Solid'}</span>
            <span aria-hidden="true">·</span>
            <span>Swipe or tap</span>
          </div>
        </div>

        {/* Desktop Context Summary (visible on lg+ for balanced 2-col layout) */}
        <div className="hidden lg:flex flex-col gap-3 rounded-2xl bg-[#131922] border border-slate-800/90 p-5 text-sm text-slate-300">
          <h3 className="font-display text-base font-semibold text-white">
            Controls & Shortcuts
          </h3>
          <div className="flex flex-col gap-2 text-xs text-slate-400">
            <div className="flex justify-between py-1.5 border-b border-slate-800/80">
              <span>Steer Snake</span>
              <span className="font-mono text-slate-200">Swipe / D-Pad / WASD</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-800/80">
              <span>Pause or Resume</span>
              <span className="font-mono text-slate-200">Spacebar</span>
            </div>
            <div className="flex justify-between pt-1.5">
              <span>Length</span>
              <span className="font-mono text-emerald-400 tabular-nums">{snake.length} cells</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
