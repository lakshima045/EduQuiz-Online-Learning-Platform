"""
Standalone script to delete a material (DB row + Azure blob).
Usage:
    python delete_material.py                 # lists all materials
    python delete_material.py <material_id>   # deletes the given material
"""

import sys
import os
from dotenv import load_dotenv
from azure.storage.blob import BlobServiceClient
from database import get_connection

load_dotenv()

BLOB_CONNECTION_STRING = os.getenv("AZURE_STORAGE_CONNECTION_STRING")
BLOB_CONTAINER = os.getenv("AZURE_CONTAINER_NAME")


def list_materials():
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT id, title, subject, file_type, blob_url FROM materials ORDER BY uploaded_at DESC")
    rows = cursor.fetchall()
    cursor.close()
    conn.close()
    if not rows:
        print("No materials found.")
        return
    for r in rows:
        print(f"id={r[0]} | title={r[1]} | subject={r[2]} | type={r[3]} | blob={r[4]}")


def delete_material(material_id: str):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT title, file_type, blob_url FROM materials WHERE id = %s", (material_id,))
    row = cursor.fetchone()
    if not row:
        print(f"No material found with id={material_id}")
        cursor.close()
        conn.close()
        return

    title, file_type, blob_url = row
    blob_name = blob_url.split("/")[-1]

    # Delete blob from Azure Storage
    try:
        blob_service = BlobServiceClient.from_connection_string(BLOB_CONNECTION_STRING)
        blob_client = blob_service.get_blob_client(container=BLOB_CONTAINER, blob=blob_name)
        if blob_client.exists():
            blob_client.delete_blob()
            print(f"Deleted blob: {blob_name}")
        else:
            print(f"Blob not found (skipping): {blob_name}")
    except Exception as e:
        print(f"Warning: blob deletion failed: {e}")

    # Delete DB row
    cursor.execute("DELETE FROM materials WHERE id = %s", (material_id,))
    conn.commit()
    cursor.close()
    conn.close()
    print(f"Deleted material record: {title} (id={material_id})")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Available materials:\n")
        list_materials()
        print("\nRun: python delete_material.py <material_id>")
    else:
        delete_material(sys.argv[1])
