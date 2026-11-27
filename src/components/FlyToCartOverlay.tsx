import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useStore } from '../context/StoreContext';
import { ShoeImage } from './ShoeImage';

export const FlyToCartOverlay: React.FC = () => {
  const { flyingItems } = useStore();

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[90] pointer-events-none overflow-hidden perspective-stage"
    >
      <AnimatePresence>
        {flyingItems.map((item) => {
          const midX = (item.startX + item.endX) / 2;
          const arcLift = Math.min(180, Math.max(70, Math.abs(item.endY - item.startY) * 0.35 + 80));
          const midY = Math.min(item.startY, item.endY) - arcLift;

          return (
            <motion.div
              key={item.id}
              initial={{
                x: item.startX - item.size / 2,
                y: item.startY - item.size / 2,
                scale: 1,
                rotate: 0,
                rotateY: 0,
                opacity: 0.98,
              }}
              animate={{
                x: [
                  item.startX - item.size / 2,
                  midX - item.size / 2,
                  item.endX - item.size / 2,
                ],
                y: [
                  item.startY - item.size / 2,
                  midY - item.size / 2,
                  item.endY - item.size / 2,
                ],
                scale: [1, 0.76, 0.24],
                rotate: [0, -12, 16],
                rotateY: [0, 180, 360],
                opacity: [0.98, 1, 0.15],
              }}
              exit={{ opacity: 0, scale: 0.12 }}
              transition={{
                duration: 0.72,
                times: [0, 0.45, 1],
                ease: [0.22, 1, 0.36, 1],
              }}
              style={{
                width: item.size,
                height: item.size,
              }}
              className="fixed top-0 left-0 rounded-2xl overflow-hidden border-2 border-[#1D3A72] dark:border-[#E6C08A] glass-card shadow-2xl shadow-[#1D3A72]/35 will-change-transform"
            >
              <ShoeImage
                src={item.imageUrl}
                alt={item.name}
                className="w-full h-full object-cover"
              />
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
