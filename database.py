import pymssql
from dotenv import load_dotenv
import os

load_dotenv()

def get_connection():
    return pymssql.connect(
        server=os.getenv("SQL_SERVER"),
        user=os.getenv("SQL_USER"),
        password=os.getenv("SQL_PASSWORD"),
        database=os.getenv("SQL_DATABASE"),
        as_dict=False
    )
