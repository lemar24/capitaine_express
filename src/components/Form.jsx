// ============================================================
// Composants de formulaire
// ============================================================

export function Field({ label, hint, error, required, children }) {
  return (
    <label className="field">
      <span className="field-label">
        {label}
        {required && <span className="field-required" aria-label="obligatoire">*</span>}
      </span>
      {children}
      {hint && !error && <span className="field-hint">{hint}</span>}
      {error && <span className="field-error">{error}</span>}
    </label>
  );
}

export function Input({ value, onChange, type = 'text', placeholder, ...props }) {
  return (
    <input
      type={type}
      className="input"
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      {...props}
    />
  );
}

export function NumberInput({ value, onChange, suffix, ...props }) {
  return (
    <div className="input-wrap">
      <input
        type="number"
        className="input"
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}
        {...props}
      />
      {suffix && <span className="input-suffix">{suffix}</span>}
    </div>
  );
}

export function Select({ value, onChange, options, placeholder = 'Choisir...', ...props }) {
  return (
    <select
      className="input"
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value)}
      {...props}
    >
      <option value="">{placeholder}</option>
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}

export function Textarea({ value, onChange, rows = 3, ...props }) {
  return (
    <textarea
      className="input textarea"
      rows={rows}
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value)}
      {...props}
    />
  );
}
