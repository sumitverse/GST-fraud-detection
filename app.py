import os
from flask import Flask, render_template, request, redirect, url_for, session, jsonify
import pandas as pd

app = Flask(__name__)
app.secret_key = 'super_secret_key_for_prototype'
UPLOAD_FOLDER = 'uploads'
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
ADMIN_USER = 'sumitverse'
ADMIN_PASS = 'password'

def detect_fraud(row):
    """
    User's requested logic:
    If ITC > Sales * 0.5 -> High Risk
    If Refund > Sales * 0.3 -> Suspicious
    Else -> Normal
    """
    try:
        sales = float(row.get('Sales', 0))
        itc = float(row.get('ITC', 0))
        refund = float(row.get('Refund', 0))

        if sales == 0 and (itc > 0 or refund > 0):
             return "High Risk"

        if itc > sales * 0.5:
            return "High Risk"
        elif refund > sales * 0.3:
            return "Suspicious"
        else:
            return "Normal"
    except Exception as e:
        return "Error"

@app.route('/')
def index():
    if 'logged_in' in session:
        return redirect('/dashboard')
    return redirect('/login')

@app.route('/login', methods=['GET', 'POST'])
def login():
    error = None
    if request.method == 'POST':
        username = request.form.get('username')
        password = request.form.get('password')
        if username == ADMIN_USER and password == ADMIN_PASS:
            session['logged_in'] = True
            return redirect('/dashboard')
        else:
            error = 'Invalid Credentials. Please try again.'
    return render_template('login.html', error=error)

@app.route('/logout')
def logout():
    session.pop('logged_in', None)
    return redirect('/login')

@app.route('/dashboard')
def dashboard():
    if 'logged_in' not in session:
        return redirect('/login')
    return render_template('dashboard.html')

@app.route('/upload', methods=['POST'])
def upload_file():
    if 'logged_in' not in session:
        return jsonify({'error': 'Unauthorized'}), 401

    if 'file' not in request.files:
        return jsonify({'error': 'No file part'}), 400

    file = request.files['file']
    if file.filename == '':
        return jsonify({'error': 'No selected file'}), 400

    if file and file.filename.endswith('.csv'):
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], file.filename)
        file.save(filepath)

        try:
            # Process with Pandas
            df = pd.read_csv(filepath)
            
            # Ensure required columns exist
            required_cols = ['GSTIN', 'Company', 'Sales', 'Purchase', 'ITC', 'Refund']
            for col in required_cols:
                if col not in df.columns:
                    return jsonify({'error': f'Missing column: {col}'}), 400

            # Apply fraud detection logic
            df['Risk'] = df.apply(detect_fraud, axis=1)

            # Calculate stats for the dashboard
            total_companies = len(df)
            fraud_detected = len(df[df['Risk'] == 'High Risk'])
            suspicious_detected = len(df[df['Risk'] == 'Suspicious'])
            normal = len(df[df['Risk'] == 'Normal'])

            # Chart data
            chart_data = {
                'labels': ['Normal', 'Suspicious', 'High Risk'],
                'data': [normal, suspicious_detected, fraud_detected]
            }

            # Convert to dictionary for rendering in table
            results = df.to_dict(orient='records')

            return jsonify({
                'success': True,
                'total_companies': total_companies,
                'fraud_detected': fraud_detected,
                'chart_data': chart_data,
                'results': results
            })

        except Exception as e:
            return jsonify({'error': str(e)}), 500

    return jsonify({'error': 'Invalid file format. Please upload a CSV.'}), 400

if __name__ == '__main__':
    app.run(debug=True, port=5000)
