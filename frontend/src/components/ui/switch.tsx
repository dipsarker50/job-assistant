type Props = { label: string; checked: boolean; disabled?: boolean; onChange: (checked: boolean) => void };

/** Turns something on or off at once. The label is only for screen readers. */
export function Switch({ label, checked, disabled, onChange }: Props) {
  return (
    <input
      type="checkbox"
      role="switch"
      aria-label={label}
      className="switch"
      checked={checked}
      disabled={disabled}
      onChange={(event) => onChange(event.target.checked)}
    />
  );
}
