import type { ReactNode } from "react";

interface FormFieldProps {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}

export function FormField({
  label,
  htmlFor,
  hint,
  error,
  children,
}: FormFieldProps) {
  const descriptionId = `${htmlFor}-description`;
  const errorId = `${htmlFor}-error`;
  return (
    <div className="form-field">
      <label className="form-field__label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint && !error ? (
        <span className="form-field__hint" id={descriptionId}>
          {hint}
        </span>
      ) : null}
      {error ? (
        <span
          className="form-field__error"
          id={errorId}
          role="alert"
          aria-live="polite"
        >
          {error}
        </span>
      ) : null}
    </div>
  );
}
