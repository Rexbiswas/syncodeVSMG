'use client';

import React, { useEffect, useState, useRef, useCallback } from 'react';
import { motion, AnimatePresence, useMotionValue, useSpring } from 'framer-motion';

interface BinaryParticle {
  id: number;
  x: number;
  y: number;
  char: '0' | '1';
  size: number;
  color: string;
  driftX: number;
  driftY: number;
  rotation: number;
}

interface ClickBinaryParticle {
  id: number;
  x: number;
  y: number;
  char: '0' | '1';
  targetX: number;
  targetY: number;
  size: number;
  color: string;
}

function isDarkSurfaceUnderPoint(x: number, y: number): boolean {
  if (typeof document === 'undefined') return false;

  // Check if dark mode is active on the page
  if (
    document.documentElement.classList.contains('dark') ||
    document.body.classList.contains('dark')
  ) {
    return true;
  }

  const elem = document.elementFromPoint(x, y);
  if (!elem) return false;

  // Check common dark surfaces, code containers, dark buttons and dark cards
  const darkTarget = elem.closest(
    '.dark, [data-theme="dark"], pre, code, .bg-zinc-900, .bg-zinc-950, .bg-black, [class*="bg-zinc-9"], [class*="bg-[#0"], [class*="bg-[#1"]',
  );
  if (darkTarget) return true;

  // Inspect computed background color walking up DOM hierarchy
  let curr: HTMLElement | null = elem as HTMLElement;
  while (curr && curr !== document.documentElement) {
    const bg = window.getComputedStyle(curr).backgroundColor;
    if (bg && bg !== 'transparent' && bg !== 'rgba(0, 0, 0, 0)') {
      const match = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
      if (match) {
        const r = parseInt(match[1], 10);
        const g = parseInt(match[2], 10);
        const b = parseInt(match[3], 10);
        const a = match[4] !== undefined ? parseFloat(match[4]) : 1;
        if (a > 0.4) {
          const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
          return luminance < 140;
        }
      }
    }
    curr = curr.parentElement;
  }

  return false;
}

export function CursorFollower() {
  const [isVisible, setIsVisible] = useState(false);
  const [hoverLabel, setHoverLabel] = useState<string | null>(null);
  const [binaryTrail, setBinaryTrail] = useState<BinaryParticle[]>([]);
  const [clickBursts, setClickBursts] = useState<ClickBinaryParticle[]>([]);

  const rawMouseX = useMotionValue(-100);
  const rawMouseY = useMotionValue(-100);

  // Floating label spring
  const labelX = useSpring(rawMouseX, { stiffness: 350, damping: 28 });
  const labelY = useSpring(rawMouseY, { stiffness: 350, damping: 28 });

  const lastSpawnTime = useRef<number>(0);
  const lastMousePos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const particleIdCounter = useRef<number>(0);

  const spawnBinaryParticle = useCallback((x: number, y: number) => {
    const now = performance.now();
    // Throttle to ~28ms for responsive trail generation
    if (now - lastSpawnTime.current < 28) return;

    // Minimum movement threshold (at least 5px)
    const dx = x - lastMousePos.current.x;
    const dy = y - lastMousePos.current.y;
    if (Math.hypot(dx, dy) < 5) return;

    lastSpawnTime.current = now;
    lastMousePos.current = { x, y };

    const id = ++particleIdCounter.current;
    const char: '0' | '1' = id % 2 === 0 ? '1' : '0';
    
    // Determine color based on surface luminance: white on black, #1d1d1f on light surfaces
    const isDark = isDarkSurfaceUnderPoint(x, y);
    const color = isDark ? '#ffffff' : '#1d1d1f';

    // Font size diameter: 14px to 17px
    const size = (id % 4) + 14;

    // Expanded radial diameter: spread particles across a ~50px - 70px circular field around cursor
    const angle = (id * 137.5 * Math.PI) / 180; // golden ratio distribution
    const spreadRadius = ((id % 7) + 2) * 4.5; // 9px to 36px radius (up to 72px diameter)
    const spawnX = x + Math.cos(angle) * spreadRadius;
    const spawnY = y + Math.sin(angle) * spreadRadius;

    // Outward drift + subtle downward gravity
    const driftX = Math.cos(angle) * 10;
    const driftY = Math.sin(angle) * 10 + 12;
    const rotation = ((id * 13) % 29) - 14; // -14deg to +14deg

    setBinaryTrail((prev) => [
      ...prev.slice(-24), // maintain up to 24 active trailing characters for a fuller aura
      { id, x: spawnX, y: spawnY, char, size, color, driftX, driftY, rotation },
    ]);
  }, []);

  const triggerClickBinaryBurst = useCallback((x: number, y: number) => {
    const burstParticles: ClickBinaryParticle[] = [];
    const angles = [0, 45, 90, 135, 180, 225, 270, 315];
    const isDark = isDarkSurfaceUnderPoint(x, y);
    const color = isDark ? '#ffffff' : '#1d1d1f';

    angles.forEach((angle, idx) => {
      const rad = (angle * Math.PI) / 180;
      // Click burst spread diameter (up to 120px - 150px)
      const dist = 52 + (idx % 3) * 16;
      const id = ++particleIdCounter.current;
      burstParticles.push({
        id,
        x,
        y,
        char: idx % 2 === 0 ? '1' : '0',
        targetX: x + Math.cos(rad) * dist,
        targetY: y + Math.sin(rad) * dist,
        size: 15 + (idx % 3),
        color,
      });
    });

    setClickBursts((prev) => [...prev.slice(-16), ...burstParticles]);

    setTimeout(() => {
      setClickBursts((prev) =>
        prev.filter((p) => !burstParticles.some((bp) => bp.id === p.id)),
      );
    }, 650);
  }, []);

  useEffect(() => {
    // Only activate on devices with fine pointer controls (mouse / trackpad)
    const mediaQuery = window.matchMedia('(pointer: fine)');
    if (!mediaQuery.matches) return;

    const handleMouseMove = (e: MouseEvent) => {
      rawMouseX.set(e.clientX);
      rawMouseY.set(e.clientY);
      if (!isVisible) setIsVisible(true);

      spawnBinaryParticle(e.clientX, e.clientY);
    };

    const handleMouseDown = (e: MouseEvent) => {
      triggerClickBinaryBurst(e.clientX, e.clientY);
    };

    const handleMouseLeave = () => setIsVisible(false);
    const handleMouseEnter = () => setIsVisible(true);

    const handleMouseOver = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;

      const interactive = target.closest<HTMLElement>('[data-cursor]');
      if (interactive) {
        const customText = interactive.getAttribute('data-cursor');
        setHoverLabel(customText);
      } else {
        setHoverLabel(null);
      }
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('mouseleave', handleMouseLeave);
    document.addEventListener('mouseenter', handleMouseEnter);
    document.addEventListener('mouseover', handleMouseOver, { passive: true });

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('mouseleave', handleMouseLeave);
      document.removeEventListener('mouseenter', handleMouseEnter);
      document.removeEventListener('mouseover', handleMouseOver);
    };
  }, [rawMouseX, rawMouseY, isVisible, spawnBinaryParticle, triggerClickBinaryBurst]);

  if (!isVisible) return null;

  return (
    <div
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* 1. Binary Number Movement Trail (Dynamic Surface Color: #ffffff on black, #1d1d1f on light) */}
      <AnimatePresence>
        {binaryTrail.map((p) => (
          <motion.span
            key={p.id}
            initial={{
              x: p.x - 6,
              y: p.y - 10,
              scale: 1.1,
              opacity: 0.95,
              rotate: p.rotation,
            }}
            animate={{
              scale: 0.7,
              opacity: 0,
              y: p.y + p.driftY,
              x: p.x + p.driftX,
            }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.75, ease: 'easeOut' }}
            onAnimationComplete={() => {
              setBinaryTrail((prev) => prev.filter((item) => item.id !== p.id));
            }}
            className="pointer-events-none absolute font-mono font-bold leading-none select-none transition-colors duration-150"
            style={{
              fontSize: `${p.size}px`,
              color: p.color,
              textShadow:
                p.color === '#ffffff' ? '0 0 4px rgba(255, 255, 255, 0.45)' : 'none',
            }}
          >
            {p.char}
          </motion.span>
        ))}
      </AnimatePresence>

      {/* 2. Click Binary Number Burst */}
      <AnimatePresence>
        {clickBursts.map((p) => (
          <motion.span
            key={p.id}
            initial={{
              x: p.x - 6,
              y: p.y - 10,
              scale: 1.3,
              opacity: 1,
            }}
            animate={{
              x: p.targetX,
              y: p.targetY,
              scale: 0.45,
              opacity: 0,
            }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
            className="pointer-events-none absolute font-mono font-bold leading-none select-none"
            style={{
              fontSize: `${p.size}px`,
              color: p.color,
              textShadow:
                p.color === '#ffffff' ? '0 0 6px rgba(255, 255, 255, 0.5)' : 'none',
            }}
          >
            {p.char}
          </motion.span>
        ))}
      </AnimatePresence>

      {/* 3. Contextual Floating Chip / Badge for [data-cursor] */}
      <AnimatePresence>
        {hoverLabel && (
          <motion.div
            style={{
              x: labelX,
              y: labelY,
            }}
            initial={{ opacity: 0, scale: 0.8, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 22 }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={{ type: 'spring', stiffness: 450, damping: 25 }}
            className="pointer-events-none absolute left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-950/90 dark:bg-zinc-900/90 text-white text-[11px] font-mono shadow-xl border border-purple-500/40 backdrop-blur-md"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-pulse" />
            <span>{hoverLabel}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
