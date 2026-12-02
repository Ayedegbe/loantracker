import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from './Navbar';
import StatusBar from './StatusBar';
import LoanFormModal from './LoanFormModal';
import LoanDetailModal from './LoanDetailModal';
import PaymentModal from './PaymentModal';
import ConfirmDialog from './ConfirmDialog';
import { api, downloadFile, ApiError } from '../api';
import { useToast } from './Toast';
import { formatMoney, formatDate } from '../format';
import './dashboard.css';

const PER_PAGE = 10;

function Dashboard() {
  const navigate = useNavigate();
  const showToast = useToast();

  const [username, setUsername] = useState('');
  const [loans, setLoans] = useState([]);
  const [allLoans, setAllLoans] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dueLoans, setDueLoans] = useState([]);
  const [loadingLoans, setLoadingLoans] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [stats, setStats] = useState({
    totalClients: 0, activeLoans: 0, upcomingDue: 0, overdue: 0, paidOff: 0, totalAmount: 0,
  });

  const [showAddModal, setShowAddModal] = useState(false);
  const [editingLoan, setEditingLoan] = useState(null);
  const [viewingLoan, setViewingLoan] = useState(null);
  const [deletingLoan, setDeletingLoan] = useState(null);
  const [showPaymentModal, setShowPaymentModal] = useState(false);

  const loadStats = useCallback(() => {
    api.get('/api/stats').then(setStats).catch(() => {});
  }, []);

  const loadDueLoans = useCallback(() => {
    api.get('/api/loans/due-soon').then(setDueLoans).catch(() => {});
  }, []);

  const loadAllLoans = useCallback(() => {
    api.get('/api/loans?per_page=200').then((data) => setAllLoans(data.loans)).catch(() => {});
  }, []);

  const loadLoans = useCallback(() => {
    setLoadingLoans(true);
    const params = new URLSearchParams({ page, per_page: PER_PAGE });
    if (search) params.set('search', search);
    if (statusFilter) params.set('status', statusFilter);
    api.get(`/api/loans?${params.toString()}`)
      .then((data) => {
        setLoans(data.loans);
        setTotal(data.total);
      })
      .catch(() => showToast('Failed to load loans', 'error'))
      .finally(() => setLoadingLoans(false));
  }, [page, search, statusFilter, showToast]);

  useEffect(() => {
    if (!localStorage.getItem('token')) {
      navigate('/');
      return;
    }
    api.get('/api/user').then((data) => setUsername((data.name || 'User').split(' ')[0])).catch(() => {});
    loadStats();
    loadDueLoans();
    loadAllLoans();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadLoans();
  }, [loadLoans]);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter]);

  const refreshAfterChange = () => {
    loadLoans();
    loadStats();
    loadDueLoans();
    loadAllLoans();
  };

  const handleAddLoan = (payload) => {
    setSubmitting(true);
    api.post('/api/loan', payload)
      .then(() => {
        showToast('Loan registered successfully', 'success');
        setShowAddModal(false);
        refreshAfterChange();
      })
      .catch((err) => showToast(err instanceof ApiError ? err.message : 'Failed to save loan', 'error'))
      .finally(() => setSubmitting(false));
  };

  const handleEditLoan = (payload) => {
    setSubmitting(true);
    api.put(`/api/loan/${editingLoan.id}`, payload)
      .then(() => {
        showToast('Loan updated', 'success');
        setEditingLoan(null);
        refreshAfterChange();
      })
      .catch((err) => showToast(err instanceof ApiError ? err.message : 'Failed to update loan', 'error'))
      .finally(() => setSubmitting(false));
  };

  const handleDeleteLoan = () => {
    api.del(`/api/loan/${deletingLoan.id}`)
      .then(() => {
        showToast('Loan deleted', 'success');
        setDeletingLoan(null);
        refreshAfterChange();
      })
      .catch((err) => showToast(err instanceof ApiError ? err.message : 'Failed to delete loan', 'error'));
  };

  const handlePayment = (payload) => {
    setSubmitting(true);
    api.post('/api/payment', payload)
      .then((data) => {
        showToast(data.message || 'Payment recorded', 'success');
        setShowPaymentModal(false);
        refreshAfterChange();
      })
      .catch((err) => showToast(err instanceof ApiError ? err.message : 'Failed to record payment', 'error'))
      .finally(() => setSubmitting(false));
  };

  const handleViewLoan = (loanId) => {
    api.get(`/api/loan/${loanId}`).then(setViewingLoan).catch(() => showToast('Failed to load loan', 'error'));
  };

  const handleExport = () => {
    downloadFile('/api/export', 'loan_export.csv').catch(() => showToast('Export failed', 'error'));
  };

  const handleSendReminders = () => {
    api.get('/api/send-reminders')
      .then((data) => showToast(data.message, 'info'))
      .catch(() => showToast('Error sending reminders', 'error'));
  };

  const totalPages = Math.max(Math.ceil(total / PER_PAGE), 1);
  const statusCounts = {
    overdue: stats.overdue,
    upcomingDue: stats.upcomingDue,
    onTrack: Math.max(stats.activeLoans - stats.overdue - stats.upcomingDue, 0),
    paidOff: stats.paidOff,
  };
  const recentActivity = [...allLoans].sort((a, b) => b.id - a.id).slice(0, 5);

  return (
    <div className="dashboard-page">
      <Navbar username={username} />
      <div className="dashboard">
        <section className="stats-grid">
          <div className="stat-card">
            <h4>Total Clients</h4>
            <p>{stats.totalClients}</p>
          </div>
          <div className="stat-card accent-good">
            <h4>Active Loans</h4>
            <p>{stats.activeLoans}</p>
          </div>
          <div className="stat-card accent-warning">
            <h4>Upcoming Due</h4>
            <p>{stats.upcomingDue}</p>
          </div>
          <div className="stat-card accent-critical">
            <h4>Overdue Loans</h4>
            <p>{stats.overdue}</p>
          </div>
          <div className="stat-card">
            <h4>Total Amount Lent</h4>
            <p>{formatMoney(stats.totalAmount)}</p>
          </div>
        </section>

        <section className="panel">
          <h3>Loan Status Breakdown</h3>
          <StatusBar counts={statusCounts} />
        </section>

        <section className="actions-grid">
          <button className="btn-primary" onClick={() => setShowAddModal(true)}>+ Add Loan</button>
          <button className="btn-secondary" onClick={() => setShowPaymentModal(true)}>Make Payment</button>
          <button className="btn-secondary" onClick={handleExport}>Export to CSV</button>
          <button className="btn-secondary" onClick={handleSendReminders}>Send Reminders</button>
        </section>

        <section className="panel">
          <h3>Recent Activity</h3>
          {recentActivity.length === 0 ? (
            <p className="empty-state">No loans registered yet.</p>
          ) : (
            <ul className="activity-list">
              {recentActivity.map((loan) => (
                <li key={loan.id}>
                  <strong>{loan.name}</strong> registered for {formatMoney(loan.original_amount)} at {loan.interest}% interest
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <div className="panel-header">
            <h3>All Loans</h3>
            <div className="toolbar">
              <input
                type="text"
                placeholder="Search by name, phone, email, account #"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="">All statuses</option>
                <option value="Pending">Pending</option>
                <option value="Active">Active</option>
                <option value="Paid">Paid</option>
                <option value="Defaulted">Defaulted</option>
              </select>
            </div>
          </div>

          {loadingLoans ? (
            <p className="empty-state">Loading…</p>
          ) : loans.length === 0 ? (
            <p className="empty-state">No loans match your filters.</p>
          ) : (
            <>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Account #</th>
                      <th>Original</th>
                      <th>Left</th>
                      <th>Interest</th>
                      <th>Status</th>
                      <th>Next Due</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loans.map((loan) => (
                      <tr key={loan.id} className={loan.is_overdue ? 'row-overdue' : ''}>
                        <td>{loan.name}</td>
                        <td>{loan.account_number}</td>
                        <td>{formatMoney(loan.original_amount)}</td>
                        <td>{formatMoney(loan.amount_left)}</td>
                        <td>{loan.interest}%</td>
                        <td><span className={`status-badge status-${(loan.status || '').toLowerCase()}`}>{loan.status}</span></td>
                        <td>{formatDate(loan.next_due_date)}</td>
                        <td className="row-actions">
                          <button className="link-btn" onClick={() => handleViewLoan(loan.id)}>View</button>
                          <button className="link-btn" onClick={() => setEditingLoan(loan)}>Edit</button>
                          <button className="link-btn link-danger" onClick={() => setDeletingLoan(loan)}>Delete</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="pagination">
                <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Prev</button>
                <span>Page {page} of {totalPages}</span>
                <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</button>
              </div>
            </>
          )}
        </section>

        <section className="panel">
          <h3>Loans Due This Week</h3>
          {dueLoans.length === 0 ? (
            <p className="empty-state">Nothing due in the next 7–14 days.</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Amount Left</th>
                    <th>Last Payment</th>
                    <th>Next Due</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {dueLoans.map((loan) => (
                    <tr key={loan.id}>
                      <td>{loan.name}</td>
                      <td>{formatMoney(loan.amount_left)}</td>
                      <td>{formatMoney(loan.last_payment_amount)}</td>
                      <td>{formatDate(loan.next_due_date)}</td>
                      <td><span className={`status-badge status-${(loan.status || '').toLowerCase()}`}>{loan.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {showAddModal && (
        <LoanFormModal
          onSubmit={handleAddLoan}
          onClose={() => setShowAddModal(false)}
          submitting={submitting}
        />
      )}
      {editingLoan && (
        <LoanFormModal
          loan={editingLoan}
          onSubmit={handleEditLoan}
          onClose={() => setEditingLoan(null)}
          submitting={submitting}
        />
      )}
      {viewingLoan && (
        <LoanDetailModal loan={viewingLoan} onClose={() => setViewingLoan(null)} />
      )}
      {showPaymentModal && (
        <PaymentModal
          loans={allLoans}
          onSubmit={handlePayment}
          onClose={() => setShowPaymentModal(false)}
          submitting={submitting}
        />
      )}
      {deletingLoan && (
        <ConfirmDialog
          title="Delete loan?"
          message={`This will permanently delete ${deletingLoan.name}'s loan and payment history.`}
          confirmLabel="Delete"
          danger
          onCancel={() => setDeletingLoan(null)}
          onConfirm={handleDeleteLoan}
        />
      )}
    </div>
  );
}

export default Dashboard;
