import { useId } from 'react';

export default function Input({ label, error, hint, as = 'input', className = '', ...props }) {
  const id = useId();
  const Component = as;
  return <div className={`field ${className}`}><label htmlFor={id}>{label}{props.required && <span className="required-mark"> *</span>}</label><Component id={id} aria-invalid={Boolean(error)} aria-describedby={error || hint ? `${id}-help` : undefined} {...props} />{(error || hint) && <small id={`${id}-help`} className={error ? 'field-error' : 'field-hint'}>{error || hint}</small>}</div>;
}
