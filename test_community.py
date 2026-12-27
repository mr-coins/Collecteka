import json
import tempfile
import unittest

from community import Community, DAY


class TestCommunity(unittest.TestCase):
    def setUp(self):
        self.now = 1000 * DAY
        self.c = Community(moderators={"mod1", "mod2", "mod3", "owner"},
                           clock=lambda: self.now)
        self.addCleanup(self.c.close)
        self.c.thread("coin:1", "roman")
        self.c.thread("lot:1", "roman", seller="owner")
        self.c.thread("stamp:1", "stamps")
        self.p = self.c.post("private-id", "coin:1", "A denarius?", name="Hidden Name",
                             incognito=True)

    def first(self):
        return self.c.public("coin:1")[0]

    def test_day_one_and_guest_reply(self):
        self.c.post("guest", "coin:1", "I see a wreath", parent=self.p, name="New")
        self.c.vote("guest", self.p, 1)
        self.assertEqual(self.first()["helpfulness"], 1)
        self.assertEqual(self.c.public("coin:1")[1]["parent"], self.p)

    def test_incognito_identity_stays_on_server(self):
        self.c.post("private-id", "coin:1", "More details", incognito=True, parent=self.p)
        self.c.post("private-id", "lot:1", "Other topic", incognito=True)
        rows = self.c.public("coin:1")
        self.assertEqual(rows[0]["author"], rows[1]["author"])
        self.assertNotEqual(rows[0]["author"], self.c.public("lot:1")[0]["author"])
        for secret in ["private-id", "Hidden Name", "actor", "authorId"]:
            self.assertNotIn(secret, json.dumps(rows))

    def test_self_vote_and_cross_thread(self):
        with self.assertRaises(PermissionError):
            self.c.vote("private-id", self.p, 1)
        with self.assertRaises(ValueError):
            self.c.post("b", "lot:1", "Wrong lot", name="B", parent=self.p)
        with self.assertRaises(ValueError):
            self.c.thread("coin:1", "stamps")

    def test_retries_and_vote_changes(self):
        self.c.vote("b", self.p, 1)
        self.c.vote("b", self.p, 1)
        self.assertEqual(self.first()["helpfulness"], 1)
        self.c.vote("b", self.p, -1)
        self.assertEqual(self.first()["helpfulness"], -1)
        self.c.vote("b", self.p, 0)
        self.assertEqual(self.first()["helpfulness"], 0)

    def test_repeated_pair_and_mutual_nominations(self):
        for i in range(10):
            q = self.c.post("private-id", "coin:1", str(i), incognito=True)
            self.c.vote("b", q, 1)
        self.assertEqual(self.c.reputation("private-id", "roman"), 1)
        q = self.c.post("b", "coin:1", "Thanks", name="B")
        self.c.vote("private-id", q, 1)
        self.assertEqual(self.c.reputation("private-id", "roman"), .25)

    def test_topic_and_weight_cap(self):
        for i in range(30):
            self.c.vote(str(i), self.p, 1)
        for thread, weight in [("lot:1", 1.5), ("stamp:1", 1)]:
            q = self.c.post("b", thread, "Check date", name="B")
            self.c.vote("private-id", q, 1)
            self.assertEqual(self.c.public(thread)[0]["helpfulness"], weight)
        q = self.c.post("b", "coin:1", "Thanks", name="B")
        self.c.vote("private-id", q, 1)
        self.assertEqual(self.c.public("coin:1")[-1]["helpfulness"], 1)

    def test_decay_and_no_vote_refresh(self):
        self.c.vote("b", self.p, 1)
        self.now += 180 * DAY
        self.c.vote("b", self.p, 1)
        self.assertEqual(self.first()["helpfulness"], .5)
        self.assertEqual(self.c.reputation("private-id", "roman"), .5)

    def test_seller_cannot_promote_or_judge_own_lot(self):
        q = self.c.post("b", "lot:1", "This looks different", name="B")
        self.c.vote("owner", q, -1)
        self.assertEqual(self.c.public("lot:1")[0]["helpfulness"], 0)
        with self.assertRaises(PermissionError):
            self.c.decide("owner", q, "hide", "Seller disagrees")
        with self.assertRaises(PermissionError):
            self.c.review("owner", q, "supports", origin="x",
                          source="https://example.org/lot", note="My lot")

    def test_reports_and_disagreement_are_not_sanctions(self):
        for i in range(100):
            self.c.vote(str(i), self.p, -1)
            self.c.report(str(i), self.p, "misleading")
            self.c.report(str(i), self.p, "spam")
        self.assertEqual(self.c.queue("mod1")["reports"][0]["total"], 100)
        self.assertEqual(self.first()["status"], "unreviewed")
        self.c.post("private-id", "coin:1", "Correction", incognito=True)
        self.c.decide("mod1", self.p, "dismiss", "Legitimate question")
        self.assertFalse(self.c.queue("mod1")["reports"])

    def test_fact_review_requires_separate_origins_and_reviewers(self):
        def review(who, origin, finding="supports"):
            self.c.review(who, self.p, finding, origin=origin, note="Date inspected",
                          source="https://example.org/" + who)
        for i in range(10):
            self.c.vote(str(i), self.p, 1)
        self.assertEqual(self.first()["status"], "unreviewed")
        review("mod1", "Lot 42")
        review("mod2", "LOT 42")
        self.assertEqual(self.first()["status"], "source_provided")
        review("mod2", "Museum inventory")
        self.assertEqual(self.first()["status"], "corroborated")
        review("mod3", "Correction", "contradicts")
        self.assertEqual(self.first()["status"], "disputed")
        review("mod3", "Correction", "withdraw")
        self.assertEqual(self.first()["status"], "corroborated")

    def test_pause_and_independent_appeal(self):
        self.c.report("mod3", self.p, "spam")
        with self.assertRaises(PermissionError):
            self.c.decide("mod3", self.p, "hide", "My own report")
        d = self.c.decide("mod1", self.p, "pause", "Spam", hours=24)
        self.assertNotIn("body", self.first())
        with self.assertRaises(PermissionError):
            self.c.post("private-id", "lot:1", "test", incognito=True)
        self.assertEqual(self.c.notices("private-id")[0]["id"], d)
        self.c.appeal("private-id", d, "Coin question, not spam")
        self.assertNotIn("private-id", json.dumps(self.c.queue("mod2")))
        for reviewer in ("mod1", "mod3"):
            with self.assertRaises(PermissionError):
                self.c.resolve(reviewer, d, "upheld", "No")
        self.c.resolve("mod2", d, "reversed", "Mistake")
        self.assertFalse(self.first()["hidden"])
        self.c.post("private-id", "coin:1", "Thank you", incognito=True)
        with self.assertRaises(ValueError):
            self.c.resolve("mod2", d, "upheld", "Again")

    def test_automatic_expiry_and_private_queue(self):
        with self.assertRaises(PermissionError):
            self.c.queue("visitor")
        with self.assertRaises(PermissionError):
            self.c.decide("b", self.p, "hide", "No")
        self.c.decide("mod1", self.p, "pause", "Spam", hours=1)
        self.now += 3600
        self.c.post("private-id", "coin:1", "Back", incognito=True)
        self.assertTrue(self.first()["hidden"])

    def test_persistence(self):
        with tempfile.TemporaryDirectory() as folder:
            c = Community(folder + "/test.sqlite")
            c.thread("watch:1", "watches")
            c.post("a", "watch:1", "Seiko", incognito=True)
            before = c.public("watch:1")
            c.close()
            c = Community(folder + "/test.sqlite")
            self.assertEqual(c.public("watch:1"), before)
            c.close()

    def test_bad_inputs(self):
        with self.assertRaises(ValueError):
            self.c.post("b", "coin:1", " ", name="B")
        for url in ["javascript:alert(1)", "https://me:pw@example.org", "http://example.org"]:
            with self.assertRaises(ValueError):
                self.c.post("b", "coin:1", "source", name="B", source=url)


if __name__ == "__main__":
    unittest.main()
