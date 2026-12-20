import os
from pathlib import Path
from flask import Flask, send_from_directory

ROOT = Path(__file__).resolve().parent
app = Flask(__name__)

@app.get("/")
def index():
    return app.send_static_file("index.html")

@app.get("/three/<path:filename>")
def three(filename):
    return send_from_directory(ROOT / "node_modules" / "three", filename, mimetype="text/javascript")

@app.get("/icon.png")
def icon():
    return app.send_static_file("Inquisitor.png")

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=int(os.environ.get("PORT", "5000")), debug=False, use_reloader=False)
