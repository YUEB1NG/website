"""Package only the reviewed site runtime, including the offline playlist job."""
from pathlib import Path
import gzip
import hashlib
import io
import json
import tarfile
import sys

ROOT = Path(__file__).resolve().parents[2]


def runtime():
    client = ROOT / "dist" / "client"
    paths = [p for p in client.rglob("*") if p.is_file() and not p.name.startswith(".")]
    assert (client / "index.html") in paths and (client / "404.html") in paths
    for name in ("package.json", "dist/server/index.js", "worker/playlist.mjs",
                 "deploy/aliyun/assets.mjs", "deploy/aliyun/server.mjs", "deploy/aliyun/storage.mjs",
                 "deploy/aliyun/traffic.mjs", "deploy/aliyun/refresh.mjs"):
        paths.append(ROOT / name)
    for path in sorted(paths):
        if not path.is_file() or path.is_symlink() or ROOT not in path.resolve().parents:
            raise ValueError("Missing or unsafe runtime dependency")
        if path.suffix in {".env", ".key", ".pem", ".map", ".password"}:
            raise ValueError("Unexpected private file")
        yield path.relative_to(ROOT).as_posix(), path.read_bytes()


def package(target):
    target.parent.mkdir(parents=True, exist_ok=True)
    manifest = {}
    with target.open("xb") as raw, gzip.GzipFile(filename="",fileobj=raw,mode="wb",mtime=0) as compressed:
        with tarfile.open(fileobj=compressed, mode="w") as tar:
            for name, data in runtime():
                manifest[name] = hashlib.sha256(data).hexdigest()
                entry = tarfile.TarInfo(name)
                entry.mode = 0o644
                entry.size = len(data)
                tar.addfile(entry, io.BytesIO(data))
    with tarfile.open(target) as tar:
        assert {f.name: hashlib.sha256(tar.extractfile(f).read()).hexdigest() for f in tar} == manifest
    summary = {"archive": target.name, "bytes": target.stat().st_size,
               "sha256": hashlib.sha256(target.read_bytes()).hexdigest()}
    with target.with_suffix(".json").open("x", encoding="utf-8") as out:
        json.dump(dict(summary, files=manifest), out, indent=2)
    print(json.dumps(dict(summary, files=len(manifest))))


if __name__ == "__main__":
    package(Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / ".tools" / "site.tar.gz")
