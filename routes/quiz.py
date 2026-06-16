from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from database import get_connection
from jose import jwt
from dotenv import load_dotenv
import os
import uuid

load_dotenv()
router = APIRouter()
SECRET_KEY = os.getenv("SECRET_KEY")

def get_current_user(token: str):
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=["HS256"])
        return payload
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid token")

class QuizCreate(BaseModel):
    question: str
    option_a: str
    option_b: str
    option_c: str
    option_d: str
    correct_option: str
    subject: str
    time_limit: int = 30  # seconds per question

class AnswerSubmit(BaseModel):
    quiz_id: str
    selected_option: str
    token: str

@router.get("/quiz")
def get_quizzes(token: str):
    user = get_current_user(token)
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute(
        "SELECT id, question, option_a, option_b, option_c, option_d, correct_option, subject, time_limit FROM quizzes ORDER BY subject, created_at DESC"
    )
    rows = cursor.fetchall()
    keys = ["id","question","option_a","option_b","option_c","option_d","correct_option","subject","time_limit"]
    quizzes = [dict(zip(keys, r)) for r in rows]
    if user["role"] == "student":
        cursor.execute("SELECT quiz_id FROM scores WHERE user_id = %s", (user["id"],))
        attempted = {r[0] for r in cursor.fetchall()}
        for q in quizzes:
            q["already_attempted"] = q["id"] in attempted
    cursor.close(); conn.close()
    return quizzes

@router.post("/quiz/create")
def create_quiz(req: QuizCreate, token: str):
    user = get_current_user(token)
    if user["role"] != "lecturer":
        raise HTTPException(status_code=403, detail="Only lecturers can create quizzes")
    if req.correct_option not in ["a","b","c","d"]:
        raise HTTPException(status_code=400, detail="Correct option must be a, b, c or d")
    conn = get_connection()
    cursor = conn.cursor()
    quiz_id = str(uuid.uuid4())
    time_limit = max(10, min(300, req.time_limit))
    cursor.execute(
        "INSERT INTO quizzes (id, question, option_a, option_b, option_c, option_d, correct_option, subject, time_limit, created_by) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)",
        (quiz_id, req.question, req.option_a, req.option_b, req.option_c, req.option_d, req.correct_option, req.subject, time_limit, user["id"])
    )
    conn.commit(); cursor.close(); conn.close()
    return {"message": "Quiz created", "quiz_id": quiz_id}

@router.post("/quiz/seed")
def seed_quizzes(token: str):
    """Seed sample questions for Python, DBMS, E-Commerce subjects."""
    user = get_current_user(token)
    if user["role"] != "lecturer":
        raise HTTPException(status_code=403, detail="Only lecturers can seed quizzes")
    samples = [
        # Python
        ("What is the correct way to create a function in Python?", "function myFunc():", "def myFunc():", "create myFunc():", "func myFunc():", "b", "Python", 30),
        ("Which data type is used to store a sequence of characters in Python?", "int", "float", "str", "bool", "c", "Python", 30),
        ("What does the len() function return in Python?", "The last element", "The sum of elements", "The number of items", "The data type", "c", "Python", 25),
        ("How do you start a comment in Python?", "//", "#", "/*", "--", "b", "Python", 20),
        ("Which keyword is used to create a class in Python?", "define", "object", "class", "struct", "c", "Python", 25),
        # DBMS
        ("What does SQL stand for?", "Structured Query Language", "Simple Query Logic", "Standard Query List", "Stored Query Layer", "a", "DBMS", 30),
        ("Which SQL command is used to retrieve data from a database?", "INSERT", "UPDATE", "SELECT", "DELETE", "c", "DBMS", 25),
        ("What is a PRIMARY KEY in a database?", "A key that can have duplicate values", "A key that uniquely identifies each record", "A foreign reference key", "A backup key", "b", "DBMS", 30),
        ("Which normal form eliminates partial dependencies?", "1NF", "2NF", "3NF", "BCNF", "b", "DBMS", 40),
        ("What is a JOIN in SQL used for?", "Delete records", "Combine rows from two or more tables", "Update values", "Create new tables", "b", "DBMS", 35),
        # E-Commerce
        ("What does B2C stand for in e-commerce?", "Business to Consumer", "Business to Company", "Buyer to Customer", "Brand to Client", "a", "E-Commerce", 30),
        ("Which protocol is most commonly used to secure online transactions?", "FTP", "HTTP", "HTTPS/SSL", "SMTP", "c", "E-Commerce", 30),
        ("What is a shopping cart in e-commerce?", "A physical cart in a store", "Software that tracks items for purchase", "A delivery vehicle", "A payment gateway", "b", "E-Commerce", 25),
        ("What is SEO in the context of e-commerce?", "Secure Encrypted Order", "Search Engine Optimisation", "Sales Enhancement Operation", "Software Engineering Output", "b", "E-Commerce", 35),
        ("Which of the following is an example of a digital payment method?", "Cash on delivery", "Bank wire only", "Digital wallet like PayPal", "Cheque payment", "c", "E-Commerce", 25),
    ]
    conn = get_connection()
    cursor = conn.cursor()
    added = 0
    for s in samples:
        # Skip if question already exists
        cursor.execute("SELECT id FROM quizzes WHERE question = %s", (s[0],))
        if cursor.fetchone():
            continue
        qid = str(uuid.uuid4())
        cursor.execute(
            "INSERT INTO quizzes (id, question, option_a, option_b, option_c, option_d, correct_option, subject, time_limit, created_by) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)",
            (qid, s[0], s[1], s[2], s[3], s[4], s[5], s[6], s[7], user["id"])
        )
        added += 1
    conn.commit(); cursor.close(); conn.close()
    return {"message": f"Seeded {added} sample questions", "added": added}

@router.delete("/quiz/delete/{quiz_id}")
def delete_quiz(quiz_id: str, token: str):
    user = get_current_user(token)
    if user["role"] != "lecturer":
        raise HTTPException(status_code=403, detail="Only lecturers can delete quizzes")
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM scores WHERE quiz_id = %s", (quiz_id,))
    cursor.execute("DELETE FROM feedback WHERE quiz_id = %s", (quiz_id,))
    cursor.execute("DELETE FROM quizzes WHERE id = %s AND created_by = %s", (quiz_id, user["id"]))
    conn.commit(); cursor.close(); conn.close()
    return {"message": "Deleted"}

@router.post("/quiz/submit")
def submit_answer(req: AnswerSubmit):
    user = get_current_user(req.token)
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT id FROM scores WHERE user_id = %s AND quiz_id = %s", (user["id"], req.quiz_id))
    if cursor.fetchone():
        cursor.close(); conn.close()
        raise HTTPException(status_code=400, detail="Already attempted this question.")
    cursor.execute("SELECT id, question, correct_option FROM quizzes WHERE id = %s", (req.quiz_id,))
    row = cursor.fetchone()
    if not row:
        cursor.close(); conn.close()
        raise HTTPException(status_code=404, detail="Quiz not found")
    is_correct = req.selected_option.lower() == row[2].lower()
    score_id = str(uuid.uuid4())
    cursor.execute(
        "INSERT INTO scores (id, user_id, quiz_id, selected_option, is_correct) VALUES (%s,%s,%s,%s,%s)",
        (score_id, user["id"], req.quiz_id, req.selected_option, 1 if is_correct else 0)
    )
    conn.commit(); cursor.close(); conn.close()
    return {"is_correct": is_correct, "correct_option": row[2], "question": row[1], "selected_option": req.selected_option}

@router.get("/leaderboard")
def get_leaderboard(token: str):
    get_current_user(token)
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT TOP 10 u.full_name, u.username,
               COUNT(s.id) as total_attempts,
               SUM(CAST(s.is_correct AS INT)) as correct_answers,
               ROUND(SUM(CAST(s.is_correct AS FLOAT))*100.0/COUNT(s.id),1) as score_pct
        FROM scores s JOIN users u ON s.user_id=u.id
        WHERE u.role='student' GROUP BY u.full_name,u.username ORDER BY correct_answers DESC
    """)
    rows = cursor.fetchall()
    cursor.close(); conn.close()
    return [dict(zip(["full_name","username","total_attempts","correct_answers","score_percent"], r)) for r in rows]

@router.get("/stats/student")
def student_stats(token: str):
    user = get_current_user(token)
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT COUNT(*) FROM quizzes")
    total = cursor.fetchone()[0]
    cursor.execute("SELECT COUNT(s.id), SUM(CAST(s.is_correct AS INT)) FROM scores s WHERE s.user_id=%s", (user["id"],))
    row = cursor.fetchone()
    attempted = row[0] or 0; correct = row[1] or 0
    # Per subject breakdown
    cursor.execute("""
        SELECT q.subject, COUNT(s.id), SUM(CAST(s.is_correct AS INT))
        FROM scores s JOIN quizzes q ON s.quiz_id=q.id
        WHERE s.user_id=%s GROUP BY q.subject
    """, (user["id"],))
    subj_rows = cursor.fetchall()
    subjects = []
    for sr in subj_rows:
        att = sr[1] or 0; cor = sr[2] or 0
        subjects.append({"subject": sr[0], "attempted": att, "correct": cor, "score_percent": round(cor/att*100,1) if att>0 else 0})
    cursor.close(); conn.close()
    score_pct = round(correct/attempted*100,1) if attempted>0 else 0.0
    return {"total_quizzes": total, "attempted": attempted, "correct": correct, "score_percent": score_pct, "subject_breakdown": subjects}

@router.get("/stats/lecturer")
def lecturer_stats(token: str):
    user = get_current_user(token)
    if user["role"] != "lecturer":
        raise HTTPException(status_code=403, detail="Access denied")
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT COUNT(*) FROM quizzes WHERE created_by=%s", (user["id"],))
    total_quizzes = cursor.fetchone()[0]
    cursor.execute("SELECT COUNT(*) FROM users WHERE role='student'")
    total_students = cursor.fetchone()[0]
    cursor.execute("""
        SELECT COUNT(s.id), SUM(CAST(s.is_correct AS INT))
        FROM scores s JOIN users u ON s.user_id=u.id WHERE u.role='student'
    """)
    row = cursor.fetchone(); total_att = row[0] or 0; total_cor = row[1] or 0
    class_score = round(total_cor/total_att*100,1) if total_att>0 else 0.0
    cursor.execute("""
        SELECT u.full_name, u.username, COUNT(s.id), SUM(CAST(s.is_correct AS INT))
        FROM users u LEFT JOIN scores s ON s.user_id=u.id
        WHERE u.role='student' GROUP BY u.full_name,u.username ORDER BY SUM(CAST(s.is_correct AS INT)) DESC
    """)
    rows = cursor.fetchall()
    students = []
    for r in rows:
        att = r[2] or 0; cor = r[3] or 0
        students.append({"full_name": r[0], "username": r[1], "attempts": att, "correct": cor,
                         "score_percent": round(cor/att*100,1) if att>0 else 0.0})
    # Subject stats
    cursor.execute("""
        SELECT q.subject, COUNT(s.id), SUM(CAST(s.is_correct AS INT))
        FROM scores s JOIN quizzes q ON s.quiz_id=q.id
        JOIN users u ON s.user_id=u.id WHERE u.role='student'
        GROUP BY q.subject ORDER BY q.subject
    """)
    subj_rows = cursor.fetchall()
    subject_stats = []
    for sr in subj_rows:
        att = sr[1] or 0; cor = sr[2] or 0
        subject_stats.append({"subject": sr[0], "attempts": att, "correct": cor,
                               "score_percent": round(cor/att*100,1) if att>0 else 0.0})
    cursor.close(); conn.close()
    return {"total_quizzes": total_quizzes, "total_students": total_students,
            "total_attempts": total_att, "class_score_percent": class_score,
            "students": students, "subject_stats": subject_stats}
