# CricVision

**Score a cricket chase in one browser window and watch it update in another.** A scorer records each delivery. Spectators can follow the target, compare batters, inspect bowling figures and see how a partnership changed the chase.

Java 21 · Spring Boot · React · WebSockets · MySQL or H2 · Python · Optional Ollama

### Try a one-over finish

Start the [local app](#run-locally) and open [the match centre](http://127.0.0.1:8080) in two windows. Leave one signed out. In the other, choose **Scorer login**, then **New chase**. Enter Harbour against Valley, a target of **5** and **1** over. Select the new match in both windows.

| Scorer action | Spectator score | What to check |
| --- | --- | --- |
| Wide | 1/0 after 0.0 | The extra run leaves six legal balls |
| 4 | 5/0 after 0.1 | Harbour win by ten wickets |
| Undo | 1/0 after 0.0 | The chase reopens in both windows |

To try bowling figures, start another chase and select **Set playing XIs** before the first delivery. Enter eleven distinct names per team, then select a bowler. A wide counts against the bowler without consuming a legal ball. Select **Compare player history** to see totals grouped by team and player name.

## Run locally

Use JDK 21, Maven 3.9 and Node.js 22 or 24 with npm. Run the following from the project root. The frontend build writes the JavaScript bundle into Spring Boot's static resources, so build it before packaging Java.

```sh
npm --prefix ui ci
npm --prefix ui run build
mvn clean package
java -jar target/cricvision-1.0.jar
```

Open [127.0.0.1:8080](http://127.0.0.1:8080). The default H2 database persists in `data/` and starts with three fictional matches. No database setup or model is needed for scoring.

The Java process prints a generated scorer password on startup unless you set `SCORER_PASSWORD` to a private value of at least ten characters. Keep the console private. Scorer tokens expire after two hours and become invalid when the server restarts. Refresh with Ctrl+F5 after rebuilding the UI.

## How a delivery reaches spectators

```mermaid
sequenceDiagram
    participant S as Scorer
    participant A as Spring Boot
    participant D as Database
    participant V as Spectator
    S->>A: Send delivery and expected revision
    A->>D: Update matching revision
    alt Revision matches
        D-->>A: Commit score and bowler assignment
        A-->>V: WebSocket refresh
        V->>A: Fetch games
        A-->>V: Current match state
    else Stale edit
        A-->>S: HTTP 409 and reload
    end
```

- [Spring Boot controller](src/main/java/cric/CricVision.java) validates scorer tokens, applies revision checks and saves delivery and lineup edits transactionally.
- [Scoring engine](ui/score.js) replays the event string to reconstruct runs, strike, dismissals and over totals. Undo removes the last event.
- [Squad panel](ui/squads.js) maps over assignments to the bowling XI. Earlier overs without assignments stay uncredited.
- [Python review service](ai/player_review.py) calculates player figures and possible observations. Ollama can choose among these observations. The app never inserts free-form model output into the scorecard.

## Match reviews

For a player-level recap, start the Python service in a separate terminal with Python 3.12 or later. It uses only the standard library.

```sh
python ai/player_review.py
```

In PowerShell, set the review URL **before** launching Java. Stop any previous Java instance on port 8080 first.

```powershell
$env:SUMMARY_URL = "http://127.0.0.1:8079"
java -jar target/cricvision-1.0.jar
```

For optional model selection, run Ollama locally with `llama3.2:3b` installed. Select **Generate AI recap**. If Ollama is unavailable or returns an invalid choice, Python uses a calculated observation. If Python is unavailable, the dashboard retains its basic match brief.

The adapter matches the submitted score to a unique game from the API. If two matches share the same teams, target, ball limit and score state, player details are omitted to avoid misattribution. A second-innings pick only evaluates the recorded chase.

## Verification

| Command | Coverage |
| --- | --- |
| `mvn test` | Java scoring, wides and end conditions |
| `npm --prefix ui test` | Strike changes, result wording, maidens and unassigned overs |
| `python -m unittest discover -s ai` | Replay, historical stats, ambiguous matches and model fallback |
| `python tests/smoke.py` | Starts the packaged JAR on an isolated port with in-memory H2 and checks authentication, validation, edits and undo |

Run the smoke test after packaging. See [API examples](docs/API.md) and [MySQL and Docker setup](docs/SETUP.md).

## Scope and limitations

This local portfolio project covers manually scored second innings. It supports 0–6 batter runs, a one-run wide and a striker wicket without runs. It does not model no-balls, byes, run-outs, DLS, first innings or a third-party live feed. Player history includes live chases and uses names rather than stable player IDs. Editing a lineup changes the names attached to earlier positions.

The server is intended for a trusted local environment. Spectators can read match data and there is one scorer credential. Public hosting would require access controls, rate limiting, protected secrets, TLS and load testing. There is no published capacity claim.
