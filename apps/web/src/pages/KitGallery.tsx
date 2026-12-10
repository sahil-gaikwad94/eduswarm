/**
 * Dev-only kit gallery — every primitive in every state on one page.
 * Open /?kit in dev to audit the component language before it is used.
 */
import React, { useState } from 'react';
import {
  Badge, Button, Card, Chip, Field, IconButton, Input, Marquee, Mood, ScrollProgress, Select, Skeleton, Sticker,
  Switch, Textarea, Tooltip, useToast, Avatar, Banner, Empty,
} from '../components/primitives';
import { Ring } from '../motion/primitives';
import { ArrowRight, BookOpen, Flame, Search, Sparkles, Star } from 'lucide-react';
import '../design/gallery.css';

function Section({ n, title, note, children }: { n: string; title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="gk-section">
      <header className="gk-head">
        <span className="gk-n">{n}</span>
        <h2>{title}</h2>
        {note && <p>{note}</p>}
      </header>
      <div className="gk-body">{children}</div>
    </section>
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
  const [text, setText] = useState('');
  const toggle = (c: string) => setChips((v) => (v.includes(c) ? v.filter((x) => x !== c) : [...v, c]));

  return (
    <div className="gk">
      <ScrollProgress />
      <header className="gk-top sky-island-banner">
        <span className="sticker">Kit 2.0</span>
        <h1>Calm kit</h1>
        <p>Every primitive, every state — warm paper, soft shadows, tokens only. If it looks touchable, it is.</p>
      </header>

      <Section n="01" title="Buttons" note="Soft shadow; hover lifts, press settles. Loading shows a spinner and disables.">
        <Row label="Variants">
          <Button>Set out</Button>
          <Button variant="ink">Continue</Button>
          <Button variant="secondary">Review</Button>
          <Button variant="soft">Swap world</Button>
          <Button variant="ghost">Skip</Button>
          <Button variant="danger">Reset</Button>
        </Row>
        <Row label="With icons">
          <Button iconRight={<ArrowRight />}>Today's quest</Button>
          <Button variant="ink" icon={<Flame />}>Light this place</Button>
          <Button variant="secondary" icon={<BookOpen />} size="sm">Open notes</Button>
        </Row>
        <Row label="Sizes + states">
          <Button size="sm">Small</Button>
          <Button>Default</Button>
          <Button size="lg" iconRight={<Sparkles />}>Large</Button>
          <Button disabled>Disabled</Button>
          <Button loading>Saving</Button>
          <Button variant="accent">Accent CTA</Button>
        </Row>
        <Row label="Icon only">
          <Tooltip label="Search" hint="Places, questions, notes · ⌘K"><IconButton label="Search"><Search /></IconButton></Tooltip>
          <Tooltip label="Save for later" hint="Adds to your Discover saves"><IconButton label="Save"><Star /></IconButton></Tooltip>
          <IconButton label="Toggle theme"><Sparkles /></IconButton>
        </Row>
      </Section>

      <Section n="02" title="Cards" note="Soft by default; pop when you can pick it up; spotlight when it invites the cursor.">
        <div className="gk-grid">
          <Card>
            <span className="eyebrow">Plain</span>
            <h3>Today's quest</h3>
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

      <Section n="03" title="Labels" note="Pills describe, stickers celebrate, moods report state.">
        <Row label="Pills">
          <span className="pill">Unexplored</span>
          <span className="pill pill-accent">GATE CS</span>
          <span className="pill pill-gold">15 due</span>
          <span className="pill pill-lime">Mastered</span>
          <span className="pill pill-flame">3 strikes</span>
        </Row>
        <Row label="Stickers">
          <Sticker>New this week</Sticker>
          <Sticker tone="lime" tilt>+40 XP</Sticker>
          <Sticker tone="coral">Due today</Sticker>
          <Sticker tone="blue">Exam trap</Sticker>
          <Sticker tone="violet">Recall</Sticker>
        </Row>
        <Row label="Moods">
          <Mood tone="success" live>Published</Mood>
          <Mood tone="warning">Needs review</Mood>
          <Mood tone="error">Broken link</Mood>
          <Mood tone="blue">Draft</Mood>
          <Mood tone="violet">In review</Mood>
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

      <Section n="04" title="Inputs" note="Labels live inside the field until you type.">
        <div className="gk-grid gk-grid-2">
          <Field label="Handle" hint="Shown on your hero card.">
            <input className="input" placeholder="demo_learner" defaultValue="demo_learner" />
          </Field>
          <div className="field-float">
            <label className="field-label" htmlFor="gk-float">Doubt about this section</label>
            <input id="gk-float" className="input" placeholder=" " value={text} onChange={(e) => setText(e.target.value)} />
          </div>
          <Field label="Daily goal">
            <select className="select" defaultValue="60"><option value="60">60 minutes</option><option value="30">30 minutes</option></select>
          </Field>
          <Field label="Note" hint="Autosaved locally.">
            <textarea className="textarea" rows={3} placeholder="What confused you?" />
          </Field>
          <Input label="Handle (new Input)" hint="Label, hint and error wired by the primitive." placeholder="demo_learner" />
          <Input label="With error" error="That handle is taken." defaultValue="taken" />
          <Select label="Daily goal (new Select)" defaultValue="60">
            <option value="60">60 minutes</option>
            <option value="30">30 minutes</option>
          </Select>
          <Textarea label="Doubt (new Textarea)" rows={3} placeholder="What confused you?" />
        </div>
        <Row label="Switch">
          <Switch checked={on} onChange={setOn} label="Reduce motion" />
          <span className="dim">{on ? 'On' : 'Off'}</span>
        </Row>
      </Section>

      <Section n="05" title="Navigation" note="Tabs sink into an inset track.">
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

      <Section n="06" title="Feedback" note="Skeletons, banners, empty states and toasts.">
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
            <Banner tone="warning" title="Two places went cold">Review them before the boss fight.</Banner>
            <Banner tone="error" title="That diagram did not render">Reload the figure to try again.</Banner>
          </div>
        </div>
        <Row label="Toast">
          <Button size="sm" variant="secondary" onClick={() => toast({ text: '+40 XP · Tidewater', icon: <Sparkles size={16} /> })}>Fire a toast</Button>
        </Row>
        <div className="gk-grid gk-grid-2">
          <Empty icon={<Search />} title="No places here yet" text="Scout a region to fill this list." action={<Button size="sm">Scout</Button>} />
          <Card style={{ display: 'grid', placeItems: 'center', gap: 10 }}>
            <Ring value={0.62} size={96} label="Mastery 62%"><b>62%</b></Ring>
            <span className="eyebrow">Mastery</span>
          </Card>
        </div>
        <Row label="Avatars">
          <Avatar name="Demo Learner" hue={28} />
          <Avatar name="Asha Rao" hue={210} size="lg" />
          <Avatar name="Kabir" hue={150} size="sm" />
        </Row>
      </Section>

      <Section n="07" title="Motion objects" note="Marquee, progress, highlighters.">
        <Marquee duration={26}>
          <div className="gk-marquee">
            <span>Variable fonts</span><Sticker tone="lime">Hold to confirm</Sticker>
            <span>Morphing tooltips</span><Sticker tone="coral">Micro cards</Sticker>
            <span>Status moods</span><Sticker tone="violet">Scroll progress</Sticker>
          </div>
        </Marquee>
        <div className="gk-row">
          <span className="gk-label">Type</span>
          <div className="gk-items gk-type">
            <h1 className="mark">Big display</h1>
            <p className="lead">Body copy is <a className="link-swipe" href="#top">Instrument Sans</a>, and links swipe a highlighter underneath instead of turning blue.</p>
            <div className="squiggle" style={{ width: 220 }} />
          </div>
        </div>
      </Section>
    </div>
  );
}
