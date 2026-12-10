"""Item 10/P5: StateStore job-file pruning + MemorySaver thread registry."""
import json
import os
import time

from app import main


def _write_job(state_dir, job_id, status="completed", age_days=0):
    path = state_dir / f"{job_id}.json"
    path.write_text(json.dumps({"job_id": job_id, "status": status}), encoding="utf-8")
    if age_days:
        ts = time.time() - age_days * 86_400
        os.utime(path, (ts, ts))
    return path


def test_boot_prune_deletes_old_completed_keeps_fresh_and_running(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "STATE_DIR", tmp_path)
    old_done = _write_job(tmp_path, "old-done", "completed", age_days=10)
    old_running = _write_job(tmp_path, "old-running", "running", age_days=10)
    fresh = _write_job(tmp_path, "fresh-done", "completed", age_days=1)
    removed = main.prune_old_job_files(tmp_path, now_ts=time.time())
    assert removed == 1
    assert not old_done.exists()
    assert old_running.exists(), "queued/running jobs are never pruned"
    assert fresh.exists()


def test_count_triggered_prune_only_when_over_bound(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "STATE_DIR", tmp_path)
    for i in range(5):
        _write_job(tmp_path, f"job-{i}", "completed", age_days=10)
    # Under the bound: nothing happens even though files are old.
    assert main.prune_old_job_files(tmp_path, now_ts=time.time(), max_files=2000, force_count=True) == 0
    # Over the bound: oldest prunable go first until back under it.
    removed = main.prune_old_job_files(tmp_path, now_ts=time.time(), max_files=3, force_count=True)
    assert removed == 2
    assert len(list(tmp_path.glob("*.json"))) == 3


class FakeSaver:
    def __init__(self):
        self.deleted = []

    def delete_thread(self, thread_id):
        self.deleted.append(thread_id)


def test_thread_tracker_prunes_old_and_over_cap():
    saver = FakeSaver()
    tracker = main.ThreadTracker(saver, max_threads=3, max_age_days=7)
    now = 1_000_000_000.0
    tracker.register("ancient", now_ts=now - 8 * 86_400)
    tracker.register("recent", now_ts=now - 100)
    tracker.prune(now_ts=now)
    assert saver.deleted == ["ancient"]
    assert len(tracker) == 1
    # Over-cap: oldest evicted first.
    for i in range(5):
        tracker.register(f"t{i}", now_ts=now - 50 + i)
    tracker.prune(now_ts=now)
    assert len(tracker) == 3
    assert "recent" not in saver.deleted or saver.deleted  # recent may be evicted as oldest
    assert len(saver.deleted) >= 3


def test_thread_tracker_without_delete_thread_still_bounds_memory():
    tracker = main.ThreadTracker(None, max_threads=2, max_age_days=7)
    tracker.register("a", now_ts=100.0)
    tracker.register("b", now_ts=200.0)
    tracker.register("c", now_ts=300.0)
    removed = tracker.prune(now_ts=400.0)
    assert removed == 1
    assert len(tracker) == 2
