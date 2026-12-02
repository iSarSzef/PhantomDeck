import argparse
import json
import os
import tempfile
import threading
from datetime import datetime, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit


BASE_DIR = Path(__file__).resolve().parent
LEADERBOARD_PATH = BASE_DIR / "leadboard.json"
HTML_PATH = "/phantomDeck.html"
DIFFICULTIES = {"Pajac", "Krupier", "PROkerzysta", "Magik"}
MAX_BODY_SIZE = 16 * 1024
MAX_FLOOR = 15
DATA_LOCK = threading.Lock()


def read_leaderboard():
    if not LEADERBOARD_PATH.exists():
        return {"players": []}

    data = json.loads(LEADERBOARD_PATH.read_text(encoding="utf-8-sig"))
    if not isinstance(data, dict) or not isinstance(data.get("players"), list):
        raise ValueError("Nieprawidłowy format leadboard.json.")

    players = []
    for player in data["players"]:
        if not isinstance(player, dict) or not isinstance(player.get("name"), str):
            raise ValueError("Nieprawidłowy wpis gracza w leadboard.json.")
        name = player["name"].strip()
        if not name or len(name) > 32:
            raise ValueError("Nieprawidłowe imię gracza w leadboard.json.")

        totals = {}
        for field in (
            "gamesPlayed",
            "totalEnemiesDefeated",
            "totalDamageDealt",
            "totalCardsScanned",
        ):
            value = player.get(field, 0)
            if type(value) is not int or value < 0:
                raise ValueError(f"Nieprawidłowa statystyka {field} w leadboard.json.")
            totals[field] = value

        raw_best_run = player.get("bestRun")
        best_run = None
        if raw_best_run is not None:
            if not isinstance(raw_best_run, dict):
                raise ValueError("Nieprawidłowy najlepszy wynik w leadboard.json.")
            floor = raw_best_run.get("floorReached")
            if type(floor) is not int or not 1 <= floor <= MAX_FLOOR:
                best_run = None
            else:
                best_run = {}
                for field in ("enemiesDefeated", "damageDealt", "cardsScanned"):
                    value = raw_best_run.get(field, 0)
                    if type(value) is not int or value < 0:
                        raise ValueError(f"Nieprawidłowa statystyka {field} w najlepszym wyniku.")
                    best_run[field] = value
                difficulty = raw_best_run.get("difficulty", "Krupier")
                best_run["difficulty"] = (
                    difficulty
                    if isinstance(difficulty, str) and difficulty in DIFFICULTIES
                    else "Krupier"
                )
                played_at = raw_best_run.get("playedAt", "")
                best_run["playedAt"] = played_at if isinstance(played_at, str) else ""
                best_run["floorReached"] = floor

        normalized = {"name": name, **totals, "bestRun": best_run}
        existing = next(
            (entry for entry in players if entry["name"].casefold() == name.casefold()),
            None,
        )
        if existing is None:
            players.append(normalized)
            continue

        for field in totals:
            existing[field] += normalized[field]
        current_best = existing["bestRun"]
        current_rank = (
            current_best["floorReached"],
            current_best["enemiesDefeated"],
            current_best["damageDealt"],
        ) if current_best else (0, 0, 0)
        candidate = normalized["bestRun"]
        candidate_rank = (
            candidate["floorReached"],
            candidate["enemiesDefeated"],
            candidate["damageDealt"],
        ) if candidate else (0, 0, 0)
        if candidate_rank > current_rank:
            existing["bestRun"] = candidate

    normalized_data = {"players": players}
    if normalized_data != data:
        write_leaderboard(normalized_data)
    return normalized_data


def write_leaderboard(data):
    temporary_path = None
    try:
        with tempfile.NamedTemporaryFile(
            mode="w",
            encoding="utf-8",
            dir=LEADERBOARD_PATH.parent,
            prefix=".leadboard-",
            suffix=".tmp",
            delete=False,
        ) as temporary_file:
            temporary_path = Path(temporary_file.name)
            json.dump(data, temporary_file, ensure_ascii=False, indent=2)
            temporary_file.write("\n")
            temporary_file.flush()
            os.fsync(temporary_file.fileno())
        os.replace(temporary_path, LEADERBOARD_PATH)
    finally:
        if temporary_path and temporary_path.exists():
            temporary_path.unlink()


def validate_run(payload):
    if not isinstance(payload, dict):
        raise ValueError("Nieprawidłowe dane wyniku.")

    name = payload.get("name")
    difficulty = payload.get("difficulty")
    if not isinstance(name, str):
        raise ValueError("Podaj imię gracza.")
    name = name.strip()
    if not name or len(name) > 32 or any(ord(char) < 32 or ord(char) == 127 for char in name):
        raise ValueError("Imię musi mieć od 1 do 32 znaków i nie może zawierać znaków sterujących.")
    if not isinstance(difficulty, str) or difficulty not in DIFFICULTIES:
        raise ValueError("Nieprawidłowy poziom trudności.")

    values = {}
    for field in ("floorReached", "enemiesDefeated", "damageDealt", "cardsScanned"):
        value = payload.get(field)
        if type(value) is not int or value < 0:
            raise ValueError(f"Nieprawidłowa wartość pola {field}.")
        values[field] = value
    if not 1 <= values["floorReached"] <= MAX_FLOOR:
        raise ValueError(f"Numer kręgu musi mieścić się w zakresie 1–{MAX_FLOOR}.")

    return {
        "name": name,
        "difficulty": difficulty,
        **values,
        "playedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
    }


def update_player(data, run):
    players = data["players"]
    player = next(
        (entry for entry in players if entry["name"].casefold() == run["name"].casefold()),
        None,
    )
    if player is None:
        player = {
            "name": run["name"],
            "gamesPlayed": 0,
            "totalEnemiesDefeated": 0,
            "totalDamageDealt": 0,
            "totalCardsScanned": 0,
            "bestRun": None,
        }
        players.append(player)

    player["gamesPlayed"] += 1
    player["totalEnemiesDefeated"] += run["enemiesDefeated"]
    player["totalDamageDealt"] += run["damageDealt"]
    player["totalCardsScanned"] += run["cardsScanned"]

    best_run = player["bestRun"]
    run_rank = (run["floorReached"], run["enemiesDefeated"], run["damageDealt"])
    best_rank = (
        (best_run["floorReached"], best_run["enemiesDefeated"], best_run["damageDealt"])
        if best_run
        else None
    )
    if best_rank is None or run_rank > best_rank:
        player["bestRun"] = {
            "difficulty": run["difficulty"],
            "floorReached": run["floorReached"],
            "enemiesDefeated": run["enemiesDefeated"],
            "damageDealt": run["damageDealt"],
            "cardsScanned": run["cardsScanned"],
            "playedAt": run["playedAt"],
        }
    return player


class GameRequestHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(BASE_DIR), **kwargs)

    def send_json(self, status, data):
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if urlsplit(self.path).path == "/api/leaderboard":
            try:
                with DATA_LOCK:
                    data = read_leaderboard()
                players = sorted(
                    data["players"],
                    key=lambda player: (
                        -(player["bestRun"]["floorReached"] if player["bestRun"] else 0),
                        -(player["bestRun"]["enemiesDefeated"] if player["bestRun"] else 0),
                        -(player["bestRun"]["damageDealt"] if player["bestRun"] else 0),
                        player["name"].casefold(),
                    ),
                )
                self.send_json(200, {"players": players})
            except (OSError, ValueError, json.JSONDecodeError) as error:
                self.send_json(500, {"error": str(error)})
            return
        return super().do_GET()

    def do_POST(self):
        if urlsplit(self.path).path not in {"/api/leaderboard/run", "/api/leaderboard/defeat"}:
            self.send_json(404, {"error": "Nieznany endpoint."})
            return
        try:
            content_length = int(self.headers.get("Content-Length", "0"))
            if content_length <= 0 or content_length > MAX_BODY_SIZE:
                raise ValueError("Nieprawidłowy rozmiar danych.")
            payload = json.loads(self.rfile.read(content_length).decode("utf-8"))
            run = validate_run(payload)
        except (UnicodeDecodeError, json.JSONDecodeError, ValueError) as error:
            self.send_json(400, {"error": str(error)})
            return

        try:
            with DATA_LOCK:
                data = read_leaderboard()
                player = update_player(data, run)
                write_leaderboard(data)
            self.send_json(200, {"player": player})
        except (OSError, UnicodeDecodeError, ValueError, json.JSONDecodeError) as error:
            self.send_json(500, {"error": str(error)})


def main():
    parser = argparse.ArgumentParser(description="Lokalny serwer PHANTOM DECK i rankingu.")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8765)
    args = parser.parse_args()

    server = ThreadingHTTPServer((args.host, args.port), GameRequestHandler)
    print(f"PHANTOM DECK działa pod adresem http://{args.host}:{args.port}{HTML_PATH}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nZamykanie serwera.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
