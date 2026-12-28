"""Compiles one CV at a time. Treats every file as hostile.

This container has no internet, no secrets and no shared folders. Each compile
gets a new temporary folder that is deleted afterwards.

POST /compile   body: LaTeX (UTF-8)
  200 the PDF
  422 {"error": "...", "line": 12}   the LaTeX has a mistake
"""

import json
import os
import re
import resource
import shutil
import signal
import subprocess
import tempfile
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

MAX_SOURCE = 250_000
MAX_PDF = 2_000_000
MAX_FILE = 10_000_000
MAX_SECONDS = int(os.environ.get("MAX_SECONDS", "45"))
SHIM = Path(__file__).with_name("shim.tex")
ERROR_LINE = re.compile(r"^error: (?:cv\.tex:(\d+): )?(.+)$", re.MULTILINE)


class CompileError(Exception):
    def __init__(self, message, line=None):
        super().__init__(message)
        self.line = line


def limit_process():
    resource.setrlimit(resource.RLIMIT_CPU, (MAX_SECONDS, MAX_SECONDS))
    resource.setrlimit(resource.RLIMIT_FSIZE, (MAX_FILE, MAX_FILE))
    resource.setrlimit(resource.RLIMIT_CORE, (0, 0))


def explain(output):
    for number, message in ERROR_LINE.findall(output):
        if message.startswith("halted on"):
            continue
        message = re.sub(r"^! ?(LaTeX Error: )?", "", message).strip()
        missing = re.search(r"File [`']([^']+)' not found", message)
        if missing:
            message = f"{missing.group(1)} is not available here"
        if message.startswith("Font ") and "not loadable" in message:
            message = "A font used here is not available"
        return CompileError(message[:300], int(number) if number else None)
    return CompileError("The CV could not be compiled")


def compile_cv(source):
    folder = Path(tempfile.mkdtemp(prefix="cv-"))
    try:
        (folder / "cv.tex").write_bytes(source)
        shutil.copy(SHIM, folder / "shim.tex")
        (folder / "main.tex").write_text("\\input{shim.tex}\\input{cv.tex}\n")
        process = subprocess.Popen(
            ["tectonic", "-X", "compile", "--untrusted", "--only-cached", "main.tex"],
            cwd=folder,
            stdin=subprocess.DEVNULL,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            env={
                "PATH": "/usr/bin:/bin",
                "HOME": "/opt/home",  # Read-only.
                "TECTONIC_CACHE_DIR": os.environ["TECTONIC_CACHE_DIR"],
            },
            start_new_session=True,
            preexec_fn=limit_process,
        )
        try:
            output, _ = process.communicate(timeout=MAX_SECONDS)
        except subprocess.TimeoutExpired:
            os.killpg(process.pid, signal.SIGKILL)
            process.communicate()
            raise CompileError("Compiling took too long") from None
        if process.returncode < 0:
            raise CompileError("The CV used too much time, memory or space")
        pdf = folder / "main.pdf"
        if process.returncode != 0 or not pdf.is_file():
            raise explain(output.decode("utf-8", "replace"))
        if pdf.stat().st_size > MAX_PDF:
            raise CompileError("The PDF is too large")
        return pdf.read_bytes()
    finally:
        shutil.rmtree(folder, ignore_errors=True)


class Handler(BaseHTTPRequestHandler):
    timeout = 30

    def reply(self, status, body, kind="application/json"):
        if not isinstance(body, bytes):
            body = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == "/health":
            self.reply(200, {"status": "ok"})
        else:
            self.reply(404, {"error": "Not found"})

    def do_POST(self):
        if self.path != "/compile":
            return self.reply(404, {"error": "Not found"})
        length = int(self.headers.get("Content-Length") or 0)
        if not 0 < length <= MAX_SOURCE:
            return self.reply(413, {"error": "The CV is empty or too large"})
        try:
            self.reply(200, compile_cv(self.rfile.read(length)), "application/pdf")
        except CompileError as problem:
            self.reply(422, {"error": str(problem), "line": problem.line})

    def log_message(self, *_):
        pass  # Never log anything about people's CVs.


if __name__ == "__main__":
    # One request at a time, so two people's CVs are never on disk together.
    HTTPServer(("0.0.0.0", 8080), Handler).serve_forever()
