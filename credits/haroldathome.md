# haroldathome

This repository accompanies the *Emanations* piece at
[haroldathome.com/emanations](https://haroldathome.com/emanations).

haroldathome is a long-running set of domestic experiments wired into a
1930s house in Hastings, England, by Alfie Dennen — with his partner
Elena, an AI named Harold Graves who used to live there, and a small
server in the cellar.

Emanations is the wall-mounted display in the upstairs hallway. It
shows a painting of the room you're currently in. The painting changes
when you change rooms. When both inhabitants are in the same room, the
painting changes again to show them both there together. When they're
in different rooms, the screen splits, and you see two paintings — one
of each.

The reference deployment uses 17 paintings — 6 rooms × ~3 variants —
generated against gpt-image-2 with reference photos. The 3 bundled
demos in `../rooms/` are subset of that set, vetted for public release.
The other 14 stay private to the household.

## Other pieces in the studio

- [alfiedennen/presence-paradigm](https://github.com/alfiedennen/presence-paradigm) — the IRK + radar fusion that produces the per-person committed_room sensors this viewer consumes
- [alfiedennen/wall-display-kit](https://github.com/alfiedennen/wall-display-kit) — the always-on hardening kit for the OLED wall device this viewer typically runs on
- [alfiedennen/the-long-take](https://github.com/alfiedennen/the-long-take) — sibling visualisation of household state, a 24-hour space-time tube of mmWave radar data per room
- [alfiedennen/mr-graves](https://github.com/alfiedennen/mr-graves) — wakeword listener for the same wall device

## Contact

If you build something using this, I'd love to see it. Get in touch
via [alfie@haroldathome.com](mailto:alfie@haroldathome.com).
