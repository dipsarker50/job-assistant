"""Makes PDFs from LaTeX and reads the text of uploaded CVs. Treats every file as hostile.

This container has no internet, no secrets and no shared folders. Each request
gets a new temporary folder that is deleted afterwards.

POST /compile   {"source": "LaTeX", "pictures": [{"name": "photo.jpg", "data": "base64"}]}
  200 the PDF
  422 {"error": "...", "line": 12}   the LaTeX has a mistake

POST /read?type=pdf (or docx)   body: the file
  200 {"text": "..."}   empty when the file has no readable text, such as a scan
  422 {"error": "..."}
"""

import base64
import json
import os
import re
import resource
import shutil
import signal
import subprocess
import tempfile
import zipfile
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from xml.etree import ElementTree

MAX_SOURCE = 250_000
MAX_PICTURES = 5
MAX_PICTURE = 1_000_000
MAX_PIXELS = 25_000_000
MAX_REQUEST = 8_000_000
MAX_PDF = 5_000_000
MAX_UPLOAD = 5_000_000
MAX_XML = 10_000_000
MAX_TEXT = 60_000
MAX_PAGES = 10
READ_SECONDS = 10
MAX_FILE = 10_000_000
MAX_SECONDS = int(os.environ.get("MAX_SECONDS", "45"))
SHIM = Path(__file__).with_name("shim.tex")
ERROR_LINE = re.compile(r"^error: (?:cv\.tex:(\d+): )?(.+)$", re.MULTILINE)

PICTURE_NAME = re.compile(r"[A-Za-z0-9_][A-Za-z0-9_ .-]{0,99}\.(?:png|jpe?g)", re.IGNORECASE)
FOLDER = re.compile(r"[A-Za-z0-9_ -]{1,50}(?:/[A-Za-z0-9_ -]{1,50}){0,3}")
USED_PICTURE = re.compile(r"\\(?:includegraphics|photo)\*?\s*(?:\[[^\]]*\]\s*){0,2}\{([^{}]+)\}")
PICTURE_FOLDERS = re.compile(r"\\graphicspath\s*\{((?:\s*\{[^{}]*\})+)\s*\}")
WORD = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
FALLBACK = "{http://schemas.openxmlformats.org/markup-compatibility/2006}Fallback"


class CompileError(Exception):
    def __init__(self, message, line=None):
        super().__init__(message)
        self.line = line


def limit_process():
    resource.setrlimit(resource.RLIMIT_CPU, (MAX_SECONDS, MAX_SECONDS))
    resource.setrlimit(resource.RLIMIT_FSIZE, (MAX_FILE, MAX_FILE))
    resource.setrlimit(resource.RLIMIT_CORE, (0, 0))


def run(command, folder, seconds):
    """Returns the exit code and everything the program printed."""
    process = subprocess.Popen(
        command,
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
        output, _ = process.communicate(timeout=seconds)
    except subprocess.TimeoutExpired:
        os.killpg(process.pid, signal.SIGKILL)
        process.communicate()
        raise CompileError("This took too long") from None
    return process.returncode, output.decode("utf-8", "replace")


def picture_folders(source):
    """The folders the LaTeX expects pictures in, such as images/ in images/photo.jpg."""
    listed = [path for group in PICTURE_FOLDERS.findall(source) for path in re.findall(r"\{([^{}]*)\}", group)]
    used = [path.strip().rpartition("/")[0] for path in USED_PICTURE.findall(source)]
    folders = {path.strip().removeprefix("./").strip("/") for path in listed + used}
    nested = {f"{a}/{b}" for a in folders for b in folders if a and b}
    return [path for path in sorted(folders) + sorted(nested) if FOLDER.fullmatch(path)][:20]


def check_picture(name, data):
    if not PICTURE_NAME.fullmatch(name):
        raise CompileError("A picture has a name that cannot be used")
    if len(data) > MAX_PICTURE:
        raise CompileError(f"The picture {name} is too large")
    if name.lower().endswith(".png"):
        good = data.startswith(b"\x89PNG\r\n\x1a\n") and data[12:16] == b"IHDR"
        good = good and int.from_bytes(data[16:20], "big") * int.from_bytes(data[20:24], "big") <= MAX_PIXELS
    else:
        good = data.startswith(b"\xff\xd8\xff")
    if not good:
        raise CompileError(f"The picture {name} is damaged or is not a real picture of this type")


def explain(output):
    for number, message in ERROR_LINE.findall(output):
        if message.startswith("halted on"):
            continue
        message = re.sub(r"^! ?(LaTeX Error: )?", "", message).strip()
        missing = re.search(r"(?:File|picture or PDF file) [`']([^']+)'(?: not found|$)", message)
        if missing:
            name = missing.group(1).strip('"')  # Quoted when it contains spaces.
            is_picture = PICTURE_NAME.fullmatch(name.rpartition("/")[2]) or "." not in name
            message = f"The photo {name} is missing. Upload it in this CV" if is_picture else f"{name} is not available here"
        if "reading PNG" in message or "reading JPEG" in message:
            message = "A picture is damaged. Choose it again"
        if message.startswith("Font ") and "not loadable" in message:
            message = "A font used here is not available"
        return CompileError(message[:300], int(number) if number else None)
    return CompileError("The CV could not be compiled")


def compile_cv(source, pictures):
    for name, data in pictures.items():
        check_picture(name, data)
    folder = Path(tempfile.mkdtemp(prefix="cv-"))
    try:
        for place in ["", *(picture_folders(source) if pictures else [])]:
            (folder / place).mkdir(parents=True, exist_ok=True)
            for name, data in pictures.items():
                (folder / place / name).write_bytes(data)
        (folder / "cv.tex").write_text(source, encoding="utf-8")
        shutil.copy(SHIM, folder / "shim.tex")
        (folder / "main.tex").write_text("\\input{shim.tex}\\input{cv.tex}\n")
        code, output = run(["tectonic", "-X", "compile", "--untrusted", "--only-cached", "main.tex"], folder, MAX_SECONDS)
        if code < 0:
            raise CompileError("The CV used too much time, memory or space")
        pdf = folder / "main.pdf"
        if code != 0 or not pdf.is_file():
            raise explain(output)
        if pdf.stat().st_size > MAX_PDF:
            raise CompileError("The PDF is too large")
        return pdf.read_bytes()
    finally:
        shutil.rmtree(folder, ignore_errors=True)


def read_pdf(data):
    folder = Path(tempfile.mkdtemp(prefix="read-"))
    try:
        (folder / "cv.pdf").write_bytes(data)
        code, output = run(["pdftotext", "-enc", "UTF-8", "-l", str(MAX_PAGES), "cv.pdf", "cv.txt"], folder, READ_SECONDS)
        if "Incorrect password" in output:
            raise CompileError("This PDF is protected with a password. Remove the password and try again")
        text = folder / "cv.txt"
        if code != 0 or not text.is_file():
            raise CompileError("This PDF is damaged and cannot be read")
        with text.open(encoding="utf-8", errors="replace") as file:
            return file.read(MAX_TEXT).replace("\f", "\n")
    finally:
        shutil.rmtree(folder, ignore_errors=True)


def words(node):
    """The text below a node, once. Word saves text boxes twice: the second copy is for old programs."""
    if node.tag == FALLBACK:
        return ""
    if node.tag == WORD + "t":
        return node.text or ""
    if node.tag in (WORD + "tab", WORD + "br", WORD + "cr"):
        return "\t" if node.tag == WORD + "tab" else "\n"
    inside = "".join(words(child) for child in node)
    return inside + "\n" if node.tag == WORD + "p" else inside


def read_docx(data):
    folder = Path(tempfile.mkdtemp(prefix="read-"))
    try:
        (folder / "cv.docx").write_bytes(data)
        with zipfile.ZipFile(folder / "cv.docx") as archive:
            names = set(archive.namelist())
            headers = sorted(name for name in names if re.fullmatch(r"word/header\d{1,2}\.xml", name))
            text, left = "", MAX_XML
            for name in [*headers[:5], "word/document.xml"]:
                with archive.open(name) as file:
                    xml = file.read(left + 1)  # Never trusts the size that the file claims.
                left -= len(xml)
                if left < 0:
                    raise CompileError("This Word file is too large to read")
                # Real Word files never have these. They are used to attack programs that read XML.
                if b"<!DOCTYPE" in xml or b"<!ENTITY" in xml or b"\0" in xml:
                    raise CompileError("This Word file cannot be read")
                text += words(ElementTree.fromstring(xml)) + "\n"
            return text[:MAX_TEXT]
    except (zipfile.BadZipFile, KeyError, ElementTree.ParseError, NotImplementedError, RuntimeError, OSError, EOFError, ValueError):
        # RuntimeError: a password, or far too many levels inside each other.
        raise CompileError("This Word file is damaged or protected with a password") from None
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
        path, _, query = self.path.partition("?")
        readers = {"type=pdf": read_pdf, "type=docx": read_docx}
        if path != "/compile" and not (path == "/read" and query in readers):
            return self.reply(404, {"error": "Not found"})
        length = int(self.headers.get("Content-Length") or 0)
        if not 0 < length <= (MAX_REQUEST if path == "/compile" else MAX_UPLOAD):
            return self.reply(413, {"error": "The file is empty or too large"})
        body = self.rfile.read(length)
        try:
            if path == "/read":
                return self.reply(200, {"text": readers[query](body)})
            try:
                request = json.loads(body)
                source = str(request["source"])
                pictures = {str(p["name"]): base64.b64decode(p["data"], validate=True) for p in request.get("pictures", [])}
            except (ValueError, KeyError, TypeError, AttributeError):
                return self.reply(400, {"error": "Not a valid request"})
            if not source or len(source.encode("utf-8", "replace")) > MAX_SOURCE or len(pictures) > MAX_PICTURES:
                return self.reply(413, {"error": "The CV is empty or too large"})
            self.reply(200, compile_cv(source, pictures), "application/pdf")
        except CompileError as problem:
            self.reply(422, {"error": str(problem), "line": problem.line})

    def log_message(self, *_):
        pass  # Never log anything about people's CVs.


if __name__ == "__main__":
    # One request at a time, so two people's CVs are never on disk together.
    HTTPServer(("0.0.0.0", 8080), Handler).serve_forever()
