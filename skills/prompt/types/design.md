# Design: look, layout, motion, mockups

Small change from a screenshot ("flatter", "20% more transparent"): the light path. The prompt names the element, the exact change and its numbers, says everything else stays as it is (size, shape and content included: "flatter" means shadow, gradient or border, not a new shape), and asks for before and after screenshots of the real app or desktop. No variants, no plan mode, no questions unless the element is unclear.

Assets: a vector logo asks for SVG with the palette and sizes; pixel art for the grid size and palette; 3D for the format (glTF) and polygon budget; sound for the format, length and loudness. The check is the asset shown or played in place.

A design prompt carries:

- A positive direction: reference screenshots or apps by path, palette or design tokens, typography, density, motion feel. The user's taste is in the profile. A vague word such as "aesthetic" becomes concrete: match the surrounding spacing, a token, a reference.
- Scope: which element changes; everything else keeps its current look.
- Variants: N options side by side on one page, labelled A, B, C, for the user to pick.
- The check: a screenshot of each variant at real size, narrow widths included (text overlap), compared with the reference.
- Motion: purpose, duration and feel, at low CPU and GPU cost.
- Model: the profile's design model, when it names one.

Questions worth asking: a reference; how many variants.

Likely extras: animation and motion-design skills.

## Grill

- Which reference is closest to the goal: an app, a screenshot, an earlier version?
- What feels wrong today, in one word: cramped, loose, flat, busy, slow?
- How many variants, side by side or one at a time?
- Where does it show: sizes, light and dark themes, scale factors?
- Motion: none, subtle, or expressive?
