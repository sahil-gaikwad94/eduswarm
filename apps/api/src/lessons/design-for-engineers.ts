import type { TopicLesson } from "../topicLessons.js";

/**
 * Design for Engineers — 8 authored topic lessons.
 *
 * Rewritten with problem-solving mental models, diagnostic prerequisite tables,
 * scannable prose, embedded interactive labs, common-trap callouts, worked
 * production traces, scenario practice, and visual architecture diagrams.
 */
export const designForEngineers: Record<string, TopicLesson> = {
  "web-dev-design-for-engineers-visual-hierarchy-and-layout": {
    intro: `Picture opening EduSwarm cold, before you read a single word: a warm paper page, a 272px sidebar on the left in the token named --sidebar-w, a lesson column that never stretches past --content-max at 1180px, and somewhere in that column one big display heading in Bricolage Grotesque at --text-3xl, which is 3.15rem or 50.4px. In the first half-second your eye has already ranked everything: the heading first because it is five times the area of body text, the primary action second because it wears an ink outline and a hard 5px offset shadow, and the fine print last because it is 12px in --ink-3. Nobody told you that order.

Size, weight, contrast, spacing and alignment told you, and they told you before any word was decoded. That silent ranking is visual hierarchy, and layout is the system of measurements that makes the ranking deliberate instead of accidental. This topic learns to build that ranking on purpose, using this app's own shell measurements as the worked specimen: sidebar 272px, topbar and dock both 76px, gutter defined as clamp(16px, 3vw, 36px), card padding clamp(20px, 2.4vw, 28px), and a spacing scale --s-1 through --s-10 running 4, 8, 12, 16, 20, 24, 32, 40, 56, 72px.`,
    prereq: `Recall layout foundations from CSS Layout and Responsive Design in Web Foundations: flexbox and grid arrange boxes, and responsive widths change what fits. The single idea to carry forward is that spacing, size and alignment are measurable ranking tools, so a sidebar width, a content cap and stepped gaps decide reading order before words are decoded. If those layout mechanics feel unfamiliar, return to CSS Layout and Responsive Design first, then revisit Visual Hierarchy and Layout and run the squint test on this app shell.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| CSS Grid/Flex | Align elements on a shared grid | Review CSS Layout |
| Whitespace | Use space to group before adding borders | Inner gap < outer gap |
| Ink hierarchy | Primary, secondary, and muted text levels | Never bold everything |`,
    foundations: `Perception first, pixels second. Human vision does not read a screen like a book from the first character; it lands on high-contrast regions, large shapes, faces and numbers, then works outward in saccades, short jumps that take roughly 200 to 250 milliseconds each, which is why the first screenful of a page gets perhaps three or four fixations before the visitor decides to stay or leave. The Gestalt grouping laws describe how the visual system pre-sorts elements before conscious reading: proximity groups nearby items, similarity groups matching items, common region seals items inside one boundary, continuity carries the eye along lines and rows, and figure-ground separation decides what is object and what is backdrop.

Layout systems turn those laws into arithmetic. A grid divides the available width into columns and gutters; a spacing scale limits padding and gaps to a small set of values so that every gap on the page can be compared to every other gap; a measure cap limits paragraph width to about 45 to 75 characters because return sweeps to the next line get error-prone as lines lengthen; and a type hierarchy limits the number of competing sizes, weights and colours per view, conventionally to four families at most. WCAG contrast floors sit under all of it: 4.5 to 1 for normal text, 3 to 1 for large text and meaningful interface boundaries.

In EduSwarm the hierarchy kit is already concrete: body text is --ink at #191622, secondary text --ink-2 at #48434f, tertiary text --ink-3 at #635d6e, separations are --line and --line-2 built from ink at 10 and 18 percent opacity, and anything you can touch wears --outline with a hard offset lift shadow of 3px, 5px or 8px. Hierarchy work in this codebase is therefore mostly the discipline of choosing among those existing values correctly, not inventing new ones.`,
    concepts: [
      {
        title: "Start where the eye starts, and give it one job per screen",
        body: `Sketch the eye path in words before you draw anything: top-left corner first, then along the top edge, then down the left column for text-heavy screens in an F pattern, or diagonally to the bottom-right for image-heavy screens in a Z pattern. EduSwarm's shell respects the F: the sidebar anchors the left edge at 272px, the topbar holds section identity at its first fixation, and the lesson heading sits at --text-3xl, 50.4px in weight 700 with line-height 1.02, so the title wins the second fixation without competition. The engineering rule that follows is one primary job per view.

A lesson page has one job, which is to teach one topic, so the heading is the topic, the body is the teaching, and everything else — navigation, progress, related links — is deliberately smaller, lighter or pushed to the periphery. When a screen has two equal jobs, hierarchy cannot fix it; split the screen or sequence the jobs with progressive disclosure. A practical test: if you squint until words blur, the remaining blobs of size and darkness should trace the intended reading order.

If a decorative gradient card (the --grad-sky or --grad-sage pastel blocks) outweighs the heading blob, the hierarchy has failed even if every individual element looks fine.`,
      },
      {
        title: "Gestalt proximity, measured in this app's spacing scale",
        body: `Proximity is the cheapest grouping tool you own: items close together read as a family before any label says so. EduSwarm's scale makes the choice mechanical. Within a group use --s-2 at 8px or --s-3 at 12px, the gap the utility row class uses between icon and label.

Between groups use --s-6 at 24px or --s-7 at 32px, roughly two to three times the within-group gap. Between major sections use --s-9 at 56px or --s-10 at 72px; the page utility in base styles stacks sections at --s-7 and pads the bottom at --s-9. The ratios matter more than the absolutes: a 12px gap inside a group next to a 16px gap between groups is a whisper, not a boundary, because 16 divided by 12 is only 1.33, while 32 divided by 12 is 2.67 and reads instantly.

Two failure modes recur. First, uniform spacing everywhere, where every gap is 16px and the eye must read every label to know what belongs together. Second, spacing that scales with the element instead of the relationship, where a big card gets big internal padding and a small control gets small padding even when they sit side by side.

Fix both by naming the relationship first — siblings, groups, sections — then picking the step for that relationship from the scale, and never from the size of the box.

\`\`\`widget
{"kind":"designtokens","preset":"hierarchy"}
\`\`\`

**Try it.** Inspect the 4px/8px spacing base, inner-vs-outer proximity law, and 60–75 ch reading measure that separate calm UIs from cluttered ones.`,
      },
      {
        title: "Common region and similarity: cards, outlines and the sticker rule",
        body: `Common region is stronger than proximity: put a boundary around items and the brain treats the bounded set as one object even if internal gaps are generous. In EduSwarm this law is the whole visual identity, nicknamed Sticker Arcade in the token file: anything you can touch wears an ink outline and casts a hard offset shadow, pressing drops it into that shadow by --press at translate(2px, 2px), and colour cards stay pastel so props read against them. Similarity does the classification work inside those regions: same fill, same radius step, same outline means same role.

The radius scale --r-xs 8px, --r-sm 12px, --r-md 18px, --r-lg 24px, --r-xl 32px, --r-2xl 40px then becomes a hierarchy signal, because a control at --r-pill, 999px, announces itself as pressable while a static panel at --r-md announces itself as a container. The anti-pattern to unlearn is the generic SaaS card kit the frontend-design critique warns about: identical rounded rectangles, one radius on everything, the same soft grey shadow rgba(0,0,0,.1) under each, slicing unrelated content into equal boxes. That kit destroys similarity information because everything matches, so nothing is classified.

EduSwarm avoids it by reserving hard shadows and pill radii for touchable things and letting text sit on flat paper. When you add a new surface, ask what role its boundary claims; if the boundary claims pressable but the click does nothing, you have lied with common region.`,
      },
      {
        title: "Grids and gutters: the arithmetic of the EduSwarm shell",
        body: `A grid is a promise that edges align, and the promise is only credible if the numbers close. Take the desktop shell at a 1440px viewport. The gutter token clamp(16px, 3vw, 36px) evaluates to 43.2px of preferred value at 1440, capped at 36px. Sidebar 272px plus two gutters of 36px consume 344px, leaving 1096px for content, which is below the --content-max cap of 1180px, so at 1440 the cap never binds.

At 1920px viewport, sidebar plus gutters still consume 344px, leaving 1576px, and now the 1180px cap binds, leaving 396px of slack split as 198px on each side. At 1280px the content column is 936px. On a 390px phone there is no sidebar, the gutter preferred value is 11.7px clamped up to the 16px floor, and the content width is 390 minus 32, which is 358px.

Three lessons hide in that arithmetic. First, a max-width cap only does work at wide viewports, so test hierarchy at 1920, not just at laptop width. Second, the gutter reaches its 36px cap at exactly 1200px viewport width, since 36 divided by 0.03 is 1200, below which it shrinks fluidly.

Third, alignment is binary: every edge either aligns to the sidebar edge, the gutter edge or the cap edge, or it floats. A heading indented 13px inside a card whose padding is --s-5 at 20px is not a subtle nudge; it is a broken promise that the eye detects as untidiness without knowing why.`,
      },
      {
        title: "Measure and line length: why prose never uses the full column",
        body: `The content column at 1180px is a layout container, not a reading measure. At the 16px body size, an average lowercase character is roughly half an em wide, about 8px, so a comfortable 65-character line is about 520px and a 75-character line about 600px. EduSwarm's lesson prose therefore lives inside a column roughly half the shell width; the rest of the width carries navigation, margins, diagrams and breathing room.

Lines longer than about 80 characters slow the return sweep because the eye must travel farther to find the next line start, and short lines under 45 characters break rhythm and inflate scrolling. Line-height is the vertical half of measure: base styles set body line-height 1.6 at 16px, giving a 25.6px line box, while the lead utility uses 18px at 1.55, a 27.9px box, and display headings use 1.02 to 1.2 because large glyphs carry their own internal space. A useful audit is to measure three things on any text page: characters per line at desktop width, line-height divided by font-size, and the widest text block as a fraction of the content column.

If the widest block is the full 1180px at 16px, it holds roughly 147 characters per line, about double the comfortable ceiling, and no amount of typographic polish rescues comprehension. Cap the prose, let the column hold supporting matter beside it, and hierarchy improves for free because long grey text stops competing with the heading.`,
      },
      {
        title: "Contrast as a hierarchy dial, not just a compliance floor",
        body: `Contrast has two jobs that engineers often confuse. As a floor, WCAG requires 4.5 to 1 for normal text: computed against the warm paper surface #fffdf8, EduSwarm's --ink #191622 measures 17.52 to 1, --ink-2 #48434f measures 9.43 to 1, and --ink-3 #635d6e measures 6.22 to 1, so all three text tiers pass AA with headroom, and even on the darker --bg #f6f4ee, ink-3 holds 5.75 to 1. As a dial, those same numbers are the hierarchy: 17.5, 9.4 and 6.2 form three clearly separated steps of authority, primary, secondary and tertiary, matching figure, supporting copy and meta.

The trap is decorative elements wearing text colours: the separator tokens --line at ink 10 percent blended over the page background gives roughly 1.32 to 1 against the surface, and --line-2 at 18 percent gives roughly 1.58 to 1. Both are far below the 3 to 1 floor for meaningful boundaries. That is acceptable for a purely decorative hairline on a static card, but it is not acceptable as the only boundary of an interactive region or a data-bearing chart edge, where users must perceive the boundary to operate the control.

Hierarchy rule: text tiers earn their order through relative contrast, interactive boundaries earn perceivability through the 3 to 1 floor or through the ink outline EduSwarm reserves for touchable objects, and decorative lines stay quiet precisely because they claim neither.`,
      },
      {
        title: "Type size steps as hierarchy levels, capped at four per view",
        body: `EduSwarm's type scale in rems is xs 0.75 (12px), sm 0.875 (14px), base 1 (16px), md 1.125 (18px), lg 1.375 (22px), xl 1.75 (28px), 2xl 2.35 (37.6px), 3xl 3.15 (50.4px), 4xl 4.25 (68px) and 5xl 5.5 (88px). Base styles assign the working levels: h1 takes --text-3xl at 50.4px, h2 takes --text-xl at 28px, h3 takes --text-lg at 22px, h4 takes --text-md at 18px, body is 16px at weight 440, small text is 14px, and the eyebrow micro-label is 0.6875rem, 11px, weight 700, tracked 0.16em, uppercase, in --ink-3. Count the levels actually competing on a lesson view: 50.4 display, 28 section, 16 body, 14 secondary, 11 meta — five, which is already the practical ceiling, and that is why the eyebrow must be rationed.

The frontend-design critique flags the tracked-out all-caps eyebrow above every heading as a generated-page tell; in this codebase the eyebrow is legitimate only where it genuinely labels a block, like naming a block of controls, not as automatic decoration over every h2. Adjacent levels also need enough ratio to survive: 16 to 18px is a ratio of 1.125, perceptible but weak, so h4 at 18px carries weight and spacing help from above, while 16 to 28px at ratio 1.75 separates instantly. Rule of thumb: neighbouring hierarchy levels should differ by a ratio of at least about 1.2 in size, or be reinforced by weight contrast, or be separated by space.

If two levels differ by 12.5 percent with the same weight and the same colour, the eye reads them as the same level and the outline of the document dissolves.`,
      },
      {
        title: "Density, scanning and the decision budget",
        body: `Every additional visible option costs decision time; the classic Hick law relationship says choice reaction time grows with the logarithm of the number of equally likely options, so doubling a menu from five to ten choices does not double the cost but adds a roughly constant surcharge to every single decision, every visit, forever. Hierarchy is how you pay less: ordered levels let the eye stop early. A settings screen or lesson index should therefore present groups with strong common regions, one heading per group at a clearly secondary level such as 22px weight 600, and no more than about five to seven items per group before splitting or disclosing progressively.

Density is the second dial: EduSwarm pages stack sections at --s-7, 32px, and use --card-pad between 20 and 28px inside cards, which is airy by design because the audience reads dense technical prose on paper-like surfaces. Cranking density up by using --s-3 gaps everywhere would fit more per screen and quietly tax comprehension of exactly the material the product exists to teach. The honest trade is scroll length against comprehension, and for study material comprehension wins.

Test density with a squint and a timer: can a returning learner find the danger zone, the next lesson or the settings toggle in under three seconds by shape alone, without reading? If not, the fix is rarely a new feature; it is one size step up on the target, one spacing step more around its group, or removing one competing element of equal weight.

> **Common traps.** Wrapping every single widget and label in heavy boxes and borders instead of using spacing, alignment, and 3 ink opacity tiers to create clean visual grouping.

**Quick self-check.** If two labels sit 16px apart inside a card and two cards sit 12px apart, why does the layout look confusing?`,
      },
    ],
    worked: [
      {
        title: "Audit the shell at three widths and find where the cap binds",
        body: `Start from the token values themselves: --sidebar-w 272px, --gutter clamp(16px, 3vw, 36px), --content-max 1180px. At 1440px viewport the gutter preferred value is 3 percent of 1440, which is 43.2px, capped to 36px, so content width is 1440 minus 272 minus 72, equalling 1096px. At 1920px the same subtraction gives 1576px, the cap binds at 1180px, and the slack is 396px, or 198px per side.

At 390px phone width the gutter preferred value is 11.7px, clamped up to the 16px floor, and content is 390 minus 32, which is 358px. Conclusions written into the audit: the cap is a wide-screen device only; the gutter floor governs phones; and at the common 1440 laptop width the binding constraints are sidebar and gutter, not the cap. Any hierarchy fix that assumes 1180px of usable width at 1440 will overflow by construction.`,
      },
      {
        title: "Rebuild a settings page with proximity groups and one danger region",
        body: `Audit a flat settings list first: every row the same 16px text, every gap the same --s-4 at 16px, the delete-account action styled like every other row. The eye finds nothing in three seconds. Rebuild by relationship: four groups (account, privacy, notifications, danger), each sealed in a card with --r-lg at 24px radius and 1.5px --line-2 border, inner rows separated by 12px (--s-3), groups separated by 32px (--s-7), group headings at --text-lg, 22px, weight 700 in --ink, row bodies at 16px in --ink-2.

The danger group keeps the same geometry but adds a left accent in --error #b93a34 and sits last, so proximity says it is a group, similarity says it is a different class, and sequence says it is the end of the road. Success measure is task time and error rate on three scripted tasks, not opinion: time-to-find notification frequency, time-to-find delete, and accidental activation rate. Expected mechanism: the 12px to 32px spacing ratio of 2.67 makes group boundaries pre-attentive, so search becomes recognition of regions instead of reading of labels.`,
      },
      {
        title: "Fix a hierarchy that failed the squint test on a dashboard",
        body: `Take a stats view where a pastel gradient card at full saturation outweighs the page heading, three stat numbers use three different sizes (19px, 23px, 21px), and the primary button is a soft shadow pill identical in radius to the static cards. Squinting shows four equal blobs and no order. Fix in three moves.

One: demote decoration — gradient cards keep their pastel fills from the --grad tokens but lose the outline and lift shadow, because in this system hard shadows belong to touchable objects. Two: quantise the numbers to the scale — hero stat --text-2xl at 37.6px weight 700, supporting stats --text-xl at 28px, labels --text-sm at 14px in --ink-3. Three: differentiate the action — primary button gains the ink outline, --lift shadow 5px 5px 0, and --r-pill radius, while static panels drop to --r-md at 18px with a --line border.

Re-squint: one big number, one outlined pill, quiet panels. The lesson is that hierarchy failures are usually classification failures — elements claiming each other's rank through shared radius, shadow or saturation — and the fix is removing claims, not adding emphasis.`,
      },
      {
        title: "Choose section spacing from the scale and prove the ratio",
        body: `A lesson page arrives with section gaps of 18px, 22px and 27px — none on the --s scale of 4, 8, 12, 16, 20, 24, 32, 40, 56, 72. Relationships in the page are: heading to intro paragraph (tight), paragraph to paragraph (body rhythm), subsection to subsection (medium), major section to major section (wide). Map each relationship to a step: heading block margin-bottom --s-3 at 12px, paragraph stack gap --s-4 at 16px, subsections gap --s-6 at 24px, sections gap --s-7 at 32px with the page bottom pad --s-9 at 56px.

Now check ratios: 12 to 16 is 1.33, weak but acceptable because heading size also separates; 16 to 24 is 1.5, clear; 24 to 32 is 1.33 again, reinforced by the h2 size jump from 16 to 28px. Where ratio is under about 1.4, add a second signal — weight, size or a boundary — because spacing alone will not carry the grouping. The page now survives a token audit: grep the stylesheet for 18px, 22px and 27px and find none, and every gap is nameable as a token in review.`,
      },
      {
        title: "Cap the measure without narrowing the page",
        body: `A lesson body currently spans the 1096px computed content width at 1440px viewport. At 16px with roughly 8px average character width that is about 137 characters per line, nearly double the 75-character ceiling, and readers report losing the line on return sweeps. The fix is not to shrink the shell; it is to split the column.

Set the prose measure to a token-driven max of 65ch, roughly 520px at body size, place diagrams and callouts in the remaining width at desktop, and let them stack full-width at phone width where the whole content is only 358px. Check short-line risk at the other extreme: at 45ch, about 360px, rhythm still holds. Also check line-height after the change: body stays 1.6, so each line box is 25.6px, and a 520px measure at 65 characters gives roughly 8 lines per 200px of vertical scroll, a calm density for study prose.

Verify by counting characters on the longest rendered paragraph in three browsers, because font metrics differ: Bricolage and Instrument Sans have different average widths, and ch units follow the fonts actually loaded, which is precisely why ch is the right unit — it self-corrects per face.`,
      },
      {
        title: "Contrast-tier audit for a new meta-text style",
        body: `A designer proposes a new caption style: 12px text in --ink-3 #635d6e on --surface-3 #efeadd inside cards. Compute before arguing: relative luminance of #635d6e is 0.1161, of #efeadd compute step by step through the sRGB linearisation and you land near 0.79, giving a ratio of about (0.79 plus 0.05) divided by (0.1161 plus 0.05), which is 5.26 to 1. That passes AA for normal text at 4.5 to 1, with margin 0.76.

Now the follow-ups that separate an audit from a checkbox: the same caption on --bg #f6f4ee measures 5.75 to 1, fine; on a gradient card the lightest stop similar to #fde8d8 with --card-ink-3 #5d5767 measures 5.86 to 1, fine; but if someone later sets the caption in --ink-3 on a --surface-2 #f8f5ec panel the ratio rises, not falls, so the binding case is the darkest surface. Record the worst-case pairing in the token comment, pair the style with the 12px --text-xs token only for non-essential meta, and keep essential instructions at 14px or 16px in --ink-2 so they hold 9.43 to 1 on surface. The audit habit is: compute the worst pairing the token system allows, not the pairing in the mockup.`,
      },
    ],
    exam: [
      {
        question: "Practice: why does a 12px gap inside a group and a 32px gap between groups work better than 16px everywhere?",
        answer: `Practice: grouping is perceived through ratio, not absolute pixels. 32 divided by 12 is 2.67, so the boundary registers pre-attentively before any label is read; uniform 16px gaps give a ratio of 1.0 and the eye must read every word to recover the structure. In EduSwarm steps that is --s-3 at 12px within versus --s-7 at 32px between.`,
      },
      {
        question: "Practice: at a 1440px viewport with a 272px sidebar and 36px gutters, how wide is the content column, and does the 1180px cap bind?",
        answer: `Practice: 1440 minus 272 minus twice 36 equals 1096px. The cap does not bind because 1096 is below 1180; the cap only binds once the viewport passes 272 plus 72 plus 1180, which is 1524px, so it governs wide monitors, not laptops.`,
      },
      {
        question: "Practice: a caption uses --ink-3 #635d6e on --surface #fffdf8 at 12px. Pass or fail for AA normal text?",
        answer: `Practice: computed ratio is 6.22 to 1, which passes the 4.5 to 1 AA floor for normal text with margin. Keep it for non-essential meta only, because 12px --text-xs is small; essential guidance belongs at 14px or 16px in --ink-2, which computes to 9.43 to 1 on the same surface.`,
      },
      {
        question: "Practice: why do --line at 10 percent ink opacity and --line-2 at 18 percent fail as the only boundary of an interactive card?",
        answer: `Practice: blended over the page background they compute to roughly 1.3 to 1 and 1.6 to 1 against the surface, below the 3 to 1 floor for meaningful boundaries. Decorative hairlines may stay quiet, but a control boundary must be perceivable, which is why EduSwarm gives touchable objects the full --outline in --ink instead.`,
      },
      {
        question: "Practice: a view uses five text levels (50.4, 28, 16, 14, 11px). Which level is the expendable one and why?",
        answer: `Practice: the 11px eyebrow in --ink-3. It is the smallest, weakest contrast tier at 6.22 to 1, and five competing levels is already the ceiling. Reserve it for labels that genuinely name a block; deleting decorative eyebrows restores the four-level hierarchy without touching content.`,
      },
      {
        question: "Practice: prose spans 1096px at 16px font. Estimate characters per line and state the fix.",
        answer: `Practice: at roughly 8px per average character, 1096 divided by 8 is about 137 characters per line, nearly double the 75 ceiling. Cap the prose measure near 65ch (about 520px) and give the saved width to diagrams, margins and navigation instead of stretching text.`,
      },
    ],
    cheat: [
      "Squint test first: blobs must trace the reading order before any word is read.",
      "One job per view; one h1; at most four competing text levels, eyebrow rationed.",
      "Proximity by ratio: 12px inside a group, 32px between — ratio 2.67 reads instantly.",
      "Common region beats spacing; touchable things wear outline, lift shadow and pill radius.",
      "Shell arithmetic: sidebar 272, gutter cap 36 at 1200px viewport, content-max 1180 binds past 1524px.",
      "Measure: 45 to 75ch prose (about 360 to 600px at 16px), never the full 1096px column.",
      "Contrast dial: ink 17.5, ink-2 9.4, ink-3 6.2 on surface — three authority tiers.",
      "Hairlines at 1.3 to 1.6 to 1 are decoration only; interactive boundaries need 3 to 1 or full outline.",
      "Adjacent type levels need size ratio near 1.2 or more, or backup weight and spacing.",
      "Sections at --s-7 (32px), page floor --s-9 (56px); every gap nameable as a token.",
      "Density trades scroll against comprehension; study prose keeps airy spacing on purpose.",
      "Delete a claim before adding emphasis: most hierarchy bugs are classification bugs.",
    ],
    recap: `Visual hierarchy is traffic control for the eye: size, weight, contrast, spacing and boundaries decide the order of reading before a single sentence is understood, and layout tokens turn that order from taste into arithmetic. In EduSwarm the arithmetic is already written down — a 272px sidebar, gutters that cap at 36px, a content cap that only binds past a 1524px viewport, spacing steps from 4 to 72px, and three ink tiers computing to 17.5, 9.4 and 6.2 to 1. The craft is choosing among those values by relationship, checking ratios instead of vibes, and removing competing claims until the squint test reads the way the page is meant to be read.`,
    code: {
      title: "Shell grid from the real layout tokens",
      language: "css",
      code: `.shell { display: grid; grid-template-columns: var(--sidebar-w) minmax(0, 1fr); } .content { max-width: var(--content-max); margin-inline: auto; padding-inline: var(--gutter); padding-block: var(--s-7); } .prose { max-width: 65ch; } .page { display: grid; gap: var(--s-7); padding-bottom: var(--s-9); }`,
      explanation: `Sidebar 272px, gutter clamp(16px, 3vw, 36px), content cap 1180px, prose capped at 65ch — the whole hierarchy skeleton in four rules.`,
    },
    diagram: {
      title: "Where the eye goes, and where width goes",
      caption: "Sidebar anchors the F-pattern scan; the content cap binds only past a 1524px viewport; prose narrows to 65ch inside a wider column.",
      mermaid: `flowchart LR
  A[Sidebar 272px] --> B[Topbar 76px]
  B --> C[Heading text-3xl 50.4px]
  C --> D[Prose 65ch]
  D --> E[Meta text-xs ink-3]`,
    },
  },
  "web-dev-design-for-engineers-typography-and-color-systems": {
    intro: `Hold two headings side by side in your mind: a GATE lesson title set in EduSwarm's display face, Bricolage Grotesque, at 50.4px, weight 700, line-height 1.02 and letter-spacing minus 0.028em, and the same words set in a default system sans at 32px with loose tracking. The first looks like a poster nailed to a classroom wall; the second looks like a form field. Nothing about the words changed — only glyphs, size, weight and air.

That is typography doing the talking, and colour is its partner: EduSwarm's warm paper --bg #f6f4ee against ink #191622 reads as stationery and stickers, while the pop palette — lime #d8f36b, blue #4b5ef2, coral #ff6f4d, sun #ffc83d — is quarantined to stickers, markers and focus so the page never becomes a fairground. This topic treats type and colour as one engineered system: the ten-step type scale in tokens.css, the three ink tiers, the semantic success/warning/error/info sets in both themes, the three universe accents (Tidewater blue for GATE CSE, Grove green for web-dev, Dusk violet for AI/ML), and the contrast arithmetic that decides which pairings may carry words at all. Every ratio quoted here was computed from the actual hex values in the token file by the standard WCAG relative-luminance formula, and several of them fail — which is exactly why they are worth learning.`,
    prereq: `Recall Visual Hierarchy and Layout, especially the rule that size, weight, contrast and spacing rank content before a word is read. The single idea to carry forward is that type sizes and ink tiers form stepped levels, each level needing enough ratio or contrast to be recognised as a separate rank. If grouping by proximity, common region, or the squint test is unfamiliar, revisit Visual Hierarchy and Layout before Typography and Color Systems, then compute one type ratio and one contrast ratio by hand.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| WCAG Contrast | ≥ 4.5:1 for body text; ≥ 3:1 for large/UI | Check both light and dark modes |
| Type scale | Use 1.2–1.25 modular ratio, not 14 random sizes | Tighter tracking on large display text |
| Color semantics | Reserve red/green/amber for status meaning | Never rely on color alone |`,
    foundations: `Type fundamentals in this codebase: three families, each with one job. --font-display is Bricolage Grotesque Variable for h1 to h4 and big numbers, --font-body is Instrument Sans Variable for everything readable, --font-mono is JetBrains Mono Variable for code and figures that must align in columns. Variable fonts mean one file serves the weight range instead of one request per weight. The size scale is --text-xs 0.75rem through --text-5xl 5.5rem; at the 16px root that is 12, 14, 16, 18, 22, 28, 37.6, 50.4, 68 and 88px.

Base styles wire the working levels: body 16px at weight 440 with line-height 1.6, headings in the display face at weight 700 with line-height 1.02 and negative tracking that relaxes as size falls, links underlined at 1.5px thickness with 3px offset. Colour fundamentals: a warm neutral ladder of paper surfaces (--bg, --bg-2, --surface, --surface-2, --surface-3) and ink tiers (--ink, --ink-2, --ink-3), hairlines built from translucent ink, eight pastel gradient cards that stay light in both themes and therefore carry their own ink tokens, a pop palette reserved for non-text emphasis, semantic sets each with a base and a soft tint, and per-universe accents with a strong step, an ink for text on the accent fill, a soft tint, a link colour and a call-to-action colour. Dark theme flips the semantic layer under [data-theme='dark'] while leaving gradients and card inks untouched.

WCAG AA floors apply throughout: 4.5 to 1 for normal text, 3 to 1 for large text (at least 24px, or 18.67px bold) and for UI components, and 7 to 1 if you claim AAA for body copy.`,
    concepts: [
      {
        title: "One display face, one workhorse, one mono — chosen for this subject",
        body: `EduSwarm teaches charged technical material to tired learners at midnight, so the type choices are subject-grounded rather than fashionable. Bricolage Grotesque as display gives headings a slightly quirky, poster-like swagger that matches the sticker-and-paper identity; Instrument Sans as body keeps explanations neutral and highly legible at 14 to 18px; JetBrains Mono handles code, hashes and tabular figures. The frontend-design skill warns against spending freedom on defaults — the first warm-cream-plus-serif-plus-terracotta treatment that comes to mind for any brief.

EduSwarm's paper is warm, yes, but it is a deliberate stationery system with ink outlines and hard shadows, not a generic cream backdrop, and its display face is a grotesque with attitude, not a high-contrast serif. Fallback chains matter as much as first choices: display falls back through Instrument Sans and Noto Sans Math to system-ui and sans-serif, so a metrics surprise on an unusual machine degrades to a similar grotesque instead of a serif collision. Weight discipline follows the same logic: body sits at 440 on the variable axis so emphasis can climb to 700 without a jump-cut, headings pin at 700, and the strongest utility weight is 800 for short labels.

The anti-pattern is assembling three free families that clash in x-height and aperture; EduSwarm's three-family limit means every glyph on screen was chosen, and the choice can be defended in one sentence each.`,
      },
      {
        title: "Reading the actual type scale: ratios, not just sizes",
        body: `Divide each step by the previous one and the scale stops looking like a list and starts looking like a design. From 12px: 12 to 14 is 1.167, 14 to 16 is 1.143, 16 to 18 is 1.125, 18 to 22 is 1.222, 22 to 28 is 1.273, 28 to 37.6 is 1.343, 37.6 to 50.4 is 1.340, 50.4 to 68 is 1.349, and 68 to 88 is 1.294. Two regimes are visible.

At the small end the ratios compress to 1.125–1.167 because legibility steps must stay close: caption, small and body need to coexist without shouting. At the display end the ratios settle near 1.34, close to a perfect fourth (1.333), because headlines must separate decisively. Compare a textbook major-third scale anchored at 16px: 16, 20, 25, 31.25, 39.06, 48.83, 61.04, 76.29.

EduSwarm's working sizes are in that neighbourhood but tuned: its 28px xl sits below the textbook 31.25, its 50.4px 3xl sits above 48.83, and its 88px 5xl overshoots 76.29 for hero moments. The lesson: a scale is a set of ratios with a personality — compressed where text is read in bulk, expanding where type becomes graphic. When you add a size informally, usually 15px or 19px, you break both regimes at once, inserting a 1.07 step that the eye reads as a mistake rather than a level.

Add steps by ratio: decide whether the new level belongs to the reading regime (stay near 1.125–1.2 from neighbours) or the display regime (near 1.33).

\`\`\`widget
{"kind":"designtokens","preset":"tokens"}
\`\`\`

**Try it.** Switch between Paper, Emerald, and Slate themes to inspect semantic token contrast ratios against the WCAG AA 4.5:1 floor.`,
      },
      {
        title: "Line-height, tracking and measure as computed quantities",
        body: `Line-height is where typography becomes arithmetic you can audit. Body text at 16px with line-height 1.6 has a 25.6px line box; the lead style at 18px and 1.55 has 27.9px; headings at 50.4px and 1.02 have 51.4px — barely more than the glyphs, which is why multi-line display headings need balance wrapping, the text-wrap balance rule EduSwarm applies to h1–h4. Tracking follows size in base styles: h1 at minus 0.028em means at 50.4px each character pair is pulled in by about 1.41px, h2 at minus 0.022em on 28px is about 0.62px, and the 11px eyebrow goes the other way at plus 0.16em, about 1.76px per character, which is what makes tracked-out capitals legible at that size.

Measure completes the trio: prose capped near 65 characters, about 520px at 16px, headings allowed wider because short lines and large glyphs tolerate it. The failure modes are mechanical: line-height under about 1.4 at body sizes makes descenders crowd the next line's ascenders; positive tracking on large headings makes words fall apart; and a 75-character-plus measure at 14px (roughly 525px at 7px average width, deceptively narrow yet still 75 sweeps) tires readers even though the pixel width looks modest. Always audit the three numbers together — characters per line, line-height ratio, and size in pixels — because each compensates for the others: longer lines demand slightly more leading, larger type needs less.`,
      },
      {
        title: "Fluid type with clamp, evaluated at real viewport widths",
        body: `Fixed display sizes are tuned by eye at one width and suffered at others; clamp() makes the size a function of the viewport with a floor, a slope and a cap. EduSwarm's tokens are mostly fixed steps, but its gutter and card padding already use the clamp idiom — gutter clamp(16px, 3vw, 36px) hits its cap at exactly 1200px viewport width and its floor below 533px — so fluid type is the same thinking applied to glyphs. Worked example: a fluid h1 as clamp(2.35rem, 1.8rem + 2.2vw, 3.15rem).

The floor is --text-2xl at 37.6px, the cap is --text-3xl at 50.4px. At 360px viewport the preferred value is 28.8 plus 7.92, equalling 36.72px, clamped up to the 37.6px floor. At 768px it is 28.8 plus 16.9, equalling 45.7px. At 1024px it is 51.3px, clamped down to the 50.4px cap.

So the heading grows smoothly only between roughly 400px and 980px viewport widths and sits at token values outside that band — which is the point: fluid removes the tablet breakpoint cliff where a 50.4px heading suddenly meets a 768px screen beside a 272px sidebar. Two cautions. First, vw-based sizes must still respect user zoom: rem floors and caps ensure browser font-size preferences scale the whole clamp, whereas raw px terms would not.

Second, fluid type must be audited at the floor and the cap for contrast and measure, because a heading at floor size over a gradient card may fail where the cap size passed.`,
      },
      {
        title: "The neutral ladder: paper surfaces and three ink tiers",
        body: `EduSwarm's neutrals are warm, not grey-blue: --bg #f6f4ee, --bg-2 #eeeade, --surface #fffdf8, --surface-2 #f8f5ec, --surface-3 #efeadd, with inks stepping down from #191622 through #48434f to #635d6e. Compute the text tiers against the main surface #fffdf8 and you get the hierarchy ladder from the previous topic: 17.52 to 1, 9.43 to 1 and 6.22 to 1. Against the page background #f6f4ee they are 16.19, 8.71 (for ink-2) and 5.75 to 1 respectively, so tier order survives every surface in the ladder.

The discipline this teaches is worst-case pairing: a text token is only as safe as its darkest allowed background, so ink-3's binding case is --surface-3, where it computes to 5.26 to 1 — still passing AA, but with margin shrunk from 1.72 to 0.76 above the floor. Hairlines are translucent ink: --line at 10 percent over the background blends to about #e0deda, roughly 1.32 to 1 against the surface, and --line-2 at 18 percent blends to about #ceccc9, roughly 1.58 to 1. Those are decorative-strength separators, deliberately quieter than any text tier, and they must never be the sole boundary of something interactive.

The ladder lesson generalises: build neutral ramps in a colour space where steps feel even (OKLCH lightness steps are the modern way to generate them), then verify every text tier against every surface tier it may sit on, and record the worst pairing as the tier's rating.`,
      },
      {
        title: "Semantic colour with soft tints: computed pass, computed fail",
        body: `Each semantic colour in tokens.css ships with a soft tint for fills: success #276c47 on #dff3e6, warning #8f5d0f on #fbeed2, error #b93a34 on #fbe1df, info #2f6f9e on #dcecf8. Compute text-on-soft for all four and a crack appears. Success on its soft tint: 5.45 to 1, pass.

Warning on soft: 4.88 to 1, pass. Error on soft: 4.56 to 1, pass by 0.06. Info on soft: 4.47 to 1, fail for normal text by 0.03 — a rounding-width miss that still fails, because 4.47 is below 4.5 however close it feels. The same colours on the plain surface all pass comfortably: success 6.22, warning 5.52, error 5.56, info 5.31 to 1.

So the system rule writes itself: soft tints are for fills, badges with large or bold text, and icon backgrounds; body copy in a semantic colour sits on the surface, not on its tint, unless the computed ratio for that exact pairing clears 4.5 with margin to spare. This is also why semantic colour can never carry meaning alone: a learner with deuteranopia may not separate success green from error red by hue, but they can separate them by the lightness gap and by the icon and label that accompany the colour. Encode every semantic state as colour plus icon plus words, and treat the hex values as one channel of three.`,
      },
      {
        title: "Universe accents and the CTA step: one system, three worlds",
        body: `The accent layer is where EduSwarm becomes three products in one codebase. Tidewater (GATE CSE, the default) uses --accent #9cc3e4, --accent-ink #17324a, --accent-soft #e3eff9, --link #2c6793 and --cta #3572a8. Grove (web-dev) swaps in #a5cfae, #1a3a26, #e4f2e6, link #35724c and cta #3f8259.

Dusk (AI/ML) uses #bca9e2, #2e2156, #ece6f8, link #6348a3 and cta #6a4fb0. Compute the traps first: the pale --accent fills as text colours fail everywhere — #9cc3e4 on surface is 1.82 to 1, #a5cfae on surface is 1.70 to 1 — so accents are fills and charts, never body text. Text on accent uses the matching ink: #17324a on #9cc3e4 computes to 7.13 to 1 and on the soft tint to 11.30 to 1; Grove's #1a3a26 on #a5cfae computes to 7.24 to 1.

Then the CTA step, white text on the cta colour: Tidewater white on #3572a8 is 5.09 to 1, comfortable; Dusk white on #6a4fb0 is 6.25 to 1, comfortable; Grove white on #3f8259 is 4.62 to 1, passing by only 0.12 — fragile enough that a future brand nudge could sink it, so it is the pairing to guard with a test. Links compute to 5.96 (Tidewater), 5.64 (Grove) and 6.92 to 1 (Dusk) on surface, all passing, which is why link colour is a separate, darker token from accent. The taxonomy lesson: fill, ink-on-fill, soft tint, link and CTA are five different jobs wearing similar hues, and each needs its own computed verdict.`,
      },
      {
        title: "Dark mode is a second palette, not an inversion",
        body: `Under [data-theme='dark'] the token file swaps surfaces to --bg #141118, --surface #1c1823, --surface-2 #221d2b, --surface-3 #2b2536 and inks to #f5f2fb, #c3bdd0 and #9a94a8. Compute the ladder on the dark surface: ink 16.90 to 1 against the background, ink-2 9.56 to 1, ink-3 5.96 to 1 on surface and 5.61 to 1 on surface-2 — the three-tier structure survives, which is the design goal. Semantics lighten dramatically: success #6fcf97 computes to 9.17, warning #e7b45a to 9.20, error #f08a84 to 7.20, info #86b9e0 to 8.33 to 1 on the dark surface, all well above their light-mode values because saturated mid-tones glow on near-black.

Links become #9cc9ea at 9.93 to 1 on surface, and Grove's dark link #a8d6b1 reaches 10.73 to 1. Two subtleties carry the craft. First, hard offset shadows become mud on dark canvases, so the lift shadows swap their ink colour for translucent black at 45 to 55 percent while the outline token becomes white at 20 percent: physicality survives, heaviness does not.

Second, the pop palette and gradient cards do not flip at all — pastel cards stay light and carry their own card-ink tokens, which is why card-ink-3 #5d5767 on a peach gradient stop computes to 5.86 to 1 in both themes. Never build dark mode with a CSS invert filter: it would turn warm paper blue-grey, invert the carefully quarantined pop colours into complements, and wreck every ratio above. Design both palettes, compute both, ship both.

> **Common traps.** Using light gray text (\`#999\`) on a white background for "minimalism" — it fails WCAG 4.5:1 contrast and becomes unreadable on phones in sunlight.

**Quick self-check.** Why should large display headings have tighter letter-spacing (\`-0.02em\`) and line-height (\`1.15\`) than body prose (\`1.6\`)?`,
      },
    ],
    worked: [
      {
        title: "Computed contrast table for the light ink ladder",
        body: `Method, stated once so every number is reproducible: linearise each sRGB channel (divide by 255, then apply the piecewise power curve with threshold 0.03928), weight by 0.2126, 0.7152 and 0.0722 for relative luminance L, then ratio equals (L light plus 0.05) divided by (L dark plus 0.05). For --ink #191622, L is 0.0090; for --surface #fffdf8, L is 0.9829; ratio is 1.0329 divided by 0.0590, equalling 17.52 to 1. Repeat: --ink-2 #48434f, L 0.0596, gives 9.43 to 1; --ink-3 #635d6e, L 0.1161, gives 6.22 to 1; --link #2c6793, L 0.1234, gives 5.96 to 1.

Verdicts against the 4.5 floor: all pass, with margins of 13.02, 4.93, 1.72 and 1.46 respectively. The same computation on --bg #f6f4ee (L 0.9047) gives 16.19, 8.71 and 5.75 to 1, confirming the ladder holds on the page background as well as on cards. Write the table into the token file as a comment next to each tier so the next engineer inherits verdicts, not just hexes.`,
      },
      {
        title: "Catch the failing pairing: info text on its soft tint",
        body: `A toast component uses --info #2f6f9e text on --info-soft #dcecf8 at 14px. Compute: L of #2f6f9e is 0.1444, L of #dcecf8 works out near 0.80 through the channel curve, ratio is about 0.85 divided by 0.1944, equalling 4.47 to 1. Normal text requires 4.5, so this fails by 0.03.

Options ranked: (1) put the text on --surface instead, where the same colour computes to 5.31 to 1, keeping the soft tint as a border or icon chip; (2) darken the info text one step for soft backgrounds, accepting a new token; (3) restrict soft-tint text to bold 18.67px or larger, where the 3 to 1 large-text floor applies and 4.47 passes easily. Choose option 1 for body copy and option 3 only for badge labels. The wider lesson: near-miss ratios are the most dangerous kind because they look intentional in a mockup and fail silently in production; compute first, then argue about aesthetics with the number on the table.`,
      },
      {
        title: "Pop colours: stickers allowed, text forbidden — with numbers",
        body: `The pop palette is the identity's loudest layer, and the token comment restricts it to stickers, markers and focus, never page backgrounds. Test the tempting misuses numerically. Pop-lime #d8f36b as text on surface: L of lime is 0.7976, ratio against #fffdf8 is 1.22 to 1.

White text on lime: 1.24 to 1. Both are catastrophically below any floor. Pop-sun #ffc83d on surface: 1.52 to 1; white on sun: 1.55 to 1. Pop-blue #4b5ef2 on surface: 4.94 to 1, and white on pop-blue: 5.02 to 1, both passing — blue is the only pop colour that may carry white text, and even then only as a sticker or badge.

Invert the direction and pops shine: lime on ink #191622 computes to 14.38 to 1, sun on ink to 11.52 to 1, coral #ff6f4d on ink to 6.47 to 1, and ink text on the marker yellow #f9e46b to 13.85 to 1, which is exactly how selection highlighting works in base styles. Rule extracted: light pops pair with ink, never with white or paper; dark pops may pair with white; and any pop used as a fill behind text needs its own computed verdict before shipping.`,
      },
      {
        title: "Audit a universe switch: Grove CTA margin",
        body: `Switching universe from Tidewater to Grove changes --cta from #3572a8 to #3f8259 while cta-ink stays white. Compute both: white L is 1.0; Tidewater cta L is 0.1562, ratio 1.05 divided by 0.2062 equalling 5.09 to 1. Grove cta L is 0.1774, ratio 1.05 divided by 0.2274 equalling 4.62 to 1.

Both pass AA, but Grove's margin above the 4.5 floor is 0.12, about one-eighth the Tidewater margin of 0.59, and Dusk's violet at 6.25 to 1 has margin 1.75. Practical consequences: Grove's primary button text must stay white at full opacity (any opacity under about 0.97 erodes the ratio toward the floor on coloured glass), the button must not use the pale --accent #a5cfae as its fill with white text (that pairing computes near 1.7 to 1), and any future Grove brand refresh must re-run this one computation before approval. Record CTA ratios in a small table beside the universe blocks in tokens.css: Tidewater 5.09, Grove 4.62, Dusk 6.25, each with its verdict.

Three numbers, thirty seconds, and a whole class of silent accessibility regressions becomes impossible.`,
      },
      {
        title: "Fluid heading and fixed heading at three viewports",
        body: `Take the landing hero at --text-4xl, 68px fixed, versus a fluid alternative clamp(2.35rem, 1.9rem + 2.4vw, 4.25rem). Floor 37.6px, cap 68px. At 390px phone: preferred is 30.4 plus 9.36 equalling 39.76px, inside the clamp, so the heading renders near 39.8px — readable beside content, where fixed 68px would wrap into four ragged lines.

At 768px tablet: preferred is 30.4 plus 18.43 equalling 48.83px. At 1440px desktop: preferred is 64.96px, just under the 68px cap. Now check measure at the floor: at 39.8px with the display face averaging about 0.52em per character, roughly 20.7px, a 40-character hero line needs about 828px — wider than the 358px phone content, so the hero must be allowed to wrap to two lines of about 20 characters, and line-height 1.02 keeps the two-line block tight at about 81px tall.

Verdict: fluid solves the size cliff but not the wrap; budget the lines at the floor width, not at desktop width. This is the same discipline as the gutter clamp, which reaches its 36px cap at 1200px viewport: fluid systems are functions, and you evaluate them at the extremes before trusting the middle.`,
      },
      {
        title: "Dark-mode semantic lift, computed pair by pair",
        body: `Light semantics on surface: success 6.22, warning 5.52, error 5.56, info 5.31 to 1. Dark semantics on surface #1c1823 (L 0.0102): success #6fcf97 (L 0.5024) gives (0.5524) divided by (0.0602) equalling 9.17 to 1; warning #e7b45a (L 0.5037) gives 9.20; error #f08a84 (L 0.3837) gives 7.20; info #86b9e0 (L 0.4515) gives 8.33 to 1. Every dark semantic gained roughly 2 to 3.5 points of ratio by lightening, because on a near-black surface perceived lightness is dominated by the foreground.

The soft tints flip the strategy too: dark success-soft #17301f with dark success text would compute far lower, so in dark mode soft tints serve as backgrounds for chips with the surface-colour text on top, or the pairing is computed fresh. Also verify the non-flipping layers: gradient cards keep card-ink tokens, and --card-ink-3 #5d5767 on the peach gradient's light stop #fde8d8 computes to 5.86 to 1 in both themes. Closing habit: for any theme feature, produce a 4-row table (colour, surface, ratio, verdict) for light and again for dark, eight numbers total; if all eight clear 4.5, the feature may ship.`,
      },
    ],
    exam: [
      {
        question: "Practice: what are the nine step ratios of EduSwarm's type scale, and what two regimes do they reveal?",
        answer: `Practice: 1.167, 1.143, 1.125, 1.222, 1.273, 1.343, 1.340, 1.349, 1.294. The small end compresses near 1.125 to 1.167 for coexisting reading sizes, while the display end expands near 1.34, close to a perfect fourth, so headlines separate decisively while body tiers stay calm.`,
      },
      {
        question: "Practice: --info #2f6f9e on --info-soft #dcecf8 at 14px computes to 4.47 to 1. Ship it?",
        answer: `Practice: no. Normal text needs 4.5 to 1 and 4.47 fails by 0.03 however close it looks. Move the text onto --surface where it computes to 5.31 to 1 and keep the soft tint for fills or chips, or restrict tint text to large bold sizes under the 3 to 1 rule.`,
      },
      {
        question: "Practice: which pop colours may carry white text, computed how?",
        answer: `Practice: only pop-blue #4b5ef2, white on it computing to 5.02 to 1. White on pop-lime #d8f36b is 1.24 to 1 and on pop-sun #ffc83d is 1.55 to 1 — both unusable. Light pops pair with ink instead: lime on ink is 14.38 to 1 and sun on ink is 11.52 to 1.`,
      },
      {
        question: "Practice: Grove's CTA is #3f8259 with white text. Compute the ratio and name the risk.",
        answer: `Practice: white L is 1.0 and #3f8259 L is 0.1774, so (1.05) divided by (0.2274) equals 4.62 to 1. It passes AA by 0.12, the thinnest margin of the three universes (Tidewater 5.09, Dusk 6.25), so opacity, overlays or a future hue shift can silently break it — guard it with a recorded verdict.`,
      },
      {
        question: "Practice: evaluate clamp(16px, 3vw, 36px) at 390px, 768px and 1440px viewports.",
        answer: `Practice: at 390px, 3vw is 11.7px, clamped up to the 16px floor. At 768px it is 23.04px, inside the range. At 1440px it is 43.2px, clamped down to the 36px cap, which the formula reaches at exactly 1200px viewport width.`,
      },
      {
        question: "Practice: why does dark mode lighten semantic colours instead of reusing the light values?",
        answer: `Practice: on the dark surface #1c1823 the light values would sit too close to the background in lightness. Lightened dark values compute to 7.20 to 9.20 to 1 on that surface versus 5.31 to 6.22 to 1 in light mode on paper, restoring both legibility and the distance between the four states.`,
      },
    ],
    cheat: [
      "Three families, three jobs: Bricolage display, Instrument Sans body, JetBrains Mono figures.",
      "Scale ratios: compressed 1.13 near body, expanding 1.34 at display — add sizes by regime.",
      "Body 16px/1.6 = 25.6px line box; headings 1.02 with negative tracking at size.",
      "Fluid clamp: evaluate at floor, slope and cap viewports before trusting the middle.",
      "Ink ladder on surface: 17.52, 9.43, 6.22 to 1 — worst surface is the real rating.",
      "Info on info-soft is 4.47 to 1: fails. Semantic body text sits on surface, tints are fills.",
      "Error on error-soft passes by 0.06: treat under 0.3 margin as fragile, recheck on change.",
      "Accent fills are never text: ink on accent is 7.13 (Tidewater) and 7.24 (Grove) to 1.",
      "CTA white text: Tidewater 5.09, Grove 4.62, Dusk 6.25 to 1 — Grove margin is the guardrail.",
      "Pop rule: light pops take ink text (lime on ink 14.38), only pop-blue takes white (5.02).",
      "Dark semantics compute 7.2 to 9.2 to 1: lightened on purpose, never inverted.",
      "Gradient cards never flip: their own card-ink tiers verify in both themes (5.86 worst case).",
    ],
    recap: `Typography and colour are the recognition layer users feel before they can name: a ten-step scale whose ratios compress for reading and expand for display, and a warm neutral ladder whose three ink tiers compute to 17.5, 9.4 and 6.2 to 1. The engineering habit underneath every example here is compute-then-argue: info-on-soft fails at 4.47, Grove's CTA passes by 0.12, pop-lime text collapses to 1.22, and each verdict falls out of one luminance formula applied to hex values already in the repo. Design both themes, verify both, and let the numbers — not the mockup — decide which pairings may carry words.`,
    code: {
      title: "Type scale tokens with paired line-heights",
      language: "css",
      code: `:root { --text-xs: 0.75rem; --text-sm: 0.875rem; --text-base: 1rem; --text-md: 1.125rem; --text-lg: 1.375rem; --text-xl: 1.75rem; --text-2xl: 2.35rem; --text-3xl: 3.15rem; --text-4xl: 4.25rem; --text-5xl: 5.5rem; } h1 { font-size: var(--text-3xl); line-height: 1.02; letter-spacing: -0.028em; } body { font-size: var(--text-base); line-height: 1.6; }`,
      explanation: `Ten sizes from 12px to 88px at the 16px root, wired to the same line-height and tracking discipline base styles use.`,
    },
    diagram: {
      title: "Type scale steps shrink, then expand",
      caption: "Ratios near 1.125–1.167 in the reading band, near 1.34 in the display band — one scale, two personalities.",
      mermaid: `flowchart LR
  A[xs 12px] --> B[sm 14px]
  B --> C[base 16px]
  C --> D[md 18px]
  D --> E[lg 22px]
  E --> F[xl 28px]
  F --> G[2xl 37.6px]
  G --> H[3xl 50.4px]`,
    },
  },
  "web-dev-design-for-engineers-design-tokens-and-theming-at-scale": {
    intro: `Imagine the rebrand meeting: EduSwarm's three universes — Tidewater blue, Grove green, Dusk violet — must swap palettes, and dark mode must keep working, and nobody wants to touch four hundred components. The engineer who designed the token file smiles, because the whole change is about thirty values in one CSS file: the accent, link and CTA tokens under each universe block, times two themes. Every component that reads var(--accent) or var(--cta) recolours itself, because components were never allowed to know the hex behind the name.

The opposite world is the one where #3572a8 is typed in 214 places, dark mode is a second stylesheet nobody dares edit, and the rebrand takes a quarter and still misses the email templates. Design tokens are the discipline that keeps you in the first world: named values, layered by intent, flipped by theme attributes, generated to every platform from one source. This topic reads EduSwarm's actual tokens.css — 188 token definitions, 116 unique names, spread across a default block, two universe blocks, a dark block and two combined dark-universe blocks — and uses it to teach the three-tier taxonomy, the runtime theming engine in lib/theme.ts, and the Style Dictionary pipeline that would generate this file instead of hand-maintaining it.`,
    prereq: `Recall Typography and Color Systems, where sizes, weights and hex values became named decisions with computed contrast verdicts. The single idea to carry forward is that a component should name the job it needs, such as an ink tier or a call-to-action colour, rather than copying the current hex value into its own stylesheet. If relative luminance, ratio arithmetic, or light and dark pairings feel unfamiliar, revisit Typography and Color Systems first, then read Design Tokens and Theming at Scale with the token file open.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| CSS variables | Cascade custom properties down the DOM | Override on \`[data-theme="dark"]\` |
| 3-tier tokens | Primitive → Semantic → Component | Never reference primitives in components |
| Contrast parity | Re-verify contrast in every theme | Dark mode needs lighter accent-text |`,
    foundations: `A design token is a named decision: a colour, size, duration or shadow with a stable name, stored once, referenced everywhere. CSS custom properties are the delivery vehicle on the web because they resolve at runtime — change the value on the root element and every consumer updates without a rebuild or a re-render. The taxonomy has three tiers.

Primitives name raw values by what they are: a spacing step, a radius step, a hex colour. Semantic tokens name intent: surface, ink tiers, line, accent, link, success, error — the values components actually consume. Component tokens name one component's wiring: card padding, a button's lift shadow, the focus ring.

Theming in EduSwarm is attribute-driven: data-theme resolves to light or dark (never the word system, which is only a stored preference), and data-universe selects gate-cs, web-dev or ai-ml; both attributes live on the root element so one write restyles the page and the WebGL scenes that read the same attributes. Preferences persist under the localStorage keys eduswarm.theme and eduswarm.goal. Colour-scheme follows the theme so native scrollbars and form controls flip too.

Because tokens are public API for every consumer, they version like code: additions are safe, value changes are reviewed, renames are breaking and go through deprecation. The scale of the system matters for governance: 116 unique names is small enough to hold in the head, large enough that hand-editing hexes in components would already have produced drift.`,
    concepts: [
      {
        title: "Map the real file onto the three tiers — honestly",
        body: `Textbook diagrams show primitives at the bottom, semantics in the middle, components on top, and tokens.css mostly agrees. The primitive layer is the first half of the file: type tokens (--text-xs through --text-5xl, the three font stacks), space (--s-1 to --s-10), radius (--r-xs to --r-pill), motion (--dur-1 to --dur-3, the two easings), layout sizes (--sidebar-w 272px, --topbar-h and --dock-h 76px, --content-max 1180px), z-index steps, the pop palette hexes and the eight gradient definitions. The semantic layer is the neutral and state vocabulary: --bg, --surface and its numbered siblings, --chrome-bg, the three ink tiers, --line, --line-2, --edge, --success with --success-soft, warning, error, info and their softs, plus the accent family per universe.

The component-ish layer sits between: --card-pad, --gutter, the lift shadows (--lift-sm 3px, --lift 5px, --lift-lg 8px hard offsets), --press, --focus ring, --solid and --solid-ink for pressed states that must not flip. Honest friction: the file mixes tiers in one block rather than separating them into three files, and a few legacy aliases (--gold, --flame, --lime) linger for old components. The lesson is not purity; it is that components consume semantic names (--surface, --ink-2, --line-2), primitives are referenced only inside token definitions, and any raw hex appearing in a component stylesheet is a review blocker.

Count the evidence in the file: 188 definitions for 116 unique names means roughly 72 definitions are theme or universe overrides of the same names — the override layer is a third of the file, which is exactly the surface area a rebrand touches.`,
      },
      {
        title: "CSS custom properties are runtime; preprocessor variables are compile-time",
        body: `This distinction decides whether theming is cheap or a build-system project. A Sass variable is substituted when the stylesheet compiles; after that, no context can change it, so dark mode requires generating a second block of rules or a second build, and a card inside a light page can never be dark without a wrapper class duplicating every property. A CSS custom property is a live value on an element: it cascades, inherits, and re-resolves when an ancestor attribute changes.

EduSwarm's engine exploits exactly that: lib/theme.ts writes data-theme on the root element, and every var(--surface) in a thousand rules re-resolves in the same frame, no JavaScript re-render, no network. Subtree theming comes free: set the dark attribute on one preview panel and only its descendants flip, which is how embedded widgets and the combined dark-universe blocks work. There is also a performance truth worth stating: custom property resolution is not free in the abstract, but at this scale — a few hundred token names, resolved once per property per element, then cached by the style engine — themes switch in a frame, and the 520ms circular reveal in applyTheme is spent on the animation, not the cascade.

The anti-pattern to lint against is mixing the models: a Sass variable or a JavaScript constant holding the same hex as a token creates two sources of truth, and the theme flip will update one and strand the other. Rule for this codebase: runtime values live in tokens.css; JavaScript reads attributes and computed values, never parallel hex constants.

\`\`\`widget
{"kind":"designtokens","preset":"tokens"}
\`\`\`

**Try it.** Toggle themes and observe how components only reference semantic tokens (\`--surface\`, \`--accent-strong\`) so dark mode requires zero component rewrites.`,
      },
      {
        title: "Specificity arithmetic: how six blocks coexist without fighting",
        body: `The file defines six colour contexts: the default light block on :root, two light universe blocks keyed by data-universe, one dark block keyed by data-theme, and two combined dark-plus-universe blocks. Specificity settles precedence mechanically. A selector with one attribute, such as the dark block, has specificity (0,1,0); a combined selector with two attributes has (0,2,0) and therefore wins over the plain dark block for the tokens it redefines — accent, accent-strong, accent-ink, accent-soft, accent-text, link and on-accent — while the plain dark block still supplies surfaces, inks and semantics.

The light universe blocks have the same single-attribute specificity as the dark block, but they set disjoint token sets (accent family only), so they never collide; by the time dark applies, the combined blocks override the accent family again. Count the combinations a user can actually reach: three universes times two themes equals six resolved palettes, generated from about 116 unique names, with gradients paying no theme tax because they never change. The engineering moral is to keep override blocks narrow.

Each combined block redefines only the seven accent tokens, not the whole palette, so a future token added to the dark block is correctly excluded from universe overrides unless someone deliberately lists it. When you add a token, ask three questions: which of the six contexts does it vary by, and have you written it in exactly those contexts? A token defined only in light will silently inherit its light value in dark if referenced there — the most common theming bug in real systems.`,
      },
      {
        title: "The theme engine in code: resolve, persist, broadcast, reveal",
        body: `lib/theme.ts is small enough to read whole: 129 lines, four responsibilities. Resolve: readMode returns the stored mode (light, dark or system, defaulting to system), resolveMode maps system through matchMedia for prefers-color-scheme, and the resolved value — never the word system — is written to data-theme, with light as the fallback when JavaScript runs without a window. Persist: the raw mode goes to localStorage under eduswarm.theme, the universe to eduswarm.goal.

Broadcast: committing a theme dispatches a custom event named eduswarm:theme carrying both resolved theme and mode, because the WebGL scenes read the same attributes and need to recolour in step; a hook, useTheme, subscribes and also follows operating-system changes while the learner stays on system. Reveal: applyTheme can run through the View Transitions API, capturing the old page, committing the attribute flip inside the transition callback, then animating a clip-path circle from the click origin, radius computed as the hypotenuse to the farthest corner, over 520ms with the same cubic-bezier(0.22, 1, 0.36, 1) as the --ease-out token. The reveal is skipped — plain instant commit — when the API is absent, when the user passes no origin, or when prefers-reduced-motion matches.

That last guard is the token philosophy in miniature: motion budgets are respected in the engine, not bolted onto components. Notice what is absent: no stylesheet swapping, no class lists to keep in sync, no flash-of-wrong-theme because the resolved attribute is written before paint by the boot path that reads storage first.`,
      },
      {
        title: "Style Dictionary: from one JSON source to every platform",
        body: `EduSwarm hand-authors tokens.css, which works because the web is its only shipping platform today. The pipeline lesson — what you would build the day native apps or email must match — is Style Dictionary: a JSON tree of tokens in, generated files out. Sketch the source once: a color group with brand steps, a space group mirroring --s-1 to --s-10, a radius group, a duration group mirroring 140, 220 and 380ms.

One transform pipeline emits CSS custom properties named from the tree paths, a JavaScript module for tests and tooling, Swift constants for iOS, Kotlin for Android, each formatted by platform transforms (camelCase in code, kebab-case in CSS, colour values converted per platform). The win is not the generation; it is the single reviewed diff. A rebrand becomes one JSON change, the CI pipeline regenerates every artefact, and platform drift — the email template still showing Tidewater blue while the app moved to Grove — becomes impossible because nobody hand-copies hexes anymore.

The discipline to adopt even without the pipeline: keep the JSON-shaped mental model inside the CSS file, with comments separating primitive, semantic and component sections, and never let a generated value be edited by hand in a consumer file. When a team proposes adding a token directly in a component stylesheet, the answer is to add it to the source, regenerate, and consume the name — the same rule as generated code anywhere else.`,
      },
      {
        title: "Token naming: the name is the contract",
        body: `Names decide what changes are free. A primitive named by value, like a blue hex step, can change its hex freely because each name promises only a shade. A semantic named by intent, like --cta or --link, promises a job: when the brand refreshes, every consumer of --cta updates together, and the name survives the rebrand.

EduSwarm's names mostly encode intent well: --surface and --surface-2 are jobs (page layer, raised layer), --ink-3 is a tier, --success-soft announces a tint role, --accent-text and --on-accent distinguish text-on-soft from text-on-fill — a distinction the contrast table proved necessary, since accent #9cc3e4 as text fails at 1.82 to 1 while accent-ink #17324a on that fill passes at 7.13 to 1. Weaker names exist and teach by contrast: legacy --gold, --flame and --lime survive for old components with no stated job, and --solid is explained only by its comment (a dark surface that stays dark in both themes). Governing rules that keep names honest: never name a semantic token after its current hex family (no --blue-button-bg), because the first rebrand breaks the name; suffix roles explicitly (-soft for tint, -ink for on-fill text, -text for text usage); and treat renaming as a breaking API change requiring deprecation, because consumers reference tokens by name in CSS, tests and design tools simultaneously.

A token name is a promise made to three audiences at once — engineers, designers in Figma variables, and future maintainers — so write it like documentation.`,
      },
      {
        title: "Dark mode, forced colours and colour-scheme as token citizens",
        body: `Dark mode in this system is a token block, not a second design: roughly forty overrides flip surfaces, inks, lines, semantics, accents, shadows and the outline colour, while type, space, radius, motion and gradients stay put. Colour-scheme declarations follow the attribute — light on the root, dark under the dark theme — so native scrollbars, form controls and autofill backgrounds match the page instead of glaring white. Two edge contexts deserve the same citizenship.

Forced-colors mode (Windows High Contrast) strips author colours entirely; the correct token behaviour there is to lean on system colours for boundaries and make sure focus indications survive, which the ink-ring --focus token (bg gap plus outline) roughly models already. Print is the third context: paper is white, so a print block should pin surfaces and inks to their light values rather than inheriting a dark theme at midnight before an exam. The general principle: every rendering context the browser can impose — dark theme, forced colours, print, reduced motion for the motion tokens — forces an explicit decision per token group.

Tokens that do not vary by context (type sizes, spacing) need no block; tokens that do (every colour) need a verdict per context. Write those verdicts down in the file as comments; the dark block in tokens.css does this well, noting that hard shadows soften because they read as mud on dark canvas and that card inks stay fixed because gradient cards stay light.`,
      },
      {
        title: "Governance: versioning, deprecation and the consumer list",
        body: `Tokens fail organisations socially before they fail technically. The lifecycle that prevents it: propose the token with its computed contrast verdicts and its consumer list; review it like public API; ship it as an addition (safe); change a value only with a visual-regression pass, because value changes are silent breaking changes for every screen at once; deprecate by keeping the old name working alongside the new one for at least two releases while consumers migrate; remove only after a codemod has rewritten consumers mechanically. EduSwarm's file shows the early form of this discipline — legacy aliases kept with a comment saying a few components still read them, which is a deprecation in progress that needs a deadline.

The consumer list is concrete here: the web stylesheets under design/, the theme engine, the WebGL scenes reading resolved values, and any exported screenshots or marketing assets. Metrics keep governance honest: count raw hexes outside tokens.css in CI (target zero), count definitions per context (today 188 definitions over 116 names), and diff token files in every pull request touching brand. When a designer asks for a new colour in a meeting, the token answer is a process, not a refusal: add the primitive with computed ratios, wire the semantic alias, assign it to contexts, publish, and migrate.

Teams that skip the process get the other outcome — the same blue typed five ways in five files, discovered six months later by a learner comparing the app to its own onboarding screens.

> **Common traps.** Wiring components directly to primitive colors (\`--emerald-600\`) instead of semantic roles (\`--accent-strong\`). When dark mode arrives, every component needs manual overrides.

**Quick self-check.** What is the difference between a primitive token (\`--stone-100\`) and a semantic token (\`--surface-2\`), and which one should components consume?`,
      },
    ],
    worked: [
      {
        title: "Add a new semantic token end-to-end (Grove warning on dark)",
        body: `Requirement: a Grove-universe warning badge that stays legible in dark mode. Step 1, primitive already exists: warning greens and ambers live in the semantic sets, no new hex needed. Step 2, semantic: the badge consumes --warning text on --warning-soft fill. Verify light: #8f5d0f on #fbeed2 computes to 4.88 to 1, pass; on surface it is 5.52 to 1.

Step 3, dark contexts: the dark block already remaps --warning to #e7b45a and --warning-soft to #33270f; compute the pairing — #e7b45a luminance is 0.5037, the soft tint #33270f is 0.0219, ratio is (0.5537) divided by (0.0719), equalling 7.70 to 1, pass. But confirm the badge is not also tinted by universe: the combined dark-Grove block does not redefine warning, so the plain dark values apply — correct, because semantics are theme-scoped, not universe-scoped. Step 4, record the verdicts as comments beside the tokens, and ship with zero component edits if the badge already reads the semantic names.

Total diff: comments plus at most one token; the alternative — hexes in the badge component — would need revisiting in all six contexts.`,
      },
      {
        title: "Compute the six-context surface table before a rebrand",
        body: `Before touching any accent value, build the verdict table the rebrand must preserve. For each universe, compute: link on surface, accent-ink on accent, accent-ink on accent-soft, white on cta. Tidewater light: link #2c6793 on #fffdf8 is 5.96; ink #17324a on #9cc3e4 is 7.13; on soft #e3eff9 is 11.30; white on cta #3572a8 is 5.09.

Grove light: link #35724c is 5.64; ink #1a3a26 on #a5cfae is 7.24; white on cta #3f8259 is 4.62 — the fragile cell. Dusk light: link #6348a3 is 6.92; white on cta #6a4fb0 is 6.25. Dark variants use surface #1c1823: Tidewater/Grove/Dusk dark links compute to 9.93, 10.73 (on surface) and a comparable pass for violet, all comfortably above floors.

The rebrand rule falls out of the table: any proposed hex must keep its four cells at or above today's values, with Grove's CTA cell flagged as do-not-dip-below-4.62 without a compensating change. Six contexts times four pairings is twenty-four computations — an hour with a script, versus a quarter of remediation if shipped blind.`,
      },
      {
        title: "Wire a new universe correctly: the specificity checklist",
        body: `Hypothetical fourth universe, say a high-contrast exam mode, must join the system without breaking the six existing contexts. Checklist by block: (1) primitives — reuse, add nothing; (2) light universe block keyed by its data-universe value, redefining only its seven accent tokens: accent, accent-strong, accent-ink, accent-soft, accent-text, link, on-accent, plus cta and hero-grad if it needs them, mirroring how web-dev and ai-ml blocks are written; (3) dark block — untouched, semantics and surfaces are shared; (4) combined dark-plus-new-universe block redefining the same seven tokens with dark-tuned values, because its (0,2,0) specificity must beat the plain dark block; (5) theme engine — add the id to the universe list, readUniverse validation and the stored key handling, since lib/theme.ts validates against its own list and silently falls back to gate-cs for unknown ids; (6) compute the four accent cells in light and the link cell in dark before merging. Miss step 4 and dark mode shows the light accent-ink on a dark-tuned fill — the classic combined-selector bug.

Miss step 5 and the new universe can never be selected. The token file is half the feature; the engine is the other half.`,
      },
      {
        title: "Style Dictionary JSON for the space and accent groups",
        body: `Write the source tree so the generator can rebuild tokens.css groups exactly. Space group mirrors the scale: s-1 value 4px through s-10 value 72px, each tagged with its comment role. Accent group holds per-universe values, because the generator emits one CSS block per context.

Colour semantics group holds success, warning, error, info each with base and soft, and the dark variants as a theme collection. The transform layer then does mechanical work a human copying hexes gets wrong: kebab-case names (--s-1, --accent-ink), px strings kept as authored, duration values emitted as 140ms, 220ms, 380ms, and shadow composites emitted once, used by every platform format. Output targets: a CSS variables file that replaces the top half of tokens.css, a TypeScript module exporting the same numbers for tests (so the contrast table can be asserted in CI against token values, not against hand-typed hexes), and Swift/Kotlin files generated but not yet consumed — harmless, and ready the day native work starts.

Review rule unchanged: humans edit the JSON, machines edit the outputs, and any hand edit to a generated file fails review on sight.`,
      },
      {
        title: "Deprecate the legacy aliases with a migration path",
        body: `Tokens.css keeps --gold #e2ae4a, --flame #e58a6a and --lime #9ccfae as legacy aliases still read by a few components. The deprecation path: first, find every consumer by searching the stylesheets for those three names and list them in the pull request — the count matters, because five usages is a cleanup and five hundred is a project. Second, map each to its modern successor by job, not by hue: check each usage's role (text, fill, border) and point it at the corresponding semantic token, computing the contrast of the new pairing where text is involved — for instance a legacy lime used as text on surface computes to only 1.73 to 1 and would need ink-2 or the link token instead, changing the design openly rather than silently.

Third, keep the aliases working for one release with a comment naming their removal release. Fourth, codemod the rewrites mechanically so no human hand-edits fifty files, then delete the aliases in the next major token version. The failure mode this avoids is the eternal alias: names with no owner, no deadline and no successor, quietly teaching every new engineer that the token file is archaeology instead of contract.`,
      },
      {
        title: "Theme-switch audit: what one attribute write actually changes",
        body: `Instrument the switch mentally with counts. Writing data-theme=dark on the root element activates the dark block: surfaces (#141118, #1c1823, #221d2b, #2b2536), chrome translucency, ink tiers, line opacities, solid inversion, outline and lift shadows, the four semantic pairs, flame soft and ink, accent-text and link lightening, and the five shadow tokens re-tune for dark canvases. It does not touch: type scale, spacing, radius, motion durations, gradients, card inks, pop palette or z-index — by design, because those carry no theme variance.

If a universe is active, the combined block then overrides seven accent tokens on top. Downstream, the custom event fires for the WebGL scenes, native controls follow colour-scheme, and the optional 520ms circular reveal masks the single-frame swap. Audit procedure for any new token: flip the theme in a browser, then search the page for elements still showing light values — each survivor is either a component with a hardcoded colour (a bug) or a token missing from the dark block (a bug).

Repeat under each universe. This ten-minute audit catches the entire class of partial-theme bugs that screenshot testing at one viewport usually misses.`,
      },
    ],
    exam: [
      {
        question: "Practice: components should consume which tier, and what breaks if they consume primitives directly?",
        answer: `Practice: semantic tokens such as --surface, --cta and --ink-2. Consuming a primitive like a raw blue step binds the component to one shade, so a rebrand or dark flip must edit every component instead of the alias layer; the theme engine in lib/theme.ts works only because components read semantic names that attributes can repoint.`,
      },
      {
        question: "Practice: why can [data-theme='dark'][data-universe='web-dev'] override the plain dark block?",
        answer: `Practice: specificity. Two attribute selectors give specificity (0,2,0), beating the plain dark block's (0,1,0) for the seven accent tokens it redefines, while unlisted tokens still inherit from the dark block — which is why combined blocks list only accent tokens.`,
      },
      {
        question: "Practice: data-theme holds only light or dark, yet users choose system. Explain the split.",
        answer: `Practice: system is a stored mode, not a rendered state. readMode returns the preference, resolveMode maps system through the prefers-color-scheme media query, and only the resolved light or dark reaches the attribute — so the cascade never branches on three values and storage keeps the user's original choice.`,
      },
      {
        question: "Practice: Grove's white-on-cta ratio is 4.62 to 1. What does the token process require before changing that hex?",
        answer: `Practice: a computed verdict table for the affected cells (link, ink-on-accent, ink-on-soft, white-on-cta) in both themes, with the rule that no cell dips below today's values without explicit acceptance; 4.62 passes by 0.12, so the change must be flagged as fragility-increasing and ideally compensated by darkening the cta step.`,
      },
      {
        question: "Practice: name the two jobs of the eduswarm:theme custom event.",
        answer: `Practice: first, non-CSS consumers such as the WebGL scenes recolour from the same resolved attributes instead of polling; second, the React useTheme hook updates its state so components needing the resolved theme in JavaScript stay in step with the attribute-only cascade.`,
      },
      {
        question: "Practice: what does Style Dictionary buy that hand-maintained tokens.css cannot?",
        answer: `Practice: one reviewed JSON source generating CSS, JavaScript, Swift and Kotlin with identical names and values, so platform drift dies in the pipeline and a rebrand ships as one source diff plus regenerated artefacts instead of hand-copied hexes across repositories.`,
      },
    ],
    cheat: [
      "Components consume semantic names only; primitives live inside token definitions.",
      "188 definitions, 116 unique names: about a third of the file is theme overrides.",
      "Six contexts: 3 universes by 2 themes; combined selectors win at specificity (0,2,0).",
      "data-theme is resolved light or dark, never system; system is only the stored preference.",
      "Custom properties resolve at runtime — one attribute write rethemed the whole page.",
      "Grove white-on-cta 4.62 to 1 is the fragile cell; guard it with a recorded table.",
      "Accent fills are never text: ink-on-accent passes at 7.13 and 7.24 to 1.",
      "Dark block flips colour and shadows only; type, space, radius, motion stay fixed.",
      "Gradients and card inks never flip; they carry their own verified tiers.",
      "New token in exactly the contexts it varies by — or it silently leaks light values into dark.",
      "Deprecate legacy --gold, --flame, --lime by job mapping, codemod, then delete.",
      "Zero raw hex outside tokens.css in CI; generated files are never hand-edited.",
    ],
    recap: `Design tokens turn a palette into a contract: 116 named decisions, layered from primitives through semantics to components, flipped by two attributes on the root element, and broadcast to every consumer including the WebGL scenes. EduSwarm's file teaches the whole craft at small scale — specificity arithmetic across six contexts, a theme engine that resolves system to light or dark and reveals the swap in 520ms, fragile cells like Grove's 4.62 to 1 CTA that only a computed table can guard, and legacy aliases awaiting a disciplined deprecation. Name tokens by job, compute every pairing, and let one attribute write do the work of a thousand component edits.`,
    code: {
      title: "Theme and universe overrides, the real pattern",
      language: "css",
      code: `[data-theme='dark'] { --bg: #141118; --surface: #1c1823; --ink: #f5f2fb; --ink-2: #c3bdd0; --link: #9cc9ea; } [data-theme='dark'][data-universe='web-dev'] { --accent: #a5cfae; --accent-text: #a8d6b1; --link: #a8d6b1; --on-accent: #102a19; }`,
      explanation: `The plain dark block flips surfaces and inks; the combined block at higher specificity retunes only the seven accent tokens for Grove in dark.`,
    },
    diagram: {
      title: "Token flow from source to every screen",
      caption: "Primitives feed semantic aliases; theme and universe attributes repoint the aliases; components and scenes only ever read names.",
      mermaid: `flowchart LR
  P[Primitives: s-1..s-10, text scale] --> S[Semantic: surface, ink, cta]
  S --> T[Contexts: theme x universe]
  T --> C[Components and scenes]`,
    },
  },
  "web-dev-design-for-engineers-figma-to-code-fluency": {
    intro: `Open a design file the way an engineer should: not as a picture to admire, but as a spreadsheet of decisions wearing a picture's clothes. The card in front of you says padding 16px on all sides, gap 12px between rows, title at 22px, radius 18px — and if you speak both languages you hear CSS immediately: padding var(--s-4), gap var(--s-3), a heading at --text-lg, border-radius var(--r-md). Nothing was eyeballed; five numbers became five token references, and the component matches the design at every viewport because tokens, unlike screenshots, re-scale.

This topic teaches that translation fluency, grounded in EduSwarm's own token file as the target vocabulary: spacing --s-1 to --s-10 (4 to 72px), type --text-xs to --text-5xl, radii 8 to 40px plus pill, durations 140/220/380ms, and surfaces whose contrast ratios we have already computed. Figma-to-code is therefore not a separate craft here; it is token literacy applied to a canvas — reading auto-layout as flexbox, components as props, variants as state sets, and Dev Mode as the measurement instrument that ends guesswork.`,
    prereq: `Recall Design Tokens and Theming at Scale, especially semantic names such as surface, ink and call-to-action, and the rule that components consume names while primitives stay inside token definitions. The single idea to carry forward is that a design value is portable when the canvas and the stylesheet share the same token name. If primitive versus semantic versus component tiers, or runtime custom properties, feel unfamiliar, revisit Design Tokens and Theming at Scale first, then practise reading Figma to Code Fluency measurements against that vocabulary.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Auto-Layout | Maps directly to CSS Flexbox (\`gap\`, \`padding\`) | Ignore absolute pixel \`x/y\` coordinates |
| Responsive rules | Ask how cards behave at 375px and 1440px | Never hardcode pixel widths |
| Missing states | Check loading, empty, error, and overflow | Mocks usually only show happy path |`,
    foundations: `Figma's model maps to CSS almost insultingly directly once the vocabulary is learned. A frame with auto-layout is a flex container: direction becomes flex-direction, gap becomes gap, alignment becomes justify-content and align-items, padding becomes padding, hug-contents becomes width auto or fit-content, fill becomes flex growth. Constraints on absolutely positioned layers (left, right, centre, scale) are the legacy alternative, and their presence in a frame is a smell: responsive behaviour cannot be expressed by pinning to corners.

Components are reusable masters; instances are linked copies. Variants are curated pre-drawn combinations (size times tone times state, kept small), while component properties are runtime switches — a boolean for showing an icon, a text property for the label, an instance-swap property for the icon itself. Dev Mode is the engineer's read-only inspection surface: measured distances between any two elements, CSS or Tailwind-flavoured code output, asset export at 1x, 2x and 3x, variable references that point at token names, and links from a canvas element to its code component documentation.

The design side of the pipeline is Tokens Studio or Figma variables feeding a Style Dictionary-style source, which is how a space token named s-4 in the design tool and var(--s-4) in the stylesheet stay the same decision. The whole craft rests on one social rule: measure twice, commit once, and state in the pull request which numbers were read from the file and which were invented — the second list should be empty.`,
    concepts: [
      {
        title: "Auto-layout is flexbox: the five-number read",
        body: `Every auto-layout frame answers five questions before anything else: direction, gap, padding, main-axis alignment and cross-axis alignment. Read those five from the inspector and the CSS container writes itself. Worked translation using EduSwarm values: a card frame, vertical direction, gap 12px, padding 16px, align stretch.

In CSS: display flex, flex-direction column, gap var(--s-3), padding var(--s-4). A toolbar row with direction horizontal, gap 8px, align centre becomes the row direction with align-items center and gap var(--s-2). Hug versus fill is the sizing half of the same read: a hug-contents child sizes to its content, exactly CSS width auto on a flex item with no growth; a fill child grows to share space, exactly flex 1 1 auto with min-width 0.

Two common mistranslations: converting a gap of 12px into margins on children (margins collapse and double at edges, gaps do not), and converting an auto-layout frame with absolute-positioned children into relative offsets instead of the flex the design already describes. When a frame lacks auto-layout entirely — freeform layers with x and y coordinates — the design is describing one frozen width; rebuild it as flex and then verify the frozen width still matches, rather than reproducing coordinates that will break at the next viewport.`,
      },
      {
        title: "Variants versus properties: curated sets and small switches",
        body: `A button family explodes combinatorially if modelled naively: three sizes times three tones times five states is forty-five variants, and nobody maintains forty-five masters. Figma's answer splits the axes. Variants capture the combinations where drawings genuinely differ in structure — usually state, because loading replaces the label with a spinner and disabled restyles everything.

Properties capture orthogonal switches: a boolean show-icon, a text label, an enum tone. The code mapping is one-to-one and should be written down: variant axes become required props with union types (tone: primary, ghost, danger; state flows from the component internally), boolean properties become optional rendering (render the icon only when the icon property is set), text properties become required string props, and instance-swap properties become a React node prop. EduSwarm-flavoured example: a toast with tone variants success, warning, error, info — matching the four semantic sets whose light ratios compute to 6.22, 5.52, 5.56 and 5.31 to 1 on surface — plus properties for title text, optional body text, an optional action boolean and a dismiss boolean.

The mapping table belongs in the component's documentation and Dev Mode link, so the next engineer reads tone equals variant axis without archaeology. The review question that catches most handoff bugs: show me the instance where every optional property is off and every long string is at maximum length; if that combination was never drawn, the code must still handle it, because properties compose in code even when the canvas never showed that pairing.

\`\`\`widget
{"kind":"designtokens","preset":"hierarchy"}
\`\`\`

**Try it.** Map Figma Auto-Layout padding/gap directly to Flexbox/Grid tokens and check edge cases (long names, empty states, 375px mobile) before writing code.`,
      },
      {
        title: "Dev Mode as the measurement instrument",
        body: `Dev Mode earns its keep in four concrete ways. First, click-to-measure: select two elements and read the exact distance — the gap between a heading block and its lede, the inset of an icon inside a pill — without ruler overlays or arithmetic on coordinates. Second, token linkage: colours and sizes that come from variables display their variable names, so the engineer copies var(--ink-2) or the spacing token instead of transcribing a hex that will drift.

Third, code output in the project's dialect: for EduSwarm that means CSS custom properties and the token names already in tokens.css, matching however the surrounding stylesheet is layered. Fourth, asset export with a naming contract: an icon drawn at 24px logical size exports at 24, 48 and 72 physical pixels for 1x, 2x and 3x densities, named by role (icon-check, icon-warning) so the stylesheet references meaning, not dates and hashes. The social protocol matters as much as the panel: designers keep the file in Dev-Mode-ready shape (variables linked, text styles applied, auto-layout everywhere), engineers measure in the open and paste measurements into pull requests.

A handoff where the engineer says the heading looked about 28px is a process failure, not a perception failure — the number was available in the tool built for reading it.`,
      },
      {
        title: "Design linting: the pre-code audit against the token scale",
        body: `Before writing component code, run the canvas against the token file the way a linter runs against a grammar. Spacing: every padding and gap must be a scale step — in EduSwarm terms one of 4, 8, 12, 16, 20, 24, 32, 40, 56, 72px; a 14px or 18px gap is flagged, and the fix is snapping to the nearest step and confirming the design still balances, which it will when the relationship, not the pixel, was the intent. Type: every text layer must carry a named text style whose size and weight exist in tokens.css and in the loaded fonts — Bricolage Grotesque for display at weight 700, Instrument Sans for body, JetBrains Mono for figures — and an ad-hoc 15px/500 text layer is a defect to resolve with the designer, not silently approximate.

Colour: every fill must resolve to a token (--surface, --ink tiers, accent family, semantic pairs, gradients) or be promoted to a token with computed contrast verdicts; a one-off hex in the canvas becomes a one-off hex in forty components. Radius and effects: radii must be scale steps (8, 12, 18, 24, 32, 40 or pill), shadows must be the --shadow or hard-lift tokens, because the sticker identity depends on hard offset shadows belonging to touchable objects only. Assets: every image and icon must exist in the library or the export list with its density set.

The lint pass takes twenty minutes per screen and pays for itself the first time it catches a 13px cross-axis misalignment that would otherwise survive code review, QA and three rounds of looks-off comments.`,
      },
      {
        title: "Constraints, breakpoints and the honest frame widths",
        body: `A canvas frame is one width pretending to be a product. EduSwarm code responds at every width through the gutter clamp, the 272px sidebar that disappears into the 76px dock, and the 1180px content cap; the design file must therefore be read at the widths the tokens imply, not only at the drawn 1440. Translate the shell into frames: desktop frame 1440 wide with sidebar 272, gutter at its 36px cap, content 1096px; wide frame 1920 with content capped at 1180 and 198px slack per side; phone frame 390 wide with gutter at its 16px floor, content 358px, dock 76px tall at the bottom and topbar 76px at the top.

Constraints discipline follows: children that must hug their content get hug plus a minimum touch target; children that must share space get fill with a min-width of 0 so long words can shrink-wrap instead of overflowing; absolute positioning is reserved for true overlays (badges on avatars, the focus ring mock) and never for layout. The classic failure is a card row designed at 1440 with fixed 320px widths and 24px gaps: three cards plus gaps need 1008px, which fits the 1096px column, but at 768px tablet the same row needs to wrap or scroll and the canvas never showed it. The engineer's job is to express the row as a wrapping flex with a basis derived from the design (320px) and gaps from --s-6, then verify at 768 and 390.

Every breakpoint behaviour the design did not draw is still designed — by you, in code, unless you send it back.`,
      },
      {
        title: "States, long strings and zoom: the completeness checklist",
        body: `Most handoff defects are missing states, not wrong pixels. The checklist that prevents them, applied to every component: default, hover, focus-visible, active or pressed, disabled, loading, error and empty where applicable, each drawn or explicitly declared not applicable. EduSwarm supplies the vocabulary: pressed means the --press translate(2px, 2px) dropping into the --lift 5px shadow leaving 3px visible; focus-visible means the outline ring at 2.5px in --link with 2px offset in base styles, distinct from the --focus token's double ring used on coloured cards; disabled means reduced opacity with the cursor and semantics to match, checked at contrast even though WCAG exempts disabled controls from text floors.

Long strings are the second axis: German compounds, plural forms and the longest realistic lesson title must be tested at --text-lg and --text-xl, with wrapping rules (balance for headings, pretty for paragraphs) doing their work; a button whose label property defaults to a short word must still fit the longest translation at 16px. Zoom is the third axis: the layout must survive 200 percent browser zoom, which is equivalent to halving the CSS viewport — a 1440 design at 200 percent zoom behaves like a 720 layout, sidebar and all, and fluid tokens like the gutter clamp already degrade correctly because they are functions of viewport, whereas fixed pixel frames do not. Touch targets close the checklist: primary actions at least 44px tall, with honest exceptions examined rather than hidden — EduSwarm's compact back pill is 38px tall and its circular contents button is 34px, both defensible only as secondary controls with generous surrounding hit area, and both worth flagging in review rather than copying into primary actions.`,
      },
      {
        title: "From canvas values to component code: fidelity budgets",
        body: `Pixel-exact is a budget, not a virtue. Sub-pixel rendering, font hinting and 125 or 150 percent display scaling mean the rendered glyph edge will differ from the canvas by fractions of a pixel no matter what you do; chasing a 0.42px deviation is theatre. Where the budget matters is structural measurements: padding, gap, radius, type size and colour must match token values exactly, because those differences compound across a screen and announce themselves as misalignment.

A useful tolerance table: spacing and radius exact to the token; type size exact token plus line-height from base styles (1.6 body, 1.02 display); colour exact token with computed verdict; position from auto-layout, never from copied coordinates; image aspect from the exported asset, with density variants in srcset by width or density descriptors. The verification ritual is an overlay diff: render the component at the design width, screenshot it over the canvas export at 50 percent opacity, and list every visible deviation with its cause — token rounding, font metric difference, or genuine miss. Genuine misses get fixed; metric differences get noted once and waived by the designer in the pull request.

This converts the endless looks-off thread into a short enumerated list, most of which resolves in minutes. The deeper point is contractual: fidelity is owed to decisions (tokens, relationships, states), not to pixels, and a design file full of token-linked values makes the contract auditable by grep rather than by squinting.`,
      },
      {
        title: "Anti-defaults in translation: carrying a point of view through code",
        body: `The frontend-design critique applies to handoff as much as to origination. A canvas that reaches for defaults — cream background with a serif display and a terracotta accent, or a near-black page with one acid accent, or identical soft-shadow cards for everything — will produce code that looks generated no matter how faithfully translated, because fidelity to a default is still a default. EduSwarm's file-level choices are the opposite of accidental: warm paper #f6f4ee with ink #191622 outlines, hard offset lifts instead of soft grey shadows, pastel gradient cards that never flip theme, pill radii reserved for pressables, and a display grotesque with swagger.

The translator's job is to not sand these off during implementation: do not replace the 5px hard shadow with the familiar soft shadow because the component library defaults to it, do not round every corner to the same 12px because the framework button does, do not add a tracked all-caps label above every heading because templates do — the eyebrow micro-label exists in this system for genuine block labels at 11px in --ink-3, and its power comes from rationing. When the design file and the codebase disagree, the tokens win on values and the design wins on relationships, and the disagreement itself is a conversation to have in the open. Faithful translation of distinctive choices, plus refusal to import generic ones, is most of what senior means in this craft.

> **Common traps.** Copying absolute pixel dimensions (\`width: 387px; height: 612px\`) out of Figma Inspect — the layout shatters the moment real user text wraps to two lines.

**Quick self-check.** What four UI states are almost always missing from a static Figma mockup that you must design before shipping?`,
      },
    ],
    worked: [
      {
        title: "Five-number read: rebuild a lesson card",
        body: `Canvas card inspected: vertical auto-layout, padding 16px all sides, gap 12px, stretch alignment, radius 18px, title text style at --text-lg, meta at --text-sm in the ink-3 tier. CSS translation: a flex column container with padding var(--s-4), gap var(--s-3), border-radius var(--r-md), background var(--surface), border 1.5px solid var(--line-2). Title uses font-size var(--text-lg) at 22px with weight 700 from the display wiring; meta uses var(--text-sm) at 14px in var(--ink-3), which computes to 6.22 to 1 on surface — passing, and correctly quiet.

No margins anywhere, because gap owns the rhythm; no hexes, because every value names a token. Verification: screenshot at the 1440 frame width, overlay the canvas export, confirm edges align to the pixel and the card interior matches at 358px phone width with the same rules and no media query.`,
      },
      {
        title: "Lint a screen the night before handoff",
        body: `Run the audit on a freshly designed review screen. Findings: a section gap of 44px (not a step; nearest are 40 and 56 — choose 40 and widen the neighbouring gap to 32 to keep the ratio near 2.5 against the 16px inner gaps), a heading at 20px weight 600 in a non-display face (map to --text-lg at 22px display weight 700, or --text-md at 18px if the hierarchy needs the smaller step — designer decides), a fill hex one step off --surface-2 (snap to the token), radius 14px on chips (snap to --r-sm 12px or --r-md 18px by role), and an icon exported only at 1x (export 24, 48 and 72px for the 24px logical size). Each fix is a canvas edit of minutes.

Total lint time: about twenty-five minutes. Counterfactual cost: the same five defects discovered across three review rounds, two QA passes and one post-release patch. The lint list belongs in the pull request template so it runs by default, not by memory.`,
      },
      {
        title: "Variant-to-prop mapping for the toast family",
        body: `Canvas: four toast variants by tone, each showing an icon slot, title, optional body and optional action, dismiss control present only in some. Mapping written into the component doc: tone is a variant axis becoming a required prop with values success, warning, error, info; title is a text property becoming a required string; body is a text property becoming an optional string rendered only when present; action is a boolean becoming an optional object with label and handler; the icon is an instance-swap becoming a node prop, defaulted per tone (check, alert, cross, information glyphs). Colour wiring follows the semantic tokens, with the computed guardrail from earlier: body text uses the base semantic colour on --surface (success 6.22 to 1), while the soft tint hosts only the icon chip and a bold badge label, because info-on-soft at 4.47 to 1 fails for 14px text.

Test matrix after implementation: every tone times action present and absent, longest German title, and the all-optionals-off instance. The mapping table is the deliverable that survives staff turnover.`,
      },
      {
        title: "The 12px offset hunt, protocolised",
        body: `QA reports a primary button sitting 12px right of its column edge at tablet width. Eyeballing produces a margin hack; the protocol produces a cause. Step 1, Dev Mode measure: button left edge to card content edge is 28px at tablet, 16px at desktop — the inset changes with width, so the button is not in the padding flow.

Step 2, inspect parents: the button lives in a frame whose children are absolutely positioned with a fixed left inset inherited from the desktop frame. Step 3, diagnosis: the design expressed the inset as a coordinate instead of as card padding, so it cannot respond. Fix in the design: move the button into the auto-layout stack so its inset is the card padding token --s-4 at 16px at every width; fix in code already done by the flex translation once the canvas is corrected.

Step 4, prevention: lint rule — any absolutely positioned layout child is flagged. The hunt took four measurements and zero opinions, which is the entire point of the instrument.`,
      },
      {
        title: "Export and density arithmetic for one icon",
        body: `An icon is drawn at 24 by 24 logical pixels, displayed at 24 CSS pixels on a retina screen with device pixel ratio 2, and shown in a dock on budget phones at ratio 1. Exports: 24px for 1x, 48px for 2x, 72px for 3x. File-size check at these sizes is trivial for line icons as SVG, which scales losslessly and should be the default for interface glyphs; raster exports matter for illustrations and photos.

Naming contract: icon-check.svg for the vector master, and if rasterised, icon-check-48.png style names aligned with the density, never icon-final-v7.png. In code, the SVG inline or as an image with width and height attributes set to 24 prevents layout shift while it loads, and the surrounding button keeps a minimum 44px target by padding — the icon is 24px, the hit area is the button. Run the same arithmetic for a hero illustration drawn at 720px wide for a 360px display slot at ratio 2: export 720 for the 2x case, serve the 360 for 1x, and let width descriptors pick.

Density is a token-like decision: chosen once, applied mechanically.`,
      },
      {
        title: "Overlay diff at 1440, 768 and 390",
        body: `Implementation of a lesson header is rendered at three widths and overlaid on the canvas exports. At 1440: heading at --text-3xl 50.4px, sidebar 272 visible, content 1096 — edges match to the pixel; one deviation, the heading wraps to two lines in code and one line in canvas, cause: font metrics, Instrument Sans fallback loaded earlier in the browser screenshot; waived and noted. At 768: no sidebar in the canvas phone frame but the tablet frame was never drawn; code shows the dock pattern with content at 768 minus twice the 23.04px gutter, equalling about 722px; the heading at fixed 50.4px draws three lines and crowds the lede, recorded as a design gap with a proposed clamp() fix evaluated at floor and cap before merging.

At 390: content 358px, heading lines balance with text-wrap balance, lede 18px at 1.55 — matches. The diff list has three items: one waived metric, one genuine tablet gap, one pass. That is a healthy handoff: enumerated, caused, and small.`,
      },
    ],
    exam: [
      {
        question: "Practice: name the five auto-layout reads and their CSS counterparts.",
        answer: `Practice: direction becomes flex-direction, gap becomes gap, padding becomes padding, main-axis alignment becomes justify-content, cross-axis alignment becomes align-items; hug sizing becomes auto width and fill becomes flex growth with min-width 0. EduSwarm example: gap 12px is var(--s-3) and padding 16px is var(--s-4).`,
      },
      {
        question: "Practice: when do variants beat properties, and when do properties win?",
        answer: `Practice: variants win when the drawing structurally changes, such as loading replacing a label with a spinner; properties win for orthogonal switches like show-icon or an optional action, because they avoid the size-by-tone-by-state Cartesian explosion — three sizes times three tones times five states would be forty-five masters.`,
      },
      {
        question: "Practice: a canvas gap measures 44px. What does the lint pass do?",
        answer: `Practice: 44px is not a spacing step (4, 8, 12, 16, 20, 24, 32, 40, 56, 72), so it snaps to 40 or 56 by relationship intent, preserving the ratio against neighbouring gaps. Twenty minutes of lint prevents three review rounds of the same defect in code.`,
      },
      {
        question: "Practice: an icon is 24px logical. What gets exported, and what size is the tap target?",
        answer: `Practice: exports at 24, 48 and 72 physical pixels for densities 1x, 2x and 3x (or one scalable SVG for interface glyphs). The tap target is the surrounding button at at least 44px, with padding doing the work — the 24px glyph lives inside a 44px hit area.`,
      },
      {
        question: "Practice: a primary button measures 38px tall in the design. Response?",
        answer: `Practice: flag it against the 44px target minimum for primary actions. A 38px compact pill may survive as a secondary control with surrounding space, as in EduSwarm's back pill, but primary actions get padded to 44px or more and the exception, if any, is written down rather than copied.`,
      },
      {
        question: "Practice: what three widths does the overlay diff run at, and why?",
        answer: `Practice: 1440 desktop (content 1096 after sidebar and capped gutters), 768 tablet (gutter fluid at about 23px), and 390 phone (content 358 at the 16px gutter floor). Those widths exercise the cap, the fluid middle and the floor of every clamp token, which is where fixed-pixel translation errors hide.`,
      },
    ],
    cheat: [
      "Five-number read: direction, gap, padding, justify, align — then write the flex verbatim.",
      "Gap owns rhythm; margins on children are a mistranslation waiting to collapse.",
      "Variants for structural states; properties for orthogonal switches; write the mapping table.",
      "Dev Mode measures, links tokens and exports densities — paste numbers into the PR.",
      "Lint: spacing steps only (4 to 72), named type styles, token colours, scale radii.",
      "Hug is auto, fill is growth with min-width 0; absolute children are a flagged smell.",
      "Frames to verify: 1440 (1096 content), 768, 390 (358 content); zoom 200 percent halves width.",
      "States checklist: hover, focus-visible ring, pressed drop, disabled, loading, error, empty.",
      "Targets at least 44px for primary actions; 38 and 34px exceptions declared, not copied.",
      "Icon density: 24 logical becomes 24, 48, 72 exports; SVG default for glyphs.",
      "Overlay diff: token values exact, metric wobbles waived by name, gaps get owners.",
      "Tokens win on values, design wins on relationships; never import generic defaults.",
    ],
    recap: `Figma-to-code fluency is token literacy with a canvas attached: five inspector numbers become a flex container, variants and properties become a written prop mapping, Dev Mode measurements replace adjectives, and a twenty-minute lint against the spacing, type and colour scales prevents the defects that consume review rounds. EduSwarm's vocabulary makes the target concrete — padding var(--s-4), gap var(--s-3), radius var(--r-md), ink tiers with computed verdicts — and the verification ritual is an overlay diff at 1440, 768 and 390, where every deviation earns a cause. Measure twice, state what was invented (ideally nothing), and refuse to let generic defaults sand off a point of view.`,
    code: {
      title: "Auto-layout card read as CSS, token for token",
      language: "css",
      code: `.card { display: flex; flex-direction: column; gap: var(--s-3); padding: var(--s-4); border-radius: var(--r-md); background: var(--surface); border: 1.5px solid var(--line-2); } .card-title { font-size: var(--text-lg); font-weight: 700; color: var(--ink); } .card-meta { font-size: var(--text-sm); color: var(--ink-3); }`,
      explanation: `Padding 16px is --s-4, gap 12px is --s-3, radius 18px is --r-md — the five-number read, verbatim.`,
    },
    diagram: {
      title: "The measured handoff",
      caption: "Canvas decisions arrive as token values; code consumes names; the overlay diff closes the loop at three widths.",
      mermaid: `flowchart LR
  F[Canvas frame] --> M[Dev Mode measure]
  M --> T[Token names]
  T --> C[Code components]
  C --> D[Overlay diff 1440 768 390]`,
    },
  },
  "web-dev-design-for-engineers-interaction-design-and-motion": {
    intro: `Press an EduSwarm button and watch closely: it sits on a hard 5px ink shadow, then drops 2px diagonally into that shadow over 220ms with a slight overshoot, as if your finger had actually displaced a physical sticker on paper. Release it and it springs back. That tiny choreography — translate(2px, 2px) from the --press token eating into the --lift shadow — is interaction design in miniature: the interface answering the hand within a frame or two, in the direction the finger pushed, with the physics of the material it pretends to be.

Contrast the failure version every learner has met: a Save button that does nothing visible for two seconds, gets pressed three times, and saves three times. Motion and feedback are the dialogue between interface and hand: affordances suggest, signifiers direct, feedback confirms, mappings make gestures behave like the world, and easing decides whether movement feels like paper, rubber or jelly. This topic builds that dialogue from EduSwarm's real motion tokens — durations 140, 220 and 380ms, an ease-out curve and a spring-overshoot curve, a 520ms circular theme reveal, a 0.7s linear spinner — and from the springs physics that explain why those numbers feel the way they do.`,
    prereq: `Recall Figma to Code Fluency, especially the completeness checklist for states such as hover, focus-visible, pressed, disabled, loading, error and empty, and the mapping from variants and properties to component code. The single idea to carry forward is that a component is a small state machine, because its appearance and behaviour change predictably across those states. If variant-versus-property mapping or focus and disabled treatment feel unfamiliar, revisit Figma to Code Fluency first, then study Interaction Design and Motion as the behaviour rules for each state.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Feedback latency | < 100 ms feels instant; > 1 s needs progress | Show active/loading states immediately |
| Touch targets | Minimum 44×44px tap area on mobile | Prevent accidental mis-taps |
| Reduced motion | Respect \`prefers-reduced-motion: reduce\` | Switch slides to instant/fade |`,
    foundations: `Don Norman's seven principles organise the subject. Affordance: the object's properties suggest what actions it allows — a raised sticker with an ink outline affords pressing. Signifier: the perceivable signal that points at the action — the label, the icon, the shadow itself.

Feedback: the immediate report of what just happened, owed within about 100ms to feel instantaneous. Mapping: the correspondence between control and effect — scroll direction, drag direction, the press dropping toward its shadow. Constraints: making impossible actions impossible or visibly unavailable rather than fail-able.

Conceptual model: the user's internal story of how files, lessons and saves work, which the interface must match or explicitly retrain. Error tolerance: recoverable mistakes — undo, inline correction, labelled failure. Motion engineering sits underneath: UI animation lives between roughly 100 and 400ms, entrances decelerate (ease-out) to feel responsive, exits accelerate away, springs handle playful surfaces with parametrised stiffness and damping, and animated properties are restricted to transform and opacity so the compositor runs them at 60 frames per second without layout.

Accessibility is a hard constraint, not a garnish: the prefers-reduced-motion media query must collapse non-essential movement to fades or nothing, and EduSwarm enforces it globally in base styles plus per-feature checks in JavaScript. A motion budget completes the picture: one orchestrated entrance, a handful of action-answering micro-motions, and nothing that moves without answering the user.`,
    concepts: [
      {
        title: "Affordance and signifier in the sticker system",
        body: `EduSwarm's identity tokenises affordance. Anything touchable wears the ink outline and a hard lift shadow (3px small, 5px default, 8px large); static panels wear a hairline --line-2 border and no shadow. The classification is legible at arm's length, which is the test: a learner should be able to point at the screen and name what is pressable before reading a word.

Signifiers then direct the press: the verb label (Save changes, not Submit), the icon that matches the verb, and the cursor changing over the object. Mismatches are the bug class to hunt: a card with hover lift but no click handler whispers pressable and lies; a text-only action with no underline, no button chrome and no hover response affords nothing at all. The frontend-design critique adds a warning about signifier clutter: tracked all-caps labels above every heading, arrows appended to every link, and numbered 01/02 markers on non-sequential content are decorative signifiers that decay into noise.

EduSwarm's eyebrow micro-label at 11px tracked 0.16em is legitimate where it names a block; appended arrows on every link would teach users to ignore the one arrow that matters. Audit procedure: list every interactive element on a screen, then check each for a perceivable affordance (shape, outline, shadow), a signifier (label or icon naming the action), and a feedback promise (what will visibly change within 100ms). Any row missing a column is a defect with a name.`,
      },
      {
        title: "The feedback latency contract: 100, 400, 1000",
        body: `Human perception partitions waiting into three bands, and the interface owes a different debt in each. Under about 100ms the delay is unfelt: a click highlight, a toggle flip at --dur-1, 140ms, is close enough to feel immediate when the first frame lands inside one 16.7ms frame budget. Between 100 and 400ms the user needs evidence the action registered: a pressed state (the 2px drop), a spinner appearing, a label changing to Saving.

Past 400ms toward 1000ms the debt escalates to progress: a determinate bar, animated steps, or at minimum a skeleton that matches the coming layout so nothing jumps. Beyond a second, an explicit working message with a cancel path is owed. The double-submit bug lives in the 100–400ms band: the click felt registered by the user but showed nothing, so they clicked again.

EduSwarm's components close it structurally — buttons transition transform and shadow at --dur-2, so the press itself is the 220ms receipt, and async actions swap labels and disable re-entry. Toasts complete the contract on the far side: Publish produces a toast that says Published, using the same verb, because a confirmation that renames the action breaks the conceptual model. Rule: every action shows its receipt within one frame, its progress within 400ms, and its outcome in the vocabulary of the button that started it.

\`\`\`widget
{"kind":"designtokens","preset":"motion"}
\`\`\`

**Try it.** Compare \`ease-out\` vs \`linear\` transitions and verify every interactive element gives instant feedback under 100 ms.`,
      },
      {
        title: "Easing curves, computed: ease-out and the spring overshoot",
        body: `Easing is a function from time to progress, and EduSwarm owns two. The --ease-out curve, cubic-bezier(0.22, 1, 0.36, 1), at its parametric midpoint has already reached progress 0.875: most of the distance is covered early, then it glides into place — the signature of something responding crisply and settling without fuss. The --ease-spring curve, cubic-bezier(0.34, 1.56, 0.64, 1), overshoots: its progress peaks at about 1.098 near 57 percent of the duration, a 9.8 percent overshoot, before returning to exactly 1.

At the standard --dur-2 of 220ms, peak overshoot lands at roughly 126ms: a pressed sticker scaled or translated toward its target travels almost a tenth past the target and comes back, which the visual system reads as elasticity. Assignment discipline follows: ease-out for entrances, exits, colour and shadow transitions, anything that must feel precise; ease-spring for transform responses to direct manipulation — presses, icon pops, the save checkmark — where elasticity is the material being claimed. Misassignment is felt instantly: a dialog entering on a spring curve feels drunk, a like-button popping on ease-out feels dead.

Compute before arguing: if a stakeholder says the spring feels too much, the number to discuss is 9.8 percent and the fix is lowering the second control ordinate from 1.56 toward 1.3, which trims the peak to roughly 5 percent. Curves are parameters, not vibes.`,
      },
      {
        title: "Spring physics: stiffness, damping and settle time",
        body: `Behind the CSS spring curve sits a physical model you can compute in JavaScript: mass, stiffness k and damping c, with damping ratio zeta equal to c divided by twice the square root of k times mass. With mass 1, a configuration of k 260 and c 20 gives zeta 0.62, overshoot about 8.3 percent by the standard exponential formula, and settle time (4 divided by zeta times the natural frequency) near 0.40 seconds — a fair match for EduSwarm's CSS spring feel. Softer settings overshoot more and settle slower: k 180, c 14 gives zeta 0.52, overshoot 14.6 percent, settle 0.57s, too playful for buttons but right for a dragged card release.

Stiffer damping kills overshoot: k 170, c 26 gives zeta 1.0, critically damped, zero overshoot, settle 0.31s — snappy and safe for dialogs. Duration-based CSS cannot respond to velocity, which is the spring's superpower: interrupt a spring mid-flight and it continues from current position and velocity, while an interrupted CSS transition restarts its easing from the new start. That is why drag-and-drop, gesture dismissal and the theme reveal cursor-tracking feel different under springs.

Practical guidance: use CSS curves for trigger-and-forget micro-motion (the press, hover lifts, colour fades at 140 to 220ms), and reach for a JavaScript spring when the animation must be interrupted, velocity-aware, or chained to a pointer. Never fake spring interruption by restarting a transition and hoping; the discontinuity is visible, especially against hard-shadow stickers whose whole charm is physicality.`,
      },
      {
        title: "Durations as a budget: 140, 220, 380 and the exceptions",
        body: `Frame arithmetic turns the token durations into felt time: at 60fps each frame is 16.7ms, so --dur-1 at 140ms spans about 8.4 frames, --dur-2 at 220ms about 13.2 frames, and --dur-3 at 380ms about 22.8 frames. Assignment: 140ms for colour and filter responses that must feel fused to the input (hover states, focus tinting); 220ms for transform responses (press, lift, chevron rotation, icon swap); 380ms reserved for larger structural moves (card expansion, the week-bar height transition). The theme reveal in lib/theme.ts is the deliberate exception at 520ms — about 31 frames — because a full-page circular wipe is an orchestrated moment, not a micro-response, and it is gated by reduced-motion and API support.

The hero entrance animations in the page styles run 0.5 to 0.65s with staggered delays: one orchestrated page-load sequence, exactly the frontend-design guidance that a single reveal lands better than scattered fade-and-slide on every section. The anti-pattern budget protects against is the accumulating tax: if every card hovers at 380ms, every chevron rotates at 380ms, and sections fade in on scroll, the interface feels like it is thinking slowly everywhere at once. Audit by counting durations: grep a stylesheet for its transition durations and confirm the histogram is dominated by 140 and 220, with 380 and exceptions individually justifiable in comments.

Slow is a decision; make it on purpose, in one place.`,
      },
      {
        title: "Transform and opacity only — and the honest exceptions",
        body: `The compositor runs transform and opacity without layout or paint: the browser moves a pre-rasterised layer 60 times a second. Animating width, height, top or margin forces layout of the subtree every frame, then paint, then composite — the classic jank recipe, worst on low-end devices mid-lesson. EduSwarm's motion code mostly obeys: presses translate, chevrons rotate, icons scale, reveals clip-path (a mask operation on its own layer), and the circular theme reveal animates clip-path rather than any layout property.

The honest exceptions are instructive. Colour and background transitions at 140ms repaint but do not reflow, and at that duration the cost is invisible; shadow transitions are similar, which is why lift shadows can ease alongside transforms on press. The week-bar height transition at --dur-3 animates a fill height inside a fixed track — a layout property, but confined to a small subtree with a fixed container, acceptable and worth a comment.

The rule to teach is not purity but confinement: movement properties are transform and opacity; paint properties (colour, shadow, filter) are acceptable at micro durations; layout properties need a named justification and a small subtree. When a teammate animates margin-left to slide a panel, the review fix is mechanical: switch to transform translateX, keep the 220ms ease-out, and the panel slides at compositor speed with identical feel.`,
      },
      {
        title: "Micro-interactions anatomy: trigger, rules, feedback, termination",
        body: `Every micro-interaction has four parts that should be specifiable in one sentence each. Trigger: what starts it — a tap, a completion event, a focus change. Rules: what changes — the save button swaps its label, disables itself, and shows a spinner (base styles define a 16px spinner, 2.5px border, rotating at 0.7s linear).

Feedback: the perceivable acknowledgement within 100ms — the press drop first, then the spinner. Termination: the loop ends in a stable state — success checkmark, error message with the offending field named, or revert to idle. The canonical EduSwarm-flavoured example is saving a lesson edit: tap drops the button 2px into its shadow (feedback, 220ms spring), label becomes Saving with spinner (rules), the write resolves and a toast says Saved, matching the button verb (termination and conceptual-model closure).

Failure path is designed with equal care: the toast says what failed and offers the fix in place, never a bare Submit failed. Reward loops terminate too: the success check pops once with spring overshoot and stops; an infinite pulse on a completed action keeps taxing attention and implies the task is still alive. Guidance micro-interactions earn their place by narrowing attention honestly — password strength, inline email validation at the field — while decoration that neither rewards nor guides is deleted in review.

Specifying all four parts before coding converts motion from taste into contract.`,
      },
      {
        title: "Undo, error recovery and gestures that apologise well",
        body: `Destructive actions are where interaction design earns its salary. The strong pattern EduSwarm-style: perform the deletion optimistically, slide the row out over 200ms, show a toast naming the count (Deleted 3 items) with an Undo action living for about five seconds, and commit the write when the timer expires or discard it instantly on undo. This beats the modal Are you sure dialog on every axis: speed (no pre-sacrifice interruption), certainty (the user sees exactly what was removed, in context), and error tolerance (recovery is one tap).

Mapping discipline governs the gestures themselves: drag direction equals object direction, scroll wheel direction equals content direction, arrow keys move focus spatially, and the press drops toward its shadow along the same diagonal the shadow was cast. Violations feel unfair in a way users describe as clunkiness without naming mapping. Error recovery closes the loop in the interface's voice: explain what failed in plain words, offer the corrective action adjacent to the failure, keep the user's work intact, and never apologise with exclamation marks.

Empty states get the same treatment: an empty lesson list is an invitation with a primary action (Start a lesson), not a void with a grey illustration. The thread through all three: predictability is kindness, and every gesture, undo window and error message is a promise the interface either keeps recognisably or breaks memorably.

> **Common traps.** Leaving a button clickable with zero visual feedback during an async API call — users click three times and trigger duplicate mutations.

**Quick self-check.** Why do micro-interactions (button press, tab switch) stay in the 140–240 ms band instead of 600 ms?`,
      },
    ],
    worked: [
      {
        title: "Press physics with real tokens: shadow arithmetic",
        body: `A primary button: rest state --lift, shadow 5px 5px 0 in outline ink, no border radius softness beyond --r-pill. Pressed state: transform translate(2px, 2px) from --press over --dur-2, 220ms, with --ease-spring on transform and --ease-out on shadow. Arithmetic of belief: the shadow's visible offset shrinks from 5px to 3px (5 minus 2), so the button reads as having sunk two-thirds into its own shadow — enough to feel pressed, not enough to flatten.

Small variant: --lift-sm 3px shrinks to 1px, a subtler press for quiet controls; large: --lift-lg 8px to 6px, a chunky press for hero actions. Overshoot check: the spring curve peaks at 9.8 percent past target near 126ms into the 220ms, so a 2px press peaks near 2.2px before settling at 2px — computed, tiny, and exactly the elasticity that makes stickers feel like stickers. On release the same curve runs home.

Total code: two token references and one transition declaration; total meetings avoided: several.`,
      },
      {
        title: "Spring parameters for a draggable card release",
        body: `Requirement: a dragged lesson card that snaps to its slot with life but no comedy. Physics candidates computed with mass 1: k 260, c 20 gives zeta 0.62, overshoot 8.3 percent, settle about 0.40s — the card passes its slot by 8.3 percent of the remaining distance (on a 120px final approach, about 10px) and settles calmly. k 180, c 14 gives zeta 0.52, overshoot 14.6 percent, settle 0.57s — visibly bouncy, right for a celebration pop, wrong for furniture. k 170, c 26 gives zeta 1.0, no overshoot, settle 0.31s — a dialog-grade arrival. Choose k 260, c 20 for the card, implemented as a JavaScript spring so a re-grab mid-flight inherits position and velocity instead of restarting.

Fallback for no-JavaScript or reduced-motion: transition to the slot with --dur-2 220ms ease-out, or jump instantly under reduced motion. Test by flinging the card at three speeds: the spring must never oscillate more than once past the slot, and settle must complete under half a second or the hand loses trust in the object.`,
      },
      {
        title: "Feedback contract applied to lesson saving",
        body: `Audit a slow save (400 to 1200ms server time) against the bands. Band one, registration: the press drop and label swap to Saving must appear within the first frame after tap — --dur-2 transform at 220ms with the spring peak near 126ms sells immediacy, and the button disables on the same frame to kill double-submits. Band two, progress evidence: the 0.7s linear spinner (16px, border-top in ink-2) is already rotating; nothing further is owed because the write is expected under a second.

Band three, outcome: on success the label reverts and a toast reads Saved, echoing the button verb exactly; on failure the toast names the field that failed and keeps the draft text in place — editable, not lost. Counterfactual without the contract: a 900ms silent button, a second press at 600ms, two writes, and a support ticket that says the app duplicates edits. The fix list was three lines of state wiring; the contract is what told us which three.`,
      },
      {
        title: "Skeleton that matches geometry, with reduced-motion honesty",
        body: `A lesson list loads in 600ms. Without skeletons the page shows the topbar, then a void, then a jump as content lands — cumulative layout shift plus a second of perceived deadness. Recipe: render skeleton blocks in the first frame after navigation, sized from the real card geometry (padding var(--s-4), title bar at --text-lg height, meta line at --text-sm), on --surface-2 with --line borders so the silhouette matches the loaded card inside common region.

Pulse animation, if any, is opacity between 0.55 and 1 at --dur-3 ease-out alternate — and under prefers-reduced-motion the pulse is removed entirely, leaving static blocks (base styles already collapse durations to 0.01ms globally, but the skeleton must still not flash). On data arrival, replace blocks in place; because geometry matches, shift is zero. Perceived speed improves with identical bytes because the 100ms registration band is honoured by instant structure.

Verification: record the load, measure layout shift in the performance panel, and confirm the skeleton-to-content swap moves no pixel outside the card region.`,
      },
      {
        title: "Motion budget audit on a heavy screen",
        body: `Count moving things on a dashboard draft: hero entrance stagger (one orchestrated sequence, 0.65s ease-out, acceptable once), three card hover lifts (transform plus shadow at --dur-2, answering the pointer — acceptable), a live counter ticking every second (transform-free text change; the number morph is decoration answering nothing — delete or gate behind a visibility observer), a chart redrawing its bars on every data tick at --dur-3 (structural change deserves motion, but tick-rate redraws should threshold: animate only when a value crosses a visible step), and an autoplaying carousel (non-essential, continuous — remove or pause forever, and kill under reduced motion). Budget verdict: two entrances max per screen pass, hover answers pass, the counter and carousel fail the answering test, the chart passes with a threshold. The audit output is a table, motion by motion, with trigger and verdict — the same table format as contrast audits, because motion, like colour, is a finite resource the user pays attention with. Screens that pass the audit feel calm and fast even though their animations outnumber the failing draft's.`,
      },
      {
        title: "Reduced motion end-to-end: CSS collapse plus JS guards",
        body: `EduSwarm respects reduced motion at three layers, and the worked audit traces all three. Layer one, global CSS: base styles set animation-duration and transition-duration to 0.01ms with iteration count 1 and scroll-behavior auto under the media query, so the 220ms press, the 0.65s hero rise and the infinite spinner effectively vanish (the spinner becomes a static arc, still honest feedback). Layer two, JavaScript guards: the theme engine reads the same media query and skips the 520ms circular clip reveal, committing instantly instead; the celebration and haptics modules check it before firing confetti bursts or vibration patterns.

Layer three, semantic honesty: essential state changes still occur — the button still drops its shadow offset instantly via the collapsed duration, focus still moves, the toast still appears — because reduced motion removes decorative movement, not information. Verification protocol: enable reduced motion at OS level, then run the primary flows (press, theme toggle, page navigation, save) and confirm zero parallax, zero autoplay, zero long transitions, and zero lost feedback. Any flow that becomes uninformative under reduced motion has confused decoration with communication and must be redesigned, not exempted.`,
      },
    ],
    exam: [
      {
        question: "Practice: what is the peak overshoot of cubic-bezier(0.34, 1.56, 0.64, 1), and when does it occur at 220ms?",
        answer: `Practice: progress peaks at about 1.098, a 9.8 percent overshoot, near 57 percent of the duration — roughly 126ms into a 220ms transition. That is why EduSwarm pairs this curve (--ease-spring) with transform responses like the sticker press, and reserves ease-out for precise arrivals.`,
      },
      {
        question: "Practice: a spring has stiffness 260, damping 20, mass 1. Compute zeta, overshoot and settle character.",
        answer: `Practice: zeta equals 20 divided by twice the square root of 260, about 0.62. Overshoot by the exponential formula is about 8.3 percent, and settle time near 4 divided by (0.62 times 16.12) is about 0.40 seconds — lively but controlled, suited to draggable cards.`,
      },
      {
        question: "Practice: state the 100/400/1000 feedback contract for a save taking 900ms.",
        answer: `Practice: registration within a frame (press drop, label to Saving, button disabled — kills double-submit), progress evidence by 400ms (the 0.7s spinner already turning suffices under a second), and an outcome toast echoing the button verb (Saved) or naming the failed field with the draft preserved.`,
      },
      {
        question: "Practice: why transform and opacity only, and name two honest exceptions in this codebase.",
        answer: `Practice: compositor properties run without layout or paint at 60fps; layout properties force reflow of the subtree every frame. Honest exceptions: 140ms colour and shadow transitions (paint without layout, invisible cost at micro duration) and the week-bar height fill inside a fixed track (layout confined to a tiny subtree at --dur-3).`,
      },
      {
        question: "Practice: delete takes 200ms to slide out with a 5 second undo. Why beat a confirmation modal?",
        answer: `Practice: the user sees exactly what was removed in context, recovery is one tap within the window, and no pre-sacrifice interruption taxes every correct deletion. The toast names the count (Deleted 3 items) in the action's own vocabulary, and the write commits only when the timer expires.`,
      },
      {
        question: "Practice: what must prefers-reduced-motion collapse, and what must survive it?",
        answer: `Practice: collapse the 520ms theme reveal, hero staggers, parallax, autoplay and long transitions — base styles force durations to 0.01ms and theme.ts, celebrate.ts and haptics.ts guard their effects in JavaScript. Survive intact: state changes and feedback themselves (press offset, focus, toasts, spinner as a static arc), because motion is removed, information is not.`,
      },
    ],
    cheat: [
      "Affordance claims pressable (outline, lift shadow); signifier names the action; feedback receipts in 100ms.",
      "Bands: under 100ms instant, 100 to 400 evidence, past 400 progress, past 1000 explicit working message.",
      "Ease-out (0.22,1,0.36,1) reaches 0.875 progress by midpoint: precise arrivals, entrances, colour.",
      "Ease-spring peaks 1.098: 9.8 percent overshoot near 57 percent — 126ms into 220ms — for presses and pops.",
      "Springs: k260 c20 gives zeta 0.62, 8.3 percent overshoot, 0.40s settle; k170 c26 is critical, no overshoot.",
      "Durations: 140ms colour, 220ms transform, 380ms structural; frame counts 8.4, 13.2, 22.8 at 60fps.",
      "Press arithmetic: lift 5px minus press 2px leaves 3px shadow; small 3 to 1, large 8 to 6.",
      "Transform and opacity for movement; colour and shadow at 140ms acceptable; layout needs a named reason.",
      "Micro-interaction spec: trigger, rules, feedback, termination — success pulses once and stops.",
      "Destructive equals optimistic delete plus 5s undo toast; verb echoes between button and toast.",
      "Skeleton geometry matches the card (padding --s-4): instant structure, zero shift, static under reduced motion.",
      "Reduced motion: durations collapse to 0.01ms, reveal and haptics guarded, information always survives.",
    ],
    recap: `Interaction design is the interface keeping its promises to the hand: a sticker that affords pressing drops 2px into its 5px shadow, peaks 9.8 percent past target near 126ms, and settles — while a save button that stays silent for 900ms teaches learners to press twice and lose trust. The numbers underneath are auditable: ease-out reaching 0.875 by its midpoint, springs characterised by stiffness, damping ratio and settle time, durations budgeted in frames (8.4, 13.2, 22.8 at 60fps), and a reduced-motion regime that collapses decoration to 0.01ms while preserving every state change. Spec the trigger, rules, feedback and termination; let motion answer actions, never decorate moments it was not asked to explain.`,
    code: {
      title: "Sticker press and reduced-motion collapse, the token way",
      language: "css",
      code: `.sticker { box-shadow: var(--lift); transition: transform var(--dur-2) var(--ease-spring), box-shadow var(--dur-2) var(--ease-out); } .sticker:active { transform: var(--press); box-shadow: var(--lift-sm); } @media (prefers-reduced-motion: reduce) { .sticker { transition-duration: 0.01ms; } }`,
      explanation: `Resting lift 5px, pressed translate 2px leaving a 3px shadow story, spring on transform, reduced motion collapses duration while the pressed state still registers.`,
    },
    diagram: {
      title: "Micro-interaction anatomy",
      caption: "Trigger to rules to feedback to a terminating state — every press, save and toast follows the same four beats.",
      mermaid: `flowchart LR
  T[Trigger: tap or event] --> R[Rules: state changes]
  R --> F[Feedback within 100ms]
  F --> E[Ends stable: saved, undone, or error with fix]`,
    },
  },
  "web-dev-design-for-engineers-motion-principles-easing-duration-and-choreography": {
    intro: `Watch a theatre crew change a set between scenes: a door appears to swing from the hinge the audience already saw, a chair carried on arrives after the actor who places it, and nobody crosses the stage at random while the audience is meant to watch someone else. The audience understands the change during the change, because origin, direction and timing carry the story. A screen needs the same discipline.

A panel that slides from nowhere, a dialog that fades in over two seconds, or a list that shuffles every row at once leaves the viewer asking what changed and why. The formal name for the discipline is motion principles, here concentrated on easing, duration and choreography. By the end you will choose a curve by phase and purpose, budget duration from EduSwarm timings of 140, 220 and 380 milliseconds and convert them into frames, stagger sibling elements without making the whole screen wait, anchor movement to the control that caused it, plan interruption and reversal, and keep meaning intact when reduced motion removes travel.`,
    prereq: `Recall Interaction Design and Motion, especially the feedback bands owed after an action and EduSwarm timings of 140 milliseconds for colour, 220 milliseconds for transform responses, and 380 milliseconds for larger structural moves. The single idea to carry forward is that movement answers the hand quickly and then settles, with transform and opacity preferred so movement runs on the compositor. If feedback timing, easing curves, or reduced-motion guards feel unfamiliar, revisit Interaction Design and Motion first, then apply Motion Principles: Easing, Duration and Choreography to sequencing work.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Cubic-bezier | Read easing curves (fast start, soft stop) | \`cubic-bezier(0.22, 1, 0.36, 1)\` |
| Choreography | Stagger list items by 20–40 ms, capped at 250 ms | Never make users wait for animations |
| Interruptibility | Hover/click reversals must transition smoothly | CSS transitions/springs interrupt cleanly |`,
    foundations: `Motion is a timed change in position, size, opacity or colour that carries meaning about state. An easing curve is a function that converts elapsed time into progress: write normalised time as t, a value from 0 at the start to 1 at the end, and progress as p, a value that is usually near 0 at the start and near 1 at the end. A cubic-bezier curve names that conversion with four numbers written cubic-bezier(x1, y1, x2, y2).

The endpoints are fixed at (0, 0) and (1, 1), meaning start and finish. The pair x1, y1 shapes the early portion and the pair x2, y2 shapes the late portion; an ordinate above 1, as in the EduSwarm spring curve with a y value of 1.56, lets progress overshoot past 1 before settling. Duration, written D, is the total budget from the first frame to rest, measured in milliseconds.

At 60 frames each second, one frame lasts 1000 divided by 60, about 16.7 milliseconds, so 140, 220 and 380 milliseconds span about 8.4, 13.2 and 22.8 frames. Choreography is the sequencing of several moving elements: each element has a start offset measured from the group trigger, and staggering means giving siblings increasing offsets in reading order. An entrance is movement into a resting place, an exit is movement away toward removal or hiding, and a transition is movement between two states of the same element.

Assumptions stay explicit: the user can see the change, the change ends in a stable state, and essential state information survives under prefers-reduced-motion, which removes travel rather than meaning. Edge cases include interruption mid-flight, reversal before completion, very long lists, dropped frames on slower devices, zoom changing apparent distance, and decorative movement that must be deleted rather than retimed.`,
    concepts: [
      {
        title: "Easing should match the phase of movement, because arrival, departure and answer feel different",
        body: `Think of a ball rolling to a stop on a table: friction makes it start fast and finish slowly, and the eye reads that pattern as a physical object arriving. An entrance follows the same logic, so it usually decelerates: EduSwarm ease-out, cubic-bezier(0.22, 1, 0.36, 1), reaches about 0.875 of its progress by the midpoint of duration, which means the element shows intent early and then glides into place. An exit has the opposite job.

The element is leaving attention, so the move can finish quicker and accelerate away from its resting place rather than lingering where the eye was already working. A direct answer to a touch is a third phase: a press, pop or checkmark may overshoot slightly, because elasticity is the material being claimed, and the EduSwarm spring curve peaks near 1.098, about a 9.8 percent overshoot near 57 percent of its duration. The trap is assigning one favourite curve to every phase.

A dialog arriving on a spring feels unstable, an exit that decelerates feels reluctant, and linear movement at constant speed feels mechanical because ordinary objects rarely move that way across a room. Choose the curve after naming the phase, test it at the real duration, and change the curve rather than stretching time when the feel is wrong.`,
      },
      {
        title: "Duration is a budget measured in frames, and repeated moves must be the cheapest",
        body: `A duration feels abstract in milliseconds until it is converted into frames the hand and eye actually receive. At 60 frames per second each frame lasts about 16.7 milliseconds, so the working EduSwarm budgets become concrete: 140 milliseconds is about 8.4 frames for colour or filter answers, 220 milliseconds is about 13.2 frames for transform answers such as a press or lift, and 380 milliseconds is about 22.8 frames for larger structural moves such as a card expanding. The formal rule is to spend the smallest budget that completes the meaning, then reserve larger budgets for moves that change layout or cover more distance.

A move repeated dozens of times in a session receives extra scrutiny, because a 380 millisecond hover repeated across a working afternoon teaches the user that the interface thinks slowly. A rare orchestrated move may spend more, provided it is gated: the theme reveal in this codebase uses 520 milliseconds, about 31 frames, as a deliberate full-page moment with a reduced-motion guard. The common trap is judging duration from a slowed demonstration rather than from repeated live use.

Audit a screen by listing each moving property with its duration in milliseconds and in frames, confirm that most answers sit at 140 or 220, and require a written reason for every larger value.

\`\`\`widget
{"kind":"designtokens","preset":"motion"}
\`\`\`

**Try it.** Trigger the motion puck in both modes — notice how \`ease-out\` starts fast and settles gently, matching real physical deceleration.`,
      },
      {
        title: "Choreography staggers siblings so the eye reads order instead of noise",
        body: `When ten elements enter at the same instant, the eye receives ten starts and no sentence. Staggering turns that crowd into a sequence by giving each sibling a start offset in reading order, so attention travels with the order the content is meant to be read. The arithmetic is direct: if the first element starts at offset 0, the step between siblings is s milliseconds, and each element runs for duration D, then element number n, counting from 1, starts at (n minus 1) multiplied by s, and the group finishes at (n minus 1) multiplied by s plus D.

With six items, a 40 millisecond step and a 220 millisecond move, offsets run 0, 40, 80, 120, 160 and 200, and the group settles at 420 milliseconds. Choose the step from the group size rather than from a fixed habit: a longer list needs a smaller step or a capped sequence, because otherwise the last item arrives after the user has moved on. The trap is staggering everything, every time, including content reached by scrolling and content the user has already seen.

Stagger a first meaningful group once, cap its total time, let later content arrive without ceremony, and under reduced motion remove the offsets while keeping the final states readable.`,
      },
      {
        title: "Movement explains state when it starts at the cause and ends at the effect",
        body: `People understand a screen change faster when the moving thing connects cause to effect in space. A panel that grows from the button that opened it says this control produced that panel. An item that travels toward a trash region says this object is being removed.

A toast that appears near the action it confirms says this result belongs to that tap. The formal rule has three parts: anchor the start at the cause, move along a path the eye can follow, and land at the effect in the same vocabulary the interface uses elsewhere. Origin matters in concrete properties too: a dialog scaling from the centre of the screen claims a screen-level event, while a menu scaling from its trigger corner claims ownership by that trigger.

Distance also carries meaning, because a short move reads as a nudge and a long move reads as relocation. The trap is movement with no anchor, such as elements sliding in from screen edges for no stated reason, or a shared-looking element that changes identity halfway through the move. If a reviewer cannot answer where the movement came from and what state it announces, the choreography is decoration.

Retiming it will not repair that missing explanation; re-anchor it or delete it.`,
      },
      {
        title: "Interruption and reversal decide whether motion feels physical or fragile",
        body: `Real gestures rarely wait politely for an animation to finish. A user grabs a card, changes mind, taps a toggle twice, or opens a panel and immediately closes it, so the second instruction arrives while the first move is still travelling. A resilient design defines what happens in that overlap before code is written.

Duration-based transitions restart their easing from the new start, which can feel like a fresh decision, while spring systems can continue from current position and velocity, which feels like the object was caught rather than replaced. The formal rule is to keep every reversible move short enough to reverse without trapping the user, to allow reversal from any visible point, and to end in a stable state that matches the latest instruction. Reversal should also feel shorter than the full journey, because the eye has already understood the destination once.

The trap is locking controls during a long entrance, disabling a toggle until a panel settles, or making a user watch an exit finish before the opposite action is accepted. Test by interrupting each move at its midpoint and reversing it, then check with a keyboard as well as a pointer, because focus movement is also an interruption the design must survive.`,
      },
      {
        title: "Reduced motion removes travel, not meaning, so state must survive a still screen",
        body: `Reduced motion is a user request, carried by the prefers-reduced-motion setting, that non-essential movement should be reduced or removed. It does not request a less informative interface. The formal rule is therefore to separate message from journey: keep the state change, the confirmation and the reading order, and remove or shorten the travel, scaling, parallax and repeated pulsing that carried them.

In this codebase the strategy is layered: global styles collapse durations for users who request reduced motion, while feature code such as the theme reveal checks the same preference and commits the change instantly instead of animating a circular wipe. A still version still needs perceivable differences between before and after, achieved with opacity, colour, position in the layout, a label change, or focus placement rather than with distance travelled. The trap is treating reduced motion as an exemption, leaving autoplay, long staggers and decorative loops running because a demo looked calm on a developer machine.

Test with the setting switched on at operating-system level, then run the primary flows and confirm that actions still register, errors still appear, and nothing important was communicated by movement alone.

> **Common traps.** Using \`ease-in\` for elements entering the screen — it starts sluggishly and slams to a halt, making the app feel laggy.

**Quick self-check.** Why should an entering modal use \`ease-out\` while an exiting modal uses \`ease-in\` (and slightly shorter duration)?`,
      },
    ],
    worked: [
      {
        title: "Retiming a dialog, menu and button press with frame budgets",
        body: `Inventory three moves on one screen. The button press is a transform answer, so it takes the 220 millisecond budget with the spring curve for transform and ease-out for shadow, peaking near 126 milliseconds and settling without a long tail. The menu entrance is an arrival from a trigger, so it takes ease-out at 220 milliseconds and scales or translates from the trigger corner, about 13.2 frames, enough for the eye to connect menu to control.

The dialog exit is a departure, so it must not reuse the entrance timing: shorten it by choosing the 140 millisecond colour-level budget for fading while the panel leaves, or keep a structural exit at 220 milliseconds with no stagger and no delay. Frame check: 140 divided by 16.7 is about 8.4 frames, a brief departure, while a 520 millisecond exit would be about 31 frames of waiting after the user already decided to leave. Verification is practical: open and close each element at real speed, interrupt the dialog halfway, and confirm the latest instruction wins with no control locked.`,
      },
      {
        title: "Staggering six lesson cards without delaying the seventh row",
        body: `A lesson list enters with six visible cards. Apply the group formula with step s equal to 40 milliseconds and duration D equal to 220 milliseconds. Card 1 starts at 0 and settles at 220. Card 2 starts at 40 and settles at 260. Card 3 starts at 80 and settles at 300.

Card 4 starts at 120 and settles at 340. Card 5 starts at 160 and settles at 380. Card 6 starts at 200 and settles at 420 milliseconds, which is the full group time. That total is acceptable for one first arrival because the heading and first card are already readable at 220 milliseconds.

The design then caps the ceremony: cards below the entering group receive no offset, scrolling does not retrigger the sequence, and a return visit renders in final state. Under reduced motion every offset becomes zero and travel is removed, while the order of cards still teaches reading sequence. The wrong fix would be shrinking the step to 5 milliseconds, which reads as simultaneity again, or growing it to 120 milliseconds, which pushes the last card beyond 800 milliseconds.`,
      },
      {
        title: "Anchoring a settings panel to the control that opened it",
        body: `Audit a settings panel that fades in centred on the screen even though a gear button in the top bar opened it. Users cannot tell whether the panel belongs to the gear, a background refresh, or a new page. Redesign by cause and effect. The panel keeps its final geometry, but its entrance starts near the gear corner with a small translate and opacity change over 220 milliseconds ease-out, so the eye travels from trigger to result.

The close control uses the same anchor in reverse and a shorter departure, so dismissal reads as returning the panel to its owner. State labels close the remaining gap: the gear button shows a pressed style while the panel is open, and focus moves into the panel on open and back to the gear on close. Test three ways: pointer open and close, keyboard open and close, and reversal halfway through opening.

In reduced motion the panel appears in place with an opacity or colour change and identical focus behaviour. The lesson is that anchoring and focus, not a fancier curve, repaired the explanation.`,
      },
    ],
    exam: [
      {
        question: "Practice: a profile drawer takes 700 milliseconds with a linear curve and animates its left margin. Users call it sluggish and a reviewer sees jank on a modest phone. Give the full correction and say why two tempting fixes fail.",
        answer: `Practice: classify the drawer as a structural transform move, so use transform rather than margin, ease-out for entrance with a 220 or 380 millisecond budget depending on distance travelled, and a shorter anchored exit. Convert the budgets: 220 milliseconds is about 13.2 frames and 380 is about 22.8, both far below 700 milliseconds at about 41.9 frames. Removing all motion would lose the cause-and-effect link from the opening button, and slowing the curve or adding a spring would keep the waiting and the layout cost while decorating the problem.

Margin fails because layout properties force reflow of surrounding content, while transform lets the compositor move a painted layer. Finish by testing interruption at the midpoint and the reduced-motion still version.`,
      },
      {
        question: "Practice: a twelve-item dropdown staggers each item by 120 milliseconds with a 220 millisecond move per item. A candidate proposes deleting the stagger entirely. Evaluate the timing, choose a better budget, and explain what the candidate proposal loses.",
        answer: `Practice: item 12 starts at 11 multiplied by 120, which is 1320 milliseconds, and settles at 1540 milliseconds, so the menu is not fully present for about a second and a half. Reduce the step and cap the group: for example a 30 to 40 millisecond step over the first visible items with the 220 millisecond move keeps the sequence near 400 to 500 milliseconds, and items beyond the cap share the final offset. Deleting stagger entirely would make every item start together, losing reading order and the link between the trigger and the items, while keeping 120 milliseconds preserves order at the cost of making the user wait for content already present in the page. The correct variables to change are step, cap and total group time, tested at real tapping speed and under reduced motion.`,
      },
      {
        question: "Practice: in an interview you are asked to make a settings page feel premium. One proposal adds parallax, an autoplaying carousel and staggered entrances on every scroll. Defend a different plan using phase, budget and meaning.",
        answer: `Practice: premium feel here should come from precise answers, not from continuous decoration. Assign ease-out entrances only to the first meaningful group with a capped stagger, 140 milliseconds for colour answers, 220 for presses and toggles, and 380 only for a genuine structural expansion, then anchor each move to its cause. Parallax fails because it moves content the user did not ask to move and competes with reading position.

An autoplaying carousel fails because it changes state without a trigger and must be calmed under reduced motion. Re-staggering on every scroll fails because a returning user already understands the page and would pay the waiting cost repeatedly. The defensible plan states, for each move, its phase, curve, duration in frames, trigger, interruption behaviour and still equivalent, which is a complete motion contract rather than a visual preference.`,
      },
    ],
    cheat: [
      "Phase picks curve: entrance ease-out, exit shorter away, direct answer may spring overshoot.",
      "Frame maths: 16.7ms per frame at 60fps; 140, 220, 380ms span about 8.4, 13.2, 22.8 frames.",
      "Spend the smallest duration that completes the meaning; repeated moves get the smallest budgets.",
      "Stagger total equals last offset plus duration; cap the group and every visible total time.",
      "Anchor start at the cause and end at the effect; unanchored travel is decoration.",
      "Transform and opacity for travel; layout properties need a named reason and confinement.",
      "Every reversible move must accept reversal mid-flight and settle to the latest instruction.",
      "Reduced motion removes travel, parallax and loops while preserving state, focus and feedback.",
      "Audit list: trigger, phase, curve, duration in frames, interruption, still equivalent.",
    ],
    recap: `Motion principles turn timed pixels into an explanation: easing matches the phase of arrival, departure or direct answer, duration is spent in frames with the smallest budget that completes the meaning, and choreography sequences siblings through capped start offsets. Movement starts at the cause, ends at the effect, accepts interruption, and survives as a still state change under reduced motion. In EduSwarm terms the working budgets remain 140, 220 and 380 milliseconds, about 8.4, 13.2 and 22.8 frames, with larger values requiring a named trigger and a reason.`,
    code: {
      title: "Anchored entrance, shorter exit and capped stagger offsets",
      language: "css",
      code: `.panel { transform-origin: top right; transition: transform var(--dur-2) var(--ease-out), opacity var(--dur-2) var(--ease-out); } .panel.closing { transition-duration: var(--dur-1); } .stagger > * { transition: transform var(--dur-2) var(--ease-out), opacity var(--dur-2) var(--ease-out); transition-delay: calc(var(--i) * 40ms); } @media (prefers-reduced-motion: reduce) { .panel, .stagger > * { transition-delay: 0ms; transition-duration: 0.01ms; } }`,
      explanation: `Entrance uses the 220ms ease-out budget from the trigger corner, closing drops to 140ms, stagger offsets come from a per-item index with a 40ms step, and reduced motion removes the travel while keeping final states.`,
    },
    diagram: {
      title: "One cause, one anchored move, one stable end",
      caption: "Name the phase, pick the curve, budget frames, cap any stagger, then prove interruption and reduced-motion behaviour.",
      mermaid: `flowchart LR
  A[Trigger and cause] --> B[Phase: entrance, exit or answer]
  B --> C[Curve plus duration in frames]
  C --> D[Anchored move settles]
  D --> E[Interrupt or reduced-motion still state]`,
    },
  },
  "web-dev-design-for-engineers-designing-data-dense-interfaces-tables-dashboards-and-dense-forms": {
    intro: `Picture the board behind a busy railway station at rush hour: columns for destination, platform, due time and status, dozens of rows, and a traveller who finds one line in seconds because numbers align, status words sit in the same place on every row, and the header never moves while the trains change. Now squeeze a marketing landing page, with airy cards and one idea per screen, into that job and the traveller is lost among equal boxes. The real problem is not taste; it is work that must be repeated quickly by people comparing many values.

The formal name is a data-dense interface, meaning a screen designed so many related values stay comparable without hiding the ranking among them. By the end you will choose a density tier from the reader task, build tables that support column scanning with aligned numbers and stable headers, rank dashboard metrics instead of decorating equal cards, keep dense forms grouped with errors beside the fields they describe, design sorting, filtering and pagination as part of the table, and degrade dense layouts on small screens by priority rather than by shrinking every word.`,
    prereq: `Recall Visual Hierarchy and Layout for ranking by size, spacing and grouping, Typography and Color Systems for stepped type and computed contrast, and Interaction Design and Motion for state feedback during sorting, filtering and saving. The single idea to carry forward is that density must preserve hierarchy, because removing air must never remove the reading order. If proximity groups, ink tiers, or tabular scanning feel unfamiliar, revisit Visual Hierarchy and Layout first, then design Designing Data-Dense Interfaces: Tables, Dashboards and Dense Forms at a tier matched to the task.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Alignment | Left-align text, right-align numbers | Use \`font-variant-numeric: tabular-nums\` |
| Scanability | Sticky headers + subtle row hover highlight | Truncate long IDs with copy button |
| Mobile fallback | Horizontal scroll wrapper or stacked cards | Never break viewport width |`,
    foundations: `A data-dense interface presents many related values in a limited area for repeated comparison. Density means information per unit of screen area, and a density tier is a named project setting that fixes row height, cell padding and type size together for a class of screens. Three working tiers illustrate the idea without claiming a universal law: comfortable uses taller rows near 52px for reading and touch, standard uses rows near 44px, and compact uses rows near 36px for expert pointer scanning, with touch hit areas still padded to a usable size.

Scanning is reading by moving the eye mainly down one column, then across only when a comparison needs it. A tabular number is a digit given the same width as every other digit, so numbers in a column share edges and can be compared by length and position. A sticky header is a header row that stays at the top of its scrolling region while data rows move beneath it.

The viewport is the visible window of the page or scroll region. Useful arithmetic follows: if the visible height is H, the header height is h and each row height is r, then rows visible are approximately (H minus h) divided by r, rounded down to a whole row. With H at 640px, h at 40px and r at 36px, the result is 600 divided by 36, about 16 rows.

With r at 52px, the same area shows 600 divided by 52, about 11 rows. Assumptions must be stated: the reader task, pointer or touch input, text contrast from earlier chapters, and what happens at zoom. Edge cases include long values that wrap and change row height, empty and loading states, rows changed by filters, horizontal overflow on small screens, and status shown by colour alone.`,
    concepts: [
      {
        title: "Density is a tier chosen for the task, because expert scanning and first reading need different air",
        body: `Think of music written for a beginner and music written for an orchestra player reading at speed: the notes are the same, but spacing, familiarity and error tolerance differ, so the page density differs. A screen follows the same logic. Density is chosen from who reads, how often, with what input, and what an error costs, then written down as a tier that controls row height, padding and type size together.

The arithmetic shows the trade rather than a vague preference: in a 600px tall data area after a 40px header, compact rows at 36px show about 16 whole rows, while comfortable rows at 52px show about 11. More rows per view helps an operator compare neighbouring records, while taller rows help a first-time reader parse each record and tap accurately. The trap is treating compactness as a badge of seriousness and applying the smallest tier everywhere, including onboarding, checkout and touch screens.

The opposite trap is applying comfortable marketing spacing to an operations queue and forcing constant scrolling. Name the tier per surface, record its row height and type size, test the primary task at that tier, and change the tier when the task changes rather than squeezing words until the layout technically fits.`,
      },
      {
        title: "Tables are read down columns, so alignment, repeated headers and stable row height carry the scan",
        body: `A timetable is read in two directions: across a row to understand one train, and down a column to compare many trains. Dense tables depend on the downward journey, because comparison across dozens of rows is the work. The formal pattern supports that journey. Keep the header row sticky inside the scroll region so column meaning survives scrolling.

Left-align text labels, right-align numbers, and centre only short status or icon cells whose meaning is identical in shape. Use tabular numbers so digits occupy equal widths and decimal points or units line up. Keep row height stable by truncating with a visible affordance or by allowing a detail expansion, instead of letting one long value wrap and push every later comparison down.

Mark selected, hovered and error rows with more than a faint tint: a border, a label, or an icon paired with words. The trap is centred numbers and colourful status pills with no text, which look tidy in a screenshot and force row-by-row reading in use. Another trap is zebra striping used as decoration while the actual selected row lacks a strong common region.

Test the table by asking a reader to find the largest value, the oldest open item and a named status from one column without reading whole rows, then time the answer.

\`\`\`widget
{"kind":"designtokens","preset":"density"}
\`\`\`

**Try it.** Toggle Comfortable (44px) vs Compact (32px) table rows and notice right-aligned \`tabular-nums\` numbers and status pills.`,
      },
      {
        title: "A dashboard earns density by ranking one primary answer before supporting metrics",
        body: `A dashboard is not a warehouse where every number receives the same shelf. It is an answer arranged in public: one primary metric, a small supporting group that explains movement, and detail available on demand. Density enters after that ranking, because a ranked screen can afford compact supporting rows without losing its message.

Give the primary metric the largest type step on the view, a label that states the question it answers, a time range, and a comparison such as previous period when the data supports it. Place supporting metrics in a compact band or table, each with the same label position and number alignment used elsewhere. Colour then has a disciplined job: warning and error colours are paired with words such as down, late or breached, and button names and labels still make sense in a monochrome screenshot.

The trap is twelve equal key-performance cards with different pastel fills, each shouting at the same volume, so the eye must read every card to discover the one fact that matters. A second trap is a chart chosen for novelty, where decoration hides units, baselines or the direction of change. The squint test from earlier chapters still applies: at a glance, the primary blob must be the primary answer, and only then may density pack supporting evidence around it.`,
      },
      {
        title: "Dense forms remain usable when groups share a rhythm and errors live beside their fields",
        body: `A long application form resembles a tax return or a clinic intake sheet: many fields, strict order, and high cost when one entry is wrong. Dense forms succeed through grouping and rhythm rather than through small type. Group fields by the task they complete, such as identity, schedule and payment, and give each group a visible heading or region so proximity does the classification before labels are read.

Use one label position for the whole form, either above each field or aligned to the left at wide widths, and keep field widths tied to the expected answer length where that helps scanning. Instructions belong with the group they govern, required markers are explained in words near the first use, and placeholders never serve as labels because placeholders vanish while typing and often fail contrast as the only guidance. Errors must live beside the field they describe, with a summary at the top that links to each failing field for keyboard and screen-reader users, while entered values remain intact for correction.

The trap is shrinking fonts and gaps until a form fits without scrolling, then discovering that validation, focus order and touch accuracy have been traded away. Density in a form comes from grouping and alignment, not from making letters smaller than the body text used elsewhere.`,
      },
      {
        title: "Sorting, filtering and pagination are reading controls, because hidden rows change the answer",
        body: `A table without working reading controls asks the user to perform the comparison mentally across data the page already holds. Sorting arranges rows by a named column, filtering hides rows that do not match stated conditions, and pagination divides a long result into pages; each control changes which rows are visible, so each one is part of the information design. State the current sort in the header itself, using text or an icon whose meaning is also available to assistive technology, and never decorate a non-sortable header with a sort arrow.

Show active filters as removable chips or labelled controls with a visible result count, so a filtered view never masquerades as the full data set. Choose pagination when a task compares within a bounded page or must return to a stable position, and choose continuous scrolling when scanning a stream is the task, while keeping row position recoverable after an action. The trap is a filter that silently drops rows with no count and no clear action, or a sort control that rearranges rows while focus is lost to the top of the page.

Test the control set by asking what rows are included, in what order, and how to return to the unfiltered view, first by screen and then by keyboard alone.`,
      },
      {
        title: "Small screens need priority, because shrinking a dense layout preserves clutter and deletes meaning",
        body: `A road map folded into a pocket does not stay useful when every street name is made smaller; the folding chooses what remains legible and what waits for a larger view. Dense interfaces need the same honesty. At narrow widths, decide which columns carry the primary task and which move into an expanded row detail, a details view, or a horizontally scrollable region with a visible cue.

A row can become a stacked card when the task is acting on one record, while a comparison task may keep the two most important columns plus a sticky identifier. Type sizes should step through the existing scale rather than shrink below the caption tier, and interactive rows need hit areas that remain usable with touch even when visual density is high. The trap is minification: same eight columns, smaller fonts, narrower padding, and text that technically fits while contrast, targets and column scanning all degrade.

Zoom is the related test, because browser zoom at 200 percent behaves like a narrower viewport and must not strand essential actions off screen. Define the small-screen pattern from priority columns and task order, then verify navigation, sorting and error recovery at phone width before declaring the dense design responsive.

> **Common traps.** Center-aligning numeric columns with proportional fonts so \`1,284\` and \`412\` wobble raggedly and make magnitude comparisons impossible at a glance.

**Quick self-check.** Why does \`font-variant-numeric: tabular-nums\` matter on live telemetry dashboards and financial tables?`,
      },
    ],
    worked: [
      {
        title: "Rebuilding a fifty-row operations queue as a compact table",
        body: `Start from the task: an operator triages jobs all day with a pointer, needs status and age visible, and must act on one row without losing place. Choose the compact tier for the data rows at about 36px, with a 40px sticky header inside a 640px tall scroll region. Visible whole rows are (640 minus 40) divided by 36, about 16 rows, compared with about 11 at a 52px comfortable tier, so the compact choice buys five more comparable rows per view for this expert task.

Columns are job identifier and title left-aligned, age and cost right-aligned with tabular numbers, status as icon plus word, and one action cell. Long titles truncate inside the row with the full title available in a detail expansion, keeping row height stable. Selected and error rows gain a left border and a word, not colour alone.

A result count states how many jobs match the active filters, the sort header names the current order, and actions keep focus on the acted row. On a phone the same queue keeps identifier, age and status, moves cost and title detail into expansion, and pads the action hit area without raising every row.`,
      },
      {
        title: "Ranking twelve equal dashboard cards into one answer with supporting evidence",
        body: `Audit the failing dashboard first: twelve cards, equal size, equal pastel contrast, each with a number and a small label, no time range and no stated question. Squinting produces twelve blobs and no answer. Rebuild in ranks. The primary answer, active learners at risk this week, takes the large display number step and a plain label stating the group and period.

Three supporting metrics sit in one compact row beneath it, using aligned labels and right-aligned tabular numbers, each with a short comparison phrase such as against last week when the underlying data provides it. The remaining evidence moves into a dense table of cohorts with status words paired to semantic colours: success, warning and error text on the surface using the computed pairings from Typography and Color Systems, never pale fills carrying body words. Detail charts are reached from the primary metric rather than competing on the first screen.

Verification uses two timed finds: the primary answer and the worst cohort, first at desktop width and then after zoom. If either find requires reading every card, density has not been earned and the ranking must be strengthened by size, spacing or removal.`,
      },
      {
        title: "Compressing an eighteen-field enrolment form without shrinking its words",
        body: `The form asks identity details, learner goals, schedule, and payment routing, and the first version places errors only in a banner after submission. Rebuild by task groups with a rhythm the eye can learn. Identity contains four fields, goals contains five, schedule contains four, and payment routing contains five, for eighteen fields total.

Each group has a heading at a secondary type step, fields are separated by a consistent spacing token, and whether labels sit above fields or aligned left is decided once for the whole form. Field widths follow expected content, so a short code does not span the row while a postal address receives room to be checked. Inline validation runs beside the field on blur or submit according to the risk of the field, and the error summary at the top links to each failing control while preserving every entered value.

Required status is explained in words once and marked consistently. At phone width the groups stack in the same order and two-column rows become one column, with no font smaller than the form body tier. The page may scroll, because completion and correction outrank fitting eighteen fields into one viewport.`,
      },
    ],
    exam: [
      {
        question: "Practice: operators miss failed jobs in a queue because status is a small coloured dot, numbers are centred, and the header scrolls away. Three fixes are proposed at equal cost: make dots larger, increase row height for everyone, or rebuild column alignment with sticky headers and status words. Choose and defend the full correction, including why the other proposals fail.",
        answer: `Practice: choose the rebuild and treat it as one scanning system. Make the header sticky so column meaning survives scrolling, left-align labels, right-align numbers with tabular figures, and replace dot-only status with a word plus icon so failure is readable without colour discrimination. Keep row height stable by moving long text to a detail expansion.

Larger dots fail because they keep the single-channel colour problem and still leave numbers hard to compare. Increasing row height for everyone reduces visible rows from about 16 to about 11 in the worked 640px region, taxing the expert scanning task while leaving the status and alignment defects untouched. Verify by timed finds for a named status and the largest age, then check the same finds by keyboard and with filters active, including the visible result count.`,
      },
      {
        question: "Practice: an interviewer asks for an analytics screen serving two groups: operators who triage hourly and managers who review monthly outcomes. A candidate proposes one compact dashboard for both because density looks professional. Critique the proposal and present a tiered design.",
        answer: `Practice: the proposal confuses density with professionalism and ignores that the tasks differ in frequency, consequence and reading depth. Operators need a compact tier, stable columns, status words and fast row actions because they return hourly and compare neighbouring records. Managers need a comfortable tier with a ranked primary answer, explained comparisons and supporting evidence because they read less often and must defend conclusions.

The design therefore shares tokens, labels and status vocabulary, but gives operators a table-led surface and managers a hierarchy-led surface with drill-down into the same cohort table. One compact dashboard fails the monthly reader by removing the ranking, and fails accessibility by shrinking guidance. The defence states each tier, its row height and type steps, the primary task test for each audience, and the shared terms that keep both surfaces recognisably one product.`,
      },
      {
        question: "Practice: a dense application form has thirty fields, placeholder-only labels, and errors shown only after final submission in an unlinked banner. Users abandon it. Diagnose the failure in density terms and give a production correction, explaining why reducing font size is the wrong repair.",
        answer: `Practice: the failure is not that the form contains many fields; it is that grouping, labelling and error location make each field expensive to understand and correct. Rebuild into task groups with headings, one consistent label position, field widths matched to expected answers, and instructions beside the groups they govern. Replace placeholder-only labels with persistent labels, run validation beside fields, and add a linked error summary that preserves entered values and moves focus predictably.

Reducing font size would fit more fields per viewport while weakening contrast, label recognition and touch accuracy, and it would leave the late-error problem untouched. The correct density comes from proximity groups on the spacing scale, aligned labels, and errors adjacent to their fields. Test completion by asking a first-time user to correct one deliberately wrong field in each group without scrolling to a banner for instructions.`,
      },
    ],
    cheat: [
      "Tier by task: comfortable near 52px rows, standard near 44px, compact near 36px for expert pointer scanning.",
      "Rows visible equal (height minus header) divided by row height, rounded down; state H, h and r before arguing.",
      "Sticky header, stable row height, text left and numbers right with tabular figures equal digit widths.",
      "Status is colour plus icon plus word; selected and error rows also gain border or label evidence.",
      "Dashboard rank: one primary answer large, supporting metrics compact, remaining evidence in a table.",
      "Dense forms group by task, keep one label rhythm, and put errors beside fields with a linked summary.",
      "Sorting, filtering and pagination state visible rows, order and count; hidden rows are a stated choice.",
      "Small screens degrade by priority columns and detail expansion, never by shrinking every word.",
      "Audit finds by time: primary answer, a named status, and the largest or oldest row, at desktop and phone widths.",
    ],
    recap: `Data-dense design keeps hierarchy while removing air. Density is a named tier matched to reader task and input, tables support column scanning through sticky headers, stable rows and aligned tabular numbers, and dashboards rank one primary answer before compact supporting evidence. Dense forms group by task with errors beside fields, while sorting, filtering and pagination state exactly which rows are visible. On small screens the layout degrades by priority, preserving readable type and usable targets instead of shrinking a crowded desktop into illegibility.`,
    code: {
      title: "Compact table mechanics: sticky header and aligned numbers",
      language: "css",
      code: `.dense-wrap { max-height: 640px; overflow: auto; } .dense-table { border-collapse: collapse; width: 100%; } .dense-table th { position: sticky; top: 0; background: var(--surface); text-align: left; } .dense-table td { height: 36px; padding-inline: var(--s-3); } .numeric { text-align: right; font-variant-numeric: tabular-nums; } .row-error { box-shadow: inset 4px 0 0 var(--error); }`,
      explanation: `The header stays in view inside the scroll region, compact rows use a 36px height, numbers align at the right edge with equal digit widths, and an error row gains a named border signal alongside its status word.`,
    },
    diagram: {
      title: "From reader task to visible rows",
      caption: "Choose audience and input, set the density tier, build scanning mechanics, then test finds at desktop and phone widths.",
      mermaid: `flowchart LR
  A[Reader task and input] --> B[Density tier and row height]
  B --> C[Sticky header and aligned columns]
  C --> D[Sort, filter and result count]
  D --> E[Timed finds at desktop and phone widths]`,
    },
  },
  "web-dev-design-for-engineers-design-systems-component-apis-variants-and-documentation": {
    intro: `Imagine a plug socket standard in a new building: one shape, one voltage promise, and every kettle, lamp and laptop can rely on it without opening the wall. Now imagine every room wired differently, with adapters drawn from memory and switches labelled by whoever installed them last. Small devices multiply into a maintenance problem because each connection is a private agreement.

Component libraries fail in the second way when every team names props differently, draws its own button, and discovers dark mode or loading states only after release. The formal name for the shared agreement is a design system, and this chapter designs its public surface: component APIs, variants and documentation. By the end you will separate variant axes from behaviour props, give every prop a type, default and reason, compose larger interfaces from small parts and slots, document states and accessibility as part of the component, and version or deprecate changes without breaking every consumer at once, using token names and variant lessons from earlier chapters as the foundation.`,
    prereq: `Recall Design Tokens and Theming at Scale for semantic token names and deprecation discipline, and Figma to Code Fluency for the mapping between variants, properties and code. The single idea to carry forward is that a public name is a contract, because consumers bind attributes, styles and tests to that name. If primitive versus semantic tiers, runtime custom properties, or variant-versus-property mapping feel unfamiliar, revisit Design Tokens and Theming at Scale first, then read Design Systems: Component APIs, Variants and Documentation with a component catalogue open beside it.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Composition | Prefer \`children\` / compound slots over 25 boolean props | Avoid \`isBlueSmallWithLeftIcon\` |
| HTML forwarding | Forward \`ref\` and native props (\`...rest\`) | Keep \`aria-*\` and \`onClick\` working |
| Versioning | Deprecate props with codemods before removing | Treat system APIs like public libraries |`,
    foundations: `A design system is a shared set of components, tokens, rules and documentation that several product surfaces consume under one contract. A component is a reusable interface unit with a defined appearance and behaviour, such as a button, field or dialog. Its API, short for application programming interface, is the public surface other code may rely on: the props it accepts, the slots it offers, the events it emits and the states it guarantees.

A prop is a named input supplied by the consumer, and a slot is a named place where the consumer inserts content, such as a title area or a footer area. A variant is a named preset combination of appearance decisions, and a variant axis is one dimension of choice, such as tone with values primary, ghost or danger. A state is the component condition at a moment, including hover, focus-visible, pressed, disabled, loading and error where those apply.

Documentation records the contract in a props table whose columns each carry a meaning: Name is the exact identifier consumers write, Type is the allowed values and their shape, Required states whether omission is allowed, Default is the value used when an optional prop is omitted, and Description states the job and any constraint. Assumptions stay visible: consumers share a token vocabulary, types are checked where the language supports them, and accessibility behaviour is implemented by the component rather than requested from every consumer. Edge cases include impossible combinations, very long labels, missing optional content, keyboard operation, screen-reader names, and consumers who bypass types through dynamic data.`,
    concepts: [
      {
        title: "A component API is a promise, so every prop needs a job, a type and a default",
        body: `A socket is useful because its holes predictably accept matching plugs, and a component API is useful for the same reason: consumers predict what each name means and what happens when it is omitted. The formal test for every proposed prop has three questions. What job does it do that no existing prop does?

What type restricts it to meaningful values, such as a named list of tones rather than free text? What default applies when an optional prop is absent, and is that default the safe common case? Required props deserve equal care: a button label or a field name may be required because behaviour without it is incomplete, while an icon or helper text may be optional because many uses genuinely omit it.

Defaults are design decisions with production consequences, because every consumer who omits the prop inherits the chosen appearance and behaviour. The trap is prop accumulation by request, where each new meeting adds a boolean and nobody can state the resulting combinations. Another trap is a free-form string where a named set belongs, allowing values such as primery to compile in dynamic code and fail silently at render.

Review a prop as public language: if a new engineer cannot guess its meaning, type and omission behaviour from the props table, the API is not finished.`,
      },
      {
        title: "Separating appearance variants from behaviour props keeps combinations meaningful instead of merely possible",
        body: `A wardrobe organised by outfit photographs teaches a different lesson from a wardrobe organised by garment type, occasion and weather: the second system generates sensible outfits without photographing every pairing. Component variants work the same way. Appearance choices that form curated presets belong on variant axes, such as tone and size for a button.

Behaviour choices belong on props, such as whether loading is active, whether interaction is disabled, and what action the consumer expects on activation. State is usually derived internally from pointer, focus and behaviour props, because allowing consumers to set hover or focus directly creates combinations the component cannot honour honestly. The multiplication still needs respect: three sizes multiplied by three tones gives nine appearance combinations the implementation must render well, and a fourth axis multiplies the testing surface again.

The trap is exposing every internal state as a prop, which permits a control that is simultaneously loading, disabled and visually hovered for reasons no task can explain. The opposite trap is hard-coding behaviour into variants, where a danger-loading preset must be redrawn for every new interaction rule. Draw the axes, name the behaviour props, derive states inside, and test the corners where axes meet, including the longest label at the largest size in the quietest tone.

\`\`\`widget
{"kind":"designtokens","preset":"tokens"}
\`\`\`

**Try it.** Inspect how a clean component API pairs semantic tokens with a small orthogonal set of \`variant\` and \`size\` props.`,
      },
      {
        title: "Composition with slots lets small parts form larger interfaces without a prop for every possibility",
        body: `Building with standard bricks beats carving one custom object for every shape, because bricks recombine when a new request arrives. Composition applies that principle to interfaces: small components own one job, slots mark where larger content goes, and a parent assembles parts into a working surface. A panel component might offer a header slot, a body region supplied as children, and a footer slot, while separate small components handle the title, actions and close control inside those slots.

The formal gain is a smaller API: adding a new kind of footer content requires composing existing parts rather than adding showFooter, footerText, footerAlign and hideClose props to the panel. Composition also localises expertise, because the button component remains responsible for focus and press behaviour wherever it is assembled. The trap is the mega-component, where thirty props describe one screen and every consumer must learn the whole surface to use one corner of it.

Another trap is composition without contracts, where parts share no spacing or state rules and assembled screens drift. Provide sensible assembled defaults for common cases, expose slots for variation, document which parts may live in which slot, and test empty slots, long content and missing optional parts as first-class cases.`,
      },
      {
        title: "Documentation belongs inside the component contract, because hidden states become production behaviour",
        body: `An undocumented switch still operates machinery; people interact with it by rumour, imitation and accident. Component documentation prevents that second-hand learning by recording the contract beside the code. Each component entry needs a purpose sentence, guidance on when to use it and when another component fits better, a complete props table, and examples that cover more than the happiest path.

The example set should show required and optional props, disabled and loading states where they exist, error and empty content, the longest realistic label, and the accessibility behaviour a consumer receives without extra work. Token usage belongs in the entry too, because a reviewer needs to know whether the component consumes semantic names or has leaked a raw value. Examples must be executable or generated from real code, since a pasted sketch drifts from the shipped component the moment the API changes.

The trap is documentation that shows one beautiful button at desktop width and leaves consumers to discover focus rings, long German labels and disabled contrast in production. Treat a missing state example as a missing test: the state exists in the component, consumers will reach it, and documentation is where its intended appearance is agreed before users meet it by surprise.`,
      },
      {
        title: "Accessibility behaviour is part of the API, because consumers cannot retrofit focus and labels reliably",
        body: `A public staircase with a handrail only on the builder side does not become accessible because a sign asks users to be careful; the safety feature must be built into the route everyone travels. Component APIs follow the same rule for keyboard focus, visible focus, labels and names. Where a component needs an accessible name, meaning the short text a screen reader announces for a control, the API should require a label prop or derive the name from visible content, rather than accepting an icon-only button with no name.

Focus behaviour belongs inside reusable controls: activation by keyboard, refusal to activate while disabled, a visible focus indicator supplied by the component, and focus return after a dialog closes. Semantics such as button, link, heading level and labelled region should be chosen by the component type, not reinvented by each consumer. The trap is an accessibility prop list that transfers responsibility outward, with warnings telling every team to remember what the shared component could have enforced.

Another trap is visual polish that breaks the contract, such as removing an outline for elegance. Document the guaranteed behaviour, require the inputs it depends on, test by keyboard alone, and treat a regression in focus or naming as a breaking defect in the component.`,
      },
      {
        title: "Versioning and deprecation let the system change in public without stranding consumers",
        body: `A city can replace a road sign safely when drivers receive notice, old routes remain marked during the transition, and the new sign matches the map. Design systems change under the same obligation, because consumers have built screens around names, defaults and appearances. Semantic versioning gives the notice a vocabulary: a major change breaks the contract, a minor change adds compatible capability, and a patch improves behaviour without breaking the used surface.

The formal deprecation path has visible steps: announce the successor, keep the old name working alongside it for a stated period, warn where tooling can warn, migrate consumers with an automated rewrite when the change is mechanical, and remove the old surface only at the next major release. Changing a default appearance is also a breaking decision even when no prop name changes, because screens built on the old default move without any code edit. The trap is renaming a variant value in a minor release and calling the repairs small, while every consumer search, test fixture and design file inherits the breakage.

Another trap is the permanent alias with no owner or deadline. Publish the consumer list, migration rule and removal release with the change, and let version numbers tell the truth about the cost.

> **Common traps.** Exploding a \`<Button>\` component with mutually exclusive booleans (\`primary\`, \`secondary\`, \`danger\`, \`ghost\`) instead of one union prop \`variant?: "primary" | "secondary" | "danger" | "ghost"\`.

**Quick self-check.** Why is \`variant="danger"\` strictly safer than separate boolean props \`primary={true} danger={true}\`?`,
      },
    ],
    worked: [
      {
        title: "Redesigning a button API from boolean soup into named axes",
        body: `Start with the failing surface: props named isPrimary, isLarge, danger, ghost, loading, disabled, wide and uppercase, where several combinations contradict one another and no default is documented. Audit the jobs first. Appearance belongs on two variant axes: tone with values primary, ghost and danger, and size with values small, medium and large.

Behaviour belongs on props: a required label, an optional loading flag, an optional disabled flag, and an activation handler supplied by the consumer. Internal rendering derives nine appearance combinations from three sizes multiplied by three tones, while hover, focus-visible and pressed remain internal states rather than consumer props. Migration mapping is written beside the change: isPrimary becomes the default primary tone, danger becomes tone danger, ghost becomes tone ghost, and isLarge becomes size large, with contradictory legacy combinations mapped to the tone the rendered design actually used.

Defaults are stated in the props table: tone primary, size medium, loading false, disabled false, label required. Tests cover every tone at the longest label, loading with the label concealed but announced, disabled with contrast checked, and keyboard activation for each size.`,
      },
      {
        title: "Composing a settings panel from slots instead of forty props",
        body: `A proposed panel component starts with props for title, subtitle, visibility of each section, footer button label, footer alignment, danger styling and close behaviour, and the list grows during review. Replace the accumulation with composition. The panel owns the region, border, spacing rhythm and footer slot layout.

The consumer composes a heading part in the header slot, ordinary controls in the body region, and an action part in the footer slot, using the existing button and field components whose focus and validation behaviour are already guaranteed. Provide a common assembled variant for a simple settings group so frequent cases stay short, and let advanced consumers compose the parts directly. Test matrix corners deliberately: no footer slot content, a long translated title, a danger action beside a primary action, and a panel whose body contains an error summary.

Each corner must keep spacing from the token scale and must not invent a new button style inside the panel. The result is a smaller panel API, reuse of tested controls, and a place for new content kinds to enter through composition rather than through another boolean invented under deadline pressure.`,
      },
      {
        title: "Documenting and deprecating a toast tone without breaking consumers",
        body: `A toast component exposes tone values success, warning, error and info, each documented only by a cheerful example. An audit finds that body text on the info soft tint computes to 4.47 to 1 and fails for normal text, while the same colour on the surface computes to 5.31 to 1 and passes. The documented contract is therefore repaired before any rename is considered: body text moves to the surface pairing, soft tints host icons and bold badges, and each tone example shows its icon, title, optional body, action and dismiss states beside the computed verdict.

The deprecation then handles a separate proposal to rename info to notice. Search every consumer and record the count, keep info working as an alias for notice during one minor release with a warning in documentation, rewrite consumers mechanically by codemod, where a codemod means an automated source rewrite checked into review, and remove info only in the next major release. Version notes state that the alias addition is minor, the contrast repair is a documented patch-level correction with visual review, and removal is major.

No consumer discovers the rename from a failing build without a migration path.`,
      },
    ],
    exam: [
      {
        question: "Practice: design a Button API aloud in an interview. A candidate lists props for colour, hover colour, pressed colour, width, uppercase text, icon position, spinner colour and disabled opacity, all as free choices. Critique the list and give the defensible API with defaults, states and documentation duties.",
        answer: `Practice: the list transfers component expertise to every consumer and permits combinations the system cannot support, such as a custom hover colour paired with a tone that already defines interaction states. Replace colour-level freedom with two appearance axes, tone and size, each with named values and a default, and reserve behaviour for a required label, an activation handler, and optional loading and disabled flags. Hover, focus-visible and pressed stay internal, rendered from tokens so dark mode and contrast verdicts remain centrally correct.

Icon placement, when frequent enough to earn support, becomes a slot or a documented part rather than three position props and a colour prop. Documentation must show every tone and size, loading and disabled examples, the longest label, keyboard behaviour and the accessible name rule. The interview defence is judged on whether impossible states are prevented, defaults are safe omissions, and each prop can be explained in one sentence without mentioning a pixel value.`,
      },
      {
        question: "Practice: a design system renames variant value primary to brand in a minor release because the new name sounds clearer. Dozens of screens break over the following week. Explain the versioning error, the repair from the day the breakage is discovered, and why a silent default change would belong in the same conversation.",
        answer: `Practice: renaming a public value is a breaking contract change, so it required a major version, a deprecation alias and a migration path rather than a minor release. Repair begins by restoring primary as a working alias in a patch release, publishing the successor and removal release, warning through tooling where possible, and rewriting consumers mechanically to brand before removal at the next major version. Release notes must state the affected consumer count and the exact mapping, because search and replacement by memory is how screens get missed.

A silent default change belongs in the same conversation because consumers who omit the prop still depend on the old appearance; changing that appearance breaks their rendered product without any renamed identifier. Version numbers and notes must therefore describe contract impact, name the migration, and give every consumer a supported window in which both the old path and the new path produce correct screens.`,
      },
      {
        question: "Practice: a team builds one Field component with forty props covering text, select, checkbox, date and file inputs. Adoption is low and misuse is common. Diagnose the API failure and propose a production restructuring, including what to document and what to split.",
        answer: `Practice: the failure is not effort but shape: one component is being paid to describe several different jobs, so consumers must learn irrelevant props and can assemble combinations no task needs, such as a file input wearing checkbox behaviour. Audit real usage by job and split the surface into a shared field shell for label, error and help layout, plus focused text, select, choice and file components that compose that shell. Each focused component keeps only the props its job requires, with accessible naming and error association guaranteed by the shell rather than requested from consumers.

Document each component with its props table, states, validation timing, long-value behaviour and a when-not-to-use note pointing to its siblings. Migrate consumers by job with a mechanical rewrite where the mapping is exact, keep the old component as a deprecated alias for a stated window, and measure adoption by task completion rather than by component count. Adding a forty-first prop would deepen the same structural problem.`,
      },
    ],
    cheat: [
      "Every prop states its job, its allowed type or values, whether it is required, and the default when omitted.",
      "Appearance axes carry variants; behaviour props carry loading, disabled and activation; internal states stay internal.",
      "Combination count multiplies across axes; test corners, longest labels and the quietest tone at each size.",
      "Compose with slots and small parts; a new content kind should not require a new visibility boolean.",
      "Docs show purpose, when not to use, props table, states, tokens, keyboard behaviour and long-label examples.",
      "Accessible name, focus behaviour and semantics are component guarantees, not consumer reminders.",
      "Major breaks the contract, minor adds compatibly, patch repairs without breaking the used surface.",
      "Deprecate with successor, alias window, warning, mechanical migration and a removal release.",
      "Changing a default is a visible product change; version notes must state consumer impact honestly.",
    ],
    recap: `A design system turns private component choices into a public contract: props carry named jobs, types, required status and defaults, variant axes describe curated appearance while behaviour props and internal states remain separate, and slots let small tested parts compose larger surfaces. Documentation, accessibility guarantees and version history are parts of that contract rather than extras attached after release. Consumers should be able to predict omission behaviour, keyboard operation and migration cost from the published interface, and the system should change in major steps only with an alias, a migration path and a stated removal release.`,
    code: {
      title: "Button props as a typed contract",
      language: "typescript",
      code: `type Tone = 'primary' | 'ghost' | 'danger'; type Size = 'sm' | 'md' | 'lg'; type ButtonProps = { label: string; tone?: Tone; size?: Size; loading?: boolean; disabled?: boolean; onPress: () => void; };`,
      explanation: `Tone and size are named appearance axes with safe defaults, label and onPress are required behaviour, loading and disabled are optional behaviour flags, and hover, focus-visible and pressed stay internal states derived by the component.`,
    },
    diagram: {
      title: "From consumer need to versioned contract",
      caption: "Name the job, split appearance from behaviour, compose where variation belongs, document every state, then version the change honestly.",
      mermaid: `flowchart LR
  A[Consumer job] --> B[Variant axes plus behaviour props]
  B --> C[Slots and composed parts]
  C --> D[Documented states and accessibility]
  D --> E[Version, alias and migration]`,
    },
  },
};
