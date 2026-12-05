import { DEFAULT_APP_LOGO, DEFAULT_APP_NAME, DEFAULT_APP_TAGLINE } from '../../firebase/loginBranding';
import { Spinner } from '../../components/ui/Spinner';

export default function Splash() {
  return (
    <div className="gf-splash">
      <img src={DEFAULT_APP_LOGO} alt={DEFAULT_APP_NAME} />
      <h1>{DEFAULT_APP_NAME}</h1>
      <p className="gf-muted">{DEFAULT_APP_TAGLINE}</p>
      <Spinner />
    </div>
  );
}
