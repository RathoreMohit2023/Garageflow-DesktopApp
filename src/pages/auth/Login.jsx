import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Check, Eye, EyeOff, Lock, Mail, ShieldCheck, User } from 'lucide-react';
import { clearLoginError, login } from '../../store/authSlice';
import {
  DEFAULT_APP_LOGO,
  DEFAULT_APP_NAME,
  DEFAULT_APP_TAGLINE,
  resolveLoginBranding,
} from '../../firebase/loginBranding';
import {
  clearRememberedCredentials,
  getRememberMeStore,
  getRememberedCredentials,
  saveRememberedCredentials,
} from '../../utils/rememberMe';
import { isFirebaseConfigured } from '../../firebase/config';
import { useCustomAlert } from '../../context/AlertContext';
import { Spinner } from '../../components/ui/Spinner';

const emptyDraft = () => ({ email: '', password: '', rememberMe: false });

export default function Login() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { showError } = useCustomAlert();
  const { loggingIn, loginError } = useSelector((s) => s.auth);

  const [role, setRole] = useState('employee');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [branding, setBranding] = useState({
    name: DEFAULT_APP_NAME,
    tagline: DEFAULT_APP_TAGLINE,
    logoUri: null,
    isCompany: false,
  });
  const drafts = useRef({ admin: emptyDraft(), employee: emptyDraft() });
  const brandingRequest = useRef(0);

  const applyDraft = (draft, nextRole) => {
    setRole(nextRole);
    setEmail(draft?.email || '');
    setPassword(draft?.password || '');
    setRememberMe(!!draft?.rememberMe);
  };

  // Load "Remember me" per role
  useEffect(() => {
    let mounted = true;
    (async () => {
      const store = await getRememberMeStore();
      const toDraft = (entry) =>
        entry ? { email: entry.email, password: entry.password, rememberMe: true } : emptyDraft();
      drafts.current = { admin: toDraft(store.admin), employee: toDraft(store.employee) };
      const preferred = await getRememberedCredentials();
      if (preferred && mounted) applyDraft(drafts.current[preferred.role], preferred.role);
    })();
    return () => {
      mounted = false;
      dispatch(clearLoginError());
    };
  }, [dispatch]);

  // Company branding by typed email (same behaviour as mobile)
  useEffect(() => {
    const id = ++brandingRequest.current;
    const timer = setTimeout(async () => {
      const next = await resolveLoginBranding(email, role);
      if (id === brandingRequest.current) setBranding(next);
    }, 350);
    return () => clearTimeout(timer);
  }, [email, role]);

  const changeRole = (next) => {
    if (next === role) return;
    drafts.current[role] = rememberMe ? { email, password, rememberMe: true } : emptyDraft();
    applyDraft(drafts.current[next], next);
    dispatch(clearLoginError());
  };

  const toggleRemember = async () => {
    const next = !rememberMe;
    setRememberMe(next);
    if (!next) await clearRememberedCredentials(role);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      showError('Missing Fields', 'Please enter email and password.');
      return;
    }
    const result = await dispatch(login({ role, email, password }));
    if (login.fulfilled.match(result)) {
      if (rememberMe) await saveRememberedCredentials({ role, email, password });
      else await clearRememberedCredentials(role);
      navigate('/', { replace: true });
    }
  };

  const logo = branding.logoUri && /^(data:|https?:)/.test(branding.logoUri)
    ? branding.logoUri
    : DEFAULT_APP_LOGO;

  return (
    <div className="gf-login">
      <div className="gf-glow gf-glow-1" />
      <div className="gf-glow gf-glow-2" />

      <div className="gf-login-inner">
        <div className="gf-login-brand">
          <div className="gf-logo-ring">
            <div className="gf-logo-inner">
              <img src={logo} alt={branding.name} />
            </div>
          </div>
          <h1>{branding.name}</h1>
          <p>{branding.tagline}</p>
          {branding.isCompany ? <span className="gf-company-badge">Company Workspace</span> : null}
        </div>

        <form className="gf-login-card" onSubmit={submit}>
          <h2>Welcome back</h2>
          <p className="sub">Sign in to continue to your workshop</p>

          {!isFirebaseConfigured() ? (
            <div className="gf-login-error">
              Firebase is not configured. Add your keys to the <b>.env</b> file and restart.
            </div>
          ) : null}
          {loginError ? <div className="gf-login-error">{loginError}</div> : null}

          <div className="gf-login-seg">
            <button type="button" className={role === 'admin' ? 'active' : ''} onClick={() => changeRole('admin')}>
              <ShieldCheck size={18} /> Admin
            </button>
            <button type="button" className={role === 'employee' ? 'active' : ''} onClick={() => changeRole('employee')}>
              <User size={18} /> Employee
            </button>
          </div>

          <div className="gf-login-input">
            <Mail size={19} />
            <input
              type="email"
              autoFocus
              autoComplete="username"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="gf-login-input">
            <Lock size={19} />
            <input
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button type="button" onClick={() => setShowPassword((v) => !v)} tabIndex={-1}>
              {showPassword ? <Eye size={19} /> : <EyeOff size={19} />}
            </button>
          </div>

          <div className="gf-remember" onClick={toggleRemember}>
            <span className={`gf-check-box ${rememberMe ? 'on' : ''}`}>
              {rememberMe ? <Check size={14} strokeWidth={3} /> : null}
            </span>
            Remember me
          </div>

          <button className="gf-login-btn" type="submit" disabled={loggingIn}>
            {loggingIn ? <Spinner small /> : null}
            {loggingIn ? 'Signing in…' : 'Sign In'}
          </button>

          <button type="button" className="gf-login-link" onClick={() => navigate('/forgot-password')}>
            Forgot Password?
          </button>
        </form>
      </div>
    </div>
  );
}
