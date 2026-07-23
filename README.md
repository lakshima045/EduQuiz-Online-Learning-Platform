# EduQuiz — Cloud-Based Online Learning Platform

A full-stack education platform built with **FastAPI**, **Azure SQL Database**, and **Azure Blob Storage**, featuring AI-powered personalized feedback using Groq LLaMA 3.8B.

![FastAPI](https://img.shields.io/badge/FastAPI-Python-009688?logo=fastapi&logoColor=white)
![Azure](https://img.shields.io/badge/Azure-Cloud-0078D4?logo=microsoftazure&logoColor=white)
![Azure SQL](https://img.shields.io/badge/Azure%20SQL-Database-0078D4?logo=microsoftsqlserver&logoColor=white)
![Blob Storage](https://img.shields.io/badge/Azure-Blob%20Storage-0078D4?logo=microsoftazure&logoColor=white)
![JWT](https://img.shields.io/badge/Auth-JWT-black?logo=jsonwebtokens&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-yellow)

**GitHub**: [EduQuiz Repository](https://github.com/lakshima045/EduQuiz-Online-Learning-Platform)

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Installation](#installation)
- [Environment Variables](#environment-variables)
- [Database Schema](#database-schema)
- [API Endpoints](#api-endpoints)
- [Usage Guide](#usage-guide)
- [Deployment](#deployment)
- [Future Enhancements](#future-enhancements)
- [Troubleshooting](#troubleshooting)
- [License](#license)

---

## Features

### For Students
- **Secure Registration & Login** — password hashing with bcrypt
- **Take Quizzes** — multiple-choice questions (4 options per question)
- **AI Feedback** — real-time personalized feedback using Groq LLaMA 3.8B
- **Performance Tracking** — view score history and progress by subject
- **Leaderboard** — compare performance with classmates
- **Study Materials** — download lecture notes (PDF, PPTX, DOCX)

### For Lecturers
- **Quiz Creation** — add questions with 4 multiple-choice options
- **Material Upload** — upload study materials to Azure Blob Storage
- **Student Analytics** — view all results, scores, and progress trends
- **Subject-Based Insights** — identify weak areas across the class
- **Material Management** — delete outdated study materials

### Platform Features
- **Cloud-Hosted** — runs entirely on Microsoft Azure
- **JWT Authentication** — secure role-based access (student/lecturer)
- **Real-Time Updates** — instant quiz feedback and scoring
- **Responsive Design** — works on desktop, tablet, and mobile
- **Multi-Subject Support** — Python, DBMS, E-Commerce (extensible)

---

## Tech Stack

| Layer | Technology | Purpose |
|---|---|---|
| Frontend | HTML, CSS, JavaScript | Responsive web UI |
| Backend | FastAPI (Python) | REST API |
| Database | Azure SQL Server | Structured data storage |
| File Storage | Azure Blob Storage | Document hosting |
| AI | Groq (LLaMA 3.8B) | Intelligent feedback |
| Auth | JWT + bcrypt | Secure authentication |
| Cloud | Microsoft Azure | Infrastructure & hosting |

---

## Architecture

**Frontend** — static HTML/CSS/JS serving the student and lecturer portal, delivered from FastAPI's static file mount.

**Backend** — `main.py` wires together four routers:

| Router | Responsibility |
|---|---|
| `routes/auth.py` | Registration, login, JWT token issuance |
| `routes/quiz.py` | Create, fetch, and submit quizzes; leaderboard |
| `routes/materials.py` | Upload, download, and delete study files |
| `routes/ai.py` | AI feedback generation |

**Data & external services** — the backend connects out to three managed services:

- **Azure SQL Database** — stores users, quizzes, scores, and feedback records
- **Azure Blob Storage** — stores uploaded study materials (PDF/PPTX/DOCX)
- **Groq API + Azure Language Service** — generates AI feedback and extracts key phrases from quiz questions

Request flow: a client hits the FastAPI backend → the relevant router handles it → it reads/writes Azure SQL and, where relevant, calls Blob Storage or the AI services → a response goes back to the client.

---

## Installation

### Prerequisites
- Python 3.9+
- An Azure account with: SQL Server & Database, Blob Storage Account, Language Service
- API keys: Groq API key, Azure Language Service key

### Clone the repository
```bash
git clone https://github.com/lakshima045/EduQuiz-Online-Learning-Platform.git
cd EduQuiz-Online-Learning-Platform
```

### Install dependencies
```bash
pip install -r requirements.txt
```

### Set up environment variables
Create a `.env` file in the root directory:
```env
SQL_SERVER=your_server.database.windows.net
SQL_USER=your_username
SQL_PASSWORD=your_password
SQL_DATABASE=edquizdb

AZURE_STORAGE_CONNECTION_STRING=DefaultEndpointsProtocol=https;AccountName=...
AZURE_CONTAINER_NAME=materials

AZURE_LANGUAGE_KEY=your_language_key
AZURE_LANGUAGE_ENDPOINT=https://your-resource.cognitiveservices.azure.com/

GROQ_API_KEY=your_groq_api_key

SECRET_KEY=your_super_secret_key_change_this_in_production

ENVIRONMENT=production
```

### Run locally
```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```
Visit `http://localhost:8000`

---

## Environment Variables

| Variable | Description | Example |
|---|---|---|
| `SQL_SERVER` | Azure SQL Server hostname | `myserver.database.windows.net` |
| `SQL_USER` | Database username | `admin@myserver` |
| `SQL_PASSWORD` | Database password | `P@ssw0rd!` |
| `SQL_DATABASE` | Database name | `edquizdb` |
| `AZURE_STORAGE_CONNECTION_STRING` | Blob Storage connection | `DefaultEndpointsProtocol=https;...` |
| `AZURE_CONTAINER_NAME` | Blob Storage container | `materials` |
| `AZURE_LANGUAGE_KEY` | Language Service API key | `abc123def456` |
| `AZURE_LANGUAGE_ENDPOINT` | Language Service endpoint | `https://resource.cognitiveservices.azure.com/` |
| `GROQ_API_KEY` | Groq AI API key | `gsk_xxxxxxxxxxxxx` |
| `SECRET_KEY` | JWT signing key | `your-secret-key-here` |

---

## Database Schema

**Users**
```sql
CREATE TABLE users (
    id VARCHAR(36) PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(100),
    role VARCHAR(20) DEFAULT 'student',
    created_at DATETIME DEFAULT GETDATE()
);
```

**Quizzes**
```sql
CREATE TABLE quizzes (
    id VARCHAR(36) PRIMARY KEY,
    question TEXT NOT NULL,
    option_a VARCHAR(255),
    option_b VARCHAR(255),
    option_c VARCHAR(255),
    option_d VARCHAR(255),
    correct_option CHAR(1),
    subject VARCHAR(100),
    time_limit INT DEFAULT 30,
    created_by VARCHAR(36) FOREIGN KEY REFERENCES users(id),
    created_at DATETIME DEFAULT GETDATE()
);
```

**Scores**
```sql
CREATE TABLE scores (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) FOREIGN KEY REFERENCES users(id),
    quiz_id VARCHAR(36) FOREIGN KEY REFERENCES quizzes(id),
    selected_option CHAR(1),
    is_correct BIT,
    created_at DATETIME DEFAULT GETDATE()
);
```

**Feedback**
```sql
CREATE TABLE feedback (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) FOREIGN KEY REFERENCES users(id),
    quiz_id VARCHAR(36) FOREIGN KEY REFERENCES quizzes(id),
    ai_response TEXT,
    is_correct BIT,
    key_phrases VARCHAR(500),
    generated_at DATETIME DEFAULT GETDATE()
);
```

**Materials**
```sql
CREATE TABLE materials (
    id VARCHAR(36) PRIMARY KEY,
    title VARCHAR(255),
    subject VARCHAR(100),
    file_type VARCHAR(10),
    blob_url VARCHAR(500),
    uploaded_by VARCHAR(36) FOREIGN KEY REFERENCES users(id),
    uploaded_at DATETIME DEFAULT GETDATE()
);
```

---

## API Endpoints

**Authentication**

| Method | Endpoint | Description |
|---|---|---|
| POST | `/register` | Register new student account |
| POST | `/login` | Student login |
| POST | `/lecturer/login` | Lecturer login |

**Quizzes**

| Method | Endpoint | Description |
|---|---|---|
| GET | `/quiz?token=JWT` | Get all available quizzes |
| POST | `/quiz/create` | Create new quiz (lecturer only) |
| POST | `/quiz/seed` | Seed sample questions (lecturer only) |
| POST | `/quiz/submit` | Submit quiz answer |
| DELETE | `/quiz/delete/{quiz_id}` | Delete quiz (lecturer only) |
| GET | `/leaderboard?token=JWT` | Get top 10 students |

**Materials**

| Method | Endpoint | Description |
|---|---|---|
| GET | `/materials?token=JWT` | List all study materials |
| POST | `/materials/upload` | Upload PDF/PPTX/DOCX (lecturer only) |
| GET | `/materials/download/{material_id}?token=JWT` | Download material |
| DELETE | `/materials/delete/{material_id}?token=JWT` | Delete material (lecturer only) |

**AI Feedback**

| Method | Endpoint | Description |
|---|---|---|
| POST | `/ai/feedback` | Get AI-powered feedback for quiz answer |
| GET | `/ai/feedback/history?token=JWT` | Get student's feedback history |
| GET | `/ai/feedback/history/all?token=JWT` | Get all feedback (lecturer only) |

**Statistics**

| Method | Endpoint | Description |
|---|---|---|
| GET | `/stats/student?token=JWT` | Get student performance stats |
| GET | `/stats/lecturer?token=JWT` | Get lecturer class analytics (lecturer only) |

---

## Usage Guide

### For Students

**Register**
```bash
curl -X POST http://localhost:8000/register \
  -H "Content-Type: application/json" \
  -d '{
    "username": "student@example.com",
    "password": "SecurePassword123",
    "full_name": "John Doe"
  }'
```

**Login**
```bash
curl -X POST http://localhost:8000/login \
  -H "Content-Type: application/json" \
  -d '{
    "username": "student@example.com",
    "password": "SecurePassword123"
  }'
```

Response:
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "role": "student",
  "full_name": "John Doe"
}
```

**Get available quizzes**
```bash
curl -X GET "http://localhost:8000/quiz?token=YOUR_JWT_TOKEN"
```

**Submit quiz answer**
```bash
curl -X POST http://localhost:8000/quiz/submit \
  -H "Content-Type: application/json" \
  -d '{
    "token": "YOUR_JWT_TOKEN",
    "quiz_id": "550e8400-e29b-41d4-a716-446655440000",
    "selected_option": "b"
  }'
```

**Get AI feedback**
```bash
curl -X POST http://localhost:8000/ai/feedback \
  -H "Content-Type: application/json" \
  -d '{
    "token": "YOUR_JWT_TOKEN",
    "quiz_id": "550e8400-e29b-41d4-a716-446655440000",
    "question": "What is the correct way to create a function in Python?",
    "correct_option": "b",
    "selected_option": "a",
    "option_a": "function myFunc():",
    "option_b": "def myFunc():",
    "option_c": "create myFunc():",
    "option_d": "func myFunc():",
    "subject": "Python"
  }'
```

Response:
```json
{
  "is_correct": false,
  "correct_answer": "def myFunc():",
  "selected_answer": "function myFunc():",
  "ai_feedback": "Your answer 'function myFunc():' is incorrect. In Python, functions are defined using the 'def' keyword, not 'function'. The correct syntax is 'def myFunc():'."
}
```

### For Lecturers

**Lecturer login**
```bash
curl -X POST http://localhost:8000/lecturer/login \
  -H "Content-Type: application/json" \
  -d '{
    "username": "lecturer@example.com",
    "password": "SecurePassword123"
  }'
```

**Create quiz**
```bash
curl -X POST http://localhost:8000/quiz/create \
  -H "Content-Type: application/json" \
  -d '{
    "token": "YOUR_JWT_TOKEN",
    "question": "What does SQL stand for?",
    "option_a": "Structured Query Language",
    "option_b": "Simple Query Logic",
    "option_c": "Standard Query List",
    "option_d": "Stored Query Layer",
    "correct_option": "a",
    "subject": "DBMS",
    "time_limit": 30
  }'
```

**Seed sample questions**
```bash
curl -X POST "http://localhost:8000/quiz/seed?token=YOUR_JWT_TOKEN"
```

**Upload study material**
```bash
curl -X POST http://localhost:8000/materials/upload \
  -F "token=YOUR_JWT_TOKEN" \
  -F "title=Python Basics" \
  -F "subject=Python" \
  -F "file=@lecture_notes.pdf"
```

**View all student results**
```bash
curl -X GET "http://localhost:8000/stats/lecturer?token=YOUR_JWT_TOKEN"
```

---

## Deployment

### Deploy to Azure App Service

**1. Create App Service Plan**
```bash
az appservice plan create \
  --name edquiz-plan \
  --resource-group EduQuiz-RG \
  --sku B1 --is-linux
```

**2. Create Web App**
```bash
az webapp create \
  --resource-group EduQuiz-RG \
  --plan edquiz-plan \
  --name edquiz-app \
  --runtime "PYTHON|3.11"
```

**3. Configure environment variables**
```bash
az webapp config appsettings set \
  --resource-group EduQuiz-RG \
  --name edquiz-app \
  --settings \
    SQL_SERVER="your_server.database.windows.net" \
    SQL_USER="your_username" \
    SQL_PASSWORD="your_password" \
    SQL_DATABASE="edquizdb" \
    AZURE_STORAGE_CONNECTION_STRING="..." \
    SECRET_KEY="your_secret_key"
```

**4. Deploy code**
```bash
az webapp deployment source config-zip \
  --resource-group EduQuiz-RG \
  --name edquiz-app \
  --src-path ./app.zip
```

Or use GitHub Actions for continuous deployment.

---

## Future Enhancements

- [ ] Azure Active Directory B2C — enterprise SSO & social login
- [ ] Azure Notification Hubs — push notifications for new quizzes
- [ ] Quiz timer — countdown timer per question
- [ ] Mobile app — React Native client
- [ ] Advanced analytics dashboard — which questions students struggle with
- [ ] Webhook integrations — sync with LMS systems
- [ ] Async processing — background jobs for AI feedback generation
- [ ] Multi-language support — i18n for global users
- [ ] JWT token expiration and refresh tokens
- [ ] Database indices on `user_id`, `quiz_id`, `subject`
- [ ] Pagination for quiz and results listings

---

## Troubleshooting

**ODBC Driver Not Found**
```
Error: Data source name not found
```
Solution: ensure ODBC Driver 17 for SQL Server is installed.
```bash
pip install pyodbc
```

**Blob Storage 403 Error**
```
Error: AuthorizationPermissionMismatch when downloading files
```
Solution: ensure the Blob Storage container has public read access.
```bash
az storage container set-permission \
  --account-name edquizstorage \
  --name materials \
  --public-access blob
```

**Groq API Rate Limit**
```
Error: Rate limit exceeded
```
Solution: cache repeated feedback requests instead of calling the API every time.
```python
@cache.cached(timeout=3600)
def build_feedback(...):
    # AI feedback is cached for 1 hour
```

---

## License

This project is licensed under the MIT License — see the LICENSE file for details.

---

## Author

**G.G.D.L. Samaraweera**
Student ID: SEU/IS/20/ICT/045
South Eastern University of Sri Lanka
Cloud Application Development — Microsoft Azure

---

## Contributing

Contributions are welcome:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## Support

For issues or questions, open a GitHub Issue on the repository.
