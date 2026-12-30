# Match API

The default origin is `http://127.0.0.1:8080`. Use JSON for request bodies. For scorer writes, send the login token as `Authorization: Bearer <token>`.

| Method | Path | Access | Response |
| --- | --- | --- | --- |
| GET | `/api/games` | Public | All chases, newest first |
| POST | `/api/login` | Scorer password | JSON object with a token |
| POST | `/api/games` | Scorer | Create a chase |
| POST | `/api/games/{id}/lineups` | Scorer | Save two ordered XIs |
| POST | `/api/games/{id}` | Scorer | Record a ball or undo |
| GET | `/api/games/{id}/summary` | Public | JSON object with a summary when configured |
| WebSocket | `/live` | Public | A refresh message prompts a new GET |

Successful writes return HTTP 200 with an empty body. Reload games to obtain the ID and latest revision. HTTP 400 indicates invalid input, 401 requires authentication, 404 means the game is missing, 409 means stale data and 503 means the review service is unavailable.

### Create a chase

```json
{"batting":"Harbour","bowling":"Valley","target":15,"overs":2}
```

The target is the score needed to win. Overs range from 1 to 50 and targets from 1 to 1000.

### Set lineups on a fresh game

```json
{
  "revision": 0,
  "batXI": ["Ari","Sam","Lee","Kai","Priya","Noor","Adi","Tara","Ash","Ravi","Kiran"],
  "bowlXI": ["Dev","Jai","Ira","Raj","Nila","Zara","Max","Alia","Dan","Leo","Nia"]
}
```

### Record a wide, then undo it

Send each body separately to the same game's delivery endpoint. These revisions assume no intervening edits.

```json
{"event":"x","revision":1,"bowler":0}
```

```json
{"event":"undo","revision":2}
```

Use strings `0` through `6`, `x` for a wide, `W` for a wicket or `undo`. With named XIs, send a zero-based bowler index on the first event of an over. A wide starts the assignment. The same bowler cannot start consecutive overs. A stale edit should be reviewed before resubmission.

[Schema](../src/main/resources/schema.sql) stores the delivery string in `games.events`. The corresponding `game_squads` row holds both XIs and a letter per assigned over, A through K. A question mark represents an unknown bowler.
