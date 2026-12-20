import { useMemo, useState } from 'react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { Seg, StatusLine, WidgetShell } from './shared';

/* ================================================================ layering */

type Layer = { name: string; pdu: string; header: string; address: string; note: string };
const LAYERS: Layer[] = [
  { name: 'Application', pdu: 'Message', header: 'HTTP GET /index.html', address: 'URL: example.com', note: 'The user-facing protocol decides what bytes to send: a request, a response, an email, or a query.' },
  { name: 'Transport', pdu: 'Segment', header: 'TCP [sport 50000 · dport 80 · seq 1001]', address: 'process-to-process (ports)', note: 'TCP splits the stream into segments, numbers them for reliable reassembly, and adds a checksum.' },
  { name: 'Network', pdu: 'Packet', header: 'IP [src 10.0.0.5 · dst 93.184.216.34 · TTL 64]', address: 'host-to-host (IP address)', note: 'IP chooses a path across networks. Routers inspect this header and decrement TTL at every hop.' },
  { name: 'Data Link', pdu: 'Frame', header: 'Ethernet [src MAC · dst MAC · type 0x0800] + FCS', address: 'hop-to-hop (MAC address)', note: 'The frame carries the packet across one physical link. The MAC address changes at every router hop.' },
  { name: 'Physical', pdu: 'Bits', header: '0110 1001 0001 1010 … signals', address: 'medium: copper, fibre, radio', note: 'Bits become electrical, optical, or radio signals on the wire. This layer has no header of its own.' },
];

export function LayerLab({ spec }: { spec: WidgetSpec }) {
  const [protocol, setProtocol] = useState<'tcp' | 'udp'>('tcp');
  const [step, setStep] = useState(0);
  const _spec = spec;
  const layers = LAYERS.map((layer) => {
    if (layer.name === 'Transport' && protocol === 'udp') return { ...layer, pdu: 'Datagram', header: 'UDP [sport 50000 · dport 53 · length]', note: 'UDP adds ports and a checksum but no sequence numbers, acknowledgements, or retransmission.' };
    return layer;
  });
  const current = layers[Math.min(step, layers.length - 1)];
  const last = step >= layers.length - 1;
  const change = (value: 'tcp' | 'udp') => { setProtocol(value); setStep(0); };
  return (
    <WidgetShell
      tag="encapsulation"
      title="Watch one message get wrapped at every layer"
      subtitle="Data moves down the sender's stack as each layer adds its own header. Click through the layers to see the protocol data unit (PDU), the header, and the address that layer cares about."
      onReset={() => { setProtocol('tcp'); setStep(0); }}
    >
      <Seg label="Transport protocol" value={protocol} options={[{ value: 'tcp', label: 'HTTP over TCP' }, { value: 'udp', label: 'DNS over UDP' }]} onChange={change} />
      <div className="lw-layer-stack">
        {layers.map((layer, i) => (
          <button key={layer.name} type="button" className={cx('lw-layer-row', i === step && 'active', i < step && 'done')} onClick={() => setStep(i)}>
            <span>{i + 1}</span><b>{layer.name}</b><small>{layer.pdu}</small>
          </button>
        ))}
      </div>
      <div className="lw-panel">
        <div className="lw-panel-head"><b>{current.name} — {current.pdu}</b><span className="lw-mono-hint">{current.address}</span></div>
        <div className="lw-encap">
          {layers.slice(0, step + 1).map((layer) => <span key={layer.name} className="lw-encap-head">{layer.name} header</span>)}
          {step < 4 && <span className="lw-encap-data">payload</span>}
        </div>
        <p className="lw-note lw-note-tight">{current.note}</p>
      </div>
      <div className="lw-action-row">
        <button type="button" className="lw-btn lw-btn-sm" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>Back</button>
        <button type="button" className="lw-btn lw-btn-primary lw-btn-sm" onClick={() => setStep((s) => Math.min(layers.length - 1, s + 1))} disabled={last}>Next layer</button>
      </div>
      <StatusLine tone={last ? 'good' : 'info'}>{last ? 'At the physical layer the frame is just bits on the medium. The receiver removes the headers in reverse order — decapsulation.' : `Step ${step + 1}: ${current.name} adds its header, then hands a ${current.pdu} down.`}</StatusLine>
      <p className="lw-note">Each layer solves one problem and trusts the layer below for the rest. That separation lets Ethernet carry IPv4, IPv6, or ARP without knowing what they mean, and lets TCP run over Wi-Fi, fibre, or satellite without changing its logic.</p>
      <span className="lw-sr-only">{String(_spec.kind)}</span>
    </WidgetShell>
  );
}

/* ================================================================ sliding window */

export function SlidingWindowLab({ spec }: { spec: WidgetSpec }) {
  const [window, setWindow] = useState(4);
  const [a, setA] = useState(1);
  const _spec = spec;
  const util = Math.min(1, window / (1 + 2 * a));
  const stopWait = 1 / (1 + 2 * a);
  const gbnSeq = window + 1;
  const srSeq = 2 * window;
  const bits = Math.ceil(Math.log2(Math.max(2, Math.max(gbnSeq, srSeq))));
  return (
    <WidgetShell
      tag="sliding window"
      title="Fill the pipe without overflowing the receiver"
      subtitle="A sender may have up to N frames in flight instead of waiting for each acknowledgement. Change the window and the propagation delay to see how much of the link you actually use."
      onReset={() => { setWindow(4); setA(1); }}
    >
      <div className="lw-lab-controls">
        <label className="lw-slider-row"><span>window N</span><input className="lw-range" type="range" min={1} max={10} value={window} onChange={(event) => setWindow(Number(event.target.value))} /><b>{window} frames</b></label>
        <label className="lw-slider-row"><span>propagation ratio Tp/Tt</span><input className="lw-range" type="range" min={0.2} max={6} step={0.2} value={a} onChange={(event) => setA(Number(event.target.value))} /><b>{a.toFixed(1)}</b></label>
      </div>
      <div className="lw-panel">
        <div className="lw-panel-head"><b>Link utilisation</b><span className="lw-mono-hint">U = min(1, N / (1 + 2·Tp/Tt))</span></div>
        <div className="lw-util-track"><div className="lw-util-fill" style={{ width: `${util * 100}%` }} /></div>
        <div className="lw-stat-grid">
          <div className="lw-stat"><span>sliding window</span><b>{Math.round(util * 100)}%</b></div>
          <div className="lw-stat"><span>stop-and-wait</span><b>{Math.round(stopWait * 100)}%</b></div>
          <div className="lw-stat"><span>gain</span><b>{util > 0 ? (util / stopWait).toFixed(1) : '0'}×</b></div>
        </div>
      </div>
      <div className="lw-lab-panels">
        <div className="lw-panel">
          <div className="lw-panel-head"><b>Sender window</b><span className="lw-mono-hint">frames in flight</span></div>
          <div className="lw-array">
            {Array.from({ length: 10 }, (_, i) => <span key={i} className={cx('lw-cell', i < window && 'hit', i >= window && 'muted')}>{i + 1}</span>)}
          </div>
        </div>
        <div className="lw-panel">
          <div className="lw-panel-head"><b>Sequence-number space</b><span className="lw-mono-hint">minimum bits</span></div>
          <div className="lw-array">
            <span className="lw-cell">Go-Back-N: N + 1 = {gbnSeq}</span>
            <span className="lw-cell">Selective Repeat: 2N = {srSeq}</span>
            <span className="lw-cell hit">{bits} bits</span>
          </div>
        </div>
      </div>
      <StatusLine tone={util >= 1 ? 'good' : 'warm'}>
        {util >= 1 ? `The window fills the pipe: N = ${window} ≥ ${(1 + 2 * a).toFixed(1)} = 1 + 2Tp/Tt. Utilisation is 100%.` : `The sender still has idle time: raise N to at least ${Math.ceil(1 + 2 * a)} to keep the link busy for this delay.`}
      </StatusLine>
      <p className="lw-note">Go-Back-N uses cumulative acknowledgements and retransmits the whole window after a loss, so N + 1 sequence numbers suffice. Selective Repeat acknowledges frames individually and buffers out-of-order arrivals, so it needs 2N sequence numbers to avoid ambiguity. Higher N increases throughput but also requires more buffer space.</p>
      <span className="lw-sr-only">{String(_spec.kind)}</span>
    </WidgetShell>
  );
}

/* ================================================================ subnetting */

function ipToInt(ip: string): number {
  const parts = ip.split('.').map((part) => Number(part));
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return 0;
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
}
function intToIp(value: number): string {
  return [24, 16, 8, 0].map((shift) => (value >>> shift) & 255).join('.');
}

const SUBNET_IPS = ['192.168.10.77', '10.20.30.200', '172.16.5.130'];

export function SubnetLab({ spec }: { spec: WidgetSpec }) {
  const [ip, setIp] = useState(SUBNET_IPS[0]);
  const [prefix, setPrefix] = useState(26);
  const _spec = spec;
  const ipValue = ipToInt(ip);
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  const network = (ipValue & mask) >>> 0;
  const broadcast = (network | (~mask >>> 0)) >>> 0;
  const blockSize = 2 ** (32 - prefix);
  const usable = prefix >= 31 ? 0 : blockSize - 2;
  const first = usable > 0 ? network + 1 : network;
  const last = usable > 0 ? broadcast - 1 : broadcast;
  const lowPrefix: Array<[string, number]> = SUBNET_IPS.map((address) => [address, 24]);
  return (
    <WidgetShell
      tag="subnetting"
      title="Split an address into network and host"
      subtitle="A CIDR prefix fixes how many leading bits are the network. Change the prefix and watch the block size, network address, broadcast address, and usable host range change together."
      onReset={() => { setIp(SUBNET_IPS[0]); setPrefix(26); }}
    >
      <div className="lw-action-row">
        {lowPrefix.map(([address]) => <button key={address} type="button" className={cx('lw-chip', ip === address && 'active')} onClick={() => setIp(address)}>{address}/24</button>)}
      </div>
      <label className="lw-slider-row"><span>prefix /{prefix}</span><input className="lw-range" type="range" min={24} max={30} value={prefix} onChange={(event) => setPrefix(Number(event.target.value))} /><b>{intToIp(mask)}</b></label>
      <div className="lw-lab-panels">
        <div className="lw-panel">
          <div className="lw-panel-head"><b>Given address</b><span className="lw-mono-hint">32 bits</span></div>
          <p className="lw-mono-hint">{ip}/{prefix}</p>
          <p className="lw-note lw-note-tight">The first {prefix} bits are the network; the remaining {32 - prefix} bits identify the host inside that network.</p>
        </div>
        <div className="lw-panel">
          <div className="lw-panel-head"><b>Host bits</b><span className="lw-mono-hint">4th octet</span></div>
          <div className="lw-array">
            {intToIp(ipValue).split('.').map((octet, i) => <span key={i} className={cx('lw-cell', i === 3 && 'hit')}>{octet}</span>)}
            <span className="lw-cell">{blockSize} addresses per subnet</span>
          </div>
        </div>
      </div>
      <div className="lw-table-wrap">
        <table className="lw-table">
          <tbody>
            <tr><th>subnet mask</th><td>{intToIp(mask)}</td></tr>
            <tr><th>network address</th><td className="hit">{intToIp(network)}</td></tr>
            <tr><th>first usable host</th><td>{intToIp(first)}</td></tr>
            <tr><th>last usable host</th><td>{intToIp(last)}</td></tr>
            <tr><th>broadcast address</th><td>{intToIp(broadcast)}</td></tr>
            <tr><th>usable hosts</th><td className="hit">{usable}</td></tr>
          </tbody>
        </table>
      </div>
      <StatusLine tone="info">{ip} is in the subnet {intToIp(network)}/{prefix}, which contains {blockSize} addresses in total — {usable} usable hosts plus the network and broadcast addresses.</StatusLine>
      <p className="lw-note">Network and broadcast addresses cannot be assigned to hosts. A /31 point-to-point link and a /32 host route are special cases with no ordinary network/broadcast pair. To check whether two hosts share a subnet, compare IP &amp; mask.</p>
      <span className="lw-sr-only">{String(_spec.kind)}</span>
    </WidgetShell>
  );
}

/* ================================================================ TCP congestion */

function congestionTrace(mode: 'reno' | 'slow'): Array<{ round: number; cwnd: number; ssthresh: number; phase: string; event?: string }> {
  const trace: Array<{ round: number; cwnd: number; ssthresh: number; phase: string; event?: string }> = [];
  let cwnd = 1;
  let ssthresh = mode === 'slow' ? 32 : 16;
  const timeoutRound = 12;
  for (let round = 0; round <= 20; round += 1) {
    if (round === timeoutRound) {
      ssthresh = Math.max(2, Math.floor(cwnd / 2));
      cwnd = 1;
      trace.push({ round, cwnd, ssthresh, phase: 'timeout', event: `Timeout: ssthresh becomes ${ssthresh}, cwnd resets to 1.` });
      continue;
    }
    const phase = cwnd < ssthresh ? 'slow start' : 'congestion avoidance';
    trace.push({ round, cwnd, ssthresh, phase });
    if (cwnd < ssthresh) cwnd = Math.min(32, cwnd * 2);
    else cwnd = Math.min(32, cwnd + 1);
  }
  return trace;
}

export function TcpLab({ spec }: { spec: WidgetSpec }) {
  const initial = spec.mode === 'slow' ? 'slow' : 'reno';
  const [mode, setMode] = useState<'reno' | 'slow'>(initial);
  const [round, setRound] = useState(0);
  const _spec = spec;
  const trace = useMemo(() => congestionTrace(mode), [mode]);
  const current = trace[Math.min(round, trace.length - 1)];
  const maxCwnd = Math.max(...trace.map((point) => point.cwnd));
  const points = trace.map((point, i) => `${24 + (i / (trace.length - 1)) * 300},${128 - (point.cwnd / maxCwnd) * 100}`).join(' ');
  return (
    <WidgetShell
      tag="TCP congestion control"
      title="Grow the window, then back off on a timeout"
      subtitle="cwnd is the sender's estimate of how many segments the network can carry. Slow start doubles each round trip; congestion avoidance adds one segment per round trip; a timeout cuts ssthresh and restarts from 1."
      onReset={() => { setMode(initial); setRound(0); }}
    >
      <div className="lw-action-row">
        <Seg label="Version" value={mode} options={[{ value: 'reno', label: 'Reno (ssthresh 16)' }, { value: 'slow', label: 'Slow start to 32' }]} onChange={(value) => { setMode(value); setRound(0); }} />
        <span className="lw-mono-hint">timeout at round 12</span>
      </div>
      <div className="lw-panel">
        <svg className="lw-tcp-svg" viewBox="0 0 350 150" role="img" aria-label={`Congestion window graph at round ${current.round}: ${current.cwnd} segments.`}>
          {[0, 0.5, 1].map((fraction) => <line key={fraction} x1={24} y1={128 - fraction * 100} x2={324} y2={128 - fraction * 100} className="lw-tcp-grid" />)}
          <polyline points={points} className="lw-tcp-line" />
          {trace.map((point, i) => {
            const x = 24 + (i / (trace.length - 1)) * 300;
            const y = 128 - (point.cwnd / maxCwnd) * 100;
            return <circle key={i} cx={x} cy={y} r={i === round ? 5 : 2.6} className={cx('lw-tcp-dot', i === round && 'current', point.event && 'timeout')} />;
          })}
          <line x1={24 + (12 / 20) * 300} y1={22} x2={24 + (12 / 20) * 300} y2={128} className="lw-tcp-timeout" />
          <text x={24 + (12 / 20) * 300} y={16} textAnchor="middle" className="lw-tcp-label">timeout</text>
          <text x={24} y={144} className="lw-tcp-label">round 0</text>
          <text x={324} y={144} textAnchor="end" className="lw-tcp-label">round 20</text>
        </svg>
      </div>
      <label className="lw-slider-row"><span>round</span><input className="lw-range" type="range" min={0} max={20} value={round} onChange={(event) => setRound(Number(event.target.value))} /><b>{round}</b></label>
      <div className="lw-stat-grid">
        <div className="lw-stat"><span>cwnd</span><b>{current.cwnd} seg</b></div>
        <div className="lw-stat"><span>ssthresh</span><b>{current.ssthresh} seg</b></div>
        <div className="lw-stat"><span>phase</span><b>{current.phase}</b></div>
      </div>
      <StatusLine tone={current.event ? 'warm' : 'info'}>{current.event ?? `Round ${current.round}: ${current.phase}. cwnd = ${current.cwnd}, so the sender may have ${current.cwnd} unacknowledged segments in flight.`}</StatusLine>
      <p className="lw-note">Slow start is exponential because each acknowledged segment lets the sender inject two more. Once cwnd reaches ssthresh, congestion avoidance switches to additive increase — one extra segment per round trip. A timeout is treated as serious congestion, so TCP backs off and starts over. Modern TCP adds fast retransmit and fast recovery on three duplicate ACKs.</p>
      <span className="lw-sr-only">{String(_spec.kind)}</span>
    </WidgetShell>
  );
}
