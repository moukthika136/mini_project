# AI-Based Cloud Network Intrusion Detection System (IDS)

An advanced, interactive machine-learning-driven Intrusion Detection System (IDS) designed for cloud and distributed networks. The project evaluates multiple tree-based ensemble classifiers (Extra Trees, Random Forest, Gradient Boosting) on the benchmark NSL-KDD dataset, auto-selects the optimal model by macro-F1 score, and deploys the selected model via an interactive Flask web dashboard. 

The dashboard provides analysts with batch-prediction capabilities, real-time threat visualization, per-class model insights, prediction history tracking (powered by SQLite), and an AI security assistant chatbot.

---

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Installation](#installation)
  - [Running the App](#running-the-app)
  - [Testing](#testing)
- [Project Roadmap](#project-roadmap)
- [License](#license)
- [Acknowledgments](#acknowledgments)

---

## Overview

Traditional network security relies heavily on signature-based Intrusion Detection Systems (like Snort or Suricata) that are blind to zero-day attacks and require constant manual rule updates. This project implements a machine-learning-based alternative that learns malicious behavioral signatures directly from network-traffic records.

### Architecture Highlights:
1. **Dynamic Model Selection**: Trains Random Forest, Extra Trees, and Gradient Boosting. The Extra Trees classifier is automatically selected as the best performer, achieving **88.42% accuracy** and **95.86% ROC-AUC** on the held-out test set.
2. **Recall-Priority Threshold Tuning**: Network intrusions represent an asymmetric cost problem—a false negative (missed attack) is far costlier than a false positive. We search a probability grid to select the lowest decision threshold that maintains a precision of at least 85% while maximizing recall (**96.73% recall** achieved).
3. **Training-Serving Skew Prevention**: Uses a single shared schema module (`features.py`) between the offline training script (`train.py`) and the online server (`app.py`) to guarantee consistent feature encoding and scaling.
4. **Offline Serving**: Loads serialized model artifacts (`.pkl`) once on server startup, allowing connection log records to be classified in milliseconds on commodity CPU hardware.

---

## Features

- **Batch File Ingestion**: Upload network traffic log files in CSV or TXT format (supporting raw 41, 42, or 43 columns formats).
- **Dual Verdict View**: Displays a binary attack-vs-normal verdict alongside the specific attack family (DoS, Probe, R2L, U2R).
- **Severity Classification**: Automatically assigns Safe, Low, Medium, or High severity levels based on verdict confidence.
- **Model Insights Page**: View live model performance statistics, confusion matrix values, per-class classification reports, and a horizontal Chart.js bar chart of the top 10 most important features.
- **SQLite Prediction History**: Persists previous prediction runs to track the network attack rate over time on an interactive trend line chart.
- **AI Security Assistant Chatbot**: Integrated floating chat widget pre-seeded with project metadata to answer security analyst questions about attack categories and metrics.
- **Responsive Dark/Light Mode**: Styled using a premium, accessible dark/light theme designed to reduce SOC analyst eye strain.

---

## Project Structure

```sh
└── MP_PROJECT/
    ├── app.py                # Flask server: page routes + JSON APIs
    ├── train.py              # Offline model training and validation pipeline
    ├── features.py           # Single source of truth for the 41-feature schema
    ├── db.py                 # SQLite prediction history database interface
    ├── verify_python.py      # Setup check script to verify files/dependencies
    ├── test_app.py           # Automated integration test suite
    ├── run_app.ps1           # PowerShell startup script helper
    ├── requirements.txt      # Python dependencies manifest
    ├── data/                 # Datasets and local databases
    │   ├── KDDTrain+.txt     # Full NSL-KDD training set (~126k rows)
    │   ├── KDDTest+.txt      # Full NSL-KDD test set (~22.5k rows)
    │   ├── history.db        # Persisted prediction history (SQLite)
    │   └── sample_test.csv   # 100-row demo file for testing
    ├── models/               # Serialized scikit-learn artifacts
    │   ├── model.pkl         # Trained Extra Trees model
    │   ├── scaler.pkl        # StandardScaler fitted object
    │   ├── encoders.pkl      # LabelEncoder categorical objects
    │   ├── label_encoder.pkl # Output class LabelEncoder
    │   ├── columns.pkl       # Feature columns list
    │   └── threshold.pkl     # Tuned recall-priority threshold scalar
    ├── results/              # Model evaluation metrics and reports
    │   ├── metrics.json      # Performance statistics read by dashboard
    │   └── report.txt        # Detailed human-readable training report
    ├── templates/            # Jinja2 HTML layout pages
    │   ├── base.html         # Base template (navbar, footer, chatbot)
    │   ├── index.html        # Home / Landing page with active model stats
    │   ├── predict.html      # Log upload & interactive prediction table
    │   ├── insights.html     # Performance metrics and feature importances
    │   ├── history.html      # Run history and attack rate trends
    │   ├── learn.html        # Educational documentation on attacks
    │   └── about.html        # Project team details (Matrusri College)
    └── static/               # Assets served directly to the browser
        ├── css/style.css     # Theme & layout stylesheets
        ├── images/           # Images (e.g. hero dashboard mockup)
        └── js/               # Page interaction scripts (predict, insights, history)
```

---

## Getting Started

### Prerequisites

- **Python**: version 3.11.x
- **Pip**: Python package manager
- **Shell**: PowerShell (Windows) or Bash (Linux/macOS)

### Installation

1. Navigate to your project directory:
   ```powershell
   cd b:\MP_PROJECT
   ```

2. Activate the pre-configured virtual environment:
   ```powershell
   .\venv311\Scripts\activate
   ```

3. Verify the environment setup using the diagnostic script:
   ```powershell
   .\venv311\Scripts\python.exe verify_python.py
   ```

---

## Running the App

### 1. Train the Models (Optional)
If you need to retrain the candidate models and regenerate the metrics:
```powershell
.\venv311\Scripts\python.exe train.py
```
This runs 5-fold stratified cross-validation on the training set, fits all models, evaluates them on the test set, tunes the decision threshold, and dumps the pickled files to `models/` and evaluation results to `results/`.

### 2. Start the Server
Run the Flask server:
```powershell
.\venv311\Scripts\python.exe app.py
```
Or use the helper script:
```powershell
.\run_app.ps1
```

Once started, open your browser and navigate to:
**[http://localhost:5000](http://localhost:5000)**

---

## Testing

Run the automated integration test suite to verify that the API routes and prediction pipelines are fully functional:
```powershell
.\venv311\Scripts\python.exe test_app.py
```

---

## Project Roadmap

- [x] Implement multi-class data ingestion and preprocessing pipeline.
- [x] Train candidate classifiers (Random Forest, Extra Trees, Gradient Boosting) and Voting ensemble.
- [x] Maximize threat detection using a custom precision-bounded recall-priority threshold.
- [x] Build multi-page Flask dashboard with light/dark theme.
- [x] Persist run statistics to local SQLite database and render trend graphs.
- [x] Integrate AI Security Assistant chatbot to help interpret classification decisions.
- [x] Write an automated integration test suite.
- [ ] Add real-time network sniffing capabilities via Scapy to capture live packet flows.
- [ ] Implement alerts (email/Slack) for high-severity anomalies.
- [ ] Deploy the dashboard as a containerized microservice on cloud platforms (AWS/GCP).

---

## License

This project is licensed under the MIT License - see the LICENSE file for details.

---

## Acknowledgments

- **University of New Brunswick (UNB)**: For compiling and publishing the benchmark NSL-KDD dataset.
- **Matrusri Engineering College**: Faculty of Computer Science and Engineering for project guidance.
