import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from './Navbar';
import { api, ApiError } from '../api';
import { useToast } from './Toast';
import './dashboard.css';
import './Profile.css';

function Profile() {
  const [user, setUser] = useState(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const navigate = useNavigate();
  const showToast = useToast();

  useEffect(() => {
    if (!localStorage.getItem('token')) {
      navigate('/');
      return;
    }
    api.get('/api/user')
      .then((data) => {
        setUser(data);
        setName(data.name || '');
        setPhone(data.phone || '');
        setEmail(data.email || '');
      })
      .catch(() => navigate('/'));
  }, [navigate]);

  const handleSaveProfile = (e) => {
    e.preventDefault();
    setSavingProfile(true);
    api.put('/api/user', { name, phone, email })
      .then(() => showToast('Profile updated', 'success'))
      .catch((err) => showToast(err instanceof ApiError ? err.message : 'Failed to update profile', 'error'))
      .finally(() => setSavingProfile(false));
  };

  const handleChangePassword = (e) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      showToast('New password must be at least 6 characters', 'error');
      return;
    }
    setSavingPassword(true);
    api.put('/api/user/password', { current_password: currentPassword, new_password: newPassword })
      .then(() => {
        showToast('Password changed', 'success');
        setCurrentPassword('');
        setNewPassword('');
      })
      .catch((err) => showToast(err instanceof ApiError ? err.message : 'Failed to change password', 'error'))
      .finally(() => setSavingPassword(false));
  };

  if (!user) {
    return (
      <div className="dashboard-page">
        <p className="empty-state" style={{ padding: 24 }}>Loading profile…</p>
      </div>
    );
  }

  return (
    <div className="dashboard-page">
      <Navbar username={user.name?.split(' ')[0]} />
      <div className="profile-container">
        <h2>Your Profile</h2>

        <form className="profile-card" onSubmit={handleSaveProfile}>
          <h3>Profile Details</h3>
          <label>Full Name</label>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} required />

          <label>Username</label>
          <input type="text" value={user.username} disabled />

          <label>Phone</label>
          <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required />

          <label>Email</label>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />

          <button className="btn-primary" type="submit" disabled={savingProfile}>
            {savingProfile ? 'Saving…' : 'Save Changes'}
          </button>
        </form>

        <form className="profile-card" onSubmit={handleChangePassword}>
          <h3>Change Password</h3>
          <label>Current Password</label>
          <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />

          <label>New Password</label>
          <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />

          <button className="btn-primary" type="submit" disabled={savingPassword}>
            {savingPassword ? 'Updating…' : 'Update Password'}
          </button>
        </form>

        <button className="btn-secondary" onClick={() => navigate('/dashboard')}>Back to Dashboard</button>
      </div>
    </div>
  );
}

export default Profile;
