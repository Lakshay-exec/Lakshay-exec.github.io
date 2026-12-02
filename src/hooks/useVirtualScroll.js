import { useEffect, useRef, useState } from 'react';

/**
 * On-demand smooth inertia scroll telemetry hook.
 * Starts RAF only when scrolling occurs and stops automatically once settled (0% idle CPU).
 */
export function useSmoothScroll(enabled = true) {
  const [state, setState] = useState({ y: 0, velocity: 0 });
  const targetY = useRef(0);
  const currentY = useRef(0);
  const velocityRef = useRef(0);
  const rafIdRef = useRef(null);

  useEffect(() => {
    if (!enabled) return;

    targetY.current = window.scrollY;
    currentY.current = window.scrollY;

    const loop = () => {
      const diff = targetY.current - currentY.current;
      const instantVel = diff * 0.18;
      velocityRef.current += (instantVel - velocityRef.current) * 0.16;
      currentY.current += diff * 0.16;

      if (Math.abs(diff) < 0.15 && Math.abs(velocityRef.current) < 0.03) {
        currentY.current = targetY.current;
        velocityRef.current = 0;
        setState({ y: currentY.current, velocity: 0 });
        rafIdRef.current = null;
        return;
      }

      setState({
        y: currentY.current,
        velocity: Math.max(-28, Math.min(28, velocityRef.current)),
      });

      rafIdRef.current = requestAnimationFrame(loop);
    };

    const onScroll = () => {
      targetY.current = window.scrollY;
      if (rafIdRef.current === null) {
        rafIdRef.current = requestAnimationFrame(loop);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, [enabled]);

  return state;
}
