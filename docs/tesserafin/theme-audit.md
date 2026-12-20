# Web themes and Studio · December 2026

## Choosing a theme

Use the display preferences to select a built-in theme. The choice belongs to the viewer.
Classic remains the default. Glass also has a light variant.

| Theme | Navigation | Artwork and text |
| --- | --- | --- |
| Classic | Library sidebar | Compact poster grids and labelled facts |
| Glass | Floating navigation | Ambient artwork and translucent surfaces |
| Édition | Rail and sticky header | Warm ink, amber controls, serif headings and large landscape cards |
| Cinéma | Fixed top bar with search | Black canvas, red controls, landscape rows, overlay captions and immersive item details |

Home prioritises Continue Watching, then Next Up. When both are empty, a layout with
both the hero and recent shelves can show a recent film with artwork. This uses the
existing per-library responses. The library order, access rules and shelf contents stay
the same. If there is no suitable film the shelves start immediately.

## Editing and saving

Copy a built-in theme in Theme Studio. The heading typeface, search control and header
position are part of the exported presentation. Check the touch preview to see the compact
search button. Use the palette contrast report to review individual colour pairs. These
ratios cover tokens composited on the palette background. Check real text over images
separately, especially with bright artwork.

**Save a copy and close** keeps an independent snapshot on this browser. Opening a copy
starts an editable draft. Saving again preserves the earlier snapshot. An applied theme
stays active until Apply or Revert. Export a file before clearing browser data or moving
to another device.

## Coverage and remaining work

| Area | Editable today | Remaining work |
| --- | --- | --- |
| Navigation | Header arrangement, position, materials, search, rail, sidebar, tab and destination styles | Preview nested scrolling and live remote sessions with real controls |
| Home | Section order, hero, shelf density, headings, card treatments | Preview personal media in place of Studio fixtures |
| Libraries | Grid sizes, shelf layout, filters, card aspect | Check long translated titles and dense libraries on physical TVs |
| Details | Hero, sections, facts, people, action and selector styling | Preview all combinations of long titles, missing artwork and permissions |
| Search, login and setup | Shared palette and component styles | Dedicated design controls for each screen |
| Video and music players | Shared colours, typography and focus styles | Player-specific transport and overlay previews |
| Local authoring | Undo, redo, saved copies, export, import, palette checks, device profiles and direct component selection | Compare revisions side by side |

The admin toolbar uses its own defaults. The profile previews simulate layout and interaction
settings. They cannot establish remote-control behaviour on a physical Android TV.

## Account and device choices

In Display, **Account theme** selects the theme shared with other Web, Android
and Android TV clients. **Theme on this device** takes priority until **Use account
theme** is selected again. Signing in, reopening Display or returning to the tab
refreshes the saved account selection. There is no live push between open clients.

**Publish to my account** sends one validated Studio snapshot, including its
manifest, text slots, colours, typography, mode and page composition. Applying
a draft locally and publishing it are separate actions. Local overrides take
priority. Stop using a local Studio overlay to see the account design. Choosing
a new account theme replaces the snapshot. Save a copy or export the editable
draft before replacing it. Unpublished copies remain in this browser.

The authenticated display preferences item `theme` uses client `tesserafin`.
`CustomPrefs.themeId` identifies the built-in base. Optional `CustomPrefs.studio`
contains a JSON string of up to 65,536 characters with `version` 1, `draft`,
`mode` and an opaque `rgb` palette for devices without a CSS renderer.
Web validates the draft and renderer capabilities before activation. Android
projects the supported choices, including library visibility on Home and the
order and visibility of Overview and Media Info on Details. Navigation, playback
actions and focus remain under each client's control.

## Editing from the preview

Choose **Pick component**, then select a header, navigation item, section title, card,
grid gap or page area. The nearest component wins. For example, selecting a card in
a grid opens **Media cards**. Selecting the space between cards opens **Grids**.
The settings apply to the component type across the draft. They do not change a single
film or the active theme. Use **Back to preview** to return or **Escape** to cancel picking.

**Go to settings** offers keyboard access to the same groups and the composition of
the current page, including settings for components hidden by the current layout.
Selection itself adds no undo step. Apply, save and export work as before.
