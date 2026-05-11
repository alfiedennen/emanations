/*
 * Emanations Here view — multi-person stage renderer. 2026-04-24.
 *
 * Subscribes to HA for:
 *   - input_text.person_a_committed_room   (written by room.js v8.4+ on every commit)
 *   - sensor.person_b_committed_room       (HA-side template sensor, scanner MAC → room)
 *   - person.person_a                (home/not_home + last_changed)
 *   - person.person_b                       (home/not_home + last_changed)
 *
 * Derives one of three viewport states and renders accordingly:
 *   together(room)    — both home, same room → full-screen <slug>-both.png
 *   apart(A, E)       — both home, different rooms → split-screen
 *                        left/top = <A>.png         (Alfie alone variant)
 *                        right/bot = <E>-person-b.png  (Elena alone variant)
 *   one-home(who, R)  — one home one away → full-screen of home person,
 *                        corner chip for the away one ("Alfie out since HH:MM")
 *
 * Special case: OFFICE always renders `office.png` regardless of state.
 * No office-both or office-person-b exists — deleted per a 2026-04-24 design call.
 *
 * Orientation adapts to aspect: landscape = side-by-side, portrait = stacked.
 *
 * This module is independent of room.js's v8.4 fusion. Both connect to HA
 * via separate WebSocket connections using the same haToken resolution.
 * Runs on top of the existing #scene-a/#scene-b layer (which room.js still
 * paints for its own back-compat rendering; we overlay everything).
 */
(function () {
  'use strict';

  const VERSION = 'stage-v1';

  // ── CONFIG ────────────────────────────────────────────────────────
  const WS_URL = (location.protocol === 'https:' ? 'wss' : 'ws')
               + '://' + location.host + '/api/websocket';
  const HA_TOKEN_BAKED = 'REPLACE_ME_WITH_HA_TOKEN';

  // Per-deployment config — see viewer-config.example.js. With sensible
  // defaults so a fresh clone runs against the recommended entity names.
  const cfg = window.EMANATIONS_CONFIG || {};
  const PERSON_A_ROOM_ENTITY = cfg.PERSON_A_ROOM_ENTITY || 'input_text.person_a_committed_room';
  const PERSON_B_ROOM_ENTITY = cfg.PERSON_B_ROOM_ENTITY || 'sensor.person_b_committed_room';
  const PERSON_A_ENTITY      = cfg.PERSON_A_ENTITY      || 'person.person_a';
  const PERSON_B_ENTITY      = cfg.PERSON_B_ENTITY      || 'person.person_b';
  const PERSON_A_LABEL       = cfg.PERSON_A_LABEL       || PERSON_A_LABEL + "";
  const PERSON_B_LABEL       = cfg.PERSON_B_LABEL       || PERSON_B_LABEL + "";

  // Room name (from either source) → image slug for `rooms/<slug>{,-person-b,-both}.png`.
  // Accept capitalized names (v8.3 room.js emits these) AND HA area IDs
  // (Bermuda may leak through as person_a_office etc.).
  const ROOM_TO_SLUG = {
    'Living Room':   'living-room',
    'Office':        'office',
    'Kitchen':       'kitchen',
    'Bedroom':       'bedroom',
    'Hallway':       'hallway',
    'Library':       'library',
    'person_a_office': 'office',
    'living_room':   'living-room',
    'Front Hallway': 'hallway',
    'front_hallway': 'hallway',
    'bedroom':       'bedroom',
    'kitchen':       'kitchen',
    'library':       'library',
  };

  // Room name → pretty label for corner chips.
  const ROOM_LABEL = {
    'living-room': 'Living Room',
    'office':      'Office',
    'kitchen':     'Kitchen',
    'bedroom':     'Bedroom',
    'hallway':     'Hallway',
    'library':     'Library',
  };

  // Cache-bust suffix on every image URL. Bumped manually when we
  // redeploy the painting set — bump this number, ship stage.js, browsers
  // re-fetch once, then the new URLs become the normal cache key.
  // Reverted from `Date.now()` on 2026-04-25 — that re-fetched ~50MB of
  // PNGs on every wall-tablet page load and was hammering the Fire HD's
  // already-marginal battery + bandwidth budget.
  const CACHE_BUST = '?v=4';

  const OFFICE_FALLBACK = 'rooms/office.png' + CACHE_BUST;   // Office: one image for every state.

  // ── TOKEN RESOLUTION ──────────────────────────────────────────────
  let haToken = null;
  async function resolveHaToken() {
    try {
      const p = window.parent;
      if (p && p !== window && p.hassConnection) {
        const resolved = await p.hassConnection;
        const auth = resolved && (resolved.auth || (resolved.options && resolved.options.auth));
        const tok = auth && (auth.accessToken || (auth.data && auth.data.access_token));
        if (tok) return tok;
      }
    } catch (e) {}
    try {
      const p = window.parent;
      const ls = (p && p !== window) ? p.localStorage : window.localStorage;
      const raw = ls && ls.getItem('hassTokens');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.access_token) return parsed.access_token;
      }
    } catch (e) {}
    const sentinel = 'REPLACE_ME_' + 'WITH_HA_TOKEN';
    if (HA_TOKEN_BAKED && HA_TOKEN_BAKED !== sentinel) return HA_TOKEN_BAKED;
    return null;
  }

  // ── STATE ─────────────────────────────────────────────────────────
  const state = {
    personARoom: null,       // e.g. 'Living Room'
    personBRoom: null,
    personAHome: false,
    personBHome: false,
    personALastChanged: null, // ISO timestamp of person state change
    personBLastChanged: null,
  };

  // ── DOM ───────────────────────────────────────────────────────────
  let stage, personAPane, personBPane;
  let personAImg, personBImg;
  let personALabel, personBLabel;
  let awayChip;

  function ensureDom() {
    // Build the stage overlay on top of room.js's existing scene-a/scene-b.
    if (document.getElementById('stage')) return;

    const s = document.createElement('div');
    s.id = 'stage';
    s.innerHTML = `
      <div class="pane person-a-pane" id="pane-person-a">
        <div class="pane-image" id="pane-person-a-image"></div>
        <div class="pane-label" id="pane-person-a-label"></div>
      </div>
      <div class="pane person-b-pane" id="pane-person-b">
        <div class="pane-image" id="pane-person-b-image"></div>
        <div class="pane-label" id="pane-person-b-label"></div>
      </div>
      <div class="away-chip" id="away-chip"></div>
    `;
    document.body.appendChild(s);

    stage      = s;
    personAPane  = document.getElementById('pane-person-a');
    personBPane  = document.getElementById('pane-person-b');
    personAImg   = document.getElementById('pane-person-a-image');
    personBImg   = document.getElementById('pane-person-b-image');
    personALabel = document.getElementById('pane-person-a-label');
    personBLabel = document.getElementById('pane-person-b-label');
    awayChip   = document.getElementById('away-chip');

    // Inject the stage CSS
    const style = document.createElement('style');
    style.textContent = STAGE_CSS;
    document.head.appendChild(style);

    // Hide the legacy scene layers — room.js paints them, we don't want them visible.
    const sa = document.getElementById('scene-a');
    const sb = document.getElementById('scene-b');
    if (sa) sa.style.display = 'none';
    if (sb) sb.style.display = 'none';
  }

  const STAGE_CSS = `
#stage {
  position: fixed; inset: 0;
  display: flex;
  background: #0a0b0d;
  z-index: 10;
  overflow: hidden;
}
/* Landscape: side-by-side. Portrait: stacked. */
@media (orientation: landscape) { #stage { flex-direction: row; } }
@media (orientation: portrait)  { #stage { flex-direction: column; } }

.pane {
  flex: 1 1 50%;
  position: relative;
  overflow: hidden;
  transition: flex-basis 900ms cubic-bezier(0.4, 0, 0.2, 1),
              flex-grow  900ms cubic-bezier(0.4, 0, 0.2, 1),
              opacity    500ms ease;
}
.pane-image {
  position: absolute; inset: 0;
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
  background-color: #0a0b0d;
  transition: opacity 800ms ease;
}
.pane-label {
  position: absolute;
  bottom: 14px; left: 14px;
  padding: 6px 10px;
  background: rgba(10, 11, 13, 0.55);
  color: rgba(232, 225, 212, 0.88);
  font-family: 'Cormorant Garamond', Georgia, serif;
  font-style: italic;
  font-size: clamp(14px, 1.6vw, 22px);
  letter-spacing: 0.03em;
  border-radius: 3px;
  backdrop-filter: blur(8px);
  opacity: 0;
  transition: opacity 500ms ease 300ms;
  pointer-events: none;
}
.pane-label.visible { opacity: 1; }

/* ── Together: one pane goes full-width; the other collapses away.
   In landscape we merge to row (Elena pane zeros out); in portrait same. */
#stage.together .person-a-pane { flex-basis: 100%; flex-grow: 1; }
#stage.together .person-b-pane { flex-basis: 0%;   flex-grow: 0; opacity: 0; }

/* ── One away: the away pane dims + desaturates. */
.pane.away .pane-image { opacity: 0.25; filter: saturate(0.25) brightness(0.5); }

/* ── Unknown at home: pane is present but image is a soft dim neutral. */
.pane.unlocated .pane-image { opacity: 0.5; filter: saturate(0.6); }

/* ── Corner chip for away person (shown only in one-home state). */
.away-chip {
  position: fixed; bottom: 18px; right: 18px;
  padding: 8px 14px;
  background: rgba(10, 11, 13, 0.65);
  color: rgba(217, 167, 88, 0.88);  /* warm amber */
  font-family: 'Cormorant Garamond', Georgia, serif;
  font-style: italic;
  font-size: clamp(13px, 1.4vw, 18px);
  letter-spacing: 0.05em;
  border-radius: 3px;
  backdrop-filter: blur(10px);
  opacity: 0;
  transition: opacity 600ms ease;
  pointer-events: none;
  z-index: 20;
}
.away-chip.visible { opacity: 1; }

/* Status strip from room.js — keep it visible on top of the stage */
.status { z-index: 50 !important; }
.proof-dot { z-index: 60 !important; }
`;

  // ── RENDERING ─────────────────────────────────────────────────────
  function slugFor(room) {
    if (!room) return null;
    return ROOM_TO_SLUG[room] || ROOM_TO_SLUG[room.toLowerCase?.() || room] || null;
  }

  function labelFor(room) {
    const slug = slugFor(room);
    return slug ? ROOM_LABEL[slug] : '';
  }

  function imgTogetherFor(slug) {
    if (!slug) return null;
    if (slug === 'office') return OFFICE_FALLBACK;
    return `rooms/${slug}-both.png${CACHE_BUST}`;
  }
  function imgPersonAFor(slug) {
    if (!slug) return null;
    if (slug === 'office') return OFFICE_FALLBACK;
    return `rooms/${slug}.png${CACHE_BUST}`;
  }
  function imgPersonBFor(slug) {
    if (!slug) return null;
    if (slug === 'office') return OFFICE_FALLBACK;
    return `rooms/${slug}-person-b.png${CACHE_BUST}`;
  }

  function setPane(imageEl, labelEl, imgUrl, labelText) {
    if (imgUrl) {
      imageEl.style.backgroundImage = `url("${imgUrl}")`;
    } else {
      imageEl.style.backgroundImage = 'none';
    }
    if (labelText) {
      labelEl.textContent = labelText;
      labelEl.classList.add('visible');
    } else {
      labelEl.classList.remove('visible');
    }
  }

  function awaySinceText(iso) {
    if (!iso) return '';
    try {
      const t = new Date(iso);
      const now = new Date();
      const sameDay = t.toDateString() === now.toDateString();
      const hm = t.toTimeString().slice(0, 5);
      if (sameDay) return `since ${hm}`;
      const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
      return `since ${days[t.getDay()]} ${hm}`;
    } catch (e) { return ''; }
  }

  function render() {
    if (!stage) return;

    const personASlug = slugFor(state.personARoom);
    const personBSlug = slugFor(state.personBRoom);
    const personALocated = state.personAHome && personASlug;
    const personBLocated = state.personBHome && personBSlug;

    // ── State: together (both home, same room) ───────────────────
    if (personALocated && personBLocated && personASlug === personBSlug) {
      stage.classList.add('together');
      personAPane.classList.remove('away', 'unlocated');
      personBPane.classList.remove('away', 'unlocated');
      setPane(personAImg, personALabel, imgTogetherFor(personASlug), labelFor(personASlug));
      awayChip.classList.remove('visible');
      return;
    }

    // ── Otherwise: split-screen, each pane shows its person ──────
    stage.classList.remove('together');

    // Alfie pane
    if (personALocated) {
      personAPane.classList.remove('away', 'unlocated');
      setPane(personAImg, personALabel, imgPersonAFor(personASlug), `Alfie · ${labelFor(personASlug)}`);
    } else if (state.personAHome) {
      personAPane.classList.remove('away');
      personAPane.classList.add('unlocated');
      setPane(personAImg, personALabel, imgPersonAFor('hallway'), PERSON_A_LABEL + " · somewhere at home");
    } else {
      personAPane.classList.remove('unlocated');
      personAPane.classList.add('away');
      setPane(personAImg, personALabel, null, `Alfie · away ${awaySinceText(state.personALastChanged)}`);
    }

    // Elena pane
    if (personBLocated) {
      personBPane.classList.remove('away', 'unlocated');
      setPane(personBImg, personBLabel, imgPersonBFor(personBSlug), `Elena · ${labelFor(personBSlug)}`);
    } else if (state.personBHome) {
      personBPane.classList.remove('away');
      personBPane.classList.add('unlocated');
      setPane(personBImg, personBLabel, imgPersonBFor('hallway'), PERSON_B_LABEL + " · somewhere at home");
    } else {
      personBPane.classList.remove('unlocated');
      personBPane.classList.add('away');
      setPane(personBImg, personBLabel, null, `Elena · away ${awaySinceText(state.personBLastChanged)}`);
    }

    // ── Corner chip: only show when EXACTLY ONE is away (i.e. one-home state)
    if (state.personAHome !== state.personBHome) {
      const who = state.personAHome ? PERSON_B_LABEL + "" : PERSON_A_LABEL + "";
      const whenIso = state.personAHome ? state.personBLastChanged : state.personALastChanged;
      awayChip.textContent = `${who} away ${awaySinceText(whenIso)}`.trim();
      awayChip.classList.add('visible');
    } else {
      awayChip.classList.remove('visible');
    }
  }

  // ── WEBSOCKET ─────────────────────────────────────────────────────
  function applyState(entityId, stateObj) {
    if (!stateObj) return;
    const v = stateObj.state;
    if (entityId === PERSON_A_ROOM_ENTITY) {
      state.personARoom = (v && v !== 'unknown' && v !== 'unavailable' && v !== 'away') ? v : null;
    } else if (entityId === PERSON_B_ROOM_ENTITY) {
      state.personBRoom = (v && v !== 'unknown' && v !== 'unavailable' && v !== 'away') ? v : null;
    } else if (entityId === PERSON_A_ENTITY) {
      state.personAHome = (v === 'home');
      state.personALastChanged = stateObj.last_changed || state.personALastChanged;
    } else if (entityId === PERSON_B_ENTITY) {
      state.personBHome = (v === 'home');
      state.personBLastChanged = stateObj.last_changed || state.personBLastChanged;
    }
  }

  let ws, msgId = 1;
  function connect() {
    ws = new WebSocket(WS_URL);
    ws.onopen  = () => {};
    ws.onclose = () => setTimeout(connect, 4000);
    ws.onerror = (e) => console.error('[stage] ws err', e);
    ws.onmessage = (evt) => {
      const msg = JSON.parse(evt.data);
      if (msg.type === 'auth_required') {
        if (!haToken) { console.error('[stage] no HA token'); return; }
        ws.send(JSON.stringify({ type: 'auth', access_token: haToken }));
      } else if (msg.type === 'auth_invalid') {
        console.error('[stage] HA rejected token');
      } else if (msg.type === 'auth_ok') {
        ws.send(JSON.stringify({
          id: msgId++, type: 'subscribe_events', event_type: 'state_changed'
        }));
        ws.send(JSON.stringify({ id: msgId++, type: 'get_states' }));
      } else if (msg.type === 'event' && msg.event && msg.event.event_type === 'state_changed') {
        const d = msg.event.data;
        if ([PERSON_A_ROOM_ENTITY, PERSON_B_ROOM_ENTITY, PERSON_A_ENTITY, PERSON_B_ENTITY].includes(d.entity_id)) {
          applyState(d.entity_id, d.new_state);
          render();
        }
      } else if (msg.type === 'result' && Array.isArray(msg.result)) {
        for (const st of msg.result) {
          if ([PERSON_A_ROOM_ENTITY, PERSON_B_ROOM_ENTITY, PERSON_A_ENTITY, PERSON_B_ENTITY].includes(st.entity_id)) {
            applyState(st.entity_id, st);
          }
        }
        render();
        console.info('[stage] primed:', { ...state });
      }
    };
  }

  // ── BOOT ──────────────────────────────────────────────────────────
  async function boot() {
    haToken = await resolveHaToken();
    ensureDom();
    render();        // initial empty render so the layout is up immediately
    connect();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  // Expose for debugging
  window.__stage = { state, render, VERSION };
})();
