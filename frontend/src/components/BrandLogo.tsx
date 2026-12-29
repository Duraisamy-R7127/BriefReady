import React from 'react';

export const BrandLogo: React.FC<{ size?: 'sm' | 'md' | 'lg' }> = ({ size = 'md' }) => {
  const iconSize = size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-10 h-10' : 'w-8 h-8';
  const textSize = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-lg';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`${iconSize} rounded-lg bg-emeraldAccent flex items-center justify-center shadow-sm relative overflow-hidden`}
      >
        <div className="w-3.5 h-3.5 rounded-sm bg-softLime rotate-12" />
        <div className="w-2 h-2 rounded-full bg-mutedOrange absolute bottom-1 right-1" />
      </div>
      <span className={`font-display font-bold tracking-tight ${textSize}`}>
        Brief<span className="text-emeraldAccent">Ready</span>
      </span>
    </div>
  );
};
