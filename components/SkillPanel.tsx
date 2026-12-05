
import React from 'react';
import { SKILL_PANEL_COPY } from '../src/config/skillPanelCopy';

const SkillPanel: React.FC = () => {
  const slots = Array.from({ length: 5 });

  return (
    <div 
      className="flex items-center justify-center h-full mx-auto" 
      aria-label={SKILL_PANEL_COPY.panelHint}
      style={{ 
        width: '100%', 
        padding: '0 12px', 
        gap: '8px', 
        background: 'transparent'
      }}
    >
      {slots.map((_, i) => (
        <button 
          key={i}
          type="button"
          disabled
          aria-disabled="true"
          aria-label={SKILL_PANEL_COPY.ariaDisabled}
          className="aspect-square h-[90%] rounded-xl flex items-center justify-center relative overflow-hidden opacity-65 cursor-default"
          style={{
            background: 'rgba(14, 24, 21, 0.42)',
            border: '1px solid rgba(212, 175, 55, 0.22)',
            boxShadow: 'inset 0 1px 2px rgba(255,245,214,0.08), 0 2px 6px rgba(0,0,0,0.24)',
            flexShrink: 0,
            maxWidth: '58px'
          }}
        >
          <div className="absolute inset-1.5 border border-[#d4af37]/15 rounded-lg pointer-events-none"></div>
          <span className="text-[9px] tracking-[1px] font-bold text-[#e6d5a9]/45 select-none pointer-events-none">
            {SKILL_PANEL_COPY.slotEmpty}
          </span>
        </button>
      ))}
    </div>
  );
};

export default SkillPanel;
