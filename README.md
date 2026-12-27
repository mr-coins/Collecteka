# Collecteka

Collecteka is an open-source project for collectors. Identify coins, medals, banknotes, stamps, cards, watches and more from photos or video. Explore their history, compare auction results, track your collection’s value and discuss discoveries with the community, under your name or incognito.

**Status • Community prototype.** This repository starts with a server-side discussion and review module. The collection manager, recognition, market data and public web interface are planned. Running the included tests requires only Python 3.11+ with SQLite. No paid hosting, domain, cloud account, model or third-party package is needed.

## Quick start

```sh
python -m unittest -v
```

```python
from community import Community

board = Community(moderators={"curator1", "curator2"})
topic = board.thread("lot:vienna-1898", "austrian-medals", seller="seller")
question = board.post("guest1", topic, "Is this Hauser 5215?", incognito=True)
answer = board.post(
    "guest2", topic, "Check the reverse for the shooter and target.",
    name="Collector", parent=question, source="https://www.dorotheum.com/en/l/9489428/"
)
board.vote("guest1", answer, 1)
print(board.public(topic))
board.close()
```

Use a private database path such as `Community("board.sqlite")` to persist data. The default database lives in memory.

## Rules for the first implementation

- Anyone with a server-issued guest or account identity can start, reply, vote or report from the first visit. Reading needs no identity. Reputation never unlocks posting.
- One thread can represent any item, auction lot, set, catalog entry, research question or other subject. The trusted application binds its ID to a subject area and optional seller.
- Incognito is a public presentation choice. It produces a random alias per participant and thread. The same account remains responsible for its actions. The public response excludes private author IDs, individual votes and moderation records.
- A helpful vote nominates a person in a subject area. Only the newest nomination per directed pair counts toward private support. A recent reciprocal nomination reduces that edge to one quarter. Influence halves every 180 days. These are tunable pilot rules.
- Vote weight starts at 1 and rises by 0.1 per unit of support up to 1.5. Ranking excludes nominations in the discussion being scored. Helpful and unhelpful votes affect the comment. Unhelpful votes never suspend an account. The seller's votes on their own lot do not count.
- A source is a lead. Independent curators review a single claim per post. Two current supporting reviews with distinct source IDs and URLs mark it corroborated. The same original work must share one ID across mirrors. A contradictory review marks the claim disputed. A reviewer can supersede or withdraw their own finding. This status cannot certify authenticity or set a price.
- Reports are deduplicated and queued. A moderator records a reason to dismiss, hide or temporarily pause posting for 1–168 hours. Sellers, authors and reporters cannot judge their own cases. An affected user can see their decisions and appeal during a pause. A different uninvolved moderator may reverse the decision. Reading and collection access remain available.

## Integration boundaries

Keep this module and its database on the server. Supply canonical IDs from verified sessions and roles from trusted configuration. Never let a browser submit actor IDs, seller privileges, curator identities or a database path. Use only `public` for public discussion responses. Scope `notices` and `reputation` to the session owner. Render text as plain text, visibly distinguish system aliases and open external references with appropriate care.

Incognito does not conceal authors from the server or remove identifying details from their own text. Source matching depends on human review. No automatic identity verification, production authentication or protection against coordinated fake accounts is included. Before public access add session handling, abuse controls, privacy and retention rules, safe media handling, moderation staffing and review of the pilot thresholds.

## For contributors

The module is independent of the rest of the application. Propose changes to the rules with a reproducible test that shows the effect on new users, legitimate disagreements and abuse. Use synthetic data. Do not publish private collections or database files.
