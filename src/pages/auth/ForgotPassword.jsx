import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Mail } from 'lucide-react';
import { sendResetEmail } from '../../firebase/authService';
import { useCustomAlert } from '../../context/AlertContext';
import { DEFAULT_APP_LOGO, DEFAULT_APP_NAME } from '../../firebase/loginBranding';
import { Spinner } from '../../components/ui/Spinner';

export default function ForgotPassword() {
  const navigate = useNavigate();
  const { showError, showSuccess, showWarning } = useCustomAlert();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !email.includes('@')) {
      showWarning('Email Required', 'Please enter the email address of your account.');
      return;
    }
    setBusy(true);
    const result = await sendResetEmail(email);
    setBusy(false);
    if (!result.ok) {
      showError('Reset Failed', result.message);
      return;
    }
    showSuccess(
      'Reset Link Sent',
      'If this email is registered, a password reset link has been sent. Check your inbox.',
      [{ text: 'Back to Login', style: 'primary', onPress: () => navigate('/login') }]
    );
  };

  return (
    <div className="gf-login">
      <div className="gf-glow gf-glow-1" />
      <div className="gf-glow gf-glow-2" />
      <div className="gf-login-inner">
        <div className="gf-login-brand">
          <div className="gf-logo-ring">
            <div className="gf-logo-inner">
              <img src={DEFAULT_APP_LOGO} alt={DEFAULT_APP_NAME} />
            </div>
          </div>
          <h1>{DEFAULT_APP_NAME}</h1>
        </div>
        <form className="gf-login-card" onSubmit={submit}>
          <h2>Forgot password?</h2>
          <p className="sub">Enter your email and we will send you a reset link.</p>
          <div className="gf-login-input">
            <Mail size={19} />
            <input
              type="email"
              autoFocus
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <button className="gf-login-btn" type="submit" disabled={busy}>
            {busy ? <Spinner small /> : null}
            {busy ? 'Sending…' : 'Send Reset Link'}
          </button>
          <button type="button" className="gf-login-link" onClick={() => navigate('/login')}>
            <ArrowLeft size={14} style={{ verticalAlign: -2 }} /> Back to Login
          </button>
        </form>
      </div>
    </div>
  );
}
