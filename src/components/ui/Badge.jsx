export default function Badge({ tone = 'slate', children, icon: Icon }) {
  return (
    <span className={`gf-badge gf-badge-${tone}`}>
      {Icon ? <Icon size={12} /> : null}
      {children}
    </span>
  );
}
