import { useEffect, useRef } from 'react';
import type { CSSProperties, MouseEvent, ReactNode } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';

/** Full-screen ambient background. `urgency` 0..1 warms the glow as urgent items pile up. */
export function AuroraBackground({ urgency = 0 }: { urgency?: number }) {
  const reduce = useReducedMotion();
  const x = useMotionValue(-400);
  const y = useMotionValue(-400);
  const sx = useSpring(x, { stiffness: 55, damping: 20, mass: 0.8 });
  const sy = useSpring(y, { stiffness: 55, damping: 20, mass: 0.8 });

  useEffect(() => {
    if (reduce) return;
    const move = (e: PointerEvent) => { x.set(e.clientX - 200); y.set(e.clientY - 200); };
    window.addEventListener('pointermove', move);
    return () => window.removeEventListener('pointermove', move);
  }, [reduce, x, y]);

  return (
    <div className="aurora" aria-hidden style={{ '--u': Math.max(0, Math.min(1, urgency)) } as CSSProperties}>
      <div className="aurora-blob b1" />
      <div className="aurora-blob b2" />
      <div className="aurora-blob b3" />
      <div className="aurora-grid" />
      {!reduce && <motion.div className="aurora-cursor" style={{ x: sx, y: sy }} />}
    </div>
  );
}

/** Counts smoothly from the previous value to the new one. */
export function AnimatedNumber({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const prev = useRef(0);
  const reduce = useReducedMotion();

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (reduce) { node.textContent = String(value); prev.current = value; return; }
    const ctl = animate(prev.current, value, {
      duration: 0.9,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => { node.textContent = String(Math.round(v)); },
    });
    prev.current = value;
    return () => ctl.stop();
  }, [value, reduce]);

  return <span ref={ref} className="tabular-nums">{value}</span>;
}

/** Sets --mx/--my on hover so `.spot` cards get a light that follows the cursor. */
export function spotlightMove(e: MouseEvent<HTMLElement>) {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
  e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
}

/** Springy toast with a countdown bar (matches the 3200ms timeout in App). */
export function Toast({ text }: { text: string | null }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
      <AnimatePresence>
        {text && (
          <motion.div
            key={text}
            role="status"
            initial={{ y: 40, opacity: 0, scale: 0.9 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 20, opacity: 0, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 380, damping: 28 }}
            className="relative overflow-hidden rounded-xl bg-slate-900/95 px-4 py-2.5 text-sm text-white shadow-2xl backdrop-blur"
          >
            {text}
            <motion.span
              className="absolute bottom-0 left-0 h-0.5 bg-indigo-400"
              initial={{ width: '100%' }}
              animate={{ width: 0 }}
              transition={{ duration: 3.2, ease: 'linear' }}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Blur-fade swap between tab contents. Pass the active tab as `id`. */
export function TabSwap({ id, children }: { id: string; children: ReactNode }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={id}
        initial={{ opacity: 0, y: 14, filter: 'blur(6px)' }}
        animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
        exit={{ opacity: 0, y: -8, filter: 'blur(4px)' }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}