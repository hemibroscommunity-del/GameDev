# OG part 16: the skill detail pages in the one Bro card (v2.3.6936)

The owner, 2026-12-01: *"Make better use of vertical space within skill detail menu (text gets truncated and wasted space )"*.

## What a tap opens under Bro (measured on a 390 x 844 page and an 844 x 390 one)

| Page | Card box | Before | After |
|---|---|---|---|
| A life skill's page, upright | 122 x 154 | the name cut ("Wood...", "Gem Cut...", "Enchan...": 6 of the 10); ~70 px empty under the one Next line | head = back + whole name; picture 28 px beside Lv and XP; bar; Next (wraps); how it earns XP; More. Scrolls only for Trapping's and Gem Cutting's longer lines |
| A weapon's page (Sword, Bow, Staff), upright | 122 x 154 | the stats list scrolled (12 rows cannot fit); "No sword worn" held its own row | "No sword worn" scrolls with the stats (one more stat row shows); a stat name wraps instead of an ellipsis |
| A life skill's page, sideways | 168 x 52 | Next and More below the card's edge (0 px of the scroller) | the tabs give way (70 px); More in the head; Lv, XP, bar, Next, how it earns scroll under the head |
| A weapon's page, sideways | 168 x 52 | the stats AND the Points button below the card's edge: Points unreachable | the tabs give way; Points in the head; Lv, XP, bar and every stat scroll under it |
| More: the full Life Skills page on a skill | the band | whole, nothing cut | unchanged |

## Choices the owner has not seen (flags)

- Sideways, the Info | Skills tabs hide while a page is open (the back arrow is the way out).
- Upright, a life skill's page now shows the skill's one line of how it earns XP (the Life Skills page's own words), filling the empty band.
- Upright, a life skill's icon and Lv moved under the name (the name needed the head's whole width).

Files: src/ui/mobile/dash/OneBroCard.jsx (Head, WeaponPage, LifePage, and the tabs line only), docs/UI-DESIGN-NOTES.md.
