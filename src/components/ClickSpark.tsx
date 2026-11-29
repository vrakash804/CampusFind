import React, { useCallback, useEffect, useRef, useState } from 'react';

interface SparkParticle {
  id: number;
  x: number;
  y: number;
  angle: number;
  distance: number;
  size: number;
  color: string;
  duration: number;
}

const SPARK_COLORS = ['#168E6A', '#FBB03B', '#B4B6B7'] as const;

interface ClickSparkProps {
  children: React.ReactNode;
  disabled?: boolean;
}

export function ClickSpark({ children, disabled = false }: ClickSparkProps) {
  const [particles, setParticles] = useState<SparkParticle[]>([]);
  const nextId = useRef(1);
  const reducedMotion = useRef(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotion.current = mq.matches;
    const handleChange = (e: MediaQueryListEvent) => {
      reducedMotion.current = e.matches;
    };
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  const handlePointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (disabled || reducedMotion.current) return;
      if (event.button !== 0 && event.pointerType === 'mouse') return;

      const target = event.target as HTMLElement | null;
      if (!target) return;

      // Disable decorative sparks inside sensitive authentication, verification, OTP, or form input interactions
      if (
        target.closest('[data-no-spark="true"]') ||
        target.closest('input, textarea, select, [role="dialog"][data-sensitive="true"]')
      ) {
        return;
      }

      const count = 9; // 8-10 radial particles
      const baseId = nextId.current;
      nextId.current += count;
      const duration = 470; // 450-500ms

      const newSparks: SparkParticle[] = Array.from({ length: count }, (_, idx) => {
        const angle = (360 / count) * idx + (idx % 2 === 0 ? 8 : -8);
        const distance = 26 + ((idx * 7) % 14); // 25-40px radius
        const size = 10 + (idx % 3); // 10-12px size
        const color = SPARK_COLORS[idx % SPARK_COLORS.length];
        return {
          id: baseId + idx,
          x: event.clientX,
          y: event.clientY,
          angle,
          distance,
          size,
          color,
          duration,
        };
      });

      setParticles((prev) => [...prev.slice(-27), ...newSparks]);

      window.setTimeout(() => {
        const minId = baseId;
        const maxId = baseId + count - 1;
        setParticles((prev) => prev.filter((p) => p.id < minId || p.id > maxId));
      }, duration + 30);
    },
    [disabled]
  );

  return (
    <div onPointerDownCapture={handlePointerDown} className="min-h-screen">
      {children}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[9999] overflow-hidden">
        {particles.map((spark) => (
          <span
            key={spark.id}
            className="click-spark-particle"
            style={
              {
                left: `${spark.x}px`,
                top: `${spark.y}px`,
                width: `${spark.size}px`,
                height: '2.5px',
                backgroundColor: spark.color,
                '--spark-angle': `${spark.angle}deg`,
                '--spark-distance': `${spark.distance}px`,
                '--spark-duration': `${spark.duration}ms`,
              } as React.CSSProperties
            }
          />
        ))}
      </div>
    </div>
  );
}
