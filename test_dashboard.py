"""Basic behavioral checks using only synthetic data."""

import json
import sqlite3
import tempfile
import unittest
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path

from dashboard import DailyTotals, session


class DashboardTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.db = Path(temp.name) / "fixture.sqlite"
        self.cache = DailyTotals(Path(temp.name) / "counts.json")
        self.start = int(datetime(2026, 1, 2, 10).timestamp() * 1000)
        with closing(sqlite3.connect(self.db)) as db:
            db.execute("CREATE TABLE History(timestamp, numWords, duration, status, platform, transcriptOrigin)")
            for offset, n, length, status, platform, origin in [
                (-36001, 50, 5, "formatted", "desktop", None),
                (-20, 7, 5, "formatted", "desktop", None),
                (0, 10, 10, "formatted", "desktop", None),
                (90, 90, 30, "formatted", "desktop", "dictation"),
                (130, 12, 6, "dismissed", "desktop", None),
                (140, 11, 6, "formatted", "mobile", None),
                (150, 21, 7, "formatted", "desktop", "extension_paste"),
            ]:
                utc = datetime.fromtimestamp(self.start / 1000 + offset, timezone.utc)
                stamp = utc.strftime("%Y-%m-%d %H:%M:%S.000 +00:00")
                db.execute("INSERT INTO History VALUES (?, ?, ?, ?, ?, ?)",
                           (stamp, n, length, status, platform, origin))
            db.commit()

    def read(self, start_offset=0):
        return session(self.start + start_offset * 1000, self.start + 200_000,
                       self.db, self.cache)

    def test_weighted_speed_ignores_breaks_and_missing_cache(self):
        result = self.read()
        self.assertEqual(len(result["recordings"]), 2)
        self.assertEqual(result["recordingMs"], 40000)
        self.assertEqual(result["wpm"], 150)
        self.assertIsNone(result["daily"])

    def test_reset_excludes_earlier_starts(self):
        self.assertEqual(self.read(10)["wpm"], 180)
        self.assertIsNone(self.read(100)["wpm"])

    def test_mac_today_survives_reset_without_insights(self):
        before, after = self.read(), self.read(160)
        self.assertEqual(before["macToday"], 107)
        self.assertEqual(after["macToday"], 107)
        self.assertEqual(after["recordings"], [])
        self.assertIsNone(after["daily"])

    def test_resuming_after_midnight_includes_the_new_days_recordings(self):
        midnight = int(datetime(2026, 1, 2).timestamp() * 1000)
        result = session(midnight - 1000, self.start + 200_000, self.db, self.cache)
        self.assertEqual(result["since"], midnight)
        self.assertEqual([row[1] for row in result["recordings"]], [7, 10, 90])
        self.assertEqual(result["macToday"], 107)
        next_day = int(datetime(2026, 1, 3).timestamp() * 1000)
        self.assertEqual(session(midnight, next_day, self.db, self.cache)["macToday"], 0)

    def test_daily_counts_are_separate(self):
        day = dict(date="2026-01-02", desktop_words=400, mobile_words=40)
        self.cache.path.write_text(json.dumps({
            "snapshot": {"ownerUuid": "fixture", "heatmap": {"days": [day]}}
        }))
        result = self.read()
        self.assertEqual(result["macToday"], 107)
        self.assertEqual(result["daily"]["pc"] + result["daily"]["phone"], 440)
        self.assertEqual(result["wpm"], 150)
        restarted = DailyTotals(self.cache.path).read(day["date"])
        self.assertNotEqual(result["daily"]["instance"], restarted["instance"])
