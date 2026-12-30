"""Launch a disposable H2 instance, exercise the API, then stop it."""
import json
import os
from pathlib import Path
import secrets
import socket
import subprocess
import tempfile
import time
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

jar = Path(__file__).resolve().parents[1] / "target" / "cricvision-1.0.jar"
if not jar.exists():
    raise SystemExit("Run mvn clean package first.")
with socket.socket() as sock:
    sock.bind(("127.0.0.1", 0))
    port = sock.getsockname()[1]
base = f"http://127.0.0.1:{port}/api/"
token = ""
password = secrets.token_urlsafe(24)


def request(path, body=None, expected=200):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    payload = json.dumps(body).encode() if body is not None else None
    try:
        with urlopen(Request(base + path, payload, headers), timeout=4) as reply:
            assert reply.status == expected
            return json.loads(reply.read() or "null")
    except HTTPError as error:
        if error.code != expected:
            raise


with tempfile.TemporaryDirectory() as folder:
    env = {k: v for k, v in os.environ.items() if not k.upper().startswith(("SPRING_", "DB_", "SERVER_"))}
    env.update(SCORER_PASSWORD=password, BIND_ADDRESS="127.0.0.1", SERVER_PORT=str(port))
    args = ["java", "-jar", str(jar), "--spring.datasource.url=jdbc:h2:mem:smoke;MODE=MySQL",
            "--spring.datasource.username=sa", "--spring.datasource.password="]
    process = subprocess.Popen(args, cwd=folder, env=env)
    try:
        for _ in range(120):
            if process.poll() is not None:
                raise SystemExit("Server exited during startup")
            try:
                if request("games"):
                    break
            except URLError:
                pass
            time.sleep(0.5)
        else:
            raise SystemExit("Server did not become ready")
        chase = dict(batting="Harbour", bowling="Valley", target=15, overs=2)
        request("games", chase, 401)
        token = request("login", {"password": password})["token"]
        request("games", chase)
        path = "games/" + str(request("games")[0]["id"])
        xi = dict(revision=0, batXI=[f"Bat {n}" for n in range(11)],
                  bowlXI=[f"Bowl {n}" for n in range(11)])
        request(path + "/lineups", dict(xi, batXI=["Duplicate"] * 11), 400)
        request(path + "/lineups", xi)
        request(path + "/lineups", xi, 409)
        request(path, dict(event="4", revision=1), 400)
        request(path, dict(event="4", revision=1, bowler=0))
        request(path, dict(event="6", revision=1, bowler=0), 409)
        game = request("games")[0]
        assert game["events"] == "4" and game["assignments"] == "A"
        request(path, dict(event="undo", revision=2))
        game = request("games")[0]
        assert game["events"] == game["assignments"] == ""
        print("PASS: authentication, lineups, validation, stale edits, scoring and undo")
    finally:
        process.terminate()
        try:
            process.wait(timeout=10)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait()
