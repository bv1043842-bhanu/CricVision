# Storage and local services

## MySQL

Create an empty development database and a dedicated local user with SELECT, INSERT, UPDATE and CREATE on that database. Spring creates the tables and seeds sample games when the games table is empty. Switching databases does not copy existing matches. Back up an existing database before changing it.

After building the project, start it from PowerShell. Adjust the database name and user for your machine. The prompt is for MySQL. The website has a separate scorer password.

```powershell
$env:DB_URL = "jdbc:mysql://localhost:3306/cricvision_db?sslMode=REQUIRED"
$env:DB_USER = "cricvision_user"
$secret = Read-Host "MySQL password" -AsSecureString
$env:DB_PASS = [System.Net.NetworkCredential]::new("", $secret).Password
$env:SUMMARY_URL = "http://127.0.0.1:8079"
try {
    java -jar target/cricvision-1.0.jar
} finally {
    Remove-Item Env:DB_PASS -ErrorAction SilentlyContinue
    $secret.Dispose()
}
```

This example expects MySQL TLS support. Use a fresh terminal to return to default H2 settings. Spring's direct datasource environment variables can override the DB settings above.

## Local Docker Compose

An optional Compose configuration runs MySQL 8.4, the Spring app and the review service. Set distinct private values for `DB_PASS` and `SCORER_PASSWORD` in the shell or a local ignored `.env` file. The scorer password must have at least ten characters. Do not share the file or startup logs.

```sh
docker compose up --build
```

Open [the dashboard](http://127.0.0.1:8080). Run `docker compose down` to stop the containers and keep the MySQL volume. MySQL initialization settings apply only to a fresh volume.

The Python container fetches games using `CRICVISION_URL=http://app:8080`. Ollama is optional and runs separately on the host. If the container cannot reach Ollama, the review service uses calculated observations. Keep the model endpoint private.

## Troubleshooting

- **Address in use** — Check for an existing instance on 8080 or 8079 before restarting.
- **Stale UI** — Rebuild the frontend, repackage the JAR, restart Java and refresh the browser.
- **Missing player names** — Save both XIs. Bowling figures require an assigned bowler from the start of an over.
- **Basic recap only** — Check that Python is listening on 8079 and that Java received `SUMMARY_URL` before startup. If Java uses a different port, set `CRICVISION_PORT` for Python too.
