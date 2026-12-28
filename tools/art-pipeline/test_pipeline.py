"""Offline regression tests: staged checkpoint resilience and restore safety."""
import hashlib
import io
import json
from pathlib import Path
import subprocess
import sys
import tarfile
import tempfile
import unittest
from unittest.mock import patch

import pipeline


class PipelineTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.config = self.root / "asset.json"
        self.config.write_bytes((pipeline.HERE / "asset-config.example.json").read_bytes())
        (self.root / "source").write_text("source")
        for stage in pipeline.STAGES:
            (self.root / stage).write_text(stage)

    def run_cli(self, *args, status=0):
        ret = subprocess.run([sys.executable, str(pipeline.HERE / "pipeline.py"), *args], text=True, capture_output=True)
        self.assertEqual(ret.returncode, status, ret.stdout + ret.stderr)
        return ret.stdout + ret.stderr

    def stage(self, stage, *extra, status=0):
        idx = pipeline.STAGES.index(stage)
        return self.run_cli("checkpoint", "--root", str(self.root), "--asset", "example-character-run",
                            "--config", "asset.json", "--stage", stage, "--input",
                            pipeline.STAGES[idx - 1] if idx else "source", "--output", stage,
                            *extra, status=status)

    def resume(self, status=0):
        return self.run_cli("resume", "--root", str(self.root), "--asset", "example-character-run",
                            "--config", "asset.json", status=status)

    def test_full_chain_resume_idempotent(self):
        self.assertIn("Resume at plan", self.resume(status=2))
        for stage in pipeline.STAGES:
            self.stage(stage)
        self.assertIn("All checkpoints intact", self.resume())
        p = self.root / ".checkpoints/example-character-run/plan.json"
        before = p.stat().st_mtime_ns
        self.assertIn("Already checkpointed", self.stage("plan"))
        self.assertEqual(before, p.stat().st_mtime_ns)
        self.assertFalse(list(self.root.rglob(".pending-*")))

    def test_tamper_and_repair(self):
        self.stage("plan")
        self.stage("geometry")
        self.stage("guides")
        (self.root / "geometry").write_text("different")
        self.assertIn("Resume at geometry", self.resume(status=2))
        self.assertIn("Cannot checkpoint guides", self.stage("guides", status=1))
        self.assertIn("--replace", self.stage("geometry", status=1))
        self.stage("geometry", "--replace")
        self.assertIn("Resume at guides", self.resume(status=2))

    def test_no_skipping_or_path_traversal(self):
        self.assertIn("resume plan", self.stage("geometry", status=1))
        common = ["checkpoint", "--root", str(self.root), "--asset", "example-character-run",
                  "--config", "asset.json", "--stage", "plan", "--input", "source"]
        self.assertIn("Unsafe artifact path", self.run_cli(*common, "--output", "../bad", status=1))
        (self.root / "outside").symlink_to(self.root / "plan")
        self.assertIn("Symlink artifact", self.run_cli(*common, "--output", "outside", status=1))
        self.assertIn("Outputs must not overwrite", self.run_cli(*common, "--output", "source", status=1))

    def test_config_change_invalidates_prior(self):
        self.stage("plan")
        config=json.loads(self.config.read_text())
        config["finish"]["saturation"]="new reviewed setting"
        self.config.write_text(json.dumps(config))
        self.assertIn("asset config changed", self.resume(status=2))

    def test_manifest_and_wrong_archive(self):
        self.assertIn("PASS manifest", self.run_cli("verify"))
        self.assertIn("SHA256 mismatch", self.run_cli("verify", "--archive", "sculta", str(self.root / "source"), status=1))

    def test_rootcause_selected_files_verify_no_execution(self):
        root = self.root / "rootcause"
        (root / "pkg").mkdir(parents=True)
        file = root / "pkg" / "rootcause_wasm.wasm"
        file.write_bytes(b"fixture bytes, not executable")
        lock = {"tested": {"rootcause": {"files": [
            {"path": "pkg/rootcause_wasm.wasm", "sha256": pipeline.digest(file)}
        ]}}}
        args = type("Args", (), dict(cache=None, archive=[], installed=[],
                                    mpfb_core=None, rootcause_source=str(root),
                                    ebsynth_source=None))
        pipeline.verify(args, lock)
        file.write_bytes(b"tampered")
        with self.assertRaisesRegex(ValueError, "SHA256 mismatch"):
            pipeline.verify(args, lock)

    def test_restore_fixture_only_selected_member_and_idempotent(self):
        data = b"not executed"
        archive = self.root / "dummy.tar.gz"
        with tarfile.open(archive, "w:gz") as tar:
            for name in ["tool", "../escaped"]:
                info = tarfile.TarInfo(name)
                info.size = len(data)
                tar.addfile(info, io.BytesIO(data))
        lock = {"tested": {"fixture": {"version": "1", "archive": {
            "platform": "test", "sha256": pipeline.digest(archive), "member": "tool",
            "member_sha256": hashlib.sha256(data).hexdigest()}}}}
        args = type("Args", (), dict(tool="fixture", archive=str(archive), cache=str(self.root / "cache")))
        with patch.object(pipeline, "platform_key", return_value="test"):
            pipeline.restore(args, lock)
            pipeline.restore(args, lock)
            output = self.root / "cache/fixture/1/tool"
            self.assertEqual(output.read_bytes(), data)
            self.assertFalse((self.root / "escaped").exists())
            output.write_text("tampered")
            with self.assertRaisesRegex(ValueError, "SHA256 mismatch"):
                pipeline.restore(args, lock)


if __name__ == "__main__":
    unittest.main()
