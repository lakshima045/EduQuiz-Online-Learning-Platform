from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from database import get_connection
from passlib.context import CryptContext
from jose import jwt
from dotenv import load_dotenv
import os
import uuid

load_dotenv()

router = APIRouter()
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
SECRET_KEY = os.getenv("SECRET_KEY")


class RegisterRequest(BaseModel):
    username: str
    password: str
    full_name: str


class LoginRequest(BaseModel):
    username: str
    password: str


@router.post("/register")
def register(req: RegisterRequest):
    conn = get_connection()
    cursor = conn.cursor()
    hashed = pwd_context.hash(req.password)
    user_id = str(uuid.uuid4())
    try:
        cursor.execute(
            "INSERT INTO users (id, username, password_hash, role, full_name) VALUES (%s, %s, %s, 'student', %s)",
            (user_id, req.username, hashed, req.full_name)
        )
        conn.commit()
    except Exception:
        raise HTTPException(status_code=400, detail="Username already exists")
    finally:
        cursor.close()
        conn.close()
    return {"message": "Account created successfully"}


@router.post("/login")
def login(req: LoginRequest):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute(
        "SELECT id, username, password_hash, role, full_name FROM users WHERE username = %s",
        (req.username,)
    )
    row = cursor.fetchone()
    cursor.close()
    conn.close()
    if not row:
        raise HTTPException(status_code=401, detail="Invalid username or password")
    user = {"id": row[0], "username": row[1], "password_hash": row[2], "role": row[3], "full_name": row[4]}
    if not pwd_context.verify(req.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid username or password")
    if user["role"] == "lecturer":
        raise HTTPException(status_code=403, detail="Lecturers must use the Lecturer portal")
    token = jwt.encode(
        {"id": user["id"], "username": user["username"], "role": user["role"], "full_name": user["full_name"]},
        SECRET_KEY,
        algorithm="HS256"
    )
    return {"token": token, "role": user["role"], "full_name": user["full_name"]}


@router.post("/lecturer/login")
def lecturer_login(req: LoginRequest):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute(
        "SELECT id, username, password_hash, role, full_name FROM users WHERE username = %s",
        (req.username,)
    )
    row = cursor.fetchone()
    cursor.close()
    conn.close()
    if not row:
        raise HTTPException(status_code=401, detail="Invalid username or password")
    user = {"id": row[0], "username": row[1], "password_hash": row[2], "role": row[3], "full_name": row[4]}
    if not pwd_context.verify(req.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid username or password")
    if user["role"] != "lecturer":
        raise HTTPException(status_code=403, detail="Access denied")
    token = jwt.encode(
        {"id": user["id"], "username": user["username"], "role": user["role"], "full_name": user["full_name"]},
        SECRET_KEY,
        algorithm="HS256"
    )
    return {"token": token, "role": user["role"], "full_name": user["full_name"]}
