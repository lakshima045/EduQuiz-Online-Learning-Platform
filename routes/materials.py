from fastapi import APIRouter, HTTPException, UploadFile, File, Form
from fastapi.responses import StreamingResponse
from azure.storage.blob import BlobServiceClient
from database import get_connection
from dotenv import load_dotenv
from jose import jwt
import os
import uuid
import io

load_dotenv()

router = APIRouter()
BLOB_CONNECTION_STRING = os.getenv("AZURE_STORAGE_CONNECTION_STRING")
BLOB_CONTAINER = os.getenv("AZURE_CONTAINER_NAME")
SECRET_KEY = os.getenv("SECRET_KEY")


def get_current_user(token: str):
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=["HS256"])
        return payload
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid token")


@router.get("/materials")
def get_materials(token: str):
    get_current_user(token)
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute(
        "SELECT id, title, subject, file_type, blob_url, uploaded_at FROM materials ORDER BY uploaded_at DESC"
    )
    rows = cursor.fetchall()
    cursor.close()
    conn.close()
    keys = ["id", "title", "subject", "file_type", "blob_url", "uploaded_at"]
    return [dict(zip(keys, row)) for row in rows]


@router.post("/materials/upload")
def upload_material(
    token: str = Form(...),
    title: str = Form(...),
    subject: str = Form(...),
    file: UploadFile = File(...)
):
    user = get_current_user(token)
    if user["role"] != "lecturer":
        raise HTTPException(status_code=403, detail="Only lecturers can upload materials")
    ext = file.filename.split(".")[-1].lower()
    if ext not in ["pdf", "pptx", "docx"]:
        raise HTTPException(status_code=400, detail="Only PDF, PPTX and DOCX files allowed")
    blob_name = f"{uuid.uuid4()}.{ext}"
    blob_service = BlobServiceClient.from_connection_string(BLOB_CONNECTION_STRING)
    blob_client = blob_service.get_blob_client(container=BLOB_CONTAINER, blob=blob_name)
    blob_client.upload_blob(file.file.read())
    blob_url = f"https://{blob_service.account_name}.blob.core.windows.net/{BLOB_CONTAINER}/{blob_name}"
    conn = get_connection()
    cursor = conn.cursor()
    material_id = str(uuid.uuid4())
    cursor.execute(
        "INSERT INTO materials (id, title, subject, file_type, blob_url, uploaded_by) VALUES (%s, %s, %s, %s, %s, %s)",
        (material_id, title, subject, ext, blob_url, user["id"])
    )
    conn.commit()
    cursor.close()
    conn.close()
    return {"message": "File uploaded successfully", "blob_url": blob_url}


@router.get("/materials/download/{material_id}")
def download_material(material_id: str, token: str):
    get_current_user(token)
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute(
        "SELECT title, file_type, blob_url FROM materials WHERE id = %s",
        (material_id,)
    )
    row = cursor.fetchone()
    cursor.close()
    conn.close()
    if not row:
        raise HTTPException(status_code=404, detail="File not found")
    title, file_type, blob_url = row[0], row[1], row[2]
    blob_name = blob_url.split("/")[-1]
    blob_service = BlobServiceClient.from_connection_string(BLOB_CONNECTION_STRING)
    blob_client = blob_service.get_blob_client(container=BLOB_CONTAINER, blob=blob_name)
    blob_data = blob_client.download_blob().readall()
    return StreamingResponse(
        io.BytesIO(blob_data),
        media_type="application/octet-stream",
        headers={"Content-Disposition": f"attachment; filename={title}.{file_type}"}
    )


@router.delete("/materials/delete/{material_id}")
def delete_material(material_id: str, token: str):
    user = get_current_user(token)
    if user["role"] != "lecturer":
        raise HTTPException(status_code=403, detail="Only lecturers can delete materials")
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute(
        "SELECT title, file_type, blob_url FROM materials WHERE id = %s",
        (material_id,)
    )
    row = cursor.fetchone()
    if not row:
        cursor.close()
        conn.close()
        raise HTTPException(status_code=404, detail="File not found")
    blob_url = row[2]
    blob_name = blob_url.split("/")[-1]
    try:
        blob_service = BlobServiceClient.from_connection_string(BLOB_CONNECTION_STRING)
        blob_client = blob_service.get_blob_client(container=BLOB_CONTAINER, blob=blob_name)
        blob_client.delete_blob()
    except Exception as e:
        print(f"Warning: could not delete blob {blob_name}: {e}")
    cursor.execute("DELETE FROM materials WHERE id = %s", (material_id,))
    conn.commit()
    cursor.close()
    conn.close()
    return {"message": "File deleted successfully"}
