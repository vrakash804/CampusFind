import React, { useEffect, useRef, useState } from 'react';

interface HoloCardProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  ariaLabel?: string;
}

const MAX_TILT_DEG = 6;

export function HoloCard({ children, className = '', onClick, ariaLabel }: HoloCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [isStaticDevice, setIsStaticDevice] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [transformStyle, setTransformStyle] = useState(
    'perspective(900px) rotateX(0deg) rotateY(0deg) translate3d(0, 0, 0)'
  );
  const [pointerPos, setPointerPos] = useState({ x: 50, y: 50 });

  useEffect(() => {
    const coarseOrNoHover = window.matchMedia('(hover: none), (pointer: coarse)');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    const evaluate = () => {
      setIsStaticDevice(coarseOrNoHover.matches || reducedMotion.matches);
    };
    evaluate();

    coarseOrNoHover.addEventListener('change', evaluate);
    reducedMotion.addEventListener('change', evaluate);
    return () => {
      coarseOrNoHover.removeEventListener('change', evaluate);
      reducedMotion.removeEventListener('change', evaluate);
    };
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isStaticDevice || e.pointerType === 'touch' || !cardRef.current) return;

    const rect = cardRef.current.getBoundingClientRect();
    const px = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const py = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));

    const rotateY = (px - 0.5) * (MAX_TILT_DEG * 2);
    const rotateX = (0.5 - py) * (MAX_TILT_DEG * 2);

    setPointerPos({ x: Math.round(px * 100), y: Math.round(py * 100) });
    setTransformStyle(
      `perspective(900px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translate3d(0, -3px, 0)`
    );
  };

  const handlePointerEnter = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isStaticDevice || e.pointerType === 'touch') return;
    setHovered(true);
  };

  const handlePointerLeave = () => {
    setHovered(false);
    setPointerPos({ x: 50, y: 50 });
    setTransformStyle('perspective(900px) rotateX(0deg) rotateY(0deg) translate3d(0, 0, 0)');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (onClick && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      onClick();
    }
  };

  return (
    <div
      ref={cardRef}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      aria-label={ariaLabel}
      onClick={onClick}
      onKeyDown={handleKeyDown}
      onPointerMove={handlePointerMove}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      style={{
        transform: isStaticDevice ? undefined : transformStyle,
        transition: hovered
          ? 'transform 90ms cubic-bezier(0.16, 1, 0.3, 1), box-shadow 200ms ease-out'
          : 'transform 260ms cubic-bezier(0.16, 1, 0.3, 1), box-shadow 220ms ease-out',
        willChange: isStaticDevice ? undefined : 'transform',
      }}
      className={`group relative overflow-hidden rounded-xl border border-[#B4B6B7]/55 bg-[#FFFFFF] ${
        hovered
          ? 'shadow-[0_14px_30px_-10px_rgba(41,45,50,0.14)] border-[#B4B6B7]'
          : 'shadow-[0_1px_3px_rgba(41,45,50,0.05)]'
      } ${onClick ? 'cursor-pointer focus-visible:outline-2 focus-visible:outline-[#168E6A]' : ''} ${className}`}
    >
      {/* Translucent holographic prism & soft specular light reflection (desktop hover only) */}
      {!isStaticDevice && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 transition-opacity duration-200"
          style={{
            opacity: hovered ? 1 : 0,
            background: `
              radial-gradient(380px circle at ${pointerPos.x}% ${pointerPos.y}%, rgba(255, 255, 255, 0.42), transparent 55%),
              linear-gradient(${115 + (pointerPos.x - 50) * 0.4}deg,
                rgba(22, 142, 106, 0.10) 0%,
                rgba(180, 182, 183, 0.12) 48%,
                rgba(251, 176, 59, 0.10) 100%)
            `,
          }}
        />
      )}

      {/* Content stays crisp and high-contrast above holographic sheen */}
      <div className="relative z-20 flex h-full flex-col">{children}</div>
    </div>
  );
}
