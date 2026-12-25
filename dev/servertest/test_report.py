import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest


REPORT = Path(__file__).with_name("report.py")


class ReportTest(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.server = Path(temp.name) / "server files"
        self.write("logs/kubejs/startup.log", "[12:00:00] [INFO] Loaded startup scripts\n")
        self.write("logs/kubejs/server.log", "[12:00:01] [INFO] Loaded server scripts\n")
        self.write("console.log", "[DC-TEST] PASS scripts loaded\n[DC-TEST] DONE\n")

    def write(self, name, contents):
        path = self.server / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(contents, encoding="utf-8")

    def run_report(self):
        return subprocess.run(
            [sys.executable, str(REPORT), str(self.server)],
            capture_output=True,
            text=True,
            check=False,
        )

    def test_reports_console_checks_and_ignores_forge_errors(self):
        self.write("logs/kubejs/server.log", "[12:00:01] [INFO] [DC-TEST] FAIL ignored\n")
        self.write(
            "console.log",
            "[12:00:01] [main/ERROR] [mixin/]: KubeJS compat refmap missing\n"
            "[12:00:02] [Server thread/INFO] [minecraft/MinecraftServer]: "
            "[DC-TEST] PASS scripts loaded\n"
            "[12:00:03] [Server thread/INFO] [KubeJS Server/]: "
            "test.js#19: [DC-TEST] PASS player spawned\n"
            "[DC-TEST] DONE\n",
        )
        result = self.run_report()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stdout.splitlines(), ["PASS scripts loaded", "PASS player spawned"])
        self.assertEqual(result.stderr, "")

    def test_failed_check_exits_nonzero(self):
        self.write("console.log", "[DC-TEST] FAIL player spawned\n[DC-TEST] DONE\n")
        result = self.run_report()
        self.assertEqual(result.returncode, 1)
        self.assertEqual(result.stdout, "FAIL player spawned\n")

    def test_requires_a_done_marker_and_a_named_check(self):
        for contents, missing in (
            ("[DC-TEST] PASS scripts loaded\n[DC-TEST] DONE_extra\n", "missing [DC-TEST] DONE"),
            ("[DC-TEST] PASS \n[DC-TEST] DONE\n", "no [DC-TEST] checks"),
        ):
            with self.subTest(contents=contents):
                self.write("console.log", contents)
                result = self.run_report()
                self.assertEqual(result.returncode, 1)
                self.assertIn(missing, result.stderr)

    def test_requires_all_three_logs(self):
        for name in ("logs/kubejs/startup.log", "logs/kubejs/server.log", "console.log"):
            with self.subTest(name=name):
                path = self.server / name
                contents = path.read_text(encoding="utf-8")
                path.unlink()
                result = self.run_report()
                self.assertEqual(result.returncode, 1)
                self.assertIn(str(path), result.stderr)
                self.write(name, contents)

    def test_reports_first_startup_or_server_script_error_with_location(self):
        for name in ("logs/kubejs/startup.log", "logs/kubejs/server.log"):
            with self.subTest(name=name):
                path = self.server / name
                self.write(
                    name,
                    "[12:00:00] [INFO] Loading scripts\n"
                    "[12:00:01] [ERROR] ! weapons.js#13: SyntaxError: missing operand\n"
                    "[12:00:02] [ERROR] ! later.js#39: TypeError\n",
                )
                result = self.run_report()
                self.assertEqual(result.returncode, 1)
                self.assertIn(f"{path}:2:", result.stderr)
                self.assertIn("weapons.js#13", result.stderr)
                self.assertNotIn("later.js", result.stderr)
                self.assertEqual(result.stdout, "PASS scripts loaded\n")
                self.write(name, "[12:00:00] [INFO] Loaded scripts\n")

    def test_rhino_split_location(self):
        self.write("logs/kubejs/server.log",
                   "[11:07:41] [ERROR] ! let x = ;#1: syntax error\n"
                   "[11:07:41] [ERROR] ! …rhino.EvaluatorException: syntax error (server_scripts:dc_broken.js#1)\n")
        result = self.run_report()
        self.assertEqual(result.returncode, 1)
        self.assertIn("dc_broken.js#1", result.stderr)
        self.assertEqual(len(result.stderr.splitlines()), 1)

    def test_reports_a_console_only_kubejs_error(self):
        self.write(
            "console.log",
            "[12:00:01] [main/ERROR] [KubeJS Startup/]: broken.js#4: Error loading script\n"
            "[DC-TEST] PASS scripts loaded\n[DC-TEST] DONE\n",
        )
        result = self.run_report()
        self.assertEqual(result.returncode, 1)
        self.assertIn(f"{self.server / 'console.log'}:1:", result.stderr)
        self.assertIn("broken.js#4", result.stderr)

    def test_reports_script_loads_by_group(self):
        self.write("kubejs/startup_scripts/injury_fusion_items.js", "")
        self.write("kubejs/server_scripts/injury_fusion/nested/nests.js", "")
        self.write("kubejs/server_scripts/functions/other.js", "")
        self.write(
            "logs/kubejs/startup.log",
            "[11:08:59] [INFO] Loaded script startup_scripts:injury_fusion_items.js in 0.001 s\n"
            "[11:08:59] [INFO] Loaded script startup_scripts:removals.js in 0.002 s\n",
        )
        self.write(
            "logs/kubejs/server.log",
            "[11:09:12] [INFO] Loaded script server_scripts:injury_fusion/nested/nests.js in 0.02 s\n"
            "[11:09:12] [INFO] Loaded script server_scripts:functions/gasmask_logics.js in 0.0 s\n",
        )
        result = self.run_report()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stdout.splitlines(), [
            "PASS startup script loads (2)",
            "PASS server script loads (2)",
            "PASS scripts loaded",
        ])

    def test_requires_exact_load_records_in_the_right_logs(self):
        self.write("kubejs/server_scripts/injury_fusion/nests.js", "")
        self.write(
            "logs/kubejs/startup.log",
            "[11:08:59] [INFO] Loaded script startup_scripts:removals.js in 0.002 s\n"
            "[11:08:59] [INFO] Loaded script server_scripts:injury_fusion/nests.js in 0.02 s\n",
        )
        self.write(
            "logs/kubejs/server.log",
            "[11:09:12] [INFO] Loaded script server_scripts:injury_fusion/nests.js.old in 0.02 s\n"
            "[11:09:12] [INFO] Loaded script server_scripts:backup/injury_fusion/nests.js in 0.02 s\n"
            "[11:09:12] [INFO] test.js#1: Loaded script server_scripts:injury_fusion/nests.js in 0.02 s\n"
            "[11:09:12] [WARN] Loaded script server_scripts:injury_fusion/nests.js in 0.02 s\n",
        )
        result = self.run_report()
        self.assertEqual(result.returncode, 1)
        self.assertIn("server_scripts:injury_fusion/nests.js", result.stderr)
        self.assertIn("server_scripts:functions/gasmask_logics.js", result.stderr)
        self.assertNotIn("startup_scripts:removals.js", result.stderr)
        self.assertNotIn("PASS server script loads", result.stdout)

    def test_reports_first_caught_injury_fusion_exception(self):
        self.write(
            "logs/kubejs/server.log",
            "[11:09:46] [WARN] other.js#1: [injury_fusion] unrelated: TypeError: ignored\n"
            "[11:09:46] [WARN] injury_fusion/gore.js#161: [injury_fusion] /cripple failed\n"
            "[11:09:46] [WARN] injury_fusion/nests.js#194: [injury_fusion] nests check: "
            "TypeError: injury_fusion: no method noCollision()\n"
            "[11:09:46] [WARN] injury_fusion/gore.js#2: [injury_fusion] later: ReferenceError: x\n",
        )
        result = self.run_report()
        self.assertEqual(result.returncode, 1)
        self.assertIn("server.log:3:", result.stderr)
        self.assertIn("nests.js#194", result.stderr)
        self.assertNotIn("later", result.stderr)

    def test_reports_caught_startup_reference_error(self):
        self.write(
            "logs/kubejs/startup.log",
            "[11:09:46] [WARN] injury_fusion_zombie_targets.js#124: "
            "[injury_fusion] zombie targets attack: ReferenceError: target is not defined\n",
        )
        result = self.run_report()
        self.assertEqual(result.returncode, 1)
        self.assertIn("startup.log:1:", result.stderr)
        self.assertIn("injury_fusion_zombie_targets.js#124", result.stderr)


if __name__ == "__main__":
    unittest.main()
