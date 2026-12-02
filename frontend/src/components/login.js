import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api, ApiError } from '../api';
import { useToast } from './Toast';
import './login.css';

function Login() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const showToast = useToast();

  useEffect(() => {
    if (localStorage.getItem('token')) {
      navigate('/dashboard');
    }
  }, [navigate]);

  const handleLogin = (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    api.post('/api/login', { identifier, password }, { auth: false })
      .then((data) => {
        localStorage.setItem('token', data.access_token);
        navigate('/dashboard');
      })
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : 'Login failed. Please try again.');
      })
      .finally(() => setSubmitting(false));
  };

  return (
    <div className="login-container">
      <div className="login-card">
        <h2>Worker Login</h2>
        {error && <div className="form-error">{error}</div>}
        <form onSubmit={handleLogin}>
          <label>Username or Email</label>
          <input
            type="text"
            placeholder="Enter your username or email"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            required
          />

          <label>Password</label>
          <input
            type="password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <button type="submit" disabled={submitting}>{submitting ? 'Logging in…' : 'Login'}</button>
        </form>
        <div className="login-links">
          <button type="button" className="link-plain" onClick={() => showToast('Password resets coming soon — ask your admin for now.', 'info')}>
            Forgot password?
          </button>
          <Link to="/register">Create a new account</Link>
        </div>
      </div>
    </div>
  );
}

export default Login;
