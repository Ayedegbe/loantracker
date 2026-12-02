import React, { useState } from 'react';

function LoanFormModal({ loan, onSubmit, onClose, submitting }) {
  const isEdit = Boolean(loan);
  const [errors, setErrors] = useState({});

  const handleSubmit = (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const nextErrors = {};

    const amount = formData.get('amount');
    const interest = formData.get('interest');
    const duration = formData.get('duration');

    if (!isEdit && (!amount || Number(amount) <= 0)) nextErrors.amount = 'Enter a loan amount greater than 0';
    if (interest === null || Number(interest) < 0) nextErrors.interest = 'Interest cannot be negative';
    if (!duration || Number(duration) <= 0) nextErrors.duration = 'Enter a duration greater than 0';

    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }

    const payload = {
      name: formData.get('name'),
      interest: Number(interest),
      phone: formData.get('phone'),
      email: formData.get('email'),
      duration: Number(duration),
    };
    if (!isEdit) payload.amount = Number(amount);
    if (isEdit) payload.status = formData.get('status');

    onSubmit(payload);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <form className="modal-card loan-form-modal" onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <h3>{isEdit ? 'Edit Loan' : 'Register New Loan'}</h3>

        <label>Borrower Name</label>
        <input type="text" name="name" defaultValue={loan?.name} placeholder="Borrower Name" required />

        {!isEdit && (
          <>
            <label>Loan Amount (₦)</label>
            <input type="number" name="amount" step="0.01" placeholder="e.g. 50000" required />
            {errors.amount && <span className="field-error">{errors.amount}</span>}
          </>
        )}

        <label>Interest (%)</label>
        <input type="number" name="interest" step="0.01" defaultValue={loan?.interest} placeholder="e.g. 10" required />
        {errors.interest && <span className="field-error">{errors.interest}</span>}

        <label>Duration (weeks)</label>
        <input type="number" name="duration" defaultValue={loan?.duration} placeholder="e.g. 8" required />
        {errors.duration && <span className="field-error">{errors.duration}</span>}

        <label>Phone Number</label>
        <input type="tel" name="phone" defaultValue={loan?.phone} placeholder="Phone Number" required />

        <label>Email</label>
        <input type="email" name="email" defaultValue={loan?.email} placeholder="Email" required />

        {isEdit && (
          <>
            <label>Status</label>
            <select name="status" defaultValue={loan?.status}>
              <option value="Pending">Pending</option>
              <option value="Active">Active</option>
              <option value="Paid">Paid</option>
              <option value="Defaulted">Defaulted</option>
            </select>
          </>
        )}

        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-primary" disabled={submitting}>
            {submitting ? 'Saving…' : isEdit ? 'Save Changes' : 'Register Loan'}
          </button>
        </div>
      </form>
    </div>
  );
}

export default LoanFormModal;
