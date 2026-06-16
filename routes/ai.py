from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from database import get_connection
from jose import jwt
from dotenv import load_dotenv
import os, uuid, httpx
from groq import Groq

load_dotenv()
router = APIRouter()
SECRET_KEY = os.getenv("SECRET_KEY")
AZURE_LANGUAGE_KEY = os.getenv("AZURE_LANGUAGE_KEY")
AZURE_LANGUAGE_ENDPOINT = os.getenv("AZURE_LANGUAGE_ENDPOINT")
GROQ_API_KEY = os.getenv("GROQ_API_KEY")

groq_client = Groq(api_key=GROQ_API_KEY)

# ─────────────────────────────────────────
# AUTH
# ─────────────────────────────────────────
def get_current_user(token: str):
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=["HS256"])
        return payload
    except:
        raise HTTPException(status_code=401, detail="Invalid token")

# ─────────────────────────────────────────
# AZURE KEY PHRASE EXTRACTION (for topic)
# ─────────────────────────────────────────
def get_key_phrases(text: str):
    try:
        url = AZURE_LANGUAGE_ENDPOINT.rstrip('/') + "/language/:analyze-text?api-version=2023-04-01"
        resp = httpx.post(
            url,
            headers={"Ocp-Apim-Subscription-Key": AZURE_LANGUAGE_KEY, "Content-Type": "application/json"},
            json={
                "kind": "KeyPhraseExtraction",
                "parameters": {"modelVersion": "latest"},
                "analysisInput": {"documents": [{"id": "1", "language": "en", "text": text}]}
            },
            timeout=10
        )
        resp.raise_for_status()
        return resp.json()["results"]["documents"][0].get("keyPhrases", [])[:3]
    except:
        return []

# ─────────────────────────────────────────
# REAL AI FEEDBACK via GROQ (LLaMA 3)
# ─────────────────────────────────────────
def build_feedback(question, correct_text, selected_text, is_correct, subject):
    # Get topic keywords from Azure
    phrases = get_key_phrases(f"{question} {correct_text}")
    topic = ", ".join(phrases) if phrases else subject or "this topic"

    # Build prompt based on correct or wrong answer
    if is_correct:
        prompt = f"""A student answered a quiz question correctly.

Question: {question}
Correct Answer: {correct_text}
Topic: {topic}

Write 2-3 sentences of educational feedback:
- Explain WHY this answer is correct
- Mention what concept it tests
- Encourage the student to keep learning
Keep it simple and clear for a student."""

    else:
        prompt = f"""A student answered a quiz question incorrectly.

Question: {question}
Student's Wrong Answer: {selected_text}
Correct Answer: {correct_text}
Topic: {topic}

Write 2-3 sentences of educational feedback:
- Explain WHY the student's answer is wrong
- Explain WHY the correct answer is right
- Give a simple tip to remember it
Keep it constructive and clear for a student."""

    # Call Groq API for real AI response
    try:
        response = groq_client.chat.completions.create(
            model="llama3-8b-8192",
            messages=[{"role": "user", "content": prompt}],
            max_tokens=200,
            temperature=0.7
        )
        return response.choices[0].message.content.strip()

    except Exception as e:
        # Fallback to simple template if Groq fails
        if is_correct:
            return (f"Your answer '{correct_text}' is correct. "
                    f"This question tests your understanding of {topic}. "
                    f"Keep revising this concept to maintain your knowledge.")
        else:
            return (f"Your answer '{selected_text}' is incorrect. "
                    f"The correct answer is '{correct_text}'. "
                    f"This question is about {topic}. "
                    f"Review this area carefully to improve your understanding.")

# ─────────────────────────────────────────
# LECTURER GUIDANCE (rule-based, unchanged)
# ─────────────────────────────────────────
def build_lecturer_guidance(subject, student_name, correct_answers, total_attempts, weak_topics):
    score = round(correct_answers / total_attempts * 100, 1) if total_attempts > 0 else 0
    if score >= 80:
        level = "performing well"
        action = "Continue with advanced topics and encourage independent study."
    elif score >= 60:
        level = "progressing steadily"
        action = "Provide additional practice exercises and targeted revision materials."
    elif score >= 40:
        level = "struggling with the material"
        action = "Schedule a one-on-one session and provide simplified revision notes."
    else:
        level = "at significant risk of failing"
        action = "Immediate intervention recommended. Assign foundational reading and follow up weekly."
    topics_text = ", ".join(weak_topics) if weak_topics else subject
    return (f"{student_name} is {level} in {subject} with a score of {score}% "
            f"({correct_answers}/{total_attempts} correct). "
            f"Weak areas include: {topics_text}. "
            f"Recommended action: {action}")

# ─────────────────────────────────────────
# REQUEST MODEL
# ─────────────────────────────────────────
class FeedbackRequest(BaseModel):
    token: str
    quiz_id: str
    question: str
    correct_option: str
    selected_option: str
    option_a: str
    option_b: str
    option_c: str
    option_d: str
    subject: str = ""

# ─────────────────────────────────────────
# ENDPOINTS
# ─────────────────────────────────────────
@router.post("/ai/feedback")
def get_feedback(req: FeedbackRequest):
    user = get_current_user(req.token)
    options = {"a": req.option_a, "b": req.option_b, "c": req.option_c, "d": req.option_d}
    correct_text = options[req.correct_option.lower()]
    selected_text = options[req.selected_option.lower()]
    is_correct = req.correct_option.lower() == req.selected_option.lower()

    # Real AI feedback from Groq
    ai_response = build_feedback(req.question, correct_text, selected_text, is_correct, req.subject)

    conn = get_connection()
    cursor = conn.cursor()
    fid = str(uuid.uuid4())
    cursor.execute(
        "INSERT INTO feedback (id, user_id, quiz_id, ai_response, is_correct, key_phrases) VALUES (%s,%s,%s,%s,%s,%s)",
        (fid, user["id"], req.quiz_id, ai_response, 1 if is_correct else 0, "")
    )
    conn.commit()
    cursor.close()
    conn.close()

    return {
        "is_correct": is_correct,
        "correct_answer": correct_text,
        "selected_answer": selected_text,
        "ai_feedback": ai_response
    }


@router.get("/ai/feedback/history")
def feedback_history(token: str):
    user = get_current_user(token)
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT f.ai_response, f.is_correct, f.generated_at, q.question,
               s2.selected_option, q.correct_option, q.option_a, q.option_b, q.option_c, q.option_d, q.subject
        FROM feedback f
        JOIN quizzes q ON f.quiz_id=q.id
        LEFT JOIN scores s2 ON s2.user_id=f.user_id AND s2.quiz_id=f.quiz_id
        WHERE f.user_id=%s ORDER BY f.generated_at DESC
    """, (user["id"],))
    rows = cursor.fetchall()
    cursor.close()
    conn.close()
    keys = ["ai_response", "is_correct", "generated_at", "question", "selected_option",
            "correct_option", "option_a", "option_b", "option_c", "option_d", "subject"]
    return [dict(zip(keys, r)) for r in rows]


@router.get("/ai/feedback/history/all")
def all_feedback(token: str):
    user = get_current_user(token)
    if user["role"] != "lecturer":
        raise HTTPException(status_code=403, detail="Access denied")

    conn = get_connection()
    cursor = conn.cursor()

    cursor.execute("""
        SELECT u.id, u.full_name, u.username, q.subject,
               COUNT(s.id) as attempts,
               SUM(CAST(s.is_correct AS INT)) as correct
        FROM users u
        JOIN scores s ON s.user_id = u.id
        JOIN quizzes q ON s.quiz_id = q.id
        WHERE u.role = 'student'
        GROUP BY u.id, u.full_name, u.username, q.subject
        ORDER BY u.full_name, q.subject
    """)
    rows = cursor.fetchall()

    students = {}
    for r in rows:
        uid = r[0]
        if uid not in students:
            students[uid] = {"full_name": r[1], "username": r[2], "subjects": []}
        att = r[4] or 0
        cor = r[5] or 0
        score = round((cor / att * 100), 1) if att > 0 else 0.0
        students[uid]["subjects"].append({
            "subject": r[3],
            "attempts": att,
            "correct": cor,
            "score_percent": score
        })

    cursor.execute("""
        SELECT f.ai_response, f.is_correct, f.generated_at, q.question,
               u.full_name, u.username, s2.selected_option, q.correct_option,
               q.option_a, q.option_b, q.option_c, q.option_d, q.subject
        FROM feedback f
        JOIN quizzes q ON f.quiz_id = q.id
        JOIN users u ON f.user_id = u.id
        LEFT JOIN scores s2 ON s2.user_id = f.user_id AND s2.quiz_id = f.quiz_id
        ORDER BY u.full_name, f.generated_at DESC
    """)
    fb_rows = cursor.fetchall()

    cursor.close()
    conn.close()

    student_list = list(students.values())
    feedbacks = [dict(zip([
        "ai_response", "is_correct", "generated_at", "question", "full_name", "username",
        "selected_option", "correct_option", "option_a", "option_b", "option_c", "option_d", "subject"
    ], r)) for r in fb_rows]

    return {"student_summaries": student_list, "feedbacks": feedbacks}


@router.delete("/quiz/delete/{quiz_id}")
def delete_quiz(quiz_id: str, token: str):
    user = get_current_user(token)
    if user["role"] != "lecturer":
        raise HTTPException(status_code=403, detail="Access denied")

    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM feedback WHERE quiz_id = %s", (quiz_id,))
    cursor.execute("DELETE FROM scores WHERE quiz_id = %s", (quiz_id,))
    cursor.execute("DELETE FROM quizzes WHERE id = %s", (quiz_id,))
    conn.commit()
    cursor.close()
    conn.close()

    return {"message": "Quiz deleted successfully"}