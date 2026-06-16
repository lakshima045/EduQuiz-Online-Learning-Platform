from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from routes import auth, materials, quiz, ai

app = FastAPI()

app.include_router(auth.router)
app.include_router(materials.router)
app.include_router(quiz.router)
app.include_router(ai.router)

app.mount("/static", StaticFiles(directory="static"), name="static")

@app.get("/")
def root():
    return FileResponse("static/index.html")
