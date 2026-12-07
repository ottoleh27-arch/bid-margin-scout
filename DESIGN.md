# Design system: Bid Margin Scout

A calm, precise tool for small suppliers pricing government bids. The look is a clean bid sheet:
one grotesk, mono figures, sharp corners, one blue, and a single loud moment (the verdict stamp).

## Layouts by goal
- Landing page (persuade): one offer, one price, one main action. Hero alone on the first screen,
  then one idea per section: how it works, rules checked, price.
- Tool (operate): inputs on the left in numbered steps, result ledger sticky on the right. On a phone
  the result becomes a bottom bar and each line item becomes a card.

## Color (CSS tokens in :root, light and dark)
- Ground `--bg` #f6f7f9 (dark #0a0f1a). Surface `--surface` white (dark #131c2a). Ink `--ink` #0d1726.
- Muted text `--muted` #586579. Hairlines `--line` #d9dee6.
- Accent `--accent` #1a3fd1 (dark #7d9bff). Used for the primary action and the focus ring only.
- Meaning colors, never decoration: good green, warn amber, bad red, each with a tinted background.
- Dark band `--band` #0d1726: the price section and footer.

## Type
- Host Grotesk for everything: headings 600, tracking -0.035em to -0.045em, body 400 to 500.
- DM Mono for every figure and ledger row (tabular numbers).
- Scale: hero 36 to 58px, section heading 28 to 44px, card heading 20px, body 15 to 19px, label 12px.

## Shape and spacing
- Radius 3 to 4px everywhere, pills 999px. Hairline borders, one soft shadow on the hero frame only.
- Page edge 24px (16px on phones), content max 1120px, sections 112px apart (72px on phones).

## Components
- Primary button: solid accent. Secondary: outline. On the dark band: light button. Hover steps up 1px,
  press scales to .98. Visible 3px focus ring on every control.
- Pill: Problem, Check, OK, Note. Always a word plus a color.
- Stamp: uppercase, bordered, rotated -4deg. Verdicts: Worth bidding, Thin margin, Reprice or skip.
- Ledger: label, dotted leader, right-aligned amount, a rule above the total.

## Motion
- Hero enters once on load (rise and fade, staggered). One moment: the stamp thumps in when the
  third step scrolls into view. Nothing else moves on scroll. Everything respects reduced motion.

## Copy rules
- Plain and category first: the h1 names what it is and who it is for. One hard fact on the first
  screen (it is free, no account). Buttons are a verb plus what you get. One main action, same wording everywhere:
  "Open the bid maker".

## Avoid
- Decorative gradients, glow, tilted cards, carousels, stock photos of people shaking hands,
  captions under visuals, invented testimonials or customer counts.

## Update: black and white
- Palette is neutral: ink #09090b, ground #fafafa, white surfaces, hairlines #e4e4e7. Primary buttons are solid black.
  Color is used only for meaning: verdict stamp and rule-check pills (green, amber, red).
- Tool views (four tabs): Home, Bid maker, Bids, My business. Bids are saved in the browser (localStorage), with JSON export and import.
