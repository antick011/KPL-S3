# KPL Auction — Bidding Rules

This README documents the bidding rules, category base prices, ID/search format, and quick testing notes for the KPL Auction web app.

## Player Categories & Base Prices
- Category `A`: base price = ₹100
- Category `B`: base price = ₹50

Mapping rule used by the app (code-level):
- If a player's `grade` is exactly `"A"` (case-insensitive) → category `A`.
- Otherwise → category `B`.

Note: You can update `data/players.json` directly if you want authoritative `grade` values there — the scripts will honor `grade: "A"` or `grade: "B"`. If JSON is left unchanged, the code maps any non-`A` grade to category `B` for compatibility.

## Bidding Increments (Jump Rules)
The function that computes the next bid is `getNextBidAmount()` in `js/script.js`. The increment rules are:

- If current bid < 100: next bid = current bid + 10
- Else if current bid < 200: next bid = current bid + 20
- Else if current bid < 500: next bid = current bid + 50
- Else: next bid = current bid + 100

Note: The very first placed bid for a player is equal to that player's base price. The increment rules below apply to subsequent bids after the first one.

Examples:
- Player with base price ₹50 (B): first bid → ₹50, next bid → ₹60, then ₹70, ... until ₹100.
- Player with base price ₹100 (A): first bid → ₹100, next bid → ₹120 (100 + 20 rule).
- If current bid is ₹190 → next → ₹210 (190 + 20).
- If current bid is ₹200 → next → ₹250 (200 + 50).
- If current bid is ₹500 → next → ₹600 (500 + 100).

## Search / ID Format
- The app expects/searches players by `category + id` (case-insensitive), e.g. `A94` or `b9`.
- Player display IDs are shown as `A94` or `B9` (category prefix + original id).

## Display Notes
- Player lists show the enforced base price (₹100 for A, ₹50 for B) and the ID with category prefix.
- When a player is loaded in the auction view, `playerBase` displays the base price prefixed with `₹`.

## Where to Change the Rules
- Bidding increments: edit `getNextBidAmount()` in `js/script.js`.
- Category mapping & enforced base prices: see `mapGradeToCategory()` and `categoryBasePrice()` in `js/players.js` and `js/script.js`.

If you want per-category increment rules (e.g., A players jump differently than B), `getNextBidAmount()` can be extended to use `currentPlayer.category` to pick different thresholds/increments.

## Local Storage & Caching

## Quick Local Test
1. From project root (`e:/antick/Projects/kpl`) run a static server: 

```powershell
python -m http.server 8000
```

### Unsold behavior
- When a player is marked as UNSOLD, the app now halves that player's base price (rounded down) and stores the original base price in the `original_baseprice` field in `unsoldPlayers`.
- Example: if a player's base price was `₹100`, marking them unsold will store them with `baseprice: 50` and `original_baseprice: 100`.
- Unsold players are excluded from the active pool while they remain in `unsoldPlayers`. You can remove them from `unsoldPlayers` (via DevTools or a future UI control) to reintroduce them with the halved base price.

2. Open your browser at `http://localhost:8000/players.html` and `http://localhost:8000/index.html`.
3. Verify the tabs show `A` and `B`, entries display `₹100` or `₹50`, and searching by `A94`/`B9` loads the correct player with the expected base price.

## Next Steps / Customization
- If you want a different mapping (for example, treat `M` or `B` grades as `A`), tell me the rule and I will update `mapGradeToCategory()` accordingly.
- If you want different jump thresholds or per-category jumps, specify the desired thresholds and increments and I will patch `getNextBidAmount()`.

---
Created to document the bidding logic and to make it easy to review or change increment rules.
