import { useState } from "react";

// A small form helper: shows the fields, collects the values, shows errors.
// fields = [{ name, label, type, ... }]
function Form({ fields, submitLabel, onSubmit }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault(); // stop the browser from reloading the page
    const form = event.currentTarget;
    setBusy(true);
    setError("");
    try {
      await onSubmit(Object.fromEntries(new FormData(form)));
      form.reset();
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  return (
    <form className="form" onSubmit={handleSubmit}>
      {fields.map(({ name, label, options, hint, ...input }) => (
        <label key={name}>
          {label}
          {options ? (
            <select name={name} {...input}>
              {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          ) : (
            <input name={name} required {...input} />
          )}
          {hint && <small>{hint}</small>}
        </label>
      ))}
      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary" disabled={busy}>{busy ? "Please wait..." : submitLabel}</button>
    </form>
  );
}

export default Form;
