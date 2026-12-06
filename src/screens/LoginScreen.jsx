import React, { useState } from 'react';
import './LoginScreen.css';

export default function LoginScreen({ onLogin, onRegister, notice = '' }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isRegister = mode === 'register';

  const handleSwitchMode = () => {
    setMode((m) => (m === 'login' ? 'register' : 'login'));
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (isRegister && !name.trim()) {
      setError('Please enter your name.');
      return;
    }
    setSubmitting(true);

    try {
      if (isRegister) {
        await onRegister({
          name: name.trim(),
          email: email.trim(),
          password,
        });
      } else {
        await onLogin({
          email: email.trim(),
          password,
        });
      }
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card card">
        <div className="login-brand">
          <img
            src="/logo.png"
            alt="Budgetly"
            width={126}
            height={126}
            className="login-logo-img"
          />
          <h1 className="sr-only">Budgetly</h1>
          <p className="login-subtitle">
            {isRegister
              ? 'Create your calm everyday budget.'
              : 'Calm, simple everyday spending.'}
          </p>
        </div>

        <form className="login-form" onSubmit={handleSubmit}>
          {notice && !isRegister && (
            <p className="login-notice" role="status">
              {notice}
            </p>
          )}

          {isRegister && (
            <div className="field-group">
              <label htmlFor="auth-name" className="field-label">
                Name
              </label>
              <input
                id="auth-name"
                type="text"
                className="input-control"
                placeholder="Your name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={60}
                autoComplete="given-name"
                required
              />
            </div>
          )}

          <div className="field-group">
            <label htmlFor="auth-email" className="field-label">
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              className="input-control"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
            />
          </div>

          <div className="field-group">
            <label htmlFor="auth-password" className="field-label">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              className="input-control"
              placeholder={isRegister ? 'At least 8 characters' : 'Your password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={isRegister ? 8 : 1}
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              required
            />
          </div>

          {error && (
            <p className="inline-hint-error login-error" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="btn-primary login-submit-btn"
            disabled={submitting}
          >
            {submitting
              ? isRegister
                ? 'Creating account...'
                : 'Logging in...'
              : isRegister
              ? 'Create account'
              : 'Log in'}
          </button>
        </form>

        <button
          type="button"
          className="email-link-btn"
          onClick={handleSwitchMode}
          disabled={submitting}
        >
          {isRegister
            ? 'Already have an account? Log in'
            : "Don't have an account? Create one"}
        </button>
      </div>
    </div>
  );
}
