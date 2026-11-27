import React, { useRef } from 'react';
import { motion, useMotionValue, useSpring } from 'motion/react';

interface Tilt3DCardProps {
  children: React.ReactNode;
  className?: string;
  innerClassName?: string;
  maxTilt?: number;
  glare?: boolean;
  scaleOnHover?: number;
  liftY?: number;
  reveal3D?: boolean;
  revealDelay?: number;
  onClick?: () => void;
}

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];
const TILT_SPRING = { stiffness: 320, damping: 28, mass: 0.45 };

/**
 * Ultra-smooth 60-120fps 3D Tilt Card:
 * - Caches bounding rect on pointerenter (zero layout thrashing on pointermove)
 * - Zero React state re-renders on hover
 * - Uses GPU-only translate3d specular glare instead of repainting radial-gradient CSS strings
 */
export const Tilt3DCard: React.FC<Tilt3DCardProps> = ({
  children,
  className = '',
  innerClassName = '',
  maxTilt = 6,
  glare = true,
  scaleOnHover = 1.015,
  liftY = -5,
  reveal3D = true,
  revealDelay = 0,
  onClick,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const rectRef = useRef<DOMRect | null>(null);

  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const rawLiftY = useMotionValue(0);
  const rawScale = useMotionValue(1);
  const glareX = useMotionValue(0);
  const glareY = useMotionValue(0);
  const glareOpacity = useMotionValue(0);

  const rotateX = useSpring(rawRotateX, TILT_SPRING);
  const rotateY = useSpring(rawRotateY, TILT_SPRING);
  const y = useSpring(rawLiftY, TILT_SPRING);
  const scale = useSpring(rawScale, TILT_SPRING);

  const handlePointerEnter = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    rectRef.current = containerRef.current?.getBoundingClientRect() || null;
    rawLiftY.set(liftY);
    rawScale.set(scaleOnHover);
    if (glare) glareOpacity.set(1);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    const rect = rectRef.current || containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;

    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;

    rawRotateX.set(-ny * maxTilt * 2);
    rawRotateY.set(nx * maxTilt * 2);

    if (glare) {
      glareX.set(nx * rect.width * 0.65);
      glareY.set(ny * rect.height * 0.65);
    }
  };

  const handlePointerLeave = () => {
    rectRef.current = null;
    rawRotateX.set(0);
    rawRotateY.set(0);
    rawLiftY.set(0);
    rawScale.set(1);
    if (glare) glareOpacity.set(0);
  };

  return (
    <motion.div
      ref={containerRef}
      onClick={onClick}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      initial={reveal3D ? { opacity: 0, y: 16 } : undefined}
      whileInView={reveal3D ? { opacity: 1, y: 0 } : undefined}
      viewport={reveal3D ? { once: true, amount: 0.08 } : undefined}
      transition={{
        duration: 0.36,
        delay: revealDelay,
        ease: EASE_OUT_EXPO,
      }}
      className={`[perspective:1000px] ${className}`}
    >
      <motion.div
        style={{
          rotateX,
          rotateY,
          y,
          scale,
        }}
        className={`relative h-full ${innerClassName}`}
      >
        {children}

        {glare && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-[inherit] overflow-hidden z-20"
          >
            <motion.div
              style={{
                x: glareX,
                y: glareY,
                opacity: glareOpacity,
                background:
                  'radial-gradient(circle, rgba(255, 248, 238, 0.28) 0%, rgba(212, 149, 92, 0.08) 45%, transparent 70%)',
              }}
              className="absolute -inset-1/2 transition-opacity duration-200 mix-blend-overlay dark:mix-blend-soft-light"
            />
          </div>
        )}
      </motion.div>
    </motion.div>
  );
};
