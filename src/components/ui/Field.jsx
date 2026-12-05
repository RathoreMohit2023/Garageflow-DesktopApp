export default function Field({
  label,
  icon: Icon,
  error,
  help,
  as = 'input',
  className = '',
  children,
  ...props
}) {
  const Tag = as === 'select' ? 'select' : as === 'textarea' ? 'textarea' : 'input';
  const cls =
    as === 'select' ? 'gf-select' : as === 'textarea' ? 'gf-textarea' : 'gf-input';
  return (
    <label className={`gf-field ${className}`}>
      {label ? <span className="gf-label">{label}</span> : null}
      <span className={`gf-input-wrap ${error ? 'error' : ''}`}>
        {Icon ? <Icon size={18} /> : null}
        <Tag className={cls} {...props}>
          {children}
        </Tag>
      </span>
      {error ? <span className="gf-error-text">{error}</span> : null}
      {help ? <span className="gf-help">{help}</span> : null}
    </label>
  );
}
