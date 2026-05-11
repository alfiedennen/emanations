// viewer-config.example.js
//
// Copy to `viewer-config.js` (gitignored) and fill in your own values.
// Loaded BEFORE stage.js so the renderer picks up window.EMANATIONS_CONFIG
// at startup.
//
// Defaults (used if you leave a key out): the conventional entity names
// from alfiedennen/presence-paradigm. If your committed_room sensor uses
// different entity IDs, set them here.

window.EMANATIONS_CONFIG = {
  // ── HA entity IDs ───────────────────────────────────────────────────
  // These should match whatever your `committed_room` template sensors
  // are named. The reference setup uses one input_text (browser-written
  // by another viewer) and one HA-side template sensor — but both can
  // be plain `sensor.*_committed_room` in your install.
  PERSON_A_ROOM_ENTITY: 'input_text.person_a_committed_room',
  PERSON_B_ROOM_ENTITY: 'sensor.person_b_committed_room',
  PERSON_A_ENTITY:      'person.person_a',
  PERSON_B_ENTITY:      'person.person_b',

  // ── Display labels ──────────────────────────────────────────────────
  // Shown in the per-pane label and the away-corner chip. Change to
  // your household members' first names.
  PERSON_A_LABEL: 'Person A',
  PERSON_B_LABEL: 'Person B',
};
