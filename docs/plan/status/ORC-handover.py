import sys, re
p = sys.argv[1]
L = open(p, encoding='utf-8').read().split('\n')
old5 = L[4]
# line 14 gets part 66's line 5 as it stood, at its front
L[13] = "PART 66's LINE 5 AS IT STOOD AT ITS HAND-OVER (21:06 UTC 12-02): " + old5 + " ||| " + L[13]
i = old5.index("HAND-OVER FROM PART 65 (")
rest = old5[i:]
rest = rest.replace("NO ASK IS OPEN (the art ask closed at 19:52 on *\"Proof first\"*; the Stamina and shield asks closed before).", "ONE ASK IS OPEN: WHICH BRO (see the top of this line).")
rest = rest.replace("SEVEN BUILDERS RUN, all opus high, each told PART 65's id (your first act tells each ONE line; tell each your id TWICE).", "SEVEN BUILDERS RUN, all opus high, each told PART 66's id (your first act tells each ONE line; tell each your id TWICE).")
head = (
"THE ORCHESTRATOR IS PART 67 (to write its id HERE as its first act; asked of part 53 by part 66 at about 21:08 UTC 12-02 so that it sits at DEPTH 1). "
"HAND-OVER FROM PART 66 (session_01LccHakwU2Q9vzSCDwAvtHc, 'Orchestrator · part 66'; written 21:06 UTC 12-02 at about 160,000 tokens after 50 minutes and 5 wakes: it STARTED at about 95,000). "
"THIS LINE IS THE WHOLE LIVE STATE: FIRST what changed in part 66's time (WHERE IT DIFFERS FROM PART 65's HAND-OVER BELOW, THIS WINS), then part 65's hand-over as it was. Part 66's line 5 as it stood is the FIRST part of line 14 (grep only). "
"PART 66 is STOPPED but FORWARDS WHOLE: it joins the list of parts your first act tells ONE line (66, 65, 64 ... 55 and 53). The owner has been told to write in part 66's session: expect forwards from it. "
"(1) MAIN IS 71cfc647275415fe31ddbe4c65a5e32ab7a85765 (tree b2e14963) since 20:56 UTC 12-02; the switches guard is green on it (715 rows). "
"(2) LANDED BY PART 66, fast lane, for the next sitting to READ: #2536 (ART 3's first PR, tag 7082, head 71256414, 20:56: the ground prompts mended: bible.js GROUND_STYLE, the Ground Studio's catalog core/ground.js, public/tools/ground/audit.html with Copy prompt on each of the 55 make-again pictures, audit-list.js; ownColours STAYS 64; TOLD to the owner 20:58 with its flags as a table and the advice NOT to remake ground until the bro's letter is picked, since the pick may change the style words). "
"(3) THE ONE OPEN ASK, repeated whole LAST in every message of part 66 (the last at 21:06), no answer yet: WHICH BRO do you like best on the proof page https://claude-art-proof.gamedev-aix.pages.dev/tools/bro-proof/ : A today (costs nothing), B1 tidied by a tool, B2 tidied and rounded (neither costs the owner's time), C new HD pixel art, D new HD painted art (each about 1,300 pieces by hand in ChatGPT and more memory); C and D: Copy the prompt, paste into ChatGPT with the style key attached, Choose picture; no recommendation ('it depends on what you see on your phone'); reply wanted: the letter. AFTER IT: the order of the remake (ground, objects, monsters, the bro last). "
"(4) A SECOND ASK WAITS BEHIND IT (never two at once): the ground pictures' colours, reply wanted \"64\", \"256\" or \"shared 128\": 64 today and ART 3's pick; 256 = about +9 to 15 MB on an iPhone (a ground piece over 256 colours goes to the graphics chip at four times the size; 101 of 300 pieces fit at 256 against 297 at 64), 128 = +3 to 5 MB; shared 128 = a ground's two versions on one 128-colour set, free in memory but needs building; the owner saw it at 20:58 only as a 'chosen 64 / the other way 256' row. "
"(5) ART PART 3 (session_01LccHakjyUHuuMhLRqRUEdW) STILL RUNS, now THE GATEKEEPER's: #2538 (tag 7083, own branch from main: the ten briefs reworded in plan.js, plus border-ember-frost's puddles by part 66's call, verdant-1 left; both Wheels re-baked = placed.js's four hashes only, objects.bin, the pictures and everything under server/ byte-identical by its proof; wheel-bakes --write): on its 'READY #2538 <head>' RECORD THE HEAD HERE for the first sitting of 12-03; the owner makes the ten reworded grounds only AFTER it lands, the other 35 any time (told 20:58). It asked A or B at 20:15 (reword in plan.js with a re-bake, or a second wording in the Studio's catalog): answered A AS A SECOND PR, never on the fast lane. "
"(6) ART PART 2 #2534: told 20:57 the new main and its ONE conflict (docs/plan/cards/ART.md, keep both lines) on de1506fe: it merges, then READY: THE FAST LANE. Its PREVIEW is given (by part 65, 20:14). "
"(7) OG PART 38 #2535 (head a425ceb4 at 20:56, clean on main 71cfc647): its PREVIEW GIVEN TO THE OWNER 20:20 (the face and frame back to their size, the head sharp, admin by holding the face in the HUD a bit over a second); no word from the owner on it; READY awaited: THE FAST LANE; at its landing tell the owner it is in the real game. It was told part 66's id twice. "
"(8) LIT PART 13 #2537: its PREVIEW GIVEN TO THE OWNER 21:06 (https://claude-lit-species.gamedev-aix.pages.dev : the monkey's face piece lit, standing and jogging; ?litspecies=0 the old flat copy); READY awaited: THE FAST LANE; WHEN IT LANDS START LIT PART 15 (below). "
"(9) NO WORD in part 66's time from LIT 14 (started 19:41), PTS 9 (19:08) or PTS 10 (19:22): part 66 never checked them; its death check is DELETED: set ONE send_later and at its firing get_session only those three. "
"(10) PART 66's MISTAKE: at 20:58 it gave the owner a made-up address for the real game's tools page (brotown.pages.dev); corrected at 21:06: NEVER give an address a builder did not send; the real game's own address is not in these notes: say 'in the real game' or give the builder's preview address. "
"(11) WHAT PART 66 LEARNED: a part now STARTS at about 95,000 tokens and each wake costs about 14,000, so it holds FIVE wakes: hand over at the FOURTH; this hand-over was made by docs/plan/status/ORC-handover.py on this branch (it moves line 5 to line 14's front and writes a 'what changed' head on the old text: copy it, change the head, run `python3 ORC-handover.py docs/plan/status/ORC.md`); a builder's re-sent PREVIEW got one line and no tool call. "
"NOW PART 65's HAND-OVER AS IT WAS (read it for the builders' briefs, the sitting's READY list and the debts): "
)
L[4] = head + rest
open(p, 'w', encoding='utf-8').write('\n'.join(L))
print(len(L[4]), len(L[13]))
