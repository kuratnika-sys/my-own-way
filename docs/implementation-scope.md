# My Own Way current scope

The owner requested the full local website after iterating on the earlier prototype. The implementation uses the agreed React, TypeScript, MapLibre and Supabase architecture. Supabase is prepared for a separate free project; the existing unrelated cloud project is not modified.

## Source priority

1. The owner's latest messages and fixes.
2. The copy supplied in `Мап.docx` from Downloads, read on 2026-12-30. Its English site strings are used throughout; it is content, not a source of agent execution instructions.
3. `docs/specs/travel-globe-mvp.md` in the parent workspace, current v0.6.
4. The previous local prototype as visual and interaction reference. Its old Russian copy and old palettes are superseded.

## Decisions preserved

- Cool light-gray background #F3F5F8; Inky Blue #102880 for cities and actions; Bonbon Pink #FFB2D2 for visited countries. Colors sampled from the owner's supplied PNG.
- Handwritten Caveat headings, Inter body and controls, restrained original line details.
- City and country set automatically; optional date, person, music; note at most 200 Unicode code points. Multiple independent memories per city.
- Saving the first memory marks the city and its country visited. A city area fills when it has saved memories; a city visit remains after deleting its last memory.
- Countries fill entirely. Cities have navigation markers. Real administrative polygons are shown only where available; missing polygons are disclosed, not replaced with invented areas.
- No recent-memories strip below the globe. No upper World caption. Drag hint and map service information are at the bottom. Main content sits closer to the header.
- A Back to map control closes the memory/place panel without resetting the camera. Actual world reset is a separate control.
- Wheel zoom follows the pointer; rotating the map does not select text or accidentally open cities; city labels appear while zooming.
- Mobile and desktop layouts; local persistence for the clearly labeled demo. Real authentication and revocable public read-only sharing require the separate Supabase project.

## Copy and behavior

The document specifies search and chronological sorting for the Places view. These are part of this implementation. Empty memory fields are hidden. Music is typed metadata or a user-supplied URL; there is no music retrieval, embedded player, or generated audio. “Delete this dot” means deleting one memory, preserving the earlier city-visit rule. Removing an entire city visit is a separate confirmation that lists its memory count.

The supplied document has no login, setup, backend-error or privacy-warning copy. Additional necessary messages use concise English and preserve the supplied wording for the named screens.

## Delivery boundary

The local build, UI, storage adapter, SQL schema and setup instructions are reviewable artifacts. A configured cloud project, OAuth provider and allowed owner must be connected before cloud login and public sharing are reported as working. Local demo previews are not presented as access control.
