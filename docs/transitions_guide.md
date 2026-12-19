# Scene transitions guide — NUBU 9:16 clips

Written 2026-12-05 for EP11. In EP11 every cut zoomed into rain glass, and the owner found it too dizzying.
Use this guide before choosing transitions for any clip. 30 fps everywhere; "f" means frames.

## Comfort rules (phone, vertical, held close to the face)

1. **Don't repeat one transition.** Use a different transition at each cut. Never put the same scale/zoom move on two cuts in a row.
2. **Allow at most one zoom per clip, and keep it gentle.** A zoom here means the camera scales into or out of something. Repeated grow/shrink scaling is a known motion-sickness trigger in accessibility guidance (Mass.gov). Keep any digital scale under about 1.1× per second.
3. **Prefer horizontal motion.** Vertical and scaling motion are more nauseating than horizontal, and a close screen makes it worse. Whips and wipes should move left↔right.
4. **Keep transitions medium speed.** Very fast transitions jar the viewer and very slow ones drag. Most transitions should last 12–36 f. Use 45 f or more only on an emotional bar of music.
5. **No flash and no white frame.** A light-led transition may lift brightness by at most about 35 %, using screen blend, and must never reach full white (NUBU long-take rule).
6. **Rain and light must keep moving through the cut.** Never hold a frozen plate. If a shot needs more time than its plate has, slow the plate with frame blending (0.35–0.8× is fine for bokeh and rain glass).
7. **Cut on a reason.** A cut needs a cause: a look, a sound, a light, an action, or a music change. Don't cut on every beat. Cut on a motion peak or a chord change.
8. **Characters follow the picture.** Whatever the plate does (scale, blur, mask), the character layer must get the same treatment, so each shot's plate and its characters share one layer.

## Catalogue

| Transition | What it is | When to use (story) | Timing | NUBU pipeline |
|---|---|---|---|---|
| Hard cut / cut on action | Cut in the middle of a motion: a turn, a stand-up, a wave | Energy, continuity, a shift inside one scene | 0 f; cut 2–4 f after the motion starts | Change the plate in `seek`; continue the pose from the same frame |
| Match cut (graphic/shape) | Similar shape or composition in the same place in both shots, e.g. window→window or moon→lamp | Linking two people or places ("same feeling, different room") | Hard cut, or a dissolve of 8–18 f | Line the two shapes up on the same screen area, shifting the shot ≤ 30 px if needed |
| Motion-direction match | The movement leaving shot A continues in the same direction in shot B | Journeys; parallel lives | Cut on the motion | Characters keep their screen direction |
| Foreground/object wipe | Something dark passes close to the lens (a seat back, pole, door, person) and the new shot is behind it | Travel, bus or train, passing through a space | 15–20 f, horizontal, eased | `fx` svg blurred dark shape + `clip-path: inset()` on the incoming layer that follows the bar |
| Light wipe / light iris | A light in shot A (phone, lamp, headlights, sun) blooms and the next shot opens from it | Screens, hope, "the light of the song" | 18–30 f; bloom ≤ 0.35 | `mask-image: radial-gradient` growing from the light + a soft screen-blend glow circle |
| Rack focus (focus pull) | Shot A drifts out of focus, shot B comes into focus (through rain or glass) | Inner feeling, memory, "the world blurs" | 24–36 f; blur up to about 14 px | Layer `filter: blur()` plus a tiny scale (1 + blur/600) to hide dark edges |
| Dissolve on music | Cross-fade that starts on a chord or bar change | Time passing; emotional turn; quiet lull | 24–48 f (45+ only for big emotion). Avoid a sharp lyric or beat **inside** it | Layer opacity with smoothstep; put the start on a bar (EP11 bed: BAR = 3.75 s) |
| Sky (or ceiling) tilt | Tilt up to empty sky, then tilt down into the new place (invisible cut) | Big place change, ending | 30–50 f each way | Bake into the 3D camera (EP11 42.0 s) |
| Whip pan | Fast horizontal pan with blur into the next shot | Comedy, energy, "meanwhile" (not for sad clips) | 6–10 f | Horizontal translate + motion blur on both layers; ≤ 1 per clip |
| J-cut / L-cut | Sound leads into the next picture (J) or trails over it (L) | Pull the viewer forward; soften a hard picture cut | Sound 0.3–1 s ahead or behind | Shift SFX/ambience in compose; voice timing never changes |
| Glass/zoom push | Push into a texture (rain glass, fabric) and out into the next shot | Once, at the most important threshold | 24–36 f, max ~1.5× | 3D camera or `zoomGroup`; **once per clip** |

## How it works in our pipeline (EP11 pattern, `episodes/ep11_song_beside_us/chars/layer11.js`)

- `SH` table, one entry per shot: `vis` is the screen window the shot is drawn in (it overlaps its neighbours during transitions). `pt(t)` maps screen time to plate time and uses only the *wide* plate frames. `draw(t, pt)` draws the characters.
- `cut(t)` returns the layers back-to-front, each with css `{opacity, blur, mask, clip}`, plus an `fx` svg on top (bars, glows).
- Each layer is a div holding two plate `<img>`s for frame blending and the character svg. A transition therefore moves the plate and its characters together.
- To change transitions you edit `cut()` only. Re-rendering the 3D plates isn't needed unless a cut needs a new camera move. Ask the owner first, because that costs budget.
- When planning the 3D, end each shot with 1–2 s of usable wide frames past the cut point (handles), so 2D transitions have material to overlap.

## Stills check before sending

Use 5 frames per cut (before, 25 %, 50 %, 75 %, after) on one sheet. For each cut, check:
- no frame is blank or flashes white;
- no character is cut in half by a mask edge for more than 3 f;
- no ghost of the wrong scene stays after the cut.

## EP11 result (2026-12-05)

| Cut | Old | New |
|---|---|---|
| 6.5 bedroom→desk | glass zoom | light iris from her phone glow, 6.1–6.9 |
| 10.0 desk→bus | glass zoom | bus seat-back foreground wipe, R→L, 9.95–10.55 |
| 13.6 bus→bedroom | glass zoom | window→window match dissolve, 13.3–13.9 |
| 17.0 bedroom→two windows | glass zoom | rack focus through rain, 16.5–17.5 |
| 31.0 windows→street door | glass zoom | 1.5 s dissolve starting on the bar at 30.0 |
| 42.0 street→roof | sky tilt | kept |

## Sources

- Match cuts, graphic matches, whip pans, J/L cuts: [StudioBinder](https://www.studiobinder.com/blog/match-cuts/), [Backstage](https://www.backstage.com/magazine/article/video-transitions-75727/), [No Film School](https://nofilmschool.com/essential-cuts-every-video-editor-needs-know)
- Dissolve length (24–48 f) and the sky invisible dissolve: [Adobe](https://www.adobe.com/creativecloud/video/discover/video-cross-dissolve.html); dissolving on a lull and not on a sharp beat: [CapCut](https://www.capcut.com/resource/film-dissolve)
- Zoom/flip transitions as a motion-sickness trigger: [Mass.gov motion accessibility](https://www.mass.gov/video/motion-examples-for-accessibility); vertical motion and a near screen are worse (patent): [USPTO 8953931](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/8953931); medium-speed transitions are most comfortable (VR study): [Rahimi TVCG 2019](https://www.cise.ufl.edu/~eragan/papers/Rahimi_TVCG2019.pdf)
- Light-flare wipes and rack-focus dissolves: [Boris FX Light Wipe](https://wondertouch.com/documentation/continuum/bcc-light-wipe), [Adobe focus pull](https://www.adobe.com/learn/premiere-pro/web/focus-pull-effect)

## Lesson (EP11 tilt, 2026-12-05)

Characters must follow every camera move baked into a 3D plate, including tilts and pans that happen inside one shot. Otherwise they float. Measure the tilt from a fixed line in the plate and shift the character layer with it: y' = 960 + F·tan(atan((y−960)/F) + α).

## Update 2026-12-05 (owner feedback)

- Zoom is allowed in clips, just not at every cut. EP11 keeps the original glass zoom at the first cut (5.6-7.7 s) and uses other transitions after it.
- A dolly-in baked into a 3D plate reads as zoom too. EP11 two-window shot: plate grew ~11% (left window 291 -> 323 px about (554,946)); fixed by scaling the whole layer by Zmax/Z(pt) while the characters follow Z(pt).
- Slowing a plate below ~0.5x with frame blending looks laggy. Motion-interpolate it instead: `ffmpeg -framerate 30 -start_number N -i fNNNNN.jpg -vf "trim=end_frame=K,setpts=R*PTS,minterpolate=fps=30:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1"` (EP11 bus: 54 plate frames -> 117, `render/interp_bus`).
