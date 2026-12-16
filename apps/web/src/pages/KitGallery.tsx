/**
 * Swarm UI — the eduSwarm design system (dev-only, /?kit).
 * Documentation chapters: Actions, Motion, Surfaces, Labels, Inputs,
 * Navigation, Feedback. Everything here ships in the app.
 */
import React, { useState } from 'react';
import {
  Badge, Banner, Button, Card, Chip, Empty, IconButton, Input, ScrollProgress,
  Select, Skeleton, Switch, Textarea, Tooltip, useToast,
} from '../components/primitives';
import { Ring } from '../motion/primitives';
import { BookCover } from '../components/SubjectShelf';
import { PROFILE_COVERS, ProfileCoverPreview } from '../components/ProfileCover';
import { ArrowRight, ArrowUpRight, BookOpen, Flame, Search, Sparkles, Star } from 'lucide-react';
import '../design/gallery.css';

const INDEX = [
  { id: 'gk-actions', n: '01', title: 'Actions', desc: 'Buttons in all variants, sizes and states.' },
  { id: 'gk-motion', n: '02', title: 'Motion', desc: 'Spring presets used across the app.' },
  { id: 'gk-surfaces', n: '03', title: 'Surfaces', desc: 'Cards in plain, pop, spotlight and inset variants.' },
  { id: 'gk-labels', n: '04', title: 'Labels', desc: 'Pills, chips and badges that report state.' },
  { id: 'gk-inputs', n: '05', title: 'Inputs', desc: 'Fields with hints and errors wired in.' },
  { id: 'gk-navigation', n: '06', title: 'Navigation', desc: 'Tabs and segmented controls, one shared thumb.' },
  { id: 'gk-feedback', n: '07', title: 'Feedback', desc: 'Skeletons, banners, toasts and empty states.' },
  { id: 'gk-jackets', n: '08', title: 'Jackets', desc: 'Subject-aware plates, two spot inks, type-led bands.' },
];

function Section({ id, n, title, note, children }: { id: string; n: string; title: string; note?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="gk-card">
      <header className="gk-head2">
        <span className="gk-n2">{n}</span>
        <div>
          <h2>{title}</h2>
          {note && <p>{note}</p>}
        </div>
      </header>
      <div className="gk-body">{children}</div>
    </section>
  );
}

function SpecRow({ name, note, children }: { name: string; note: string; children: React.ReactNode }) {
  return (
    <div className="gk-spec">
      <div className="gk-spec-preview">{children}</div>
      <div className="gk-spec-copy"><b>{name}</b><small>{note}</small></div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="gk-row">
      <span className="gk-label">{label}</span>
      <div className="gk-items">{children}</div>
    </div>
  );
}

export function KitGallery() {
  const { toast } = useToast();
  const [tab, setTab] = useState('notes');
  const [chips, setChips] = useState<string[]>(['Weak topics']);
  const [on, setOn] = useState(true);
  const toggle = (c: string) => setChips((v) => (v.includes(c) ? v.filter((x) => x !== c) : [...v, c]));

  return (
    <div className="gk">
      <ScrollProgress />

      <header className="gk-top">
        <span className="pill pill-gold">Design system · v6.0</span>
        <h1>Swarm UI</h1>
        <p>Components, states and motion tokens used across eduSwarm.</p>
        <p className="gk-meta">7 sections · light + dark</p>
      </header>

      <div className="gk-index">
        {INDEX.map((s) => (
          <a key={s.id} href={`#${s.id}`} className="gk-tile">
            <span className="gk-tile-top"><span className="mono gk-tile-n">{s.n}</span><ArrowUpRight size={15} aria-hidden /></span>
            <span className="gk-tile-title">{s.title}</span>
            <span className="gk-tile-desc">{s.desc}</span>
          </a>
        ))}
      </div>

      <nav className="gk-nav" aria-label="Kit sections">
        {INDEX.map((s) => (
          <a key={s.id} href={`#${s.id}`}>{s.title}</a>
        ))}
      </nav>

      <Section id="gk-actions" n="01" title="Actions" note="Squircle buttons. Hover lifts 1px (pointer-fine only), press settles to 0.97 on pointerdown, loading disables.">
        <SpecRow name="Primary" note="The one solid action per screen."><Button>Continue</Button></SpecRow>
        <SpecRow name="Ink" note="Same solid, used on dark surfaces."><Button variant="ink">Start drill</Button></SpecRow>
        <SpecRow name="Secondary" note="Paired actions and low emphasis."><Button variant="secondary">Review</Button></SpecRow>
        <SpecRow name="Ghost" note="Quiet dismissal. No fill, no border."><Button variant="ghost">Skip</Button></SpecRow>
        <SpecRow name="Danger" note="Destructive only. Never the default focus."><Button variant="danger">Delete draft</Button></SpecRow>
        <SpecRow name="With icons" note="18px icons, 9px gap, never both sides.">
          <Button iconRight={<ArrowRight size={18} />}>Today&apos;s quest</Button>
          <Button variant="ink" icon={<Flame size={18} />}>Light this place</Button>
          <Button variant="secondary" icon={<BookOpen size={18} />} size="sm">Open notes</Button>
        </SpecRow>
        <SpecRow name="Sizes + states" note="Small is never below a 44px touch target in the app.">
          <Button size="sm">Skip</Button>
          <Button>Continue</Button>
          <Button size="lg" iconRight={<Sparkles size={18} />}>Start free</Button>
          <Button disabled>Disabled</Button>
          <Button loading>Saving</Button>
          <Button variant="accent">Review cards</Button>
        </SpecRow>
        <SpecRow name="Icon only" note="42px squircle well, labelled for screen readers.">
          <Tooltip label="Search" hint="Places, questions, notes · ⌘K"><IconButton label="Search"><Search /></IconButton></Tooltip>
          <Tooltip label="Save for later" hint="Adds to your Discover saves"><IconButton label="Save"><Star /></IconButton></Tooltip>
          <IconButton label="Toggle theme"><Sparkles /></IconButton>
        </SpecRow>
      </Section>

      <Section id="gk-motion" n="02" title="Motion" note="Spring presets referenced by components. Exits run faster than entrances. All motion stops under reduced-motion.">
        <SpecRow name="Press" note="Buttons and chips scale to 0.97 on pointerdown, 120ms."><Button>Continue</Button></SpecRow>
        <SpecRow name="Enter — settle 280/22" note="Page entrances and value landings. One slight overshoot, then rest."><Chip active>Page enter</Chip></SpecRow>
        <SpecRow name="Sheets — soft 260/24" note="Bottom sheets, drawers and large panels. Calm, no overshoot."><Chip active>Sheet</Chip></SpecRow>
        <SpecRow name="Pop — 520/16" note="Badges, segmented thumbs and selection feedback."><Chip active>Selected</Chip></SpecRow>
        <SpecRow name="Exit" note="Exits fade in 160ms — always faster than entrances."><Chip>Exiting</Chip></SpecRow>
        <div className="gk-type">
          <h1 className="mark">Big display</h1>
          <p className="lead">Body copy is <a className="link-swipe" href="#top">Instrument Sans</a>, links highlight instead of turning blue, and numbers never shift layout while they tick.</p>
        </div>
      </Section>

      <Section id="gk-surfaces" n="03" title="Surfaces" note="Soft by default; pop when you can pick it up; spotlight when it invites the cursor.">
        <div className="gk-grid">
          <Card>
            <span className="eyebrow">Plain</span>
            <h3>Today&apos;s quest</h3>
            <p className="dim">Functional dependencies, three examples, one proof.</p>
          </Card>
          <Card pop>
            <span className="eyebrow">Pop</span>
            <h3>Skirmish</h3>
            <p className="dim">Ten questions, one minute each.</p>
            <Button size="sm" variant="ink">Start</Button>
          </Card>
          <Card spotlight>
            <span className="eyebrow">Spotlight</span>
            <h3>Move your cursor</h3>
            <p className="dim">Warm light follows the pointer.</p>
          </Card>
          <Card inset>
            <span className="eyebrow">Inset</span>
            <h3>Sub-panel</h3>
            <p className="dim">Quiet surface inside a card.</p>
          </Card>
        </div>
      </Section>

      <Section id="gk-labels" n="04" title="Labels" note="Pills describe state, chips filter. Press a chip — it pops.">
        <Row label="Pills">
          <span className="pill">Unexplored</span>
          <span className="pill pill-accent">GATE CS</span>
          <span className="pill pill-gold">15 due</span>
          <span className="pill pill-lime">Mastered</span>
          <span className="pill pill-flame">3 mistakes</span>
        </Row>
        <Row label="Chips">
          <Chip active={chips.includes('Weak topics')} onClick={() => toggle('Weak topics')}>Weak topics</Chip>
          <Chip active={chips.includes('Due today')} onClick={() => toggle('Due today')}>Due today</Chip>
          <Chip active={chips.includes('Saved')} onClick={() => toggle('Saved')}>Saved</Chip>
          <Chip>Disabled</Chip>
        </Row>
        <Row label="Badges">
          <Badge>Neutral</Badge>
          <Badge tone="accent">Accent</Badge>
          <Badge tone="success">Success</Badge>
          <Badge tone="warning">Warning</Badge>
          <Badge tone="error">Error</Badge>
          <Badge tone="flame">Flame</Badge>
        </Row>
      </Section>

      <Section id="gk-inputs" n="05" title="Inputs" note="Labels, hints and errors wired by the primitives. 16px text on touch — no zoom hijack.">
        <div className="gk-grid gk-grid-2">
          <Input label="Handle" hint="Shown on your profile card." placeholder="demo_learner" />
          <Input label="Email" error="That email is already registered." defaultValue="taken@eduswarm.app" />
          <Select label="Daily goal" defaultValue="60">
            <option value="60">60 minutes</option>
            <option value="30">30 minutes</option>
          </Select>
          <Textarea label="Doubt" hint="Autosaved locally." rows={3} placeholder="What confused you?" />
        </div>
        <Row label="Switch">
          <Switch checked={on} onChange={setOn} label="Reduce motion" />
          <span className="dim">{on ? 'On' : 'Off'}</span>
        </Row>
      </Section>

      <Section id="gk-navigation" n="06" title="Navigation" note="Tabs and segmented controls share one layout-animated thumb.">
        <Row label="Tabs">
          <div className="tabs" role="tablist">
            {['notes', 'practice', 'videos'].map((k) => (
              <button key={k} role="tab" aria-selected={tab === k} className={`tab${tab === k ? ' active' : ''}`} onClick={() => setTab(k)}>{k}</button>
            ))}
          </div>
        </Row>
        <Row label="Segmented">
          <div className="seg">
            <button className="seg-btn active">Light</button>
            <button className="seg-btn">Dark</button>
          </div>
        </Row>
      </Section>

      <Section id="gk-jackets" n="08" title="Jackets" note="Every subject has a printed jacket: a stock, a subject-aware plate, a misregistered accent pass, halftone, grain, and a title band that survives a 60 px thumbnail.">
        <div className="gk-jacket-grid">
          {['Operating Systems', 'DBMS', 'Computer Networks', 'Theory of Computation', 'Data Structures & Algorithms', 'Machine Learning', 'Discrete Mathematics', 'Computer Organization', 'Compiler Design', 'Calculus', 'Digital Logic', 'Organic Chemistry'].map((module, i) => (
            <div className="gk-jacket" key={module}>
              <BookCover module={module} index={i} glyph="" universe="GATE CSE" total={9} done={i % 6} />
              <small>{module}</small>
            </div>
          ))}
        </div>
        <div className="gk-jacket-sizes">
          <BookCover module="Operating Systems" index={0} glyph="" universe="GATE CSE" total={9} done={5} size="sm" />
          <BookCover module="DBMS" index={1} glyph="" universe="GATE CSE" total={7} done={3} size="xs" />
          <span className="muted">sm · xs — the same face at chip and fan sizes</span>
        </div>
        <div className="gk-profile-covers">
          {PROFILE_COVERS.map((cover) => (
            <div className="gk-profile-cover" key={cover.id}>
              <ProfileCoverPreview value={{ kind: 'art', id: cover.id }} name="Aarav Mehta" />
              <small>{cover.label}</small>
            </div>
          ))}
        </div>
      </Section>

      <Section id="gk-feedback" n="07" title="Feedback" note="Skeletons hold space, banners explain, toasts confirm.">
        <div className="gk-grid gk-grid-2">
          <Card>
            <Skeleton kind="title" />
            <Skeleton kind="line" />
            <Skeleton kind="line" style={{ width: '72%' }} />
            <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
              <Skeleton kind="pill" /><Skeleton kind="pill" />
            </div>
          </Card>
          <div style={{ display: 'grid', gap: 12 }}>
            <Banner tone="success" title="Saved">Your note is on this device.</Banner>
            <Banner tone="warning" title="Two chapters went cold">Review them before the mock.</Banner>
            <Banner tone="error" title="That diagram did not render">Reload the figure to try again.</Banner>
          </div>
        </div>
        <Row label="Toast">
          <Button size="sm" variant="secondary" onClick={() => toast({ text: '+40 XP — streak saved', icon: <Sparkles size={16} /> })}>Fire a toast</Button>
        </Row>
        <div className="gk-grid gk-grid-2">
          <Empty icon={<Search />} title="Nothing here yet" text="Try a different search or clear the filters." action={<Button size="sm">Clear filters</Button>} />
          <Card style={{ display: 'grid', placeItems: 'center', gap: 10 }}>
            <Ring value={0.62} size={76} label="Mastery 62%"><b>62%</b></Ring>
            <span className="eyebrow">Mastery</span>
          </Card>
        </div>
      </Section>
    </div>
  );
}
