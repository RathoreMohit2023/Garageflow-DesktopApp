import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function PageHead({ title, subtitle, back, actions }) {
  const navigate = useNavigate();
  return (
    <>
      {back ? (
        <button
          type="button"
          className="gf-back"
          onClick={() => (typeof back === 'string' ? navigate(back) : navigate(-1))}
        >
          <ArrowLeft size={16} /> Back
        </button>
      ) : null}
      <div className="gf-page-head">
        <div>
          <h1>{title}</h1>
          {subtitle ? <p>{subtitle}</p> : null}
        </div>
        {actions ? <div className="gf-actions">{actions}</div> : null}
      </div>
    </>
  );
}
