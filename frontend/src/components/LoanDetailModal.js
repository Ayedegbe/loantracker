import React from 'react';
import { formatMoney, formatDate } from '../format';

function LoanDetailModal({ loan, onClose }) {
  if (!loan) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card detail-modal" onClick={(e) => e.stopPropagation()}>
        <h3>{loan.name}</h3>
        <span className={`status-badge status-${(loan.status || '').toLowerCase()}`}>{loan.status}</span>

        <div className="detail-grid">
          <div><span className="detail-label">Account Number</span><span>{loan.account_number}</span></div>
          <div><span className="detail-label">Original Amount</span><span>{formatMoney(loan.original_amount)}</span></div>
          <div><span className="detail-label">Amount Left</span><span>{formatMoney(loan.amount_left)}</span></div>
          <div><span className="detail-label">Amount Paid</span><span>{formatMoney(loan.amount_paid)}</span></div>
          <div><span className="detail-label">Interest</span><span>{loan.interest}%</span></div>
          <div><span className="detail-label">Weekly Due</span><span>{formatMoney(loan.weekly_due)}</span></div>
          <div><span className="detail-label">Total To Pay</span><span>{formatMoney(loan.total_to_pay)}</span></div>
          <div><span className="detail-label">Next Due Date</span><span>{formatDate(loan.next_due_date)}</span></div>
          <div><span className="detail-label">Registered</span><span>{loan.registered_date}</span></div>
          <div><span className="detail-label">Phone</span><span>{loan.phone}</span></div>
          <div><span className="detail-label">Email</span><span>{loan.email}</span></div>
        </div>

        <h4>Payment History</h4>
        {loan.payments && loan.payments.length > 0 ? (
          <ul className="payment-history">
            {loan.payments.map((p) => (
              <li key={p.id}>
                <span>{formatMoney(p.amount)}</span>
                <span className="detail-label">{formatDate(p.date)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="detail-empty">No payments recorded yet.</p>
        )}

        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

export default LoanDetailModal;
