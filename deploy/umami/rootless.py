"""Provision this site's loopback-only Umami services on a rootless Podman host.

Run without sudo, after pulling both images and enabling systemd user lingering.
Credentials and application data live outside the checkout. An existing unit
or container is never replaced. Run again to finish an interrupted installation.
"""
from pathlib import Path
import os
import secrets
import subprocess
import time

DB_IMAGE = "public.ecr.aws/docker/library/postgres:16-alpine"
APP_IMAGE = "ghcr.io/umami-software/umami:3.5.1"
CONFIG = Path.home() / "yueb1ng-config" / "umami"
UNITS = Path.home() / ".config" / "systemd" / "user"
DB, APP = "yueb1ng-db", "yueb1ng-umami"


def command(*args):
    subprocess.run(args, check=True, stdout=subprocess.DEVNULL)


def exists(*args):
    return subprocess.run(["podman", *args], stdout=subprocess.DEVNULL).returncode == 0


def write_new(path, text):
    with path.open("x", encoding="utf-8") as stream:
        stream.write(text)


def service(name, *args):
    unit = name + ".service"
    target = UNITS / unit
    requirement = "Requires={0}.service\nAfter={0}.service".format(DB) if name == APP else ""
    definition = """[Unit]
Description=YUEB1NG {name}
{requirement}
[Service]
Type=simple
ExecStart=/usr/bin/podman start --attach {name}
ExecStop=/usr/bin/podman stop --time 20 {name}
Restart=always
RestartSec=8
TimeoutStopSec=40
[Install]
WantedBy=default.target
""".format(name=name, requirement=requirement)
    if target.exists() and target.read_text() != definition:
        raise SystemExit("Unit already exists with different settings")
    if not target.exists():
        if exists("container", "exists", name):
            raise SystemExit("Existing container without matching unit")
        write_new(target, definition)
    if not exists("container", "exists", name):
        command("podman", "create", "--pull=never", "--name", name, *args)
    command("systemctl", "--user", "daemon-reload")
    command("systemctl", "--user", "enable", "--now", unit)


def main():
    if os.geteuid() == 0:
        raise SystemExit("Use an unprivileged account")
    os.umask(0o077)
    CONFIG.mkdir(mode=0o700, parents=True, exist_ok=True)
    UNITS.mkdir(parents=True, exist_ok=True)
    db = CONFIG / "postgres.env"
    app = CONFIG / "umami.env"
    if not db.exists():
        if app.exists() or exists("volume", "exists", DB):
            raise SystemExit("Database already exists. Restore its matching configuration.")
        password = secrets.token_hex(32)
        write_new(db, "POSTGRES_DB=umami\nPOSTGRES_USER=umami\nPOSTGRES_PASSWORD=" + password + "\n")
    if not app.exists():
        password = dict(line.split("=", 1) for line in db.read_text().splitlines())["POSTGRES_PASSWORD"]
        write_new(app, "DATABASE_URL=postgresql://umami:" + password +
                  "@127.0.0.1:5432/umami\nAPP_SECRET=" + secrets.token_hex(32) +
                  "\nTWO_FACTOR_ENCRYPTION_KEY=" + secrets.token_hex(32) +
                  "\nDISABLE_TELEMETRY=1\nCLIENT_IP_HEADER=x-real-ip\n"
                  "NODE_OPTIONS=--max-old-space-size=448\n")
    # The application shares the database network namespace. Only the local
    # dashboard port is published. PostgreSQL never has a host port.
    service(DB, "--env-file", str(db), "-v", DB + ":/var/lib/postgresql/data:Z",
            "-p", "127.0.0.1:3001:3000", DB_IMAGE, "postgres", "-c", "shared_buffers=64MB",
            "-c", "max_connections=40")
    for _ in range(60):
        if exists("exec", DB, "pg_isready", "-h", "127.0.0.1", "-U", "umami"):
            break
        time.sleep(1)
    else:
        raise SystemExit("Database not ready")
    print("Database ready", flush=True)
    service(APP, "--network", "container:" + DB, "--env-file", str(app), APP_IMAGE)
    print("Check the local heartbeat before provisioning the site")


if __name__ == "__main__":
    main()
