"""Finish a new local Umami installation, enabling only the site pageview relay.

Run on the server with the same account that manages Umami. Passwords and
tokens never go to stdout. Re-runs verify the local site and retain its ID.
"""
from pathlib import Path
from getpass import getpass
import json
import os
import secrets
import urllib.request
import urllib.error
import uuid
import time

CONFIG = Path.home() / "yueb1ng-config" / "umami"
TARGET = Path.home() / "yueb1ng-data" / "analytics.env"
BASE = "http://127.0.0.1:3001/api"
HTTP = urllib.request.build_opener(urllib.request.ProxyHandler({}))


def api(path, payload=None, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    data = json.dumps(payload).encode() if payload is not None else None
    req = urllib.request.Request(BASE + path, headers=headers, data=data)
    with HTTP.open(req, timeout=10) as response:
        return json.loads(response.read() or b"{}")


def login(password):
    return api("/auth/login", {"username": "admin", "password": password})["token"]


def bootstrap(initial):
    os.umask(0o077)
    CONFIG.mkdir(parents=True, exist_ok=True)
    credential = CONFIG / "dashboard.password"
    if not credential.exists():
        token = login(initial)
        password = secrets.token_urlsafe(36)
        with credential.open("x") as stream:
            stream.write(password + "\n")
        api("/me/password", {"currentPassword": initial, "newPassword": password}, token)
    token = login(credential.read_text().strip())
    print("Dashboard account verified")
    sites = api("/websites", token=token)
    matches = [w for w in sites["data"] if w["domain"] == "yueb1ng.com"]
    if len(matches) > 1:
        raise SystemExit("Choose the existing site before continuing")
    site = matches[0] if matches else api("/websites", {"domain": "yueb1ng.com", "name": "YUEB1NG"}, token)
    site_id = str(uuid.UUID(site["id"]))
    setting = "UMAMI_WEBSITE_ID=" + site_id + "\n"
    if TARGET.exists():
        if TARGET.read_text() != setting:
            raise SystemExit("Existing site configuration differs")
    else:
        TARGET.parent.mkdir(parents=True, exist_ok=True)
        with TARGET.open("x") as stream:
            stream.write(setting)
    print("Verified site configuration")
    end = int(time.time() * 1000)
    stats = api("/websites/{}/stats?startAt={}&endAt={}".format(site_id, end - 86400000, end), token=token)
    print("Pageviews over the last day", stats["pageviews"])


if __name__ == "__main__":
    try:
        bootstrap(None if (CONFIG / "dashboard.password").exists() else getpass("Initial Umami password: "))
    except urllib.error.HTTPError as error:
        raise SystemExit("Local Umami returned HTTP {}".format(error.code))
