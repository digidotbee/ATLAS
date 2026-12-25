import { IFNOCAN_PATH, NAME_PATH, NAME_WIDTH, NOCAN_PATH, SAYING_WIDTH } from '../brand/wordmark';

/** The app's name, drawn: every header but Home's. The link around it carries the words. */
export function Wordmark({ className = 'wordmark' }: { className?: string }) {
  return (
    <svg className={className} viewBox={`0 -900 ${NAME_WIDTH} 906`} aria-hidden="true" focusable="false">
      <path d={NAME_PATH} />
    </svg>
  );
}

/** Enough turns of the saying to cover the widest window while one slides away. */
const TURNS = 6;

/**
 * Home's masthead (Dot's design, December 25, 2026): the name prominent, **ifnocan nocan** set back,
 * the whole saying going round slowly. Tapping it stops and starts it (WCAG 2.2.2), and it stands
 * still, once, for anyone who asks their device for less motion.
 */
export function Masthead({ paused, onToggle }: { paused: boolean; onToggle: () => void }) {
  return (
    <div className={`masthead${paused ? ' is-paused' : ''}`}>
      <div className="masthead-window" role="img" aria-label="ifcancan. If can, can. If no can, no can.">
        <div className="masthead-track">
          {Array.from({ length: TURNS }, (_, i) => (
            <svg key={i} viewBox={`0 -940 ${SAYING_WIDTH} 1040`} aria-hidden="true" focusable="false">
              <path className="masthead-shade-3" d={NAME_PATH} transform="translate(0 66)" />
              <path className="masthead-shade-2" d={NAME_PATH} transform="translate(0 44)" />
              <path className="masthead-shade-1" d={NAME_PATH} transform="translate(0 22)" />
              <path className="masthead-name" d={NAME_PATH} />
              <path className="masthead-ifnocan" d={IFNOCAN_PATH} />
              <path className="masthead-nocan" d={NOCAN_PATH} />
            </svg>
          ))}
        </div>
      </div>
      <button type="button" className="masthead-toggle" onClick={onToggle} aria-label={paused ? 'Play the moving title' : 'Pause the moving title'} />
    </div>
  );
}
