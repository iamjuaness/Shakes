// Something that is on or off, and changes at once. `label` is what a screen reader says.
export const Switch = ({ on, set, label }: { on: boolean; set: (on: boolean) => void; label: string }) => (
  <button type="button" role="switch" aria-checked={on} aria-label={label} className="switch" onClick={() => set(!on)}><span /></button>
);
