from datetime import datetime, timedelta
from io import StringIO
from flask import Flask, request, jsonify, Response
from sqlalchemy import or_
from flask_cors import CORS
from flask_jwt_extended import JWTManager, create_access_token, jwt_required, get_jwt_identity
from dotenv import load_dotenv
from models import db, Loan, User, Payment
from config import Config
import csv
import os

load_dotenv()

app = Flask(__name__)
app.config.from_object(Config)

jwt = JWTManager(app)
db.init_app(app)

FRONTEND_ORIGINS = [o.strip() for o in os.getenv('FRONTEND_ORIGIN', 'http://localhost:3001').split(',')]
CORS(app, resources={r"/api/*": {"origins": FRONTEND_ORIGINS}})

print("Using database at:", app.config['SQLALCHEMY_DATABASE_URI'])

with app.app_context():
    db.create_all()  # creates loans.db if not exists


def missing_fields(data, fields):
    return [f for f in fields if not data.get(f) and data.get(f) != 0]


def compute_next_due_date(loan):
    base = loan.last_payment_date or loan.registered_date
    if not base:
        return None
    return base + timedelta(days=7)


def serialize_loan(loan, include_payments=False):
    next_due = compute_next_due_date(loan)
    total_to_pay = None
    weekly_due = None
    if loan.original_amount and loan.interest is not None:
        total_to_pay = loan.original_amount + (loan.original_amount * loan.interest / 100)
        if loan.duration:
            weekly_due = round(total_to_pay / loan.duration, 2)

    data = {
        'id': loan.id,
        'name': loan.name,
        'amount': loan.amount,
        'original_amount': loan.original_amount,
        'amount_paid': loan.amount_paid,
        'amount_left': loan.amount_left,
        'due': loan.due.isoformat() if loan.due else None,
        'interest': loan.interest,
        'phone': loan.phone,
        'email': loan.email,
        'duration': loan.duration,
        'status': loan.status,
        'account_number': loan.account_number,
        'registered_date': loan.registered_date.strftime("%d/%m/%Y") if loan.registered_date else None,
        'last_payment_date': loan.last_payment_date.isoformat() if loan.last_payment_date else None,
        'last_payment_amount': loan.last_payment_amount,
        'next_due_date': next_due.isoformat() if next_due else None,
        'total_to_pay': total_to_pay,
        'weekly_due': weekly_due,
        'is_overdue': bool(next_due and next_due < datetime.now() and loan.amount_left > 0),
    }
    if include_payments:
        data['payments'] = [
            {
                'id': p.id,
                'amount': p.amount,
                'date': p.date.isoformat() if p.date else None,
            }
            for p in sorted(loan.payments, key=lambda p: p.date or datetime.min, reverse=True)
        ]
    return data


@app.route('/api/health', methods=['GET'])
def health():
    return jsonify({'status': 'ok'}), 200


@app.route('/api/login', methods=['POST'])
def login():
    data = request.json or {}
    identifier = data.get('identifier')
    password = data.get('password')
    if not identifier or not password:
        return jsonify({'message': 'Username/email and password are required'}), 400

    user = User.query.filter(
        or_(User.username == identifier, User.email == identifier)
    ).first()

    if user and user.check_password(password):
        token = create_access_token(identity=str(user.id))
        return jsonify({"access_token": token}), 200

    return jsonify({"message": "Invalid credentials"}), 401


@app.route('/api/loan', methods=['POST'])
@jwt_required()
def create_loan():
    user_id = get_jwt_identity()
    data = request.json or {}

    missing = missing_fields(data, ['name', 'amount', 'interest', 'phone', 'email', 'duration'])
    if missing:
        return jsonify({'message': f"Missing required fields: {', '.join(missing)}"}), 400

    try:
        amount = float(data['amount'])
        interest = float(data['interest'])
        duration = int(data['duration'])
    except (TypeError, ValueError):
        return jsonify({'message': 'Amount, interest and duration must be numbers'}), 400

    if amount <= 0 or interest < 0 or duration <= 0:
        return jsonify({'message': 'Amount and duration must be positive, interest cannot be negative'}), 400

    due_date = datetime.now() + timedelta(days=7)
    last_loan = Loan.query.order_by(Loan.id.desc()).first()
    next_account_number = f"ACCT{(last_loan.id + 1) if last_loan else 1:06d}"

    loan = Loan(
        name=data['name'],
        original_amount=amount,
        amount=amount,
        amount_left=amount,
        amount_paid=0.0,
        last_payment_date=None,
        last_payment_amount=0.0,
        registered_date=datetime.now(),
        due=due_date,
        interest=interest,
        phone=data['phone'],
        email=data['email'],
        duration=duration,
        status=data.get('status', 'Pending'),
        account_number=next_account_number,
        user_id=user_id
    )
    db.session.add(loan)
    db.session.commit()
    return jsonify({'message': 'Loan created successfully', 'loan': serialize_loan(loan)}), 201


@app.route('/api/loans', methods=['GET'])
@jwt_required()
def get_loans():
    user_id = get_jwt_identity()
    query = Loan.query.filter_by(user_id=user_id)

    status = request.args.get('status')
    if status:
        query = query.filter(Loan.status == status)

    search = request.args.get('search')
    if search:
        like = f"%{search}%"
        query = query.filter(or_(
            Loan.name.ilike(like),
            Loan.account_number.ilike(like),
            Loan.phone.ilike(like),
            Loan.email.ilike(like),
        ))

    page = max(request.args.get('page', 1, type=int), 1)
    per_page = min(max(request.args.get('per_page', 50, type=int), 1), 200)

    total = query.count()
    loans = query.order_by(Loan.id.desc()).offset((page - 1) * per_page).limit(per_page).all()

    return jsonify({
        'loans': [serialize_loan(loan) for loan in loans],
        'total': total,
        'page': page,
        'per_page': per_page,
    }), 200


@app.route('/api/loan/<int:loan_id>', methods=['GET'])
@jwt_required()
def get_loan(loan_id):
    user_id = get_jwt_identity()
    loan = Loan.query.filter_by(id=loan_id, user_id=user_id).first()
    if not loan:
        return jsonify({'message': 'Loan not found'}), 404
    return jsonify(serialize_loan(loan, include_payments=True)), 200


@app.route('/api/loan/<int:loan_id>', methods=['PUT'])
@jwt_required()
def update_loan(loan_id):
    user_id = get_jwt_identity()
    loan = Loan.query.filter_by(id=loan_id, user_id=user_id).first()
    if not loan:
        return jsonify({'message': 'Loan not found'}), 404

    data = request.json or {}

    if 'name' in data and data['name']:
        loan.name = data['name']
    if 'phone' in data and data['phone']:
        loan.phone = data['phone']
    if 'email' in data and data['email']:
        loan.email = data['email']
    if 'status' in data and data['status']:
        loan.status = data['status']
    if 'interest' in data:
        try:
            loan.interest = float(data['interest'])
        except (TypeError, ValueError):
            return jsonify({'message': 'Interest must be a number'}), 400
    if 'duration' in data:
        try:
            loan.duration = int(data['duration'])
        except (TypeError, ValueError):
            return jsonify({'message': 'Duration must be a number'}), 400

    db.session.commit()
    return jsonify({'message': 'Loan updated successfully', 'loan': serialize_loan(loan)}), 200


@app.route('/api/loan/<int:loan_id>', methods=['DELETE'])
@jwt_required()
def delete_loan(loan_id):
    user_id = get_jwt_identity()
    loan = Loan.query.filter_by(id=loan_id, user_id=user_id).first()
    if not loan:
        return jsonify({'message': 'Loan not found'}), 404

    db.session.delete(loan)
    db.session.commit()
    return jsonify({'message': 'Loan deleted successfully'}), 200


@app.route('/api/export', methods=['GET'])
@jwt_required()
def export_loans():
    user_id = get_jwt_identity()
    loans = Loan.query.filter_by(user_id=user_id).all()

    buffer = StringIO()
    writer = csv.writer(buffer)
    writer.writerow(['Name', 'Account Number', 'Original Amount', 'Amount Left', 'Amount Paid',
                      'Interest', 'Phone', 'Email', 'Duration', 'Status', 'Registered Date'])
    for loan in loans:
        writer.writerow([
            loan.name, loan.account_number, loan.original_amount, loan.amount_left,
            loan.amount_paid, loan.interest, loan.phone, loan.email, loan.duration,
            loan.status, loan.registered_date.strftime("%d/%m/%Y") if loan.registered_date else ''
        ])

    return Response(
        buffer.getvalue(),
        mimetype='text/csv',
        headers={'Content-Disposition': 'attachment; filename=loan_export.csv'}
    )


@app.route('/api/loans/due-soon', methods=['GET'])
@jwt_required()
def get_loans_due_this_week():
    user_id = get_jwt_identity()
    today = datetime.now().date()
    start_date = today + timedelta(days=7)
    end_date = today + timedelta(days=14)

    due_loans = []
    loans = Loan.query.filter_by(user_id=user_id).all()
    for loan in loans:
        next_due_date = compute_next_due_date(loan)
        if not next_due_date:
            continue

        if start_date < next_due_date.date() <= end_date and loan.amount_left > 0:
            due_loans.append(serialize_loan(loan))

    return jsonify(due_loans)


@app.route('/api/stats', methods=['GET'])
@jwt_required()
def get_stats():
    user_id = get_jwt_identity()
    loans = Loan.query.filter_by(user_id=user_id).all()

    total_clients = len(loans)
    active_loans = len([loan for loan in loans if loan.amount_left > 0])
    total_amount = sum(loan.amount_left for loan in loans if loan.original_amount)

    now = datetime.now()
    upcoming_due = 0
    overdue = 0

    for loan in loans:
        if loan.amount_left <= 0:
            continue

        next_due_date = compute_next_due_date(loan)
        if not next_due_date:
            continue

        if next_due_date < now:
            overdue += 1
        elif now <= next_due_date <= now + timedelta(days=7):
            upcoming_due += 1

    return jsonify({
        'totalClients': total_clients,
        'activeLoans': active_loans,
        'upcomingDue': upcoming_due,
        'overdue': overdue,
        'paidOff': len([loan for loan in loans if loan.amount_left <= 0]),
        'totalAmount': total_amount
    })


@app.route('/api/register', methods=['POST'])
def register():
    data = request.json or {}
    missing = missing_fields(data, ['username', 'password', 'name', 'phone', 'email'])
    if missing:
        return jsonify({'message': f"Missing required fields: {', '.join(missing)}"}), 400

    username = data['username']
    password = data['password']

    existing_user = User.query.filter(
        or_(User.email == data['email'], User.username == username)
    ).first()
    if existing_user:
        return jsonify({'message': 'Username or email already exists'}), 409

    if len(password) < 6:
        return jsonify({'message': 'Password must be at least 6 characters'}), 400

    user = User(username=username, name=data['name'], phone=data['phone'], email=data['email'])
    user.set_password(password)
    db.session.add(user)
    db.session.commit()

    return jsonify({'message': 'Account created successfully'}), 201


@app.route('/api/user', methods=['GET'])
@jwt_required()
def get_user():
    user_id = int(get_jwt_identity())
    user = db.session.get(User, user_id)

    if user:
        return jsonify({
            'id': user.id,
            'name': user.name,
            'email': user.email,
            'username': user.username,
            'phone': user.phone,
        }), 200
    return jsonify({'message': 'User not found'}), 404


@app.route('/api/user', methods=['PUT'])
@jwt_required()
def update_user():
    user_id = int(get_jwt_identity())
    user = db.session.get(User, user_id)
    if not user:
        return jsonify({'message': 'User not found'}), 404

    data = request.json or {}
    if 'name' in data and data['name']:
        user.name = data['name']
    if 'phone' in data and data['phone']:
        user.phone = data['phone']
    if 'email' in data and data['email']:
        existing = User.query.filter(User.email == data['email'], User.id != user.id).first()
        if existing:
            return jsonify({'message': 'Email already in use'}), 409
        user.email = data['email']

    db.session.commit()
    return jsonify({'message': 'Profile updated successfully'}), 200


@app.route('/api/user/password', methods=['PUT'])
@jwt_required()
def change_password():
    user_id = int(get_jwt_identity())
    user = db.session.get(User, user_id)
    if not user:
        return jsonify({'message': 'User not found'}), 404

    data = request.json or {}
    current_password = data.get('current_password')
    new_password = data.get('new_password')

    if not current_password or not new_password:
        return jsonify({'message': 'Current and new password are required'}), 400
    if not user.check_password(current_password):
        return jsonify({'message': 'Current password is incorrect'}), 401
    if len(new_password) < 6:
        return jsonify({'message': 'New password must be at least 6 characters'}), 400

    user.set_password(new_password)
    db.session.commit()
    return jsonify({'message': 'Password changed successfully'}), 200


@app.route('/api/payment', methods=['POST'])
@jwt_required()
def make_payment():
    user_id = get_jwt_identity()
    data = request.json or {}
    loan_id = data.get('loan_id')

    try:
        amount_paid = float(data.get('amount_paid', 0))
    except (TypeError, ValueError):
        return jsonify({'message': 'Invalid payment amount'}), 400

    if not loan_id or amount_paid <= 0:
        return jsonify({'message': 'A loan and a positive payment amount are required'}), 400

    loan = Loan.query.filter_by(id=loan_id, user_id=user_id).first()
    if not loan:
        return jsonify({'message': 'Loan not found'}), 404

    if loan.amount_left <= 0:
        return jsonify({'message': 'This loan is already fully paid'}), 400

    loan.amount_left -= amount_paid
    loan.last_payment_amount = amount_paid
    loan.last_payment_date = datetime.now()
    loan.due = loan.last_payment_date + timedelta(days=7)
    loan.amount_paid += amount_paid
    if loan.amount_left <= 0:
        loan.amount_left = 0
        loan.status = 'Paid'

    payment_entry = Payment(
        loan_id=loan.id,
        date=loan.last_payment_date,
        amount=amount_paid,
        name=loan.name,
        account_number=loan.account_number
    )
    db.session.add(payment_entry)
    db.session.commit()

    return jsonify({'message': 'Payment updated successfully', 'loan': serialize_loan(loan)}), 200


@app.route('/api/send-reminders', methods=['GET'])
@jwt_required()
def trigger_reminders():
    try:
        from reminders import send_due_reminders
        reminders_sent = send_due_reminders()
        if reminders_sent == 0:
            return jsonify({'message': 'No reminders due today'}), 200
        return jsonify({'message': f'Reminders sent to {reminders_sent} user(s)'}), 200
    except Exception as e:
        print(f"Error sending reminders: {e}")
        return jsonify({'message': 'Failed to send reminders'}), 500


if __name__ == '__main__':
    app.run(debug=True, port=int(os.getenv("PORT", 5000)))
