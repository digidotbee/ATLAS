export type ScheduleMode = 'date' | 'decision';

/** Active planning selection. Confirmation green is intentionally not used here. */
export function ScheduleModeControl({ value, onChange }: { value: ScheduleMode; onChange: (value: ScheduleMode) => void }) {
  return (
    <div className="segmented budget-toggle when-toggle" role="group" aria-label="Date planning mode">
      <button type="button" className={value === 'date' ? 'on' : ''} aria-pressed={value === 'date'} onClick={() => onChange('date')}>
        SET A DATE
      </button>
      <button type="button" className={value === 'decision' ? 'on' : ''} aria-pressed={value === 'decision'} onClick={() => onChange('decision')}>
        SET FOR DATE DECISION
      </button>
    </div>
  );
}
