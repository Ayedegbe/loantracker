import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ConfirmDialog from './ConfirmDialog';
import './Navbar.css';

function Navbar({ username }) {
  const navigate = useNavigate();
  const [confirmingLogout, setConfirmingLogout] = useState(false);

  const handleLogout = () => {
    localStorage.clear();
    navigate('/');
  };

  return (
    <>
      <nav className="navbar">
        <div className="navbar-brand" onClick={() => navigate('/dashboard')}>
          <span className="navbar-logo">LT</span>
          <span>LoanTracker</span>
        </div>
        <div className="navbar-actions">
          <span className="navbar-user">{username || 'User'}</span>
          <button className="navbar-link" onClick={() => navigate('/profile')}>Profile</button>
          <button className="navbar-logout" onClick={() => setConfirmingLogout(true)}>Logout</button>
        </div>
      </nav>
      {confirmingLogout && (
        <ConfirmDialog
          title="Log out?"
          message="You'll need to log back in to access your loans."
          confirmLabel="Log out"
          danger
          onCancel={() => setConfirmingLogout(false)}
          onConfirm={handleLogout}
        />
      )}
    </>
  );
}

export default Navbar;
