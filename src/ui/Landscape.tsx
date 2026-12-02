import { useId } from 'react';

/** Decorative home landscape. Geometry is shared; gradient colors come from WILDSTROM. */
export function Landscape() {
  const prefix = `landscape-${useId()}`;
  const paint = (name: string) => `url(#${prefix}-${name})`;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 180" fill="none" className="hero-landscape" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${prefix}-sunCore`} x1=".16" y1="0" x2=".86" y2="1" gradientUnits="objectBoundingBox">
          <stop stopColor="var(--landscape-sun-core-1)"/>
          <stop offset=".36" stopColor="var(--landscape-sun-core-2)"/>
          <stop offset=".78" stopColor="var(--landscape-sun-core-3)"/>
          <stop offset="1" stopColor="var(--landscape-sun-core-4)"/>
        </linearGradient>
        <radialGradient id={`${prefix}-sunBloom`}>
          <stop stopColor="var(--landscape-sun-bloom-1)" stopOpacity=".40"/>
          <stop offset=".52" stopColor="var(--landscape-sun-bloom-2)" stopOpacity=".15"/>
          <stop offset="1" stopColor="var(--landscape-sun-bloom-3)" stopOpacity="0"/>
        </radialGradient>
        <linearGradient id={`${prefix}-ridgeBack`} x1="0" y1="0" x2="800" y2="0" gradientUnits="userSpaceOnUse">
          <stop stopColor="var(--landscape-ridge-back-1)" stopOpacity=".04"/>
          <stop offset=".22" stopColor="var(--landscape-ridge-back-2)"/>
          <stop offset=".48" stopColor="var(--landscape-ridge-back-3)"/>
          <stop offset=".67" stopColor="var(--landscape-ridge-back-4)"/>
          <stop offset="1" stopColor="var(--landscape-ridge-back-5)" stopOpacity=".03"/>
        </linearGradient>
        <linearGradient id={`${prefix}-ridgeTop`} x1="210" y1="100" x2="650" y2="178" gradientUnits="userSpaceOnUse">
          <stop stopColor="var(--landscape-ridge-top-1)"/>
          <stop offset=".35" stopColor="var(--landscape-ridge-top-2)"/>
          <stop offset=".66" stopColor="var(--landscape-ridge-top-3)"/>
          <stop offset="1" stopColor="var(--landscape-ridge-top-4)" stopOpacity=".25"/>
        </linearGradient>
        <linearGradient id={`${prefix}-ridgeMiddle`} x1="120" y1="135" x2="790" y2="155" gradientUnits="userSpaceOnUse">
          <stop stopColor="var(--landscape-ridge-middle-1)" stopOpacity=".25"/>
          <stop offset=".34" stopColor="var(--landscape-ridge-middle-2)"/>
          <stop offset=".61" stopColor="var(--landscape-ridge-middle-3)" stopOpacity=".84"/>
          <stop offset="1" stopColor="var(--landscape-ridge-middle-4)" stopOpacity=".18"/>
        </linearGradient>
        <linearGradient id={`${prefix}-ridgeSage`} x1="360" y1="100" x2="720" y2="174" gradientUnits="userSpaceOnUse">
          <stop stopColor="var(--landscape-ridge-sage-1)" stopOpacity=".65"/>
          <stop offset=".42" stopColor="var(--landscape-ridge-sage-2)" stopOpacity=".7"/>
          <stop offset="1" stopColor="var(--landscape-ridge-sage-3)" stopOpacity=".2"/>
        </linearGradient>
        <linearGradient id={`${prefix}-ridgeFront`} x1="100" y1="153" x2="770" y2="178" gradientUnits="userSpaceOnUse">
          <stop stopColor="var(--landscape-ridge-front-1)" stopOpacity=".1"/>
          <stop offset=".26" stopColor="var(--landscape-ridge-front-2)"/>
          <stop offset=".52" stopColor="var(--landscape-ridge-front-3)"/>
          <stop offset=".78" stopColor="var(--landscape-ridge-front-4)"/>
          <stop offset="1" stopColor="var(--landscape-ridge-front-5)" stopOpacity=".35"/>
        </linearGradient>
        <linearGradient id={`${prefix}-edgeFade`} x1="0" y1="0" x2="800" y2="0" gradientUnits="userSpaceOnUse">
          <stop stopColor="black" stopOpacity="0"/>
          <stop offset=".14" stopColor="white"/>
          <stop offset=".83" stopColor="white"/>
          <stop offset="1" stopColor="black" stopOpacity="0"/>
        </linearGradient>
        <mask id={`${prefix}-softSides`}>
          <rect width="800" height="180" fill={paint('edgeFade')}/>
        </mask>
        <filter id={`${prefix}-sunGlow`} x="-70%" y="-70%" width="240%" height="240%">
          <feGaussianBlur stdDeviation="12"/>
        </filter>
      </defs>
      <g mask={paint('softSides')}>
        <ellipse cx="419" cy="98" rx="110" ry="100" fill={paint('sunBloom')} filter={paint('sunGlow')}/>
        <circle cx="420" cy="82" r="56" fill={paint('sunCore')}/>
        <path d="M0 177 C86 176 157 160 220 135 C266 116 303 95 344 101 C374 105 395 124 417 121 C442 119 464 94 491 94 C529 95 554 125 603 139 C668 158 730 158 800 162 L800 180 H0Z" fill={paint('ridgeBack')}/>
        <path d="M0 180 C98 176 167 155 241 124 C293 102 319 112 351 125 C390 140 420 112 455 93 C486 76 499 79 523 92 C564 115 599 146 657 152 C710 158 753 158 800 160 V180Z" fill={paint('ridgeTop')} opacity=".9"/>
        <path d="M150 180 C237 163 289 130 334 127 C382 124 405 145 438 140 C479 132 499 113 527 119 C562 127 589 149 635 156 C698 166 744 162 800 166 V180Z" fill={paint('ridgeSage')}/>
        <path d="M0 180 C107 175 163 157 236 135 C289 119 316 120 349 136 C391 157 422 165 454 150 C487 134 508 124 537 131 C585 144 614 157 661 160 C718 164 758 164 800 167 V180Z" fill={paint('ridgeMiddle')} opacity=".85"/>
        <path d="M0 180 C100 179 170 169 231 153 C278 140 299 133 323 136 C367 143 391 170 435 171 C484 172 506 152 543 149 C580 146 605 165 660 169 C709 172 757 171 800 172 V180Z" fill={paint('ridgeFront')}/>
      </g>
    </svg>
  );
}
