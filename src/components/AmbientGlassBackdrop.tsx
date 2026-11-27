import React from 'react';

/**
 * Hardware-accelerated fixed ambient backdrop.
 * Light Mode: Pearl Alabaster, Soft Royal Sapphire Mist & Warm Champagne Sunlight bokeh pools.
 * Dark Mode: Luxury Midnight Sapphire, Indigo Velvet & Champagne Gold bokeh pools.
 * Uses pre-feathered radial gradients (zero CSS blur filter cost) for locked 60-120fps scrolling.
 */
export const AmbientGlassBackdrop: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="ambient-bg-canvas pointer-events-none fixed inset-0 z-0 overflow-hidden select-none [contain:strict]"
    >
      {/* Light Mode pearl-sapphire & soft champagne-gold ambient glow orbs */}
      <div
        className="dark:hidden absolute -top-36 -right-28 w-[540px] h-[540px] rounded-full opacity-80 animate-float-3d-a"
        style={{
          background:
            'radial-gradient(circle, rgba(212, 168, 98, 0.22) 0%, rgba(212, 168, 98, 0.06) 45%, transparent 70%)',
        }}
      />
      <div
        className="dark:hidden absolute top-[32%] -left-36 w-[580px] h-[580px] rounded-full opacity-80 animate-float-3d-b"
        style={{
          background:
            'radial-gradient(circle, rgba(72, 118, 206, 0.2) 0%, rgba(56, 94, 174, 0.06) 46%, transparent 70%)',
        }}
      />
      <div
        className="dark:hidden absolute -bottom-44 right-[20%] w-[600px] h-[600px] rounded-full opacity-75 animate-float-3d-a"
        style={{
          background:
            'radial-gradient(circle, rgba(118, 96, 186, 0.16) 0%, rgba(92, 74, 156, 0.05) 48%, transparent 70%)',
        }}
      />

      {/* Dark Mode luxury Midnight Sapphire & Champagne Gold glow orbs */}
      <div
        className="hidden dark:block absolute -top-36 -right-28 w-[540px] h-[540px] rounded-full opacity-80 animate-float-3d-a"
        style={{
          background:
            'radial-gradient(circle, rgba(226, 184, 122, 0.22) 0%, rgba(186, 138, 76, 0.07) 45%, transparent 70%)',
        }}
      />
      <div
        className="hidden dark:block absolute top-[30%] -left-36 w-[600px] h-[600px] rounded-full opacity-85 animate-float-3d-b"
        style={{
          background:
            'radial-gradient(circle, rgba(64, 110, 204, 0.28) 0%, rgba(42, 74, 148, 0.1) 46%, transparent 70%)',
        }}
      />
      <div
        className="hidden dark:block absolute -bottom-44 right-[18%] w-[620px] h-[620px] rounded-full opacity-75 animate-float-3d-a"
        style={{
          background:
            'radial-gradient(circle, rgba(114, 84, 186, 0.24) 0%, rgba(72, 54, 134, 0.08) 48%, transparent 70%)',
        }}
      />

      {/* Lightweight 3D orbital glass ring (top-left) */}
      <div className="hidden md:block absolute top-28 left-[8%] w-52 h-52 opacity-45 dark:opacity-35 [perspective:900px]">
        <div
          className="w-full h-full rounded-full border-2 border-[#1D3A72]/20 dark:border-[#E6C08A]/35 animate-ring-3d"
          style={{
            boxShadow: 'inset 0 0 22px rgba(255, 255, 255, 0.45)',
          }}
        />
      </div>

      {/* Translucent geometric glass prism (mid-right — zero backdrop-blur repaint) */}
      <div className="hidden lg:block absolute top-[46%] right-[5%] w-28 h-28 opacity-45 dark:opacity-30 animate-float-3d-b">
        <div
          className="w-full h-full rounded-3xl border border-white/80 dark:border-[#E6C08A]/30 bg-gradient-to-br from-white/60 via-[#C5D7F2]/25 to-transparent dark:from-[#E6C08A]/18 dark:via-[#3A5A9E]/16 to-transparent rotate-12"
          style={{
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.85)',
          }}
        />
      </div>
    </div>
  );
};
