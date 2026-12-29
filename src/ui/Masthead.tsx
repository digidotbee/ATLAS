import { IFNOCAN_PATH, NAME_PATH, NAME_SHADES, NAME_WIDTH, NOCAN_PATH, SAYING_WIDTH } from '../brand/wordmark';

/** The name as the masthead draws it, butter over its three stepped shades. Every header's wordmark is made of this. */
function NameArt() {
  return (
    <>
      {NAME_SHADES.map(({ drop, color }) => <path key={drop} d={NAME_PATH} fill={color} transform={`translate(0 ${drop})`} />)}
      <path className="name-face" d={NAME_PATH} />
    </>
  );
}

/** The app's name, drawn, for deep teal: every header but Home's. The link around it carries the words. */
export function Wordmark() {
  return (
    <svg className="wordmark" viewBox={`0 -900 ${NAME_WIDTH} 972`} aria-hidden="true" focusable="false">
      <NameArt />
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
            <svg key={i} viewBox={`0 -957 ${SAYING_WIDTH} 1052`} aria-hidden="true" focusable="false">
              <NameArt />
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
