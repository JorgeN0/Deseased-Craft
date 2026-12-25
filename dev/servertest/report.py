#!/usr/bin/env python3
"""Report checks and KubeJS errors from one fresh server run."""

import argparse
from pathlib import Path
import re
import sys


SCRIPT_LOGS = {
    "logs/kubejs/startup.log": ("startup_scripts", "removals.js"),
    "logs/kubejs/server.log": ("server_scripts", "functions/gasmask_logics.js"),
}
CONSOLE_LOG = "console.log"
SCRIPT_ERROR = re.compile(r"^(?:\[[^\]]+\]\s+)?\[(?:ERROR|FATAL)\]\s")
CAUGHT_SCRIPT_ERROR = re.compile(
    r"^(?:\[[^\]]+\]\s+)?\[WARN\]\s+(?:(?:startup|server)_scripts:)?"
    r"(?:injury_fusion/[^#]+|injury_fusion[^/#]*)\.js#\d+:\s+\[injury_fusion\]\s+"
    r".*\b(?:Error|TypeError|ReferenceError|SyntaxError|RangeError|EvalError|URIError|"
    r"InternalError|AggregateError|JavaException|JavaScriptException|RhinoException|"
    r"EvaluatorException|WrappedException|EcmaError):"
)
LOADED_SCRIPT = re.compile(
    r"^(?:\[[^\]]+\]\s+)?\[INFO\]\s+Loaded script "
    r"((?:startup|server)_scripts:.+\.js) in \d+(?:\.\d+)? s$"
)
CONSOLE_ERROR = re.compile(
    r"^(?:\[[^\]]+\]\s+)?\[(?:[^\]]+/)?(?:ERROR|FATAL)\]\s+"
    r"\[(?:KubeJS(?: Startup| Server)?|dev\.latvian\.mods\.kubejs(?:\.[\w$]+)*)/?\]:",
    re.IGNORECASE,
)
CHECK_MARKER = re.compile(r"\[DC-TEST\] (PASS|FAIL)\s+(\S.*)$")
DONE_MARKER = "[DC-TEST] DONE"


def report_script_loads(scripts, group, extra_script, loaded_scripts):
    group_dir = scripts / group
    injury_scripts = (
        *group_dir.glob("injury_fusion*.js"),
        *(group_dir / "injury_fusion").rglob("*.js"),
    )
    expected_scripts = {f"{group}:{extra_script}"}
    expected_scripts.update(
        f"{group}:{path.relative_to(group_dir).as_posix()}"
        for path in injury_scripts if path.is_file()
    )
    missing = expected_scripts - loaded_scripts
    group_name = group.split("_", 1)[0]
    if missing:
        print(f"FAIL {group_name} script loads: missing {', '.join(sorted(missing))}", file=sys.stderr)
        return False
    print(f"PASS {group_name} script loads ({len(expected_scripts)})")
    return True


def report(server_dir):
    checks = 0
    done = False
    failed = False
    first_script_error = None
    scripts = server_dir / "kubejs"
    check_script_loads = scripts.is_dir()

    # Read KubeJS's own logs first so their source locations take precedence.
    for filename in (*SCRIPT_LOGS, CONSOLE_LOG):
        path = server_dir / filename
        console = filename == CONSOLE_LOG
        error_pattern = CONSOLE_ERROR if console else SCRIPT_ERROR
        loaded_scripts = set()
        need_location = False
        try:
            with path.open(encoding="utf-8", errors="replace") as log:
                for line_number, line in enumerate(log, 1):
                    line = line.rstrip()
                    if first_script_error is None and (
                        error_pattern.match(line) or (not console and CAUGHT_SCRIPT_ERROR.match(line))
                    ):
                        first_script_error = f"{path}:{line_number}: {line}"
                        # Rhino may print the faulty expression first and put
                        # the source only on the following exception line.
                        need_location = ".js#" not in line
                    elif need_location:
                        location = re.search(r"([\w:/.-]+\.js#\d+)", line)
                        if location and error_pattern.match(line):
                            first_script_error += f" ({location[1]})"
                        need_location = False
                    if console:
                        check = CHECK_MARKER.search(line)
                        if check:
                            result, name = check.groups()
                            print(f"{result} {name}")
                            checks += 1
                            failed |= result == "FAIL"
                        elif line.endswith(DONE_MARKER):
                            done = True
                    elif check_script_loads:
                        loaded = LOADED_SCRIPT.match(line)
                        if loaded:
                            loaded_scripts.add(loaded[1])
        except OSError as error:
            print(f"{path}: {error.strerror}", file=sys.stderr)
            failed = True
        else:
            if not console and check_script_loads:
                group, extra_script = SCRIPT_LOGS[filename]
                failed |= not report_script_loads(scripts, group, extra_script, loaded_scripts)

    if first_script_error is not None:
        print(f"KubeJS error: {first_script_error}", file=sys.stderr)
        failed = True
    if not checks:
        print(f"{server_dir / CONSOLE_LOG}: no [DC-TEST] checks", file=sys.stderr)
        failed = True
    if not done:
        print(f"{server_dir / CONSOLE_LOG}: missing {DONE_MARKER}", file=sys.stderr)
        failed = True
    return int(failed)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("server_dir", type=Path, help="server directory with fresh logs")
    return report(parser.parse_args().server_dir)


if __name__ == "__main__":
    sys.exit(main())
