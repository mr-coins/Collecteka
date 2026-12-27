"""Collecteka discussions. Internal, trusted server interface. Python 3.11+."""
from __future__ import annotations

import math
import secrets
import sqlite3
import time
from urllib.parse import urlsplit

DAY = 86400
REASONS = ("spam", "harassment", "privacy", "misleading", "other")


def required(value, limit=4000):
    if not isinstance(value, str) or not 0 < len(value.strip()) <= limit:
        raise ValueError("Invalid text or length")
    return value.strip()


def link(value):
    url = required(value, 2048)
    parts = urlsplit(url)
    if (parts.scheme != "https" or not parts.hostname or parts.username is not None
            or any(c.isspace() or ord(c) < 32 for c in url) or "\\" in url):
        raise ValueError("Use a public HTTPS source without credentials")
    return url


class Community:
    """Never expose this object or its database directly to a client."""

    def __init__(self, path=":memory:", *, moderators=(), clock=time.time):
        self.db = sqlite3.connect(path)
        self.db.row_factory = sqlite3.Row
        self.clock = clock
        self.mods = frozenset(moderators)
        self.db.executescript("""
        PRAGMA foreign_keys = ON;
        CREATE TABLE IF NOT EXISTS threads (
            id TEXT PRIMARY KEY, topic TEXT NOT NULL, seller TEXT);
        CREATE TABLE IF NOT EXISTS aliases (
            thread TEXT REFERENCES threads, actor TEXT, token TEXT UNIQUE,
            PRIMARY KEY(thread,actor));
        CREATE TABLE IF NOT EXISTS posts (
            id TEXT PRIMARY KEY, thread TEXT REFERENCES threads, actor TEXT,
            display TEXT, anonymous INTEGER, parent TEXT REFERENCES posts,
            body TEXT, source TEXT, posted REAL, hidden INTEGER DEFAULT 0);
        CREATE INDEX IF NOT EXISTS by_thread ON posts(thread,posted);
        CREATE TABLE IF NOT EXISTS votes (
            post TEXT REFERENCES posts, actor TEXT, sign INTEGER CHECK(sign IN (-1,1)),
            voted REAL, PRIMARY KEY(post,actor));
        CREATE TABLE IF NOT EXISTS reports (
            post TEXT REFERENCES posts, actor TEXT, reason TEXT, filed REAL,
            PRIMARY KEY(post,actor));
        CREATE TABLE IF NOT EXISTS handled_reports (
            decision INTEGER REFERENCES decisions, actor TEXT, reason TEXT,
            filed REAL, PRIMARY KEY(decision,actor));
        CREATE TABLE IF NOT EXISTS decisions (
            id INTEGER PRIMARY KEY, post TEXT REFERENCES posts, reviewer TEXT,
            action TEXT, rationale TEXT, decided REAL, until_time REAL);
        CREATE TABLE IF NOT EXISTS evidence (
            post TEXT REFERENCES posts, reviewer TEXT, origin TEXT,
            url TEXT, finding TEXT, note TEXT, checked REAL, PRIMARY KEY(post,reviewer));
        CREATE TABLE IF NOT EXISTS appeals (
            decision INTEGER PRIMARY KEY REFERENCES decisions, note TEXT, filed REAL,
            outcome TEXT, reviewer TEXT, explanation TEXT);
        """)

    def close(self):
        self.db.close()

    def _one(self, sql, *args):
        row = self.db.execute(sql, args).fetchone()
        if row is None:
            raise LookupError("Record not found")
        return row

    def _active(self, actor):
        if actor != required(actor, 128):
            raise ValueError("Use a canonical actor ID")
        if self.db.execute("""
            SELECT 1 FROM decisions d JOIN posts p ON p.id=d.post
            WHERE p.actor=? AND d.until_time>? AND d.action='pause'
            AND NOT EXISTS (SELECT 1 FROM appeals a
                WHERE a.decision=d.id AND a.outcome='reversed')
            """, (actor, self.clock())).fetchone():
            raise PermissionError("Discussion privileges temporarily paused")

    def _post(self, post, include_hidden=False):
        row = self._one("""SELECT p.*, t.topic, t.seller FROM posts p
            JOIN threads t ON p.thread=t.id WHERE p.id=?""", post)
        if row["hidden"] and not include_hidden:
            raise LookupError("Post is hidden")
        return row

    def thread(self, key, topic, *, seller=None):
        """Register a discussion using a stable catalog/lot ID and server topic."""
        key, topic = required(key, 180), required(topic, 120)
        with self.db:
            self.db.execute("INSERT OR IGNORE INTO threads VALUES(?,?,?)",
                            (key, topic, seller))
            t = self._one("SELECT * FROM threads WHERE id=?", key)
            if (t["topic"], t["seller"]) != (topic, seller):
                raise ValueError("Conflicting thread metadata")
        return key

    def post(self, actor, thread, text, *, name=None, incognito=False,
             parent=None, source=None):
        with self.db:
            self._active(actor)
            if parent is not None and self._post(parent)["thread"] != thread:
                raise ValueError("Reply belongs to a different discussion")
            if incognito:
                self.db.execute("""INSERT INTO aliases VALUES(?,?,?)
                    ON CONFLICT(thread,actor) DO NOTHING""",
                    (thread, actor, secrets.token_hex(6)))
                label = self._one("SELECT token FROM aliases WHERE thread=? AND actor=?",
                                  thread, actor)["token"]
            else:
                label = required(name, 80)
            pid = secrets.token_hex(16)
            self.db.execute("""INSERT INTO posts
                (id,thread,actor,display,anonymous,parent,body,source,posted)
                VALUES(?,?,?,?,?,?,?,?,?)""", (pid, thread, actor, label, int(incognito),
                parent, required(text), None if source is None else link(source), self.clock()))
        return pid

    def vote(self, actor, post, sign):
        """+1 helpful, -1 unhelpful, 0 withdraw. A retry cannot add a vote."""
        if type(sign) is not int or sign not in (-1, 0, 1):
            raise ValueError("Bad vote")
        with self.db:
            self._active(actor)
            if self._post(post)["actor"] == actor:
                raise PermissionError("No self votes")
            if sign:
                self.db.execute("""INSERT INTO votes VALUES(?,?,?,?)
                    ON CONFLICT(post,actor) DO UPDATE SET sign=excluded.sign,
                    voted=excluded.voted WHERE votes.sign<>excluded.sign""",
                    (post, actor, sign, self.clock()))
            else:
                self.db.execute("DELETE FROM votes WHERE post=? AND actor=?", (post, actor))

    def _network(self, topic, exclude=None):
        # A directed nomination is a helpful vote. Keep only the latest per pair.
        # Exclude the discussion being ranked to avoid immediate feedback loops.
        rows = self.db.execute("""
            SELECT v.actor AS src,p.actor AS dst,MAX(v.voted) AS last
            FROM votes v JOIN posts p ON v.post=p.id JOIN threads t ON p.thread=t.id
            WHERE t.topic=? AND p.thread IS NOT ? AND p.hidden=0 AND v.sign=1
            AND v.actor IS NOT t.seller AND p.actor IS NOT t.seller
            GROUP BY v.actor,p.actor""", (topic, exclude))
        edges = {(r["src"], r["dst"]): r["last"] for r in rows}
        now = self.clock()
        support = {}
        for (src, dst), stamp in edges.items():
            age = max(0, now - stamp)
            reverse = edges.get((dst, src))
            mutual = reverse is not None and now - reverse < 180 * DAY
            value = math.exp2(-age / (180 * DAY)) * (0.25 if mutual else 1)
            support[dst] = support.get(dst, 0) + value
        return support

    def reputation(self, actor, topic):
        """Private per-topic support, for the actor's own dashboard only."""
        return round(self._network(topic).get(actor, 0), 3)

    def report(self, actor, post, reason):
        if reason not in REASONS:
            raise ValueError("Unknown report category")
        with self.db:
            self._active(actor)
            self._post(post)
            self.db.execute("INSERT OR IGNORE INTO reports VALUES (?,?,?,?)",
                            (post, actor, reason, self.clock()))

    def _reviewer(self, reviewer, row):
        self._active(reviewer)
        if reviewer not in self.mods or reviewer in (row["actor"], row["seller"]):
            raise PermissionError("Independent reviewer required")

    def review(self, reviewer, post, finding, *, origin, source, note):
        """A reviewer checks a particular claim. Origin identifies the original
        work or transaction, shared by mirrors. It is assigned by the curator."""
        if finding not in ("supports", "contradicts", "withdraw"):
            raise ValueError("Invalid finding")
        with self.db:
            self._reviewer(reviewer, self._post(post))
            self.db.execute("""INSERT OR REPLACE INTO evidence VALUES(?,?,?,?,?,?,?)""",
                (post, reviewer, required(origin, 240).casefold(), link(source),
                 finding, required(note, 800), self.clock()))

    def decide(self, reviewer, post, action, why, *, hours=0):
        """Reports alone never cause sanctions. One active decision per post."""
        if (action not in ("dismiss", "hide", "pause") or type(hours) is not int
                or not (1 <= hours <= 168 if action == "pause" else hours == 0)):
            raise ValueError("Use dismiss, hide, or a pause of 1 to 168 hours")
        with self.db:
            self._reviewer(reviewer, self._post(post))
            if self.db.execute("SELECT 1 FROM reports WHERE post=? AND actor=?",
                               (post, reviewer)).fetchone():
                raise PermissionError("A reporter cannot adjudicate their report")
            now = self.clock()
            cur = self.db.execute("INSERT INTO decisions VALUES(NULL,?,?,?,?,?,?)",
                (post, reviewer, action, required(why, 800), now, now + hours * 3600))
            self.db.execute("""INSERT INTO handled_reports
                SELECT ?,actor,reason,filed FROM reports WHERE post=?""", (cur.lastrowid, post))
            self.db.execute("DELETE FROM reports WHERE post=?", (post,))
            if action != "dismiss":
                self.db.execute("UPDATE posts SET hidden=1 WHERE id=?", (post,))
            return cur.lastrowid

    def queue(self, reviewer):
        """Private work queue. No incognito identity lookup."""
        self._active(reviewer)
        if reviewer not in self.mods:
            raise PermissionError("Reviewers only")
        reports = [dict(r) for r in self.db.execute("""
            SELECT post,reason,count(*) AS total FROM reports
            GROUP BY post,reason ORDER BY MIN(filed)""")]
        appeals = [dict(r) for r in self.db.execute("""
            SELECT a.decision,d.post,a.note,d.action,d.rationale,p.body
            FROM appeals a JOIN decisions d ON d.id=a.decision
            JOIN posts p ON p.id=d.post WHERE a.outcome IS NULL ORDER BY a.filed""")]
        return {"reports": reports, "appeals": appeals}

    def notices(self, actor):
        """Private decisions and appeals visible to the affected participant."""
        return [dict(r) for r in self.db.execute("""
            SELECT d.id,d.post,d.action,d.rationale,d.until_time,a.outcome,a.explanation
            FROM decisions d JOIN posts p ON d.post=p.id
            LEFT JOIN appeals a ON a.decision=d.id
            WHERE p.actor=? AND d.action!='dismiss' ORDER BY d.id DESC""", (actor,))]

    def appeal(self, actor, decision, note):
        # Suspended participants must retain their right of appeal.
        d = self._one("""SELECT d.action,p.actor FROM decisions d
            JOIN posts p ON p.id=d.post WHERE d.id=?""", decision)
        if actor != d["actor"] or d["action"] == "dismiss":
            raise PermissionError("Only the affected author can appeal")
        with self.db:
            self.db.execute("INSERT INTO appeals(decision,note,filed) VALUES(?,?,?)",
                            (decision, required(note, 800), self.clock()))

    def resolve(self, reviewer, decision, outcome, why):
        if outcome not in ("reversed", "upheld"):
            raise ValueError("Invalid appeal outcome")
        with self.db:
            d = self._one("SELECT * FROM decisions WHERE id=?", decision)
            self._reviewer(reviewer, self._post(d["post"], True))
            if d["reviewer"] == reviewer or self.db.execute(
                    "SELECT 1 FROM handled_reports WHERE decision=? AND actor=?",
                    (decision, reviewer)).fetchone():
                raise PermissionError("A different reviewer must hear the appeal")
            cur = self.db.execute("""UPDATE appeals SET reviewer=?,outcome=?,explanation=?
                WHERE decision=? AND outcome IS NULL""",
                (reviewer, outcome, required(why, 800), decision))
            if not cur.rowcount:
                raise ValueError("No pending appeal")
            if outcome == "reversed":
                self.db.execute("UPDATE posts SET hidden=0 WHERE id=?", (d["post"],))

    def public(self, thread):
        """Public allow-list. Actor IDs, private reports and reviewer IDs stay server-side."""
        t = self._one("SELECT * FROM threads WHERE id=?", thread)
        graph = self._network(t["topic"], thread)
        results = []
        for p in self.db.execute("SELECT * FROM posts WHERE thread=? ORDER BY posted,rowid",
                                 (thread,)):
            item = {"id": p["id"], "parent": p["parent"], "hidden": bool(p["hidden"])}
            results.append(item)
            if p["hidden"]:
                continue
            score = 0
            now = self.clock()
            for v in self.db.execute("SELECT * FROM votes WHERE post=?", (p["id"],)):
                if v["actor"] == t["seller"]:
                    continue
                weight = 1 + min(0.5, graph.get(v["actor"], 0) / 10)
                score += v["sign"] * weight * math.exp2(-max(0, now-v["voted"])/(180*DAY))
            evidence = [dict(r) for r in self.db.execute("""
                SELECT finding,origin,url,note FROM evidence
                WHERE post=? AND finding!='withdraw' ORDER BY checked, rowid""", (p["id"],))]
            status = "source_provided" if p["source"] else "unreviewed"
            if any(r["finding"] == "contradicts" for r in evidence):
                status = "disputed"
            elif len({r["origin"] for r in evidence}) >= 2 and len({r["url"] for r in evidence}) >= 2:
                status = "corroborated"
            elif evidence:
                status = "source_provided"
            item.update(author=p["display"], incognito=bool(p["anonymous"]), body=p["body"],
                        source=p["source"], helpfulness=round(score, 2),
                        evidence=evidence, status=status)
        return results
