"""Shared test setup: the runtime fails closed without a secret (item 9),
so the pre-existing suites explicitly opt into ALLOW_OPEN_RUNTIME=1 here.
Gate-specific tests delete this var per-test via monkeypatch."""
import os

os.environ.setdefault("ALLOW_OPEN_RUNTIME", "1")
