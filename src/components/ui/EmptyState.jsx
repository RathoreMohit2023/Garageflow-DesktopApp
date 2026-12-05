export default function EmptyState({ icon: Icon, title, text, children }) {
  return (
    <div className="gf-empty">
      {Icon ? <Icon size={44} /> : null}
      <h4>{title}</h4>
      {text ? <p>{text}</p> : null}
      {children}
    </div>
  );
}
