import { useState } from 'react';
import './App.css';
import FridgeDashboard from './FridgeDashboard';

const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

function getCookie(name) {
  const value = `; ${document.cookie}`;
  const parts = value.split(`; ${name}=`);
  if (parts.length === 2) return parts.pop().split(';').shift();
  return '';
}

function formatFieldError(error) {
  if (!error) return '';
  if (Array.isArray(error)) return error.join(' ');
  return String(error);
}

export default function App() {
  const [viewMode] = useState(
    () => document.getElementById('root')?.dataset.view || 'auth'
  );
  const [mode, setMode] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('mode') === 'register' ? 'register' : 'login';
  }); // 'login' | 'register'
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loggedInUser, setLoggedInUser] = useState(
    () => localStorage.getItem('username') || null
  );
  const [successMessage, setSuccessMessage] = useState('');
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  function switchMode(nextMode) {
    setMode(nextMode);
    setErrors({});
    setSuccessMessage('');
    setPassword('');

    const url = new URL(window.location);
    url.searchParams.set('mode', nextMode);
    window.history.replaceState({}, '', url);
  }

  async function handleLogout() {
    const refreshToken = localStorage.getItem('refreshToken');
    const csrfToken = getCookie('csrftoken');

    if (refreshToken) {
      try {
        await fetch(`${API_URL}/accounts/logout/`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh: refreshToken }),
        });
      } catch (err) {
        console.error('Token blacklist failed:', err);
      }
    }

    try {
      await fetch(`${API_URL}/accounts/session-logout/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRFToken': csrfToken,
        },
        credentials: 'include',
      });
    } catch (err) {
      console.error('Session logout failed:', err);
    }

    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('username');
    setLoggedInUser(null);
    setSuccessMessage('You have been logged out.');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setErrors({});
    setSuccessMessage('');
    setIsSubmitting(true);

    const endpoint =
      mode === 'register'
        ? `${API_URL}/accounts/register/`
        : `${API_URL}/accounts/login/`;

    const payload =
      mode === 'register'
        ? { username, email, password }
        : { username, password };

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        setErrors(data);
        return;
      }

      if (mode === 'register') {
        setSuccessMessage(
          `Account created for ${data.username}! You can now log in.`
        );
        setPassword('');
        setMode('login');
        const url = new URL(window.location);
        url.searchParams.set('mode', 'login');
        window.history.replaceState({}, '', url);
      } else {
        localStorage.setItem('accessToken', data.access);
        localStorage.setItem('refreshToken', data.refresh);
        localStorage.setItem('username', username);

        try {
          const sessionRes = await fetch(`${API_URL}/accounts/session-login/`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-CSRFToken': getCookie('csrftoken'),
            },
            credentials: 'include',
            body: JSON.stringify({ username, password }),
          });

          if (!sessionRes.ok) {
            console.warn(
              `Session login returned ${sessionRes.status}; JWT auth is still active.`
            );
          }
        } catch (sessionErr) {
          console.error('Session login failed:', sessionErr);
        }

        setLoggedInUser(username);
        setPassword('');
      }
    } catch (err) {
      setErrors({ detail: err.message || 'Unable to connect to the server.' });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="page-wrapper">
      <main className="main-content">
        {viewMode === 'fridge' ? (
          <FridgeDashboard />
        ) : loggedInUser ? (
          <div className="auth-card" style={{ textAlign: 'center' }}>
            <h2 style={{ marginTop: 0 }}>Welcome back, {loggedInUser}!</h2>
            <p style={{ color: '#6c757d' }}>
              You are authenticated with a JWT access token and ready to call
              protected Mandja endpoints.
            </p>
            <button
              type="button"
              className="btn-primary"
              onClick={handleLogout}
            >
              Log out
            </button>
          </div>
        ) : (
          <>
            <div className="header-block">
              <h1>{mode === 'login' ? 'Welcome Back' : 'Create Account'}</h1>
              <p>
                {mode === 'login'
                  ? 'Log in to access your kitchen, fridges, and recipes'
                  : 'Join Mandja to manage your kitchen, fridges, and recipes'}
              </p>
            </div>

            <div className="auth-card">
              {successMessage && (
                <div className="alert alert-success" role="status">
                  {successMessage}
                </div>
              )}

              {errors.detail && (
                <div className="alert alert-danger" role="alert">
                  {formatFieldError(errors.detail)}
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate>
                <div className="form-group">
                  <label htmlFor="username">Username</label>
                  <input
                    id="username"
                    type="text"
                    className={`form-input ${errors.username ? 'has-error' : ''}`}
                    placeholder="Enter your username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                  />
                  {errors.username && (
                    <div className="field-error">
                      {formatFieldError(errors.username)}
                    </div>
                  )}
                </div>

                {mode === 'register' && (
                  <div className="form-group">
                    <label htmlFor="email">Email</label>
                    <input
                      id="email"
                      type="email"
                      className={`form-input ${errors.email ? 'has-error' : ''}`}
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                    {errors.email && (
                      <div className="field-error">
                        {formatFieldError(errors.email)}
                      </div>
                    )}
                  </div>
                )}

                <div className="form-group">
                  <label htmlFor="password">Password</label>
                  <input
                    id="password"
                    type="password"
                    className={`form-input ${errors.password ? 'has-error' : ''}`}
                    placeholder={
                      mode === 'login'
                        ? 'Enter your password'
                        : 'At least 8 characters'
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  {errors.password && (
                    <div className="field-error">
                      {formatFieldError(errors.password)}
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  className="btn-primary"
                  disabled={isSubmitting}
                >
                  {isSubmitting
                    ? mode === 'login'
                      ? 'Logging in...'
                      : 'Creating account...'
                    : mode === 'login'
                      ? 'Log In'
                      : 'Register'}
                </button>
              </form>

              <p
                style={{
                  textAlign: 'center',
                  marginTop: '1.25rem',
                  marginBottom: 0,
                  fontSize: '0.9rem',
                  color: '#6c757d',
                }}
              >
                {mode === 'login' ? (
                  <>
                    Don't have an account?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('register')}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#dc3545',
                        fontWeight: 600,
                        cursor: 'pointer',
                        padding: 0,
                      }}
                    >
                      Register
                    </button>
                  </>
                ) : (
                  <>
                    Already have an account?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#dc3545',
                        fontWeight: 600,
                        cursor: 'pointer',
                        padding: 0,
                      }}
                    >
                      Log in
                    </button>
                  </>
                )}
              </p>
            </div>
          </>
        )}
      </main>
    </div>
  );
}