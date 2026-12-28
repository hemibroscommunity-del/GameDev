#!/usr/bin/env python3
"""Offline optional art tool verification and resumable artifact checkpoints.

Never runs an upstream binary, fetches remote code, or modifies game runtime.
Restore only a selected verified regular archive member into an explicit cache.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import platform
import re
import subprocess
import sys
import tarfile
import tempfile

HERE = Path(__file__).resolve().parent
LOCK = HERE / "toolchain.lock.json"
ID = re.compile(r"[a-z0-9][a-z0-9_-]{0,79}\Z")
SHA = re.compile(r"[0-9a-f]{64}\Z")
COMMIT = re.compile(r"[0-9a-f]{40}\Z")
STAGES = ["plan", "geometry", "guides", "paint", "pack", "qa"]


def require(test, message):
    if not test:
        raise ValueError(message)


def digest(path):
    h = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def checked(path, expected):
    require(path.is_file() and not path.is_symlink(), f"missing regular file: {path}")
    actual = digest(path)
    require(actual == expected, f"SHA256 mismatch: {path}")
    return actual


def load_lock():
    lock = json.loads(LOCK.read_text())
    require(lock["schema"] == 1, "Unsupported toolchain schema")
    for name, tool in lock["tested"].items():
        require(ID.fullmatch(name), f"Bad tool name: {name}")
        require(tool["source"].startswith("https://"), f"Missing official HTTPS source: {name}")
        require(bool(tool["license"]) and bool(tool["evidence"]), f"Missing provenance: {name}")
        if "commit" in tool:
            require(COMMIT.fullmatch(tool["commit"]), f"Bad source pin: {name}")
        archive = tool.get("archive")
        if archive:
            require(archive["url"].startswith("https://") and SHA.fullmatch(archive["sha256"]), f"Bad archive pin: {name}")
            require(Path(archive["filename"]).name == archive["filename"], f"Bad archive filename: {name}")
            if "member" in archive:
                require(Path(archive["member"]).name == archive["member"] and SHA.fullmatch(archive["member_sha256"]), f"Bad member pin: {name}")
        for file in tool.get("files", []):
            require(SHA.fullmatch(file["sha256"]) and Path(file["name"]).name == file["name"], f"Bad asset pin: {name}")
            require(not Path(file["path"]).is_absolute() and ".." not in Path(file["path"]).parts, "Bad source path")
    return lock


def root_path(root, path):
    """Reject absolute, outside-root and symlink paths (including ancestors)."""
    rel = Path(path)
    require(not rel.is_absolute() and ".." not in rel.parts and str(rel) not in ("", "."), f"Unsafe artifact path: {path}")
    out = root
    for part in rel.parts:
        out /= part
        require(not out.is_symlink(), f"Symlink artifact refused: {path}")
    require(out.resolve().is_relative_to(root), f"Outside checkpoint root: {path}")
    return out


def atomic_bytes(path, content, mode=0o600):
    path.parent.mkdir(parents=True, exist_ok=True)
    require(not path.is_symlink(), f"Refusing symlink destination: {path}")
    fd, name = tempfile.mkstemp(prefix=".pending-", dir=path.parent)
    try:
        with os.fdopen(fd, "wb") as out:
            out.write(content)
            out.flush()
            os.fsync(out.fileno())
        os.chmod(name, mode)
        os.replace(name, path)
        if os.name == "posix":
            directory_fd = os.open(path.parent, os.O_RDONLY)
            try:
                os.fsync(directory_fd)
            finally:
                os.close(directory_fd)
    finally:
        if os.path.exists(name):
            os.unlink(name)


def save_json(path, value):
    atomic_bytes(path, (json.dumps(value, indent=2, sort_keys=True) + "\n").encode())


def platform_key():
    mach = platform.machine().lower()
    return ("linux-x86_64" if mach in ("x86_64", "amd64") and sys.platform.startswith("linux") else f"{sys.platform}-{mach}")


def restore(args, lock):
    tool = lock["tested"].get(args.tool, {})
    archive = tool.get("archive", {})
    require("member" in archive, "No automated single-binary restore for this tool; see documentation.")
    require(platform_key() == archive["platform"], "Pinned archive is not tested on this platform.")
    source = Path(args.archive).absolute()
    checked(source, archive["sha256"])
    cache = Path(args.cache).resolve()
    dest = root_path(cache, str(Path(args.tool) / tool["version"] / archive["member"]))
    if dest.exists():
        checked(dest, archive["member_sha256"])
        print(f"Already verified: {dest}")
        return
    # Never extractall. No symlinks, devices, alternate members, installers or hooks.
    with tarfile.open(source, "r:*") as tar:
        members = [m for m in tar if m.name == archive["member"]]
        require(len(members) == 1 and members[0].isreg(), "Pinned member missing, duplicate or non-regular.")
        require(members[0].size <= 64 * 1024 * 1024, "Unexpectedly large CLI member.")
        stream = tar.extractfile(members[0])
        require(stream is not None, "Unreadable member")
        data = stream.read()
    require(hashlib.sha256(data).hexdigest() == archive["member_sha256"], "CLI member SHA256 mismatch")
    atomic_bytes(dest, data, 0o700)
    checked(dest, archive["member_sha256"])
    print(f"Restored (not executed): {dest}")


def verify(args, lock):
    cache = Path(args.cache).resolve() if args.cache else None
    completed = 0
    for tool_name, supplied in args.archive:
        tool = lock["tested"].get(tool_name, {})
        require("archive" in tool, f"No archive pin: {tool_name}")
        checked(Path(supplied), tool["archive"]["sha256"])
        print(f"PASS archive {tool_name}")
        completed += 1
    for tool_name in args.installed:
        require(cache is not None, "--installed requires --cache")
        tool = lock["tested"].get(tool_name, {})
        a = tool.get("archive", {})
        require("member" in a, f"No installed binary hash pin: {tool_name}")
        path = root_path(cache, str(Path(tool_name) / tool["version"] / a["member"]))
        checked(path, a["member_sha256"])
        print(f"PASS installed {tool_name}")
        completed += 1
    if args.mpfb_core:
        root = Path(args.mpfb_core).resolve()
        for file in lock["tested"]["mpfb-core"]["files"]:
            checked(root_path(root, file["name"]), file["sha256"])
        print("PASS MPFB selected core files and licenses")
        completed += 1
    if args.rootcause_source:
        root = Path(args.rootcause_source).resolve()
        for file in lock["tested"]["rootcause"]["files"]:
            checked(root_path(root, file["path"]), file["sha256"])
        print("PASS RootCause pinned WASM, wrapper, types and notices (not executed)")
        completed += 1
    if args.ebsynth_source:
        root = Path(args.ebsynth_source).resolve()
        # Source identity only. Git does not execute a project script.
        env = dict(os.environ, GIT_NO_REPLACE_OBJECTS="1", GIT_OPTIONAL_LOCKS="0")
        cmd = ["git", "-c", "core.fsmonitor=false", "-C", str(root)]
        rev = subprocess.check_output(cmd + ["rev-parse", "HEAD"], env=env, text=True).strip()
        dirty = subprocess.check_output(cmd + ["status", "--porcelain", "--untracked-files=all", "--ignored=no"], env=env, text=True).strip()
        require(rev == lock["tested"]["ebsynth-cpu"]["commit"] and not dirty, "EbSynth source commit mismatch or dirty checkout.")
        print("PASS EbSynth pinned clean source (not a binary check)")
        completed += 1
    print(f"PASS manifest schema; {completed} selected offline checks. Unselected tools are NOT verified on this machine.")


def config_record(root, config, asset):
    path = root_path(root, config)
    value = json.loads(path.read_text())
    require(ID.fullmatch(asset) and value["asset"] == asset and value["schema"] == 1, "Invalid/mismatched asset config")
    require(value["stage_order"] == STAGES, "Unsupported stage order")
    camera = value["camera"]
    require(camera["projection"] == "orthographic" and camera["elevation_deg"] == 35, "Expected locked 35-degree orthographic camera")
    require(value["canvas"]["alpha"] == "straight", "Expected straight alpha source")
    return {"path": str(path.relative_to(root)), "sha256": digest(path)}


def file_records(root, paths):
    records = []
    visited = set()
    for name in paths:
        path = root_path(root, name)
        require(path.is_file(), f"Missing artifact: {name}")
        name = str(path.relative_to(root))
        require(name not in visited and not name.startswith(".checkpoints/"), f"Duplicate/internal artifact: {name}")
        visited.add(name)
        records.append({"path": name, "sha256": digest(path), "bytes": path.stat().st_size})
    return sorted(records, key=lambda f: f["path"])


def checkpoint_path(root, asset, stage):
    require(ID.fullmatch(asset) and stage in STAGES, "Invalid asset or stage")
    return root_path(root, f".checkpoints/{asset}/{stage}.json")


def audit_chain(root, asset, config, limit=None):
    previous = None
    valid = []
    for stage in STAGES[:limit]:
        path = checkpoint_path(root, asset, stage)
        if not path.exists():
            return valid, stage, "checkpoint missing"
        try:
            record = json.loads(path.read_text())
            require(record["schema"] == 1 and record["asset"] == asset and record["stage"] == stage, "bad checkpoint identity")
            require(record["toolchain_sha256"] == digest(LOCK), "toolchain changed")
            require(record["config"] == config, "asset config changed")
            require(record["previous_sha256"] == previous, "previous checkpoint changed")
            require(bool(record["inputs"]) and bool(record["outputs"]), "empty checkpoint")
            for item in record["inputs"] + record["outputs"]:
                checked(root_path(root, item["path"]), item["sha256"])
            previous = digest(path)
            valid.append(stage)
        except (ValueError, OSError, KeyError, TypeError) as exc:
            return valid, stage, str(exc)
    return valid, None, "all requested checkpoints valid"


def checkpoint(args, lock):
    root = Path(args.root).resolve()
    require(root.is_dir(), "Checkpoint root missing")
    config = config_record(root, args.config, args.asset)
    idx = STAGES.index(args.stage)
    valid, failed, reason = audit_chain(root, args.asset, config, idx)
    require(failed is None, f"Cannot checkpoint {args.stage}; resume {failed} first ({reason})")
    inputs, outputs = file_records(root, args.input), file_records(root, args.output)
    require(not ({f["path"] for f in inputs} & {f["path"] for f in outputs}), "Outputs must not overwrite inputs")
    # Stage outputs are immutable. A later stage cannot overwrite earlier artifacts.
    for stage in valid:
        prior = json.loads(checkpoint_path(root, args.asset, stage).read_text())
        old = {f["path"] for f in prior["inputs"] + prior["outputs"]}
        require(not (old & {f["path"] for f in outputs}), "Use a new stage-specific output path")
    previous = digest(checkpoint_path(root, args.asset, valid[-1])) if valid else None
    record = {"schema": 1, "asset": args.asset, "stage": args.stage, "config": config,
              "toolchain_sha256": digest(LOCK), "previous_sha256": previous,
              "inputs": inputs, "outputs": outputs, "note": args.note}
    path = checkpoint_path(root, args.asset, args.stage)
    if path.exists():
        if json.loads(path.read_text()) == record:
            print("Already checkpointed; no rewrite.")
            return
        require(args.replace, "Existing checkpoint differs; use explicit --replace after review")
    save_json(path, record)
    print(f"Checkpointed {args.stage}; sha256={digest(path)}")


def resume(args, lock):
    root = Path(args.root).resolve()
    config = config_record(root, args.config, args.asset)
    valid, failed, reason = audit_chain(root, args.asset, config)
    print("Valid stages:", ", ".join(valid) or "(none)")
    if failed:
        print(f"Resume at {failed}: {reason}")
        return 2
    print("All checkpoints intact (hash verification, not visual/game acceptance).")
    return 0


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="action", required=True)
    p = commands.add_parser("verify", help="Check manifest and explicitly supplied local files only")
    p.add_argument("--archive", nargs=2, action="append", default=[], metavar=("TOOL", "FILE"))
    p.add_argument("--cache")
    p.add_argument("--installed", action="append", default=[])
    p.add_argument("--mpfb-core")
    p.add_argument("--rootcause-source")
    p.add_argument("--ebsynth-source")
    p = commands.add_parser("restore", help="Restore a verified CLI from a local pinned archive (no execution/network)")
    p.add_argument("tool")
    p.add_argument("--archive", required=True)
    p.add_argument("--cache", required=True)
    for action in ("checkpoint", "resume"):
        p = commands.add_parser(action)
        p.add_argument("--root", required=True)
        p.add_argument("--asset", required=True)
        p.add_argument("--config", required=True, help="Path relative to checkpoint root")
        if action == "checkpoint":
            p.add_argument("--stage", choices=STAGES, required=True)
            p.add_argument("--input", action="append", required=True)
            p.add_argument("--output", action="append", required=True)
            p.add_argument("--note", default="", help="Non-secret evidence description")
            p.add_argument("--replace", action="store_true")
    args = parser.parse_args(argv)
    try:
        lock = load_lock()
        result = globals()[args.action](args, lock)
        return result or 0
    except (ValueError, OSError, KeyError, TypeError, subprocess.CalledProcessError, tarfile.TarError) as exc:
        print(f"FAIL: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
