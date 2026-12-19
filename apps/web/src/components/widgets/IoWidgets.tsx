import { useState } from 'react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { StatusLine, WidgetShell } from './shared';

/* ================================================================ helpers */

type Tone = 'useful' | 'overhead' | 'device';
type Segment = { start: number; width: number; tone: Tone; label: string };

function Lane({ segments, total, label }: { segments: Segment[]; total: number; label: string }) {
  return (
    <div className="lw-io-lane">
      <span className="lw-io-lane-label">{label}</span>
      <div className="lw-io-track">
        {segments.map((segment, i) => (
          <i
            key={i}
            className={cx('lw-io-seg', segment.tone)}
            style={{ left: `${(segment.start / total) * 100}%`, width: `${(segment.width / total) * 100}%` }}
            title={`${segment.label}: ${segment.width} time units`}
          />
        ))}
      </div>
    </div>
  );
}

function Slider({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (next: number) => void }) {
  return (
    <div className="lw-field">
      <span className="lw-mini-label">{label} = {value}</span>
      <input className="lw-range" type="range" min={min} max={max} step={1} value={value} onChange={(event) => onChange(Number(event.target.value))} aria-label={label} />
    </div>
  );
}

function ModeCard({ title, total, cpuBusy, segments, deviceSegments, note }: {
  title: string;
  total: number;
  cpuBusy: number;
  segments: Segment[];
  deviceSegments: Segment[];
  note: string;
}) {
  return (
    <div className="lw-io-mode">
      <div className="lw-io-mode-head">
        <b>{title}</b>
        <span className="lw-mono-hint">{total} units · CPU busy {cpuBusy} ({Math.round((cpuBusy / total) * 100)}%)</span>
      </div>
      <Lane label="CPU" segments={segments} total={total} />
      <Lane label="device" segments={deviceSegments} total={total} />
      <small className="lw-mono-hint">{note}</small>
    </div>
  );
}

/* ================================================================= widget */

export function IoRaceLab({ spec }: { spec: WidgetSpec }) {
  void spec;
  const [words, setWords] = useState(32);
  const [device, setDevice] = useState(5);
  const [cpuPerWord, setCpuPerWord] = useState(2);
  const [interruptCost, setInterruptCost] = useState(3);
  const [dmaSetup, setDmaSetup] = useState(12);

  const polling = words * (device + cpuPerWord);
  const interrupt = words * Math.max(device, interruptCost);
  const dma = dmaSetup + words * device + interruptCost;
  const total = Math.max(polling, interrupt, dma, 1);

  const pollingCpu: Segment[] = [];
  const pollingDevice: Segment[] = [];
  for (let i = 0; i < words; i += 1) {
    const start = i * (device + cpuPerWord);
    pollingCpu.push({ start, width: device, tone: 'overhead', label: 'busy-wait' });
    pollingCpu.push({ start: start + device, width: cpuPerWord, tone: 'useful', label: 'transfer' });
    pollingDevice.push({ start, width: device, tone: 'device', label: 'device ready' });
  }

  const interruptCpu: Segment[] = [];
  const interruptDevice: Segment[] = [];
  for (let i = 0; i < words; i += 1) {
    interruptCpu.push({ start: i * Math.max(device, interruptCost), width: interruptCost, tone: 'overhead', label: 'ISR' });
    interruptDevice.push({ start: i * device, width: device, tone: 'device', label: 'device transfer' });
  }

  const dmaCpu: Segment[] = [
    { start: 0, width: dmaSetup, tone: 'overhead', label: 'DMA setup' },
    { start: dmaSetup + words * device, width: interruptCost, tone: 'overhead', label: 'completion ISR' },
  ];
  const dmaDevice: Segment[] = [{ start: dmaSetup, width: words * device, tone: 'device', label: 'DMA burst' }];

  const pollingBusy = polling;
  const interruptBusy = words * interruptCost;
  const dmaBusy = dmaSetup + interruptCost;
  const speedups = { polling: 1, interrupt: polling / interrupt, dma: polling / dma };
  const fastest = dma <= interrupt && dma <= polling ? 'DMA' : interrupt <= polling ? 'interrupt-driven' : 'polling';
  const oneWord = { polling: device + cpuPerWord, interrupt: Math.max(device, interruptCost), dma: dmaSetup + device + interruptCost };
  const fastestOne = oneWord.dma <= oneWord.interrupt && oneWord.dma <= oneWord.polling ? 'DMA' : oneWord.interrupt <= oneWord.polling ? 'interrupts' : 'polling';

  return (
    <WidgetShell
      tag="I/O race"
      title="Poll, interrupt or DMA?"
      subtitle="Move a block of words from a device and compare the three strategies on the same time axis. Orange is CPU time spent on I/O, green is useful transfer work, blue is the device."
      onReset={() => { setWords(32); setDevice(5); setCpuPerWord(2); setInterruptCost(3); setDmaSetup(12); }}
    >
      <div className="lw-io-controls">
        <Slider label="words to move" value={words} min={4} max={64} onChange={setWords} />
        <Slider label="device time per word" value={device} min={2} max={10} onChange={setDevice} />
        <Slider label="CPU cost per polled word" value={cpuPerWord} min={1} max={5} onChange={setCpuPerWord} />
        <Slider label="interrupt cost" value={interruptCost} min={2} max={8} onChange={setInterruptCost} />
        <Slider label="DMA setup" value={dmaSetup} min={5} max={30} onChange={setDmaSetup} />
      </div>
      <div className="lw-io-legend">
        <span><i className="lw-io-key useful" /> useful CPU work</span>
        <span><i className="lw-io-key overhead" /> CPU I/O overhead or wait</span>
        <span><i className="lw-io-key device" /> device transfer</span>
      </div>
      <div className="lw-io-race">
        <ModeCard
          title="Programmed I/O (polling)"
          total={polling}
          cpuBusy={pollingBusy}
          segments={pollingCpu}
          deviceSegments={pollingDevice}
          note="The CPU busy-waits for each word: it is occupied 100% of the time, mostly waiting."
        />
        <ModeCard
          title="Interrupt-driven"
          total={interrupt}
          cpuBusy={interruptBusy}
          segments={interruptCpu}
          deviceSegments={interruptDevice}
          note={interruptCost <= device
            ? 'The device is the bottleneck: the CPU handles one interrupt per word and is free in between.'
            : 'The CPU is the bottleneck: interrupt handling costs more than the device takes per word.'}
        />
        <ModeCard
          title="DMA"
          total={dma}
          cpuBusy={dmaBusy}
          segments={dmaCpu}
          deviceSegments={dmaDevice}
          note="The CPU only sets up and completes: the device moves the whole block while the CPU does other work."
        />
      </div>
      <div className="lw-io-compare">
        {(['polling', 'interrupt', 'dma'] as const).map((key) => (
          <div key={key} className="lw-io-compare-row">
            <span>{key}</span>
            <div className="lw-bar-track"><i className={key === 'polling' ? 'lw-bar-a' : key === 'interrupt' ? 'lw-bar-b' : 'lw-bar-good'} style={{ width: `${({ polling, interrupt, dma }[key] / total) * 100}%` }} /></div>
            <b>{({ polling, interrupt, dma }[key])}</b>
          </div>
        ))}
      </div>
      <StatusLine tone="info">
        Fastest here: <b>{fastest}</b>. Polling takes {polling} units, interrupts {interrupt}, DMA {dma} (DMA is {speedups.dma.toFixed(2)}× faster than polling).
        As the block grows, DMA's fixed setup amortises and its advantage grows; for a single word the winner would be {fastestOne} ({oneWord.polling}, {oneWord.interrupt}, {oneWord.dma} units).
      </StatusLine>
      <p className="lw-note">Real choices also weigh CPU idle time: polling keeps the CPU busy but uselessly, interrupts let it run another process, DMA frees it almost entirely. The trade-offs are setup cost versus per-word cost.</p>
    </WidgetShell>
  );
}
