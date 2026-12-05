export function Spinner({ small = false }) {
  return <span className={`gf-spinner ${small ? 'gf-spinner-sm' : ''}`} />;
}

export function PageLoader({ text = 'Loading…' }) {
  return (
    <div className="gf-center">
      <Spinner />
      <span>{text}</span>
    </div>
  );
}
