import React, { useState } from 'react';
import { formatMoney } from '../format';

function PaymentModal({ loans, onSubmit, onClose, submitting }) {
  const [loanId, setLoanId] = useState('');
  const [amount, setAmount] = useState('');
  const payableLoans = loans.filter((l) => l.amount_left > 0);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!loanId || Number(amount) <= 0) return;
    onSubmit({ loan_id: loanId, amount_paid: amount });
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <form className="modal-card" onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <h3>Record a Payment</h3>

        <label>Borrower</label>
        <select value={loanId} onChange={(e) => setLoanId(e.target.value)} required>
          <option value="">-- Select --</option>
          {payableLoans.map((loan) => (
            <option key={loan.id} value={loan.id}>
              {loan.name} — {formatMoney(loan.amount_left)} left
            </option>
          ))}
        </select>
        {payableLoans.length === 0 && <p className="field-error">No outstanding loans to pay off.</p>}

        <label>Payment Amount (₦)</label>
        <input
          type="number"
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          required
        />

        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-primary" disabled={submitting || payableLoans.length === 0}>
            {submitting ? 'Recording…' : 'Record Payment'}
          </button>
        </div>
      </form>
    </div>
  );
}

export default PaymentModal;
