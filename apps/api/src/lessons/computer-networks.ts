import type { TopicLesson } from "../topicLessons.js";

/**
 * Computer Networks — 4 authored lessons mapped to Notion hub 10 and chapters 10.1-10.4.
 */
export const computerNetworks: Record<string, TopicLesson> = {
  "gate-cs-computer-networks-network-foundations-layering-switching-performance": {
    intro: `Imagine you hand a parcel to the computer next door and it must reach a friend across town: offices wrap it, stamp it, drive it along roads, queue it when busy, and hand it on until the right building opens it. Every wait on that journey has a different cause, and timing a trip means naming each wait separately instead of guessing one big number. Network layering and switching determine how independent computers agree to move data, and delay and throughput determine what that agreement costs in time. A network joins hosts, links, switches and routers through protocols: formats, field meanings, message order and recovery rules. This lesson builds the layered model, traces encapsulation to physical bits, compares circuit, packet, datagram and virtual-circuit switching, and separates the four delays, loss, bottleneck throughput and bandwidth-delay product. CRC, subnetting and TCP windows belong to later lessons. Name units before calculating: L in bits, R in bits per second, d in metres, v in metres per second. Adding delays that overlap, or mixing bits with bytes, causes most wrong answers. Picture the network as a postal system joined by highways: hosts are buildings, links are roads between post offices, switches and routers are sorting offices, and a packet is one addressed parcel handed from office to office. A protocol is the shared rulebook for parcel labels, handover order and what to do when a parcel goes missing. That journey picture stays useful all lesson: time is spent writing on the parcel, driving between offices, waiting in a sorting queue, and being inspected at a desk.`,
    foundations: `Transmission delay is L/R; propagation delay is d/v; nodal delay is processing plus queueing plus transmission plus propagation. Throughput is achieved delivery rate, at most the minimum link capacity on the path. Bandwidth-delay product is bandwidth × RTT, estimating bits in flight. Convert bytes to bits first: 1500 bytes is 12000 bits. Routers are store-and-forward unless cut-through is stated, so a packet is fully received before the next transmission starts. OSI layers, top to bottom, are Application, Presentation, Session, Transport, Network, Data Link and Physical. TCP/IP commonly uses Application, Transport, Internet and Link, sometimes with Physical shown separately. Units descend as data, segment or datagram, packet, frame and bits. TCP connection state is transport, not a network virtual circuit. Plain words first: a host is any computer that sends or receives data, a link is one stretch of cable, fibre or radio between neighbours, and a packet is a chunk of data with a header, meaning an address label at the front. Throughput means how much useful data actually arrives per second, not how fast a single link advertises itself. RTT, round-trip time, is how long a signal and its reply take to go there and back. Every formula in this lesson is just naming which of those plain quantities is being measured.`,
    concepts: [
      {
        title: "Networking is one message passed down a stack",
        body: `Networks let independent computers exchange data by agreeing on layers. Each layer adds a header for the layer below and solves one problem: the application speaks HTTP or DNS, transport adds ports and reliability, the network layer routes packets between hosts, the data link layer moves frames across one link, and the physical layer sends bits as signals.

Encapsulation matters because a router normally reads only up to the network header, while a switch reads the data-link header. On the receiving side the headers are stripped in reverse order. Performance also comes from this model: a message pays serialisation delay (bits / bandwidth) at every link, propagation delay (distance / speed) across the medium, plus processing and queueing delays at each device. End-to-end delay is the sum, not the maximum.

\`\`\`widget
{"kind":"layers"}
\`\`\`

**Try it.** Step from Application to Physical and watch the headers stack up. Then switch from HTTP over TCP to DNS over UDP and compare the transport header and what it promises.`,
      },
      {
        title: "One parcel journey from sender to receiver",
        body: `Follow one packet in plain words before any formula. A sending program hands bytes to its computer, the computer wraps them with labels (headers) for transport and network delivery, then a link layer wraps the result again for the first hop. The parcel drives across one link, waits if the sorting office is busy, gets inspected, and is driven onward link by link until the destination strips every label its layer added and hands the payload (the useful contents) upward. Nothing about the journey guarantees arrival time, order or even arrival: each office forwards by its current table and discards when its shelves are full. Naming each wait separately is the whole skill this lesson teaches.`,
      },
      {
        title: "Hosts, links, switches, routers and a protocol as a contract",
        body: `Hosts originate and consume data, links carry signals, switches forward frames inside a local network and routers forward packets between IP networks. A protocol fixes format, field meaning, order, permitted actions and recovery, so both sides interpret the same bits consistently. Example: a browser and server agree on request lines and headers, turning bits into a request. Cabled machines still fail if one expects a length prefix and the other sends a delimiter. Why a written contract matters becomes clear when the two sides disagree silently: the sender thinks a four-byte length says where the parcel ends, the receiver reads the first payload bytes as that length, and every later byte is misread even though the cable and signals are perfect. Protocols prevent that specific failure by fixing field order (what comes first), field meaning and maximum sizes before any data flows. A switch differs from a router in scope, not cleverness: the switch sorts parcels inside one building using local labels, while the router reads the network address and chooses the next building. Confusing those two scopes makes students apply local labels across the whole Internet, where they neither survive nor route.`,
      },
      {
        title: "Why layering works: services, interfaces and peer protocols",
        body: `Each layer offers a service upward, uses one downward and speaks a protocol to its peer across the network. The interface hides implementation, so one layer can change while preserving its contract. Example: replacing Ethernet with Wi-Fi changes link and physical layers while TCP and the application continue over the same IP service. Real protocols do not always sit in one textbook box; encryption can be placed at several layers. Layering is a discipline, not perfect purity. The reason layers help is substitution: swap the road surface from copper cable to Wi-Fi radio and only the bottom layers change, because everything above was promised an unchanged service of carrying frames. The same logic lets an application ignore whether IP delivery used Ethernet or a phone link. Layering breaks down when a lower layer changes something it promised to hide, such as silently cutting a packet into pieces because the next road is narrower, or adding so much delay that an upper layer timer fires early. When a problem states an ideal model, follow the stated service; when it states a real limit such as a maximum frame size, expect a layer to react to it.`,
      },
      {
        title: "OSI and TCP/IP models, encapsulation and decapsulation",
        body: `OSI separates presentation and session roles that the Internet stack usually folds into application protocols. Sending adds a transport header with ports, an IP header with addresses and a link header and trailer, producing segment, packet, frame and bits. Receiving strips each header in reverse and passes payload upward. Example: an HTTP request reaches the receiver application only after framing checks, IP destination handling and transport demultiplexing succeed. TLS sits at OSI presentation in many texts but with application security in practice; follow the model named. Each header exists because some office needs one piece of information the original contents did not carry: transport needs to know which program on the destination host should receive the bytes, network needs a routable destination, and the link needs local next-hop labels that are rewritten at every hop. Overhead is the price: a small payload wrapped in several headers wastes a larger share of the road than a large payload in the same wrappers, which is why tiny packets are slow even on fast links. Decapsulation is simply each office removing only its own label; removing a neighbour label early, or failing to remove your own, corrupts the handover upward.`,
      },
      {
        title: "Circuit switching versus packet switching and statistical multiplexing",
        body: `Circuit switching establishes and reserves a path before communication, giving predictable capacity but wasting it during silence. Packet switching shares links statistically among active flows, suiting bursty traffic at the cost of queueing, jitter and possible loss. Example: ten users active only 10 percent of the time average one active sender, so bursts can borrow capacity that fixed reservation would strand. If many users burst together, packet switching creates no capacity; buffers fill and packets drop. Statistical multiplexing works because independent users rarely peak together: spare road surface is lent to whoever happens to be sending, so average demand, not the sum of peaks, loads the link. It breaks exactly when peaks correlate, during a popular live event everyone bursts at once, queues grow, delay stretches and the finite buffer discards the excess. Circuit switching fails in the opposite way: reserved road sits empty during silence, which wastes capacity but gives a predictable delay once reserved. Exam wording reveals which assumption is intended: reserved or dedicated capacity points to circuit behaviour, while shared, bursty or best effort points to packet queueing and possible loss.`,
      },
      {
        title: "Transmission delay pushes bits; propagation delay travels distance",
        body: `Transmission delay L/R depends on packet length and link rate, not distance. Propagation delay d/v depends on distance and medium speed, not packet length. Example: a 12000-bit packet on a 2 Mbps link takes 6 ms to transmit, while 1000 km of fibre at 2×10^8 metres per second takes 5 ms to propagate. Raising the link to 20 Mbps cuts transmission delay tenfold and leaves propagation unchanged. Multiplying bandwidth by distance confuses two different physical limits. Think of transmission delay as loading time: pushing a long truck through a toll gate takes longer the longer the truck is, wherever the road leads. Propagation delay is driving time: it grows with distance and road speed, and signals in fibre travel at roughly two hundred million metres per second, slower than in vacuum because light slows in glass. Satellites make the driving term dominate everything, which is why even an infinitely fast link cannot make a geostationary satellite hop feel instant. The fastest way to diagnose a delay question is to ask whether the given change alters packet length, link rate, distance or medium speed, then move only the matching term.`,
      },
      {
        title: "Processing, queueing delay and loss are different events",
        body: `Processing covers header inspection, error checks and route lookup. Queueing is waiting for the output link, and it grows sharply as utilisation nears capacity. A full finite buffer drops arriving packets, which is loss, not a long delay. Example: one packet waits 8 ms then succeeds, while the next arrives at a full buffer and disappears. Low average utilisation allows queueing when a short burst fills a small buffer. Queueing is nonlinear, which is the trap in most numerical questions. At low load a packet usually finds the link idle and waits almost nothing; as load approaches capacity, each arrival finds work ahead of it and waiting grows far faster than the load itself, roughly exploding rather than increasing in step. Processing delay, by contrast, is a fixed inspection cost per packet, while queueing depends on other traffic sharing the same office. A full buffer does not slow packets down politely forever: the office has finite shelf space, so new arrivals are dropped, which is loss. Average utilisation below one hundred percent also does not promise zero queueing, because bursts are uneven in time.`,
      },
      {
        title: "The slowest link caps speed, filling the pipe, and three kinds of address",
        body: `Throughput cannot exceed the slowest link on the path, and windows, loss or receiver limits can lower it further. BDP is bandwidth × RTT: at 100 Mbps and 40 ms it is 4×10^6 bits, or 500000 bytes, the flight size needed to fill the path. Port selects a transport endpoint, IP selects a routed interface and MAC selects one local link. A small send window limits throughput below capacity, and equal sharing among flows must not be assumed unless stated. The bandwidth-delay product deserves its pipe picture: imagine a long pipe between offices; the amount of water sitting inside the pipe at any moment is its cross-section size times the time a drop spends travelling. To keep that pipe full, the sender must have that many bits already outstanding, sent but not yet acknowledged. If its window, meaning the amount it may send before waiting for permission, is smaller than this pipe contents, the sender repeatedly empties its parcel shelf and stalls while parcels are still on the road, so throughput is window divided by RTT even on an empty fast link. That stall is a window stall, caused by permission, not congestion. Three addresses now separate cleanly: the MAC label changes at every hop because it names the next office, the IP address names the destination office across the whole journey, and the port names the room inside the final building.`,
      },
    ],
    worked: [
      {
        title: "One packet, one link: separate all four nodal delays",
        body: `Given 1500 bytes, 10 Mbps, 200 km at 2×10^8 metres per second, processing 0.2 ms and queueing 0.8 ms. Step 1: L is 1500×8 equals 12000 bits. Step 2: transmission is 12000/10×10^6 equals 1.2 ms. Step 3: propagation is 200000/2×10^8 equals 1 ms. Step 4: total is 1.2+1.0+0.2+0.8 equals 3.2 ms. Doubling the rate halves only the 1.2 ms term; the propagation and waiting terms are untouched.`,
      },
      {
        title: "Store-and-forward pipeline for three packets on two links",
        body: `Each link is 2 Mbps, propagation and processing are negligible, and each of three packets is 12000 bits, so one transmission takes 6 ms. Timeline: 0–6 ms packet 1 on link 1; 6–12 ms packet 1 on link 2 while packet 2 uses link 1; 12–18 ms packet 2 on link 2 while packet 3 uses link 1; 18–24 ms packet 3 on link 2. Completion is 24 ms, namely (2+3−1)×6, not 36 ms from forbidding overlap.`,
      },
      {
        title: "Bottleneck capacity, then the window needed to fill a path",
        body: `Part A: path capacities are 100, 20 and 80 Mbps, so one flow is capped at the minimum, 20 Mbps; series capacities do not sum. Part B: a separate 100 Mbps path with RTT 40 ms has BDP 100×10^6×0.04 equals 4×10^6 bits, or 500000 bytes. A 65536-byte window sustains only 65536×8/0.04, about 13.1 Mbps. The smaller binding limit governs actual throughput.`,
      },
      {
        title: "Fixed time slots versus statistical sharing for bursty users",
        body: `A 100 Mbps link serves ten users, each bursting at 10 Mbps and active 10 percent of the time. Time division reserves 10 Mbps per user always, idling nine slots when owners are silent. Packet switching faces average load ten × 0.10 × 10 Mbps equals 10 Mbps, so bursts can borrow spare capacity up to the link rate. If all ten burst together they demand exactly 100 Mbps; beyond that, packets queue or drop.`,
      },
      {
        title: "Propagation-heavy link: when driving time swamps loading time",
        body: `Variant: a 1500-byte packet crosses one 100 Mbps fibre link of 10000 km, speed 2x10^8 metres per second, processing and queueing negligible. Step 1: convert length, L equals 1500 times 8 equals 12000 bits. Step 2: transmission delay equals 12000 divided by 100x10^6 equals 0.12 ms, the loading time. Step 3: convert distance, 10000 km equals 10,000,000 metres. Step 4: propagation delay equals 10,000,000 divided by 2x10^8 equals 0.05 seconds, which is 50 ms. Step 5: total is about 50.12 ms, so propagation is over 99 percent of the delay; the fast link barely matters. Step 6: raise the rate tenfold to 1 Gbps and transmission falls to 0.012 ms, yet total is still about 50.01 ms. Step 7: round-trip propagation alone is about 100 ms, so the bandwidth-delay product is 100x10^6 times 0.1 equals 10,000,000 bits, about 1.25 megabytes that must be in flight to fill this pipe. Lesson: on long paths, distance, not bandwidth, is the wall.`,
      },
    ],
    exam: [
      {
        question:
          "A 12000-bit packet crosses a 2 Mbps link. Which delay equals 6 ms? (A) Propagation, since the packet is large (B) Transmission, since 12000/2×10^6 is 6 ms (C) Queueing, since the link is busy (D) Processing, since headers are checked",
        answer:
          "Correct: (B), by L/R arithmetic. (A) fails because propagation needs distance and speed and ignores packet size. (C) fails because queueing depends on buffer occupancy, not L/R. (D) fails because processing is per-node header work, not length over rate.",
      },
      {
        question:
          "Path capacities are 50, 10 and 80 Mbps. Maximum end-to-end throughput for one flow? (A) 140 Mbps (B) 80 Mbps (C) 50 Mbps (D) 10 Mbps",
        answer:
          "Correct: (D), the bottleneck minimum. (A) fails because series capacities do not add; every bit crosses the 10 Mbps link. (B) and (C) fail because faster links cannot raise the rate through the slowest one. Windows or loss can only lower the achieved rate.",
      },
      {
        question:
          "Bandwidth 50 Mbps, RTT 20 ms. Bandwidth-delay product? (A) 250000 bits (B) 1000000 bits (C) 2500 Mbps (D) 20 ms",
        answer:
          "Correct: (B): 50×10^6×0.02 equals 1×10^6 bits. (A) uses 5 ms instead of the stated RTT. (C) fails because BDP is a quantity of bits, not a rate. (D) merely restates the RTT input.",
      },
      {
        question:
          "Which statement is correct? (A) A TCP connection is a network-layer virtual circuit (B) TCP is a network-layer protocol (C) TCP gives connection-oriented transport over a typically datagram IP network (D) All packets of one TCP connection take one route",
        answer:
          "Correct: (C). (A) fails because TCP state is at transport endpoints while IP forwards per packet. (B) fails because ports and sequence numbers are transport features. (D) fails because datagram routing may vary by packet, and TCP sequence numbers restore order.",
      },
      {
        question:
          "A packet crosses 2000 km of fibre at 2x10^8 metres per second. Propagation delay? (A) Depends on packet size (B) 1 ms (C) 10 ms (D) 100 ms",
        answer:
          "Correct: (C): 2,000,000 metres divided by 2x10^8 equals 0.01 seconds, 10 ms. (A) fails because propagation uses distance and speed only; packet size drives transmission delay L/R instead. (B) divides by ten too little distance. (D) overstates it tenfold, as if the distance were 20000 km.",
      },
    ],
    cheat: [
      "Transmission L/R; propagation d/v; never swap variables.",
      "Nodal delay = processing + queueing + transmission + propagation.",
      "Bytes to bits first: 1500 bytes is 12000 bits.",
      "Pipeline: (links + packets − 1) × L/R, propagation aside.",
      "Throughput ≤ minimum link capacity on the path.",
      "BDP = bandwidth × RTT; smaller window cannot fill path.",
      "Port = process, IP = routed interface, MAC = local link.",
      "Circuit reserves capacity; packet shares it and may drop.",
      "Delay order on a hop: processing, queueing for the link, transmission L/R, then propagation d/v.",
      "Queueing explodes as utilisation nears capacity; a full finite buffer drops packets, which is loss not delay.",
      "Store-and-forward: the next hop starts only after full receipt; separate links pipeline rather than adding times.",
    ],
    recap: `Each layer adds control information downward and removes only its own header upward, letting protocols evolve behind stable interfaces. Transmission is length over rate, propagation distance over speed, queueing load against finite buffers, and throughput bottleneck links plus outstanding windows. Circuit switching reserves; packet switching shares statistically. Keep bits, metres and seconds apart and delay questions become named sums. In the parcel picture, loading time is length over rate, driving time is distance over speed, waiting time depends on load against finite shelves, and the slowest road plus the amount allowed in flight caps real speed. Those four separations answer nearly every question in this lesson.`,
    code: {
      title: "Delay, pipeline, bottleneck and BDP calculator",
      language: "python",
      code: `def transmission_delay(bits, rate_bps):
    return bits / rate_bps


def propagation_delay(distance_m, speed_mps):
    return distance_m / speed_mps


def pipeline_time(packets, links, bits, rate_bps):
    return (links + packets - 1) * transmission_delay(bits, rate_bps)


def bottleneck(rates_bps):
    return min(rates_bps)


def bdp_bits(bandwidth_bps, rtt_s):
    return bandwidth_bps * rtt_s


bits = 1500 * 8
print("transmission ms", transmission_delay(bits, 2_000_000) * 1000)
print("propagation ms", propagation_delay(1_000_000, 200_000_000) * 1000)
print("pipeline 3 packets 2 links ms", pipeline_time(3, 2, bits, 2_000_000) * 1000)
print("bottleneck Mbps", bottleneck([100, 20, 80]))
print("BDP bits", bdp_bits(100_000_000, 0.04))`,
      explanation:
        "Each function isolates one limit; the pipeline overlaps links and the bottleneck is a minimum.",
    },
    diagram: {
      title: "Encapsulation and where delay is paid",
      caption: "Headers descend and are stripped upward; delays attach to links and nodes.",
      mermaid: `flowchart TD
  A[Application data] --> B[Transport segment: ports]
  B --> C[Network packet: IP addresses]
  C --> D[Link frame: MAC addresses]
  D --> E[Physical bits on link]
  E --> F[Processing and queueing at next node]`,
    },
  },
  "gate-cs-computer-networks-data-link-layer-ethernet-mac-crc-sliding-windows": {
    intro: `Picture one short trip over one road to the next office: you seal your parcel in an envelope with local labels, check the seal still matches when it arrives, and wait for a signed receipt before sending the next one. If it takes too long or the seal looks broken, you send a fresh copy and hope the road has cleared. The data-link layer moves one frame across one local link: boundaries, local addresses, error detection and medium access all belong to this single hop. The frame carries link source and destination addresses, the IP packet and an error-check field. This lesson covers framing and stuffing, CRC over GF(2), Ethernet MAC learning, CSMA/CD and CSMA/CA, and reliable-link protocols from stop-and-wait to Go-Back-N and Selective Repeat. Append exactly generator-degree zeros for CRC, learn from sources, and count sequence space before applying a window bound. Picture one hop as a single courier road between neighbouring offices: the sender seals data into a frame, an envelope with a local return label, a destination label and a tamper-evident seal, then the receiver checks the seal and sends a receipt called an acknowledgement, or ACK for short. If no receipt returns in time, the sender sends the envelope again. Everything in this lesson happens inside that one road and that one receipt loop; routing across many roads belongs to the next lesson.`,
    foundations: `A frame holds destination and source link addresses, type or length, payload and an FCS or error field. Modulo-2 arithmetic is XOR with no carries or borrows. For generator G(x) of degree r, append r zeros to the data, divide by G(x), then send data plus the r-bit remainder; the codeword is divisible by G(x). Ethernet MAC addresses are usually 48 bits and name a local interface. A switch records source MAC to ingress port. With m sequence bits there are 2^m values: classic Go-Back-N window at most 2^m−1, Selective Repeat at most 2^(m−1). Stop-and-wait utilisation, ACK time negligible, is Tt/(Tt+2Tp). Zero CRC remainder means no error detected, not a proven perfect frame. GF(2) is just arithmetic with the carry thrown away: adding means XOR, so 1 plus 1 gives 0 with nothing carried, and subtraction is the same operation, which is why dividing works the same forwards and backwards. A frame means one sealed envelope for one hop, including its local labels (header at the front) and check field (trailer at the end). A window means the set of frames the sender may have outstanding before needing receipts. Sequence numbers label frames so a retransmission is distinguishable from a fresh frame; m sequence bits give exactly 2 to the power m distinct labels before they must repeat.`,
    concepts: [
      {
        title: "Frames need boundaries, error checks, and a flow rule",
        body: `The data link layer moves a frame across one physical link. Framing marks where each frame starts and ends, using techniques such as byte stuffing or bit stuffing. Error detection adds redundant bits: a parity bit catches any odd number of flipped bits, a checksum is cheap but weak, and a cyclic redundancy check (CRC) divides the data polynomial by a generator polynomial and appends the remainder, catching burst errors with high probability.

When a frame is lost or corrupted, acknowledgements let the sender recover. Stop-and-wait sends one frame and waits, so its utilisation is 1 / (1 + 2Tp/Tt). A sliding window lets N frames be in flight, raising utilisation to min(1, N / (1 + 2Tp/Tt)). Go-Back-N retransmits the whole window on loss and needs N + 1 sequence numbers; Selective Repeat retransmits only missing frames and needs 2N.

\`\`\`widget
{"kind":"sliding"}
\`\`\`

**Try it.** Lower the window N until utilisation falls below 100%, then read the minimum N the lab suggests. Raise the propagation ratio and see why a long, fast pipe needs a larger window.`,
      },
      {
        title: "One sealed envelope across one road",
        body: `Follow one frame in plain words. The sender wraps the packet in a local envelope, writes the next office address on it, adds a check seal computed from the contents, and drives it across one link. The receiver first asks three plain questions: did a complete envelope arrive, does its seal still match its contents, and is this the next envelope expected or a repeat? Only then is the packet inside passed upward. If the seal fails or too long passes with no receipt, the envelope is resent. Every later mechanism in this lesson, stuffing, switch learning and windows, is just a better way to answer those three questions at speed or over a long, slow road.`,
      },
      {
        title: "Packet versus frame; framing by length, delimiter and stuffing",
        body: `A packet is the network-layer unit; a frame is that packet plus link header and trailer for one hop. Routers strip the incoming frame and build a new one for the next link while the IP packet survives, with TTL updated. Boundaries use fixed size, a length field, escaped delimiter bytes or HDLC-style bit stuffing: insert 0 after five consecutive payload 1s. Example: 01111110 becomes 011111010, so payload cannot mimic the delimiter. The receiver deletes that stuffed 0 and restarts its count, under the convention stated in the question. Framing exists because a raw bit stream has no natural parcel boundaries: without a length, a delimiter (a special flag pattern marking start and end) or an escaped marker, the receiver cannot tell where one envelope ends and the next begins. Bit stuffing solves delimiter mimicry by inserting a harmless 0 after five ones in the payload, so the flag pattern of six ones can never appear inside data; the receiver deletes the inserted 0 and restarts its one-count. Framing breaks when the convention is unstated or the count is not restarted, because one missed deletion shifts every following boundary. Length fields break differently: a corrupted length makes the receiver wait for bytes that belong to the next frame.`,
      },
      {
        title: "CRC checksums: dividing by XOR instead of ordinary arithmetic",
        body: `Each bit is a polynomial coefficient over GF(2), where addition and subtraction are XOR. For data D(x) and degree-r generator G(x), the remainder R(x) of x^r·D(x) divided by G(x) is appended, making the transmitted codeword divisible by G(x). Example: data 1101 with generator 1011 appends three zeros, divides 1101000 and leaves remainder 001, giving codeword 1101001. A generator with factor x+1 detects all odd error counts, and degree r detects all bursts up to length r, yet zero remainder never proves no corruption pattern occurred. Why appending the remainder works is worth seeing once, slowly. Dividing the padded data by the generator leaves a remainder that depends on every bit; replacing the padding zeros with that remainder makes the whole codeword divide exactly, because the remainder was chosen to cancel what division left behind. The receiver simply divides again: any error typically disturbs the remainder, so a nonzero result exposes damage without locating it. The burst guarantee has a clean reason: a burst means consecutive damaged bits with clean bits on both sides, and any burst no longer than the generator degree r cannot accidentally recreate a multiple of the generator, so it is always detected. Longer bursts sometimes escape, and any error pattern that happens to be a multiple of the generator escapes at any length; detection power is therefore a statement about pattern shape, not magic.`,
      },
      {
        title: "Detection is not correction, encryption or end-to-end proof",
        body: `Parity, checksums and CRC detect corruption so receivers discard or request retransmission; forward error correction instead reconstructs data from designed redundancy. Example: Ethernet drops a frame failing CRC-32 rather than guessing which bit flipped. A passing FCS proves only hop integrity; it says nothing about application delivery or secrecy. Read guarantees from the given polynomial. Detection and correction answer different plain questions. Detection asks only whether the seal still matches, so a failed frame is discarded and higher machinery decides whether to resend; correction asks which bit flipped, which needs extra designed redundancy beyond a check remainder and enough structure to locate damage. CRC also fails silently in one specific way worth memorising: if line noise flips bits in exactly a multiple-of-generator pattern, the receiver remainder is zero and the frame passes, which is why a zero remainder is reported as no error detected rather than proven perfect. Encryption is a third different service again, hiding contents from outsiders; a passing seal says the contents arrived as sent by the legitimate sender, it says nothing about who read them in transit.`,
      },
      {
        title: "Hamming code: parity that points at the flipped bit",
        body: `CRC asks only whether a frame is damaged. Hamming forward error correction goes one step further: it adds parity bits at chosen positions so that the pattern of failed checks, called the syndrome, encodes the position of a single flipped bit. A syndrome is simply the list of parity checks that fail, read as a position number. The sizing rule is 2^k ≥ m+k+1 for m data bits and k parity bits: the syndrome must name the no-error case plus every codeword position, so k bits must offer at least (m+k)+1 distinct patterns. Hamming(7,4) uses k 3 because 2^3 equals 8 and 7+1 equals 8 exactly. Parity bits sit at positions 1, 2 and 4, the powers of two, and each parity bit checks every position whose index has that power-of-two bit set, using even parity. The resulting code has minimum distance 3, which means it corrects any single-bit error and detects any double-bit error, but plain Hamming must not be trusted to correct two flips: a double error can produce a syndrome pointing at a third innocent position. A burst flipping several bits defeats the single-error promise, which is why Hamming codes protect memory and links expecting isolated flips, not adversarial tampering.`,
      },
      {
        title: "MAC addresses and Ethernet switch learning",
        body: `A MAC address names a local-link interface and is rewritten at each router hop, while IP endpoints normally persist. A switch learns source MAC to incoming port, forwards known unicast to its port and floods unknown unicast or broadcast within the VLAN. Example: a frame from S on port 3 creates entry S-to-3 before its destination is considered. A MAC appearing only as a destination teaches nothing, and an aged-out entry causes the next frame for that station to flood until it replies. Learning works because of symmetry of conversation: almost every destination eventually sends back, and that reply reveals its location on its source side for free. The switch is a sorting office that only files return addresses it has actually seen; it never trusts a destination label as evidence of where a machine lives. Learning breaks in three exam-relevant ways. Entries age out after inactivity, so the next frame to a quiet station floods again until it replies. A station that moves to a new port creates a stale entry pointing at the old port until a frame arrives from the new port and overwrites it. And broadcast frames, addressed to everyone, are flooded by design because their destination is deliberately not one port. Within one VLAN, meaning one broadcast neighbourhood, those rules are exact; across VLANs they must not be applied.`,
      },
      {
        title: "Ethernet frame fields, the 64-byte minimum and exponential backoff",
        body: `An Ethernet frame on the wire carries destination MAC (6 bytes), source MAC (6 bytes), EtherType or Length (2 bytes), payload (46 to 1500 bytes) and FCS (4 bytes), preceded by a 7-byte preamble and 1-byte start-frame delimiter for clock synchronisation. Those synchronisation bytes are not counted in the frame size, so the minimum frame is 6+6+2+46+4 equals 64 bytes, with zero padding added when a short payload would otherwise make the frame smaller. The 64-byte minimum exists because of the slot time: at 10 Mbps one slot time is 512 bit times, 51.2 microseconds, the round trip needed for a collision at the far end of the largest permitted network to come back to the sender. A sender still transmitting its minimum frame for one full slot time is therefore guaranteed to hear any collision before it finishes, instead of wrongly believing a short frame succeeded. On collision the sender emits a jam signal, stops, and waits a random number of slot times under binary exponential backoff: after the c-th collision it chooses uniformly from 0 to 2^min(c,10) minus 1 slots, so the waiting range doubles with repeated collisions until it caps at 1023 slots, and classic Ethernet gives up after 16 attempts. Full-duplex switched links have no shared medium and no collisions, so neither the minimum-frame race nor backoff arises there.`,
      },
      {
        title: "ARP resolves the next hop, not always the final host",
        body: `ARP, the Address Resolution Protocol, maps an IPv4 address to a MAC address on the same local link, filling the gap between the network layer address in the packet and the link destination label the frame actually needs. The subtle exam point is which IP address gets resolved. If the destination IP is on the sender's own subnet, the host ARPs for the destination itself. If the destination is on a remote subnet, the host ARPs for its default router instead, because only one link hop can be framed at a time: the frame destination is the router's MAC, while the IP destination inside stays the remote host, and each router reframes the packet hop by hop. The request is a broadcast frame, destination MAC all ones, carrying sender IP and MAC plus the target IP; every host in the broadcast domain receives it, only the owner of the target IP replies, and the reply is a unicast frame giving its MAC, which the requester caches with a timer. A host may also broadcast its own mapping unsolicited, a gratuitous ARP used after starting or address changes. If nobody replies, no frame can be built and the packet cannot leave, which is a neighbour-resolution failure rather than a routing failure. Classic ARP also trusts whoever answers first, an assumption the closing security concepts revisit.`,
      },
      {
        title: "VLANs split broadcast neighbourhoods; STP disables one road in every loop",
        body: `A VLAN, virtual local area network, is a broadcast domain carved out of one physical switch fabric. On trunk links between switches, IEEE 802.1Q inserts a 4-byte tag after the source MAC and before the EtherType field: a 16-bit tag protocol identifier, 0x8100, then a 3-bit priority, a 1-bit drop-eligible flag and a 12-bit VLAN identifier. Twelve identifier bits give 4096 values, with 0 and 4095 reserved, leaving 4094 usable VLANs. Access ports facing hosts carry untagged frames belonging to one VLAN, while trunk ports carry many VLANs tagged, usually leaving one agreed native VLAN untagged by convention. Flooding, broadcast and unknown-unicast frames stay inside their VLAN identifier, so VLANs partition broadcast domains without changing collision domains, which remain one per link segment. Redundant switch links then create the opposite problem: a broadcast can circulate forever around a loop, multiplying into a storm, while the same source MAC appears on several ports and switch tables flap. STP, the Spanning Tree Protocol, breaks every loop logically by electing a root bridge with the lowest bridge identifier, choosing one forwarding root port per non-root switch toward the root, one designated forwarding port per segment, and blocking the remaining ports even though their links are physically up. Blocked ports are standby capacity, opened if a forwarding link fails, and RSTP converges faster than classic STP. A physically up link is therefore not necessarily a forwarding link, the standard trap in loop questions.`,
      },
      {
        title: "CSMA/CD, CSMA/CA and the limits of collision models",
        body: `Shared half-duplex Ethernet senses carrier, transmits, detects collision while sending, then stops for binary exponential backoff with a widening random slot range. Wi-Fi uses CSMA/CA because a station cannot reliably detect collision while transmitting, so it avoids first and may use RTS/CTS against hidden terminals. Example: repeated collisions widen the random slot range. Full-duplex switched links have no shared-medium collisions, so CSMA/CD timing does not apply there. CSMA means listen before speaking, and the two variants differ because the physical road differs. On shared wired Ethernet a sender can still listen while driving, so it detects a collision mid-frame, stops, and waits a random number of slots before retrying, with the random range doubling after repeated collisions so that crowded roads thin themselves out. On Wi-Fi radio a sender effectively deafens itself while transmitting, so detection during sending is unreliable; stations instead avoid collisions with spacing, random backoff before sending, and optional RTS/CTS handshakes, request-to-send and clear-to-send, that reserve the road around a receiver hidden from the sender. When examinations say switched full-duplex, each direction has its own lane, collisions vanish, and any answer invoking collision slots is wrong on contact.`,
      },
      {
        title: "Sending one frame and waiting, and why opening a window helps",
        body: `Stop-and-wait sends one frame, awaits ACK and retransmits on timeout; alternating one-bit sequence numbers separate fresh frames from retransmissions. With negligible ACK time, utilisation is Tt/(Tt+2Tp). Example: Tt 1 ms and Tp 9 ms give a 19 ms cycle and utilisation 1/19, about 5.26 percent. A window W keeps frames outstanding, modelled error-free as min(1, W/(1+2a)) with a equal to Tp/Tt. That model ignores ACK time and loss; use the stated timing assumptions. The utilisation formula is just accounting for idle driving time. One cycle contains one useful transmission of length Tt followed by a silent round trip while the receipt drives back, which is why the denominator adds two propagation times, one each way, when acknowledgement transmission itself is neglected as stated. The window fixes idle time not by shortening the road but by putting several envelopes on it at once: while early envelopes are still driving, later ones are already being loaded. A window stall appears when the window is smaller than the number of frames needed to cover the round trip, the pipe is still holding earlier frames, the sender has used all its permission and must wait even though its own office is idle and the link is empty. That stall wastes capacity silently and is the link-layer cousin of the transport window stall in the last lesson.`,
      },
      {
        title: "Rewind everything, or rescue only the missing frame",
        body: `Go-Back-N accepts only the next expected frame, discards out-of-order arrivals, uses cumulative ACKs and rewinds after a loss. Selective Repeat buffers out-of-order frames, ACKs individually and retransmits only missing frames. Example: m equals 3 allows Go-Back-N window 7 but Selective Repeat window 4, half the sequence space, preventing old delayed frames being confused with new ones after wraparound. M equals 4 gives bounds 15 and 8; treating cumulative ACK as individual ACK breaks every subsequent trace. The window bound is a labelling problem, not a performance preference. With m label bits the sender eventually reuses labels, so the window must stay small enough that a delayed old frame or old receipt can never be mistaken for a brand-new one carrying the same label. Go-Back-N can almost fill the label space because its cumulative receipt, meaning one ACK that certifies everything up to a point, plus a receiver that discards anything out of order, keeps old and new frames unambiguous by one reserved gap. Selective Repeat must reserve half the space because its receiver buffers future frames, so the sender window and receiver buffer together must fit inside one label cycle without overlap. When a trace stalls under Go-Back-N it is usually the discarded later frames that must all be resent, while a Selective Repeat trace stalls only on the single missing frame; naming that difference is usually the whole question.`,
      },
      {
        title: "Why window caps exist: sequence numbers must not wrap into ambiguity",
        body: `Window bounds look like arbitrary protocol preferences until sequence numbers wrap around, and wrapping is where the truth lives. With m sequence bits there are 2^m labels, and a sender eventually reuses every label, so the sender window and the receiver window together must never let a delayed old frame be mistaken for a brand-new frame carrying the same label. Go-Back-N may use at most 2^m minus 1 frames, one label short of the whole space: its receiver accepts only the next expected frame and discards everything else, and the reserved empty label is the gap that keeps the sender window and the receiver expectation from touching after wraparound. Selective Repeat must stop at 2^(m−1), half the space, for a stronger reason: both sides keep a window, the sender holding unacknowledged frames and the receiver buffering out-of-order arrivals, and the two windows must fit inside one label cycle without overlap. For m 3 the sequence space is 8 labels (0 to 7), so Go-Back-N is capped at 7 and Selective Repeat at 4. A Selective Repeat window of 5 would let the sender slide by 5 and reuse a label that the receiver still counts inside its previous buffered window, so a delayed duplicate of an old frame would be accepted as fresh data. A large physical buffer does not repeal these caps, because the ambiguity is in the labels, not in storage.`,
      },
    ],
    worked: [
      {
        title: "CRC encode data 1101 with generator 1011, every XOR shown",
        body: `Step 1: 1011 has degree r 3, so append three zeros: 1101000. Step 2: XOR the first window 1101 with 1011 to get 0110, leaving 0110000. Step 3: the leading 1 is at position 2; XOR window 1100 with 1011 to get 0101, leaving 0010100. Step 4: XOR window 1010 at position 3 with 1011 to get 0001, leaving 0000100. Step 5: remainder 001 gives codeword 1101001, which divides by 1011 with remainder 000.`,
      },
      {
        title: "Switch learning from three frames, destination by destination",
        body: `Start empty, one VLAN. Frame 1: source M1 on port 1 to unknown M2; learn M1-to-1, then flood other eligible ports. Frame 2: source M2 on port 2 to M1; learn M2-to-2, then forward only to port 1. Frame 3: source M3 on port 3 to M2; learn M3-to-3, then forward only to port 2. Final table: M1-to-1, M2-to-2, M3-to-3. No entry came from a destination field.`,
      },
      {
        title: "Stop-and-wait utilisation and the window that repairs it",
        body: `Given Tt 1 ms, one-way Tp 9 ms, negligible ACK time, no loss. Step 1: one cycle is Tt+2Tp equals 19 ms. Step 2: utilisation is 1/19, about 5.26 percent, because the sender mostly waits. Step 3: with a equals 9, sliding-window utilisation is min(1, W/19). Step 4: W equals 5 gives 5/19, about 26.3 percent. Step 5: full utilisation needs W at least 19 in this model. Propagation did not shrink; outstanding frames hide it.`,
      },
      {
        title: "One lost frame traced through Go-Back-N and Selective Repeat",
        body: `Window 3 sends frames 0, 1 and 2; frame 1 is lost. Go-Back-N: receiver accepts 0, discards 2 while expecting 1, repeats cumulative ACK 0; timeout makes the sender rewind and resend 1 then 2. Selective Repeat: receiver buffers 2, ACKs 0 and 2 separately, and only frame 1 is resent before buffered 2 is released in order. Receiver buffering and ACK meaning create the difference. At m equals 2, Go-Back-N permits window 3 but Selective Repeat only 2.`,
      },
      {
        title: "CRC with trailing zeros in the data: append fresh zeros anyway",
        body: `Variant: encode data 1101000, which already ends in three zeros, with generator 1011. Step 1: generator degree r is 3, so append three fresh zeros regardless of data zeros: 1101000 followed by 000 gives 1101000000, ten bits. The zeros already in the data are payload; only now-added zeros are the placeholder the remainder will replace. Step 2: XOR the first window 1101 with 1011 to get 0110; work becomes 0110000000. Step 3: next window 1100 with 1011 gives 0011; work becomes 0011100000. Step 4: window 1110 with 1011 gives 0101; work becomes 0001010000. Step 5: window 1010 with 1011 gives 0001; work becomes 0000001000. Step 6: skip the two zero-led windows, then XOR final window 1000 with 1011 to get 0011; work becomes 0000000011. Step 7: remainder, the last three bits, is 011, not 000. Step 8: codeword is data plus remainder, 1101000 followed by 011, namely 1101000011, which divides by 1011 with remainder 000. Trap exposed: cancelling the three trailing data zeros and sending only seven bits throws away payload and produces a frame the receiver length and remainder checks were never promised.`,
      },
      {
        title: "Hamming(7,4) encode 1011, flip one bit, let the syndrome find it",
        body: `Positions are numbered 1 to 7 from the left as written, with parity at positions 1, 2 and 4 and data 1011 placed at positions 3, 5, 6 and 7. Step 1: parity position 1 checks positions 1, 3, 5, 7; the covered data bits are 1, 0, 1, two ones, so even parity sets position 1 to 0. Step 2: parity position 2 checks positions 2, 3, 6, 7; covered data bits are 1, 1, 1, three ones, so position 2 is set to 1 to make the total even. Step 3: parity position 4 checks positions 4, 5, 6, 7; covered data bits are 0, 1, 1, two ones, so position 4 is 0. Step 4: the codeword in positions 1 to 7 is 0110011. Step 5: flip the bit at position 6 in transit, giving the received word 0110001. Step 6: recheck each group; positions 1, 3, 5, 7 now contain two ones (check passes, bit 0), positions 2, 3, 6, 7 contain three ones (check fails, bit 1), and positions 4, 5, 6, 7 contain one one (check fails, bit 1). Step 7: reading the failed checks at positions 4, 2, 1 gives binary 110, which is 6, naming position 6 exactly. Step 8: flip position 6 back to 1, restoring 0110011 and data 1011. The parity pattern corrected the error instead of merely reporting damage, which is the whole difference from CRC.`,
      },
      {
        title: "Count collision and broadcast domains, then wait out one backoff",
        body: `Part A, domains. Two switches are joined by one trunk link. VLAN 10 holds hosts A and B on switch 1 plus host D on switch 2; VLAN 20 holds host C on switch 1 plus host E on switch 2. Step 1: there are five host links plus one trunk link, six point-to-point full-duplex segments in total, and a switched full-duplex segment has no shared medium, so each segment is its own collision domain: 6 collision domains. Step 2: broadcast and flooding stay inside the VLAN tag, so VLAN 10 forms one broadcast domain and VLAN 20 forms a second: 2 broadcast domains, even though only two physical switches exist. Step 3, variant: move hosts A, B and C onto one shared hub instead of switch ports, and the hub repeats every bit to every port, so those three hosts share a single collision domain where collisions are possible, while their VLAN grouping still decides the broadcast domain. Part B, backoff. At 10 Mbps the slot time is 512 bits divided by 10 Mbps, 51.2 microseconds, and the 64-byte minimum frame is exactly 512 bits. A station colliding for the third time chooses uniformly from 0 to 7 slot times (2^3 values); drawing r 5 makes it wait 5 slot times, 5 times 51.2 equals 256 microseconds, before transmitting again. Simultaneous stations drawing different waits usually separate success from collision on their next attempts.`,
      },
      {
        title: "Trace ARP for a neighbour, then for a remote destination",
        body: `Host A is 192.168.1.10/24 and wants to send to 192.168.1.55, with an empty ARP cache. Step 1: the first 24 bits of A and the destination match, so the destination is on A's own subnet and A truly needs the destination's own MAC. Step 2: A broadcasts an ARP request frame (destination MAC all ones) carrying sender IP 192.168.1.10 with A's MAC and target IP 192.168.1.55. Step 3: every host in the broadcast domain receives the frame, but only the host owning 192.168.1.55 matches the target IP and replies, with a unicast frame back to A's MAC stating its own MAC. Step 4: A caches 192.168.1.55 mapped to that MAC for a timer period and can now frame the IP packet. Variant: A now sends to a public server on a remote subnet. Step 5: the subnet comparison fails, so A ARPs for its default gateway's IP instead of the server's IP. Step 6: the gateway replies with its own MAC, and A sends the frame to the gateway MAC while the IP destination inside the packet remains the remote server. The gateway then forwards hop by hop, reframing each time, which is why the MAC destination of the first frame is never the final host's MAC.`,
      },
      {
        title: "A broadcast loop, then STP blocks exactly one port",
        body: `Switches S1, S2 and S3 form a triangle with a link on each side, and S1 carries the lowest bridge identifier, so S1 is the root bridge. Step 1: a broadcast from a host on S3 enters S3, which floods it toward S1 and toward S2. Step 2: the copy heading S3 to S2 reaches S2, which floods it onward to S1, and copies can then circulate S1 to S2 to S3 and around again, each lap adding copies, while S3 also sees the same source MAC arriving from two directions and its table flaps. Step 3: STP has already chosen S2's root port as its direct link to S1 (cheaper than reaching the root through S3) and S3's root port as its direct link to S1, leaving the S2-to-S3 segment with S2 as designated port forwarding and S3's port on that segment blocked. Step 4: the broadcast now travels up from S3 to S1 and down to S2 along the tree, and when S2's copy tries to cross toward S3 it meets S3's blocked port and is discarded. Step 5: no loop remains to multiply the frame, and if the S2-to-S1 link later fails, STP unblocks S3's standby port so traffic detours through S3. One blocked port per loop is the entire mechanism.`,
      },
      {
        title: "Three-bit sequence space: why Selective Repeat window 5 breaks",
        body: `With m 3 the sequence space holds 2^3 equals 8 labels, numbered 0 to 7. Step 1: Go-Back-N's cap is space minus 1, 7, leaving one spare label between the sender window and the receiver expectation. Step 2: Selective Repeat's cap is half the space, 8 divided by 2 equals 4, because the sender window and the receiver buffer window must fit inside the 8 labels together. Step 3, the failure at window 5: suppose frames 0, 1, 2, 3 and 4 are all sent, delivered and individually acknowledged, so Selective Repeat slides its window forward by 5 and sends new frames carrying labels 5, 6, 7, 0 and 1 in order. Step 4: a delayed duplicate of the old frame 1, held somewhere in the network past its acknowledgement, now arrives at the receiver. Step 5: the receiver's current window includes label 1 as a brand-new frame, so the duplicate is buffered and eventually delivered as fresh data, corrupting the stream with no error anywhere in the new transmissions. Step 6: with the legal window 4, after frames 0, 1, 2, 3 finish, the next window is 4, 5, 6, 7 and contains no label from the finished window, so a delayed duplicate of frames 0 to 3 falls outside the receiver window and is discarded instead. The cap is an ambiguity proof, not a tuning suggestion.`,
      },
    ],
    exam: [
      {
        question:
          "Data 1101 with generator 1011 is transmitted as what, and what does zero remainder mean? (A) 1101001; no error detected (B) 1101000; proven perfect (C) 1101101; bit corrected (D) 1011001; corrected by XOR",
        answer:
          "Correct: (A). Remainder 001 replaces the appended zeros, and 1101001 divides with remainder 000. (B) fails because zeros are placeholders and zero syndrome is not proof. (C) fails because this codeword does not carry that remainder. (D) fails because CRC here detects; it does not locate or correct bits.",
      },
      {
        question:
          "For m equals 3, maximum classic Go-Back-N and Selective Repeat windows are: (A) 8 and 8 (B) 7 and 4 (C) 4 and 7 (D) 7 and 7",
        answer:
          "Correct: (B): 2^m−1 equals 7 and 2^(m−1) equals 4. (A) fails because the full sequence space creates wraparound ambiguity. (C) swaps the protocols. (D) fails because Selective Repeat buffering out-of-order frames forces the half-space bound.",
      },
      {
        question:
          "A frame from S arrives on port 5 destined for unknown T. The switch: (A) learns T-to-5 and discards (B) learns S-to-5 and floods in the VLAN (C) learns S-to-5 and forwards to port 5 (D) learns nothing and stores the frame",
        answer:
          "Correct: (B). Source-based learning records S-to-5, and unknown T floods to eligible VLAN ports. (A) fails because destinations teach no location. (C) fails because port 5 is ingress. (D) fails because S entry is usable immediately even though T is unknown.",
      },
      {
        question:
          "Tt 2 ms, one-way Tp 8 ms, ACK negligible, no loss. Stop-and-wait utilisation? (A) 1/5 (B) 1/9 (C) 2/3 (D) 8/9",
        answer:
          "Correct: (B): cycle 2+16 equals 18 ms, utilisation 2/18. (A) adds Tp once, forgetting the ACK return propagation. (C) ignores the return trip. (D) inverts the useful fraction while waiting dominates.",
      },
      {
        question:
          "Data 1101000 already ends in 000. With generator 1011 (r 3), what is appended before division? (A) Nothing, the data zeros already serve (B) One zero, to make it even (C) Three fresh zeros, giving 1101000000 (D) The remainder 011",
        answer:
          "Correct: (C). Fresh placeholder zeros are always appended, exactly r of them, whatever the data ends in; here they give 1101000000 and remainder 011. (A) fails because payload zeros are data, not the replaceable padding. (B) fails because the count is fixed by generator degree, not parity. (D) reverses the order: the remainder is computed from the padded string, then replaces the padding in the codeword.",
      },
      {
        question:
          "Hamming(7,4) codeword 0110011 arrives as 0110001. The syndrome (failed checks at positions 4, 2, 1 read as binary) names which position, and what restores the word? (A) Position 3; flip position 6 back to 1 (B) Position 6; flip position 6 back to 1 (C) Position 5; flip position 5 to 1 (D) No position; CRC alone would correct it",
        answer:
          "Correct: (B). Checks at 4 and 2 fail and check at 1 passes, giving binary 110 which is decimal 6, and flipping position 6 from 0 back to 1 restores 0110011. (A) flips the right bit but misreads the syndrome value as 3. (C) mistakes the passing data position 5 for the error even though its own value is unchanged. (D) fails because CRC detects without locating, while this syndrome exists precisely to locate a single flip.",
      },
      {
        question:
          "Four hosts below one switch in one VLAN use full-duplex links. Collision domains and broadcast domains? (A) 1 and 1 (B) 4 and 1 (C) 1 and 4 (D) 4 and 4",
        answer:
          "Correct: (B). Each switched full-duplex host link is a separate segment with no shared medium, giving 4 collision domains, while all four ports share one VLAN so broadcasts reach all of them: 1 broadcast domain. (A) describes one shared hub, not a switch. (C) swaps the two domain types. (D) wrongly imagines each port is also isolated for broadcast, which only VLAN tags or a router would cause.",
      },
      {
        question:
          "A host on 192.168.1.0/24 sends to a server on a remote subnet via gateway 192.168.1.1. The first Ethernet frame destination MAC is: (A) The server's MAC, learned by ARP for the server IP (B) The gateway's MAC, learned by ARP for 192.168.1.1 (C) Broadcast all ones (D) The host's own MAC",
        answer:
          "Correct: (B). Remote destinations are reached hop by hop, so the host ARPs for the gateway IP on its own subnet and frames the packet to the gateway's MAC while the IP destination stays the server. (A) fails because the final host's MAC is meaningless on the first link and cannot be ARPed across a router. (C) wastes a broadcast on a known neighbour. (D) would send the frame back to itself.",
      },
      {
        question:
          "Two switches are joined by two parallel links live in a traffic loop, and broadcasts multiply while one source MAC flaps between ports. STP's remedy is: (A) Block all redundant links permanently (B) Elect a root and leave exactly one port per loop logically blocked, forwarding on the spanning tree (C) Raise the MAC ageing timer (D) Tag frames with VLAN identifiers",
        answer:
          "Correct: (B). STP keeps one link of each loop as standby by blocking one port on it, so broadcasts travel the tree once with no cycle, and the blocked port can take over after a failure. (A) fails because standby links are a feature, removed permanently they waste the redundancy the loop was built for. (C) slows table flapping without stopping the circulation. (D) partitions broadcast domains but does not break a loop inside one VLAN.",
      },
      {
        question:
          "A 3-bit Selective Repeat link proposes window 5. What is wrong? (A) Nothing; buffers are large enough (B) Sender and receiver windows would occupy 10 label slots in an 8-label space, so a delayed old frame can masquerade as a new one (C) Go-Back-N requires window 5 (D) Sequence numbers would need 4 bits for the data",
        answer:
          "Correct: (B). Selective Repeat caps at half the sequence space, 2^(3−1) equals 4, because sender window plus receiver window must fit in 8 labels; window 5 lets label reuse overlap the receiver's previous window. (A) fails because the limit is label ambiguity, not buffer size. (C) misstates Go-Back-N, whose cap is 7 for a different reason. (D) confuses needing more labels to raise the cap with permission to exceed it.",
      },
    ],
    cheat: [
      "Frame = link header + packet + trailer; rebuilt each hop.",
      "CRC: append r zeros, XOR-divide, append r-bit remainder.",
      "Zero remainder = no error detected, never proven perfect.",
      "Bit stuffing: 0 after five payload 1s; receiver deletes it.",
      "Switch learns source MAC to ingress port; unknown floods.",
      "CSMA/CD half-duplex Ethernet; CSMA/CA Wi-Fi avoidance.",
      "Stop-and-wait U = Tt/(Tt+2Tp), ACK time negligible.",
      "Go-Back-N ≤ 2^m−1 cumulative; Selective Repeat ≤ 2^(m−1).",
      "Hamming syndrome locates one flip; VLANs split broadcasts, STP blocks loops.",
      "Hamming decode: failed parity positions read as binary name the flipped bit; syndrome 110 means position 6.",
      "Window wrap: m bits give 2^m labels, so SR window 5 at m 3 lets a delayed old frame masquerade as new.",
      "Minimum frame 64 bytes ties to the 512-bit slot time; collision backoff waits 0 to 2^min(c,10) minus 1 slots.",
      "ARP for a remote IP resolves the gateway MAC, not the final host MAC; the IP destination inside stays remote.",
    ],
    recap: `Boundaries, XOR polynomial checks, source-learned MAC forwarding and physics-matched medium access make one hop dependable. CRC detects with generator-specific guarantees but corrects nothing. Sliding windows hide propagation delay: Go-Back-N discards and rewinds cumulatively, Selective Repeat buffers and repairs selectively. Keep division bit-level and learning source-based. On one hop the recurring exam moves are: frame boundaries by length or stuffing, XOR division where trailing data zeros never count as padding, source-only switch learning, and windows whose bounds come from label reuse after wraparound. The added depth keeps three separations sharp: a Hamming syndrome points at exactly one flipped bit, switched ports separate collision domains while VLAN tags separate broadcast domains, and sequence-space wrapping, not buffer size, caps every window.`,
    code: {
      title: "CRC encode and verify, plus bit stuffing",
      language: "python",
      code: `def xor_divide(bits, generator):
    work = list(bits)
    g = list(generator)
    width = len(g)
    for i in range(len(work) - width + 1):
        if work[i] == "1":
            for j in range(width):
                work[i + j] = "1" if work[i + j] != g[j] else "0"
    return "".join(work[-(width - 1):])


def crc_encode(data, generator):
    r = len(generator) - 1
    remainder = xor_divide(data + "0" * r, generator)
    return data + remainder


def crc_ok(codeword, generator):
    return xor_divide(codeword, generator) == "0" * (len(generator) - 1)


def bit_stuff(payload):
    out = []
    run = 0
    for bit in payload:
        out.append(bit)
        if bit == "1":
            run += 1
            if run == 5:
                out.append("0")
                run = 0
        else:
            run = 0
    return "".join(out)


codeword = crc_encode("1101", "1011")
print(codeword, crc_ok(codeword, "1011"))
print(bit_stuff("01111110"))`,
      explanation:
        "XOR division with no carries; stuffing breaks delimiter mimicry; verification expects zero remainder.",
    },
    diagram: {
      title: "Switch learn, then forward or flood",
      caption: "Source learning first; destination lookup forwards or floods.",
      mermaid: `flowchart LR
  A[Frame arrives on port P] --> B[Learn source MAC to P]
  B --> C{Destination known?}
  C -->|yes| D[Forward to destination port]
  C -->|no| E[Flood eligible VLAN ports]`,
    },
  },
  "gate-cs-computer-networks-internet-protocol-ipv4-ipv6-subnetting-nat-routing": {
    intro: `Imagine a letter that must cross many towns, each with a different sorting office and a different narrowest road. Each office reads just the start of the destination address, picks its most specific matching road, stamps the letter down by one hop, and passes it on without promising it will ever arrive. The Internet Protocol gives interfaces routed identities so packets cross networks built from different link technologies. An IPv4 address divides into network prefix and host portion, routers select the most specific matching route per packet, and fragmentation adapts a datagram to the next link MTU. This lesson makes prefix arithmetic mechanical until network, broadcast and usable range follow without guessing, then covers fragmentation, NAT, IPv6 notation and routing computation. IP service remains best-effort throughout: no guaranteed delivery, order, duplication freedom or delay. Picture the Internet as a postal network of sorting offices joined by many different roads. A letter carries the destination office address (its IP address) on the outside; each office reads only enough of that address to pick the next road, stamps a hop counter (TTL, time to live) down by one, and passes the letter on. No office promises delivery, order or a delivery date: letters can be lost, duplicated or arrive out of sequence, and the sender learns of none of this from IP itself. This lesson is about reading destination addresses mechanically, cutting letters to fit narrow roads, and choosing the most specific next road at every office.`,
    foundations: `IPv4 is 32 bits in four octets. Prefix /p assigns p bits to network and h equals 32−p bits to the subnet interior. Mask has p ones then zeros; network is address AND mask; broadcast sets all host bits to 1; total is 2^h; usable hosts are usually 2^h−2, with special /31 and /32 conventions. Fragment offset counts payload in 8-byte units, header excluded. Private ranges are 10.0.0.0/8, 172.16.0.0/12 and 192.168.0.0/16. IPv6 is 128 bits, :: compresses one zero run, and IPv6 routers never fragment transit packets. Plain words for the machinery: a prefix is the shared first part of addresses that live in the same network neighbourhood, written like 192.168.1.0/24 where 24 counts the shared bits. The mask is that same count written as ones-then-zeros so a computer can extract the shared part with AND, meaning bitwise keep-only-where-mask-is-one. MTU, maximum transmission unit, is the largest packet one link accepts in one piece. A default route written 0.0.0.0/0 matches every destination and means send it out of the ordinary exit when nothing more specific applies.`,
    concepts: [
      {
        title: "An IP address is two numbers wearing one hat",
        body: `An IPv4 address is 32 bits, often written as four decimal octets. A CIDR prefix /p says the first p bits identify the network; the remaining 32 − p bits identify a host inside that network. The subnet mask is p one-bits followed by 32 − p zero-bits, and the network address is IP AND mask. The broadcast address fills all host bits with 1.

For an ordinary prefix, usable hosts exclude those two addresses, so a /26 block has 2⁶ = 64 addresses and 62 usable hosts. Routers forward packets between networks using the destination address, while NAT lets many private addresses share one public address. Two hosts are in the same subnet exactly when their addresses produce the same network value after AND with the mask.

\`\`\`widget
{"kind":"subnet"}
\`\`\`

**Try it.** Start at 192.168.10.77/26, then move the prefix to /27 and /28. Each extra prefix bit halves the block size and host count, and the network boundary moves inside the fourth octet.`,
      },
      {
        title: "One letter through many sorting offices",
        body: `Follow one packet in plain words. The destination IP address (a sequence of numbers naming the destination network and host) is written on the letter. At each router, a sorting office, software compares that address with a table of prefixes (shared address beginnings for neighbourhoods), picks the longest matching beginning, and hands the letter to the next office on that road. If the letter is too big for the next road, it is cut into pieces (fragmented) and taped back together at the destination. If the neighbourhood street is private, a translator at the border rewrites the return address so replies can find their way home. No office keeps the whole journey plan; each one answers only a local question, which is why the same letter can even change roads mid-journey.`,
      },
      {
        title: "Best-effort datagrams, forwarding and longest-prefix match",
        body: `IP carries source, destination, length, protocol and TTL fields plus payload, promising neither delivery nor order. Forwarding finds the longest prefix matching the destination, because greater specificity means a smaller address set and a more precise route. Example: 10.1.2.9 matches /8, /16 and /24 routes, so the /24 next hop wins. Default 0.0.0.0/0 matches everything and applies only when no longer prefix matches. Table order never overrides specificity. Longest-prefix match works because a longer matching prefix describes a smaller set of destinations, so it is the more precise instruction, exactly like preferring the rule send letters for Elm Street to the Elm Street office over the rule send all town letters north. A tie needs care in examinations: if two routes have exactly the same prefix length matching the destination, longest-prefix cannot separate them, and the deciding factors become administrative distance or metric (the trust or cost numbers attached to the routes), or equal-cost multipath when the question states sharing. Default /0 is simply a prefix length zero match that loses to every specific one. Routers forward per packet, so two packets to the same destination may legitimately leave by different next hops if tables change between them or equal-cost sharing is configured.`,
      },
      {
        title: "Network, broadcast and usable range by AND or block size",
        body: `AND with the mask yields the network; setting host bits to 1 yields broadcast; conventional usable hosts lie between them. When the boundary falls in one octet, block size shortcuts the AND. Example: 192.168.1.130/26 has mask octet 192, AND gives 128, hence network .128, broadcast .191 and usable .129–.190. /31 point-to-point links and /32 host routes use special conventions, so always subtracting 2 is unsafe outside ordinary subnets. Why two addresses are normally reserved is convention with a reason: the all-network address names the neighbourhood itself for routing references, and the all-host-bits address is the directed broadcast to every host in that neighbourhood, so neither can be handed to one ordinary host. Modern point-to-point /31 links drop both reservations because there is no broadcast need between exactly two ends, and a /32 names exactly one host route. Examinations signal the convention in the wording: usable hosts or assignable hosts on ordinary subnets mean subtract, point-to-point link wording means treat /31 specially, and total addresses never subtracts anything. Reading the noun in the question, total, usable or subnets, is half the marks.`,
      },
      {
        title: "CIDR, host counting and VLSM largest-first allocation",
        body: `CIDR permits any prefix length, so subnet total is always 2^(32−p). VLSM sorts needs descending, chooses the smallest block whose usable count fits, aligns its start to block size and allocates without overlap. Example: 60, 25 and 10 hosts from a /24 become /26, /27 and /28 blocks with usable counts 62, 30 and 14. Total addresses, usable hosts and number of subnets are different requested quantities; substituting one for another is the standard trap. Largest-first allocation works because big blocks have strict alignment demands: a /26 must start at a multiple of 64, a /27 at a multiple of 32, and placing small blocks first strands gaps, meaning unusable holes smaller than the next aligned start, that no large block can later occupy. Sorting descending and aligning each start to its block size wastes nothing except the tail after the last allocation. The classic trap hands the needs in scrambled order, tiny first, and expects candidates to allocate in the order given; the correct move is to reorder internally before placing anything. Internal fragmentation also follows: a block chosen for 60 hosts wastes two usable addresses automatically when its usable count is 62, and that waste is unavoidable because block sizes are powers of two.`,
      },
      {
        title: "Route summarisation replaces aligned neighbours with one prefix",
        body: `Summarisation, also called supernetting or aggregation, advertises several adjacent prefixes as one shorter prefix so routing tables shrink and a change inside the block need not be announced to the whole Internet. It is safe only under exact conditions: the component prefixes must be contiguous, their combined range must start on an alignment boundary of the combined block size, and the summary must cover exactly the union of the components, with no holes and no overclaimed neighbours. The mechanics are binary: the bits every component shares become the network bits of the summary, and the bits where components differ become host bits inside it. Example: 192.168.0.0/24, 192.168.1.0/24, 192.168.2.0/24 and 192.168.3.0/24 share their first 22 bits and differ only in the last 2 bits of the third octet, so they summarise to 192.168.0.0/22. If one component subnet is missing from the block, packets for it will follow the summary into a black hole unless the summarising router also installs a discard route for the hole. Summarisation therefore trades internal detail, which the advertising network promises to handle, for one compact external announcement.`,
      },
      {
        title: "MTU, DF and MF flags, and offsets in 8-byte units",
        body: `MTU is the largest IP packet a link carries unfragmented. Under IPv4 fragmentation each fragment repeats the header, capacity is MTU minus header length, non-final payloads are multiples of 8 bytes and offset records preceding payload bytes divided by 8. Example: MTU 1500 with a 20-byte header allows 1480 payload bytes per full fragment. Headers never enter offsets, the final fragment may be any length, and DF set forbids splitting an oversized packet at that router. Splitting exists because links disagree about the largest letter they accept, and the payload capacity of each piece is MTU minus a fresh 20-byte IPv4 header per piece, so fragmentation always adds header overhead and the pieces grow the total bytes on the road. Non-final pieces carry a multiple of 8 payload bytes precisely because the offset field counts in 8-byte units and the receiver must land exactly on another unit boundary; only the final piece may be any length, signalled by MF zero, meaning more-fragments flag cleared. DF, do-not-fragment, set means the router must drop an oversized packet and report the problem instead of cutting, which is how path MTU discovery is forced to learn smaller sizes. Routers never fragment IPv6 transit packets because the design pushes cutting to the source, which also removes this whole class of in-transit offset arithmetic from IPv6 questions.`,
      },
      {
        title: "Internet checksum: ones-complement addition over header words",
        body: `The Internet checksum is one’s-complement arithmetic over 16-bit words: the header is read as a sequence of 16-bit words (padding with a zero byte if the length is odd), the words are added, and any carry spilling out of bit 16 is folded back into bit 1, meaning added again at the bottom. The checksum field, normally zero while computing, is set to the complement of that folded sum, so that adding every word including the checksum itself yields all ones, hexadecimal FFFF. The receiver repeats the same addition; a total of FFFF says no error was detected, in keeping with checksum honesty (detected, never proven). Where it runs matters: in IPv4 it protects only the header, never the payload, and every router must recompute it because the TTL field changes at each hop. In TCP and UDP the same checksum covers header plus data plus a pseudo-header copied from the IP addresses, so transport covers the payload end to end. The scheme is deliberately cheap and therefore weak in known ways: swapping two words leaves the sum unchanged, and an error of plus one in one word cancelled by minus one in another also passes. That weakness plus its cheapness is exactly why error-sensitive links prefer CRC, while the checksum’s job is stray-corruption detection on the way.`,
      },
      {
        title: "NAT and PAT behind private addresses",
        body: `NAT rewrites address fields at a boundary; PAT maps internal IP-port pairs to public IP-port pairs in a translation table and reverses replies to the original endpoint. Example: 192.168.1.10 port 51000 may leave through a public address at port 62001, with replies mapped back to that internal socket. 10/8, 172.16/12 and 192.168/16 are not globally routed, and unsolicited inbound connections plus literal end-to-end addressing are complicated by translation state. NAT, network address translation, works like a border post office that rewrites return addresses: inside letters carry private (not globally routable) source addresses, the border device swaps in its own public address plus a temporary port number, records the pairing in a table, and reverses the swap for replies using that record. PAT, port address translation, is the many-inside-to-one-public form using those port numbers as the distinguishing labels. It breaks where unsolicited inbound letters arrive, because no table entry tells the border office which inside host they belong to, and for applications that embed addresses inside the payload, because rewriting only outside labels leaves the inside copies wrong. Port exhaustion is the capacity form of the same limit: one public address offers only about sixty-four thousand port labels per protocol at a time.`,
      },
      {
        title: "IPv6 addresses: 128 bits, hextets and one compression",
        body: `IPv6 writes eight hexadecimal hextets. Leading zeros in a hextet may be dropped, and one run of zero hextets may become ::. Example: 2001:0db8:0000:0000:0000:ff00:0042:8329 shortens to 2001:db8::ff00:42:8329. Its base header is fixed-size with extension headers beyond it, there is no IPv4 header checksum, and source nodes, not transit routers, handle fragmentation. :: appears only once per address, because two compressions would make expansion ambiguous. Compression ambiguity is the reason for the one-double-colon rule: :: stands for one-or-more all-zero groups, but if it appeared twice the receiver could not tell how many zero groups belonged at the first gap versus the second, producing different addresses from the same text. Leading zeros inside a group carry no meaning, so db8 and 0db8 are the same group and either spelling may be accepted in expansion, while trailing zeros inside a group are significant and must never be trimmed. A lone zero group between colons, written as a single 0, is the case students most often mishandle: it is a real group and must not become part of a double colon unless the run is genuinely all zero groups. IPv6 also removes the IPv4 header checksum because link layers already check each hop and transport checks end to end, a deliberate economy of work.`,
      },
      {
        title: "IPv6 scopes, extension headers and neighbour discovery replace IPv4 habits",
        body: `Scope says how far an IPv6 address is meant to travel, and the prefix announces it. Link-local addresses, fe80::/10, are valid only on the one link that minted them and are never forwarded by routers, which is why a link-local next hop must always name its outgoing interface. Unique-local addresses, fc00::/7, are the organisational private range, routable inside a site but not intended for the public Internet. Global unicast today occupies 2000::/3 and is meant to be routed across the Internet; the documentation prefix 2001:db8::/32 sits inside that form for examples but is not allocated to production hosts. Multicast uses ff00::/8 and abolishes broadcast entirely, with ff02::1 naming all nodes on the local link, and ::1 is the loopback address of the host itself. IPv6 also deletes the IPv4 header checksum: the base header is a fixed 40 bytes, link frames already carry a per-hop FCS, and the transport checksum, mandatory for UDP in IPv6, covers the packet end to end, so routers never recompute a header sum per hop. Optional IPv4 header options become extension headers chained after the base header, each carrying a next-header value, a length in 8-byte units and its own type: Hop-by-Hop first for routers that must look, then Destination Options, Routing, Fragment and security headers, with the upper-layer protocol number last. Neighbour Discovery, carried in ICMPv6, replaces ARP wholesale: host-to-router solicitation and advertisement provide router discovery and prefixes, neighbour solicitation and advertisement resolve addresses to link-layer addresses by multicast instead of broadcast, and the same solicitation mechanism performs duplicate address detection before a new address is trusted. SLAAC, stateless address autoconfiguration, completes the picture in the worked example below.`,
      },
      {
        title: "Distance-vector routing: gossip distances until Bellman-Ford settles",
        body: `In distance-vector routing each router keeps, for every destination, only two facts: its best-known distance and the neighbour (next hop) achieving it. It does not know the whole map, only what neighbours claim. The update rule is the Bellman-Ford relation applied locally: the distance from X to Y is the minimum over all neighbours V of the link cost c(X,V) plus V's advertised distance to Y, also considering any direct route. Routers exchange their distance vectors with neighbours periodically and whenever a change is triggered, and each exchange lets estimates propagate roughly one hop further, so a chain of routers converges over several rounds rather than instantly. The failure mode is built into hearsay: after a link dies, routers may keep believing each other's stale distances learned through the dead link, and the estimates mutually inflate one step per exchange, counting to infinity, while packets loop between the believers. RIP is the classic distance-vector protocol: hop count is the metric with each link costing 1, a direct neighbour is 1 hop, 15 hops is the largest usable metric and 16 is defined as infinity. Mitigations include split horizon, never advertise a route back to the neighbour it was learned from, poison reverse, advertise that route back with metric 16, and hold-down timers that distrust quick replacements. They tame small loops but cannot give a router knowledge it never had.`,
      },
      {
        title: "Link-state routing: flood one shared map, then Dijkstra from home",
        body: `Link-state routing trades gossip for cartography. Every router describes its own directly connected links, neighbours and link costs in a link-state advertisement (LSA) stamped with a sequence number, and floods that advertisement to every other router. Each router forwards an LSA the first time it sees a newer sequence number for it and discards duplicates and stale copies, so after flooding subsides every router holds the same link-state database: one shared map of the whole topology. Each router then independently runs Dijkstra's shortest-path algorithm rooted at itself over that common map, producing its own next hops. Because routers react to link facts rather than to neighbours' opinions about destinations, the count-to-infinity pathology of distance vector cannot arise, though flooding traffic, database memory and shortest-path computation are the price, and transient inconsistency exists while a flood is still in flight. Examinations distinguish the two halves cleanly: flooding decides who learns which links exist, Dijkstra decides which path is cheapest from here. Confusing a flooded fact with a computed path, or crediting Dijkstra with the flooding, reverses the designed division of labour.`,
      },
      {
        title: "RIP, OSPF and BGP compared: hops, cost and policy",
        body: `The three classic protocols answer who decides the route in three different currencies. RIP is interior distance-vector over UDP port 520: metric is hop count, 15 is the maximum usable, 16 is infinity meaning unreachable, updates go out every 30 seconds and on trigger, and split horizon with poison reverse suppresses the classic two-router loop. It suits small simple networks and suffers slow convergence. OSPF is interior link-state: the metric is an interface cost computed by default as the reference bandwidth 10^8 bits per second divided by the link bandwidth, with a minimum integer cost of 1, so 100 Mbps costs 1 and a 10 Mbps link costs 10, and faster links beyond the reference bandwidth saturate at cost 1 unless the operator raises the reference. OSPF floods link-state advertisements inside areas, runs Dijkstra per router, and summarises at area borders with area 0 as the backbone. BGP is exterior path-vector between autonomous systems over TCP port 179: each route carries an AS-PATH, the sequence of autonomous-system numbers it has crossed, and a router rejects any route whose AS-PATH already contains its own number, which is its loop prevention. Route choice in BGP is policy first: highest LOCAL_PREF, a value set inside the receiving autonomous system and never advertised outside it, wins before AS-PATH length is even compared, then shortest AS-PATH, then MED and tie-breakers. A provider can therefore deliberately prefer a longer customer path over a shorter provider path, and networks accept stable policy over globally shortest paths as the correct behaviour. Hops for RIP, bandwidth cost for OSPF, policy for BGP is the comparison examinations keep asking for.`,
      },
      {
        title: "Routing computes paths; forwarding moves one packet",
        body: `Routing is control-plane computation filling tables; forwarding is per-packet destination lookup to an output interface. Distance-vector update at X for destination Y takes the minimum over neighbours V of link cost c(X,V) plus V distance to Y, and can count to infinity after failures. Link-state routers flood topology, build a common map and run Dijkstra. Example: forwarding can succeed with a stale table while convergence continues. Split horizon reduces distance-vector loops but does not merge routing with forwarding. Count-to-infinity is the failure the distance-vector rule invites: when a route dies, neighbours keep advertising stale distances learned through the broken path, each hears a slightly larger number from the other, and the estimates creep upward together while packets loop between them. Split horizon (never advertise a route back to the neighbour it was learned from), poison reverse (advertise infinity back toward that neighbour) and hold-down timers all exist to break that mutual-deception loop faster, but none of them turns routing, the slow map-making, into forwarding, the fast per-letter sorting. Link-state routing avoids creeping estimates by flooding identical topology maps, at the price of link-state databases and shortest-path computation at every router. Examinations ask forwarding questions about a frozen table and routing questions about recomputing that table, and mixing the two time scales is the engineered trap.`,
      },
    ],
    worked: [
      {
        title: "Boundaries for 192.168.10.77/27 by block size and by AND",
        body: `Step 1: h equals 32−27 equals 5, so each subnet has 32 total addresses. Step 2: final-octet boundaries are 0, 32, 64, 96, 128, 160, 192 and 224. Step 3: octet 77 lies in block 64–95. Step 4: network .64; broadcast .95 with all host bits set; usable .65–.94, count 30. Check by AND: 77 is 01001101, mask octet 11100000, product 01000000 equals 64. Block method and bit method agree because both encode the same prefix alignment.`,
      },
      {
        title: "VLSM plan for 60, 25 and 10 hosts from 192.168.1.0/24",
        body: `Sort descending; usable equals total minus 2. Need 60: h 6, /26, usable 62, aligned at .0, range .1–.62, broadcast .63. Need 25: h 5, /27, usable 30, next aligned start .64, range .65–.94, broadcast .95. Need 10: h 4, /28, usable 14, next start .96, range .97–.110, broadcast .111. Leave .112–.255 unallocated. Smallest-first allocation would fragment the block badly; descending order with alignment prevents that.`,
      },
      {
        title: "Fragment a 4000-byte payload for MTU 1500, header 20",
        body: `Step 1: capacity is 1500−20 equals 1480 payload bytes, a multiple of 8. Step 2: fragment 1 carries bytes 1–1480 of payload, offset 0, MF 1, total length 1500. Step 3: fragment 2 carries the next 1480, offset 1480/8 equals 185, MF 1, total 1500. Step 4: remaining payload is 4000−2960 equals 1040, offset 2960/8 equals 370, MF 0, total 1060. Reassembly keys on identification and offsets; no header byte is counted in any offset.`,
      },
      {
        title: "Longest-prefix choice, then one distance-vector update",
        body: `Part A: routes /8 to R1, /16 to R2 and /24 to R3 all match 10.1.2.9; longest prefix /24 selects R3. Part B: X to Y candidates are via A: link 2 plus advertised 3 equals 5; via B: link 5 plus advertised 1 equals 6; direct: 9. Bellman-Ford minimum is 5 via A, stored as next hop. If that link fails, neighbours may advertise stale rising estimates, producing count-to-infinity unless split horizon, poisoning or hold-down mitigations intervene.`,
      },
      {
        title: "VLSM: list small networks first inside a tight /25",
        body: `Variant: allocate hosts needed 10, then 60, then 25 (in that listed order) inside 192.168.20.0/25, which spans .0 to .127. Step 1: convert needs to blocks: 60 hosts needs total 64, a /26; 25 hosts needs total 32, a /27; 10 hosts needs total 16, a /28. Step 2, the trap: allocate in listed order anyway. The 10-host need takes /28 at .0 to .15. The 60-host need now requires a /26 aligned at a multiple of 64, so the earliest start at or after .16 is .64, stranding .16 to .63 unused. The 25-host need requires a /27 aligned at a multiple of 32, earliest at or after .128, which is outside the /25, so listed-order allocation fails. Step 3: reorder largest first. The 60-host /26 takes .0 to .63, usable .1 to .62. Step 4: the 25-host /27 takes .64 to .95, usable .65 to .94. Step 5: the 10-host /28 takes .96 to .111, usable .97 to .110. Step 6: .112 to .127 remains free. Same needs, same block, opposite result: plan VLSM (variable length subnet mask, different sizes inside one parent) by size descending, never by listing order.`,
      },
      {
        title: "Distance-vector updates converge one hop per round",
        body: `Topology: network N attaches to router C with link cost 2; links are A-B cost 1, B-C cost 1 and A-C cost 3. Every router starts knowing only its own attachments: A distance to N is infinity via nobody, B is infinity, C is 2 direct. Step 1, round 1: C advertises 2 to N. B computes candidates via C, 1 plus 2 equals 3, and stores distance 3 to N via C. A hears C directly: 3 plus 2 equals 5 via C; A's other neighbour B still advertised infinity this round, because B's fresh value 3 has not been exchanged yet in the same round. Round 1 therefore ends with A at 5 via C, B at 3 via C, C at 2 direct. Step 2, round 2: B now advertises 3. A recomputes: via B costs 1 plus 3 equals 4, via C still costs 3 plus 2 equals 5, direct attachment costs infinity, so the Bellman-Ford minimum is 4 via B, and A switches next hop to B. Step 3: B and C recompute with the new advertisements and find no improvement: B via C remains 1 plus 2 equals 3, C remains 2. Step 4: a further round changes nothing, so the vectors have converged to A 4 via B, B 3 via C, C 2 direct, matching the true paths A-B-C-N costing 1+1+2 and B-C-N costing 1+2. Notice knowledge of C's value reached A through B one round after B itself learned it, which is the one-hop-per-round propagation behind distance-vector convergence time.`,
      },
      {
        title: "Link failure in a three-router chain counts to infinity",
        body: `Topology: destination network N attaches to router A at cost 1; links A-B and B-C each cost 1. Stable state before failure: A reaches N in 1 direct; B reaches N in 2 via A; C reaches N in 3 via B. Step 1: the A-to-N link fails. A loses its direct route but has not yet told anyone, and B's stale advertisement of 2 still arrives in A's mailbox. Step 2: believing B, A computes 1 plus 2 equals 3 to N via B, and advertises 3 to B. Step 3: B hears A's 3 and recomputes its route through A as 1 plus 3 equals 4, replacing its old 2, and advertises 4 to C and to A. Step 4: C hears B's 4 and sets its distance via B to 1 plus 4 equals 5; A hears B's 4 and sets its own to 1 plus 4 equals 5 via B. Step 5: the pair A and B now inflate each other in step: A advertises 5, B becomes 6, A becomes 7, B becomes 8, C trails one step behind at 7, 9, 11, exactly the count-to-infinity creep, while packets for N bounce A to B to A because each next hop points at the other. Step 6: in RIP the climb stops only at the defined infinity, metric 16, reached after many exchanges; in protocols without a cap it climbs without bound. Step 7, the cure in this shape: with split horizon B never advertises to A any route B learned from A, so at step 2 A hears nothing usable from B, marks N unreachable at once, and the mutual climb never starts; poison reverse accelerates the same lesson by advertising 16 back. Split horizon cannot rescue every conceivable loop in larger topologies, but for this two-router mutual deception it removes the false signal entirely.`,
      },
      {
        title: "Flood link-state advertisements, build one map, run Dijkstra from A",
        body: `Topology costs: A-B 2, A-C 5, B-C 1, B-D 4, C-D 2, C-E 3, D-E 1. Step 1, flooding: A originates an LSA listing A-B cost 2 and A-C cost 5 with sequence number 1, and sends it to B and C. B forwards the newer LSA to C and D; C forwards it to D and E; D and E have already seen this exact LSA from another neighbour and discard their duplicates. Meanwhile B, C, D and E each originate their own LSAs for their links the same way. Step 2: when flooding settles, every router holds all five LSAs, hence one identical map of the same topology, and A, B, C, D and E each run Dijkstra rooted at themselves. Step 3, A's run: initialise distance to A as 0 and all others infinity, then settle A at 0 and relax its links: B tentative 2 via A, C tentative 5 via A. Step 4: settle the smallest tentative node, B at 2; relax B's links: C improves to 2 plus 1 equals 3 via B, D becomes 2 plus 4 equals 6 via B. Step 5: settle C at 3; relax: D improves to 3 plus 2 equals 5 via C, E becomes 3 plus 3 equals 6 via C. Step 6: settle D at 5; relax D-E giving 5 plus 1 equals 6 for E, which only ties the existing 6, so E keeps its first-discovered path. Step 7: settle E at 6. Final distances from A: B 2, C 3 via B, D 5 via B and C, E 6, reachable at equal cost either A-B-C-E (2+1+3) or A-B-C-D-E (2+1+2+1), and A's next hop toward both is B. Flooding distributed the facts; Dijkstra at each router turned the shared facts into private next hops.`,
      },
      {
        title: "Internet checksum over four words, folded then complemented",
        body: `Take four 16-bit header words: 4500, 0073, 9C46 and 4000 in hexadecimal. Step 1: add the first two, 4500 plus 0073 equals 4573. Step 2: add the third word, 4573 plus 9C46 equals E1B9, still inside 16 bits so no fold yet. Step 3: add the fourth word, E1B9 plus 4000 equals 121B9, which overflows 16 bits by a carry of 1. Step 4, the fold: drop the overflow and add that carry back into bit 1, giving 21B9 plus 1 equals 21BA. Step 5: the checksum is the complement (all bits flipped) of 21BA, which is DE45, and this value is stored in the checksum field. Step 6, verification: a receiver adds all four words plus DE45, namely 21BA plus DE45 after the same fold, and obtains FFFF, all ones, meaning no error detected. Step 7, the classic slip: forgetting the fold at step 4 and complementing plain 21B9 would give DE46 stored in the field, and the receiver's sum would then be 21BA plus DE46 equal to 10000, folding to 0001, not FFFF, so the frame would be flagged damaged by its own sender's arithmetic. The fold is not decoration; it is what makes the stored complement verify exactly.`,
      },
      {
        title: "Summarise four /24s into one /22, and reject the unaligned version",
        body: `Step 1: list the blocks to summarise: 192.168.0.0/24, 192.168.1.0/24, 192.168.2.0/24 and 192.168.3.0/24. Step 2: each /24 fixes 24 bits; in the third octet the four blocks are 00000000, 00000001, 00000010 and 00000011, so their first 6 bits of that octet are identical (all zero) and only the last 2 bits vary. Step 3: shared bits total 16 plus 6 equals 22, so the summary prefix length is /22. Step 4: the summary starts where the varying bits begin, at third octet 0 aligned to a multiple of 4, giving 192.168.0.0/22. Step 5: the size check agrees: a /22 holds 2^(32−22) equals 1024 addresses, exactly four /24 blocks of 256, spanning 192.168.0.0 to 192.168.3.255 with no gap and no extra block, so one route replaces four. Step 6, the rejection: try instead to summarise 192.168.1.0/24, 192.168.2.0/24, 192.168.3.0/24 and 192.168.4.0/24 into one prefix. The start 1 is not a multiple of 4, so no single /22 begins at 1, and the smallest aligned block covering 1 to 4 is 192.168.0.0/21, which also claims blocks 0, 5, 6 and 7 that do not belong to the summariser and would attract their traffic wrongly. Step 7: the honest advertisement is therefore 192.168.1.0/24, plus 192.168.2.0/23 covering blocks 2 and 3, plus 192.168.4.0/24, three routes whose union is exactly the four blocks. Alignment is checked before length is announced, every time.`,
      },
      {
        title: "Classify five IPv6 addresses, then form a global address by SLAAC",
        body: `Step 1, classify by prefix and scope. fe80::1ff:fe00:1 begins fe80, inside fe80::/10, so it is link-local: usable only on its own link, never forwarded. fd12:3456::1 begins fd, inside fc00::/7, so it is unique-local: routed inside its organisation, not intended for the public Internet. 2001:db8::1 begins 2001, inside 2000::/3, so its form is global unicast, using the documentation prefix 2001:db8::/32 reserved for examples rather than a production allocation. ff02::1 begins ff02, inside ff00::/8 multicast, with link scope, naming all IPv6 nodes on the local link; there is no broadcast address to classify. ::1 is the loopback address, traffic that never leaves the host. Step 2, SLAAC from scratch: the host interface comes up and forms a tentative link-local address fe80 plus a 64-bit interface identifier, then sends a neighbour solicitation (ICMPv6 type 135) for that very address to its solicited-node multicast group as duplicate address detection; silence means the address is unique and becomes usable for link traffic. Step 3: the host sends a router solicitation (type 133) to ff02::2, all routers on the link. Step 4: a router answers with a router advertisement (type 134) carrying, among other data, a global prefix such as 2001:db8:1::/64 with a valid lifetime, and flags saying whether stateful DHCPv6 should also assign addresses or DNS data comes by stateless DHCPv6. Step 5: the host appends its interface identifier to the advertised /64 prefix to form a global address, repeats duplicate detection for the new address, and installs the advertising router as its default router. No ARP anywhere: discovery, resolution and configuration all travelled as ICMPv6 multicast messages rather than broadcast requests.`,
      },
      {
        title: "OSPF cost arithmetic and BGP policy each pick a winner",
        body: `Part A, OSPF inside one autonomous system. Router A needs router D. Default cost is 10^8 divided by link bandwidth in bits per second, minimum 1. Step 1: via B, the A-B link is 10 Mbps for cost 10^8/10^7 equals 10, and B-D is 100 Mbps for cost 10^8/10^8 equals 1, route cost 11. Step 2: via C, A-C is 100 Mbps costing 1, and C-D is 1000 Mbps whose raw quotient 10^8/10^9 equals 0.1 is raised to the integer minimum 1, route cost 2. Step 3: OSPF picks the lower cost, via C at 2 against 11 via B, even though the C-D link's true speed advantage is flattened by the minimum-cost saturation of the default reference bandwidth. Part B, BGP between autonomous systems. AS65001 holds three routes to prefix 203.0.113.0/24. Step 1: route 1 arrives with LOCAL_PREF 100 and AS-PATH [65002, 65003], length 2. Step 2: route 2 arrives with LOCAL_PREF 200 and AS-PATH [65004, 65005, 65006], length 3. Step 3: route 3 arrives with LOCAL_PREF 200 and AS-PATH [65007], length 1. Step 4: BGP compares LOCAL_PREF before path length, so route 1 is eliminated despite its shorter path than route 2, because 200 beats 100 inside this autonomous system. Step 5: between routes 2 and 3 at equal LOCAL_PREF, the shorter AS-PATH wins, route 3 with length 1. Step 6: before any of this, a route whose AS-PATH already contained 65001 would be rejected outright as a loop. Preference set by local policy outranked raw path length, which is the designed inversion versus OSPF.`,
      },
    ],
    exam: [
      {
        question:
          "For 192.168.1.130/26, network, broadcast and usable count? (A) .128, .191, 62 (B) .128, .255, 254 (C) .64, .127, 62 (D) .130, .191, 126",
        answer:
          "Correct: (A). The /26 block holding 130 runs 128–191 with 64 total, 62 usable. (B) describes the whole /24. (C) picks the wrong block. (D) mistakes the host address for network and imports the /25 usable count.",
      },
      {
        question:
          "Fragment 2 follows 1480 payload bytes. Its offset is: (A) 1480 bytes (B) 185 in 8-byte units (C) 1500 including header (D) 370 in 8-byte units",
        answer:
          "Correct: (B): 1480/8 equals 185. (A) fails because the field unit is 8 bytes. (C) fails because headers are excluded from offset. (D) is the third fragment offset after 2960 preceding payload bytes.",
      },
      {
        question:
          "/8, /16 and /24 routes match 10.1.2.9. Which next hop wins? (A) /8, first listed (B) /16, middle listed (C) /24, longest prefix (D) /0 default",
        answer:
          "Correct: (C). Longest-prefix match chooses the most specific route. (A) and (B) fail because list position is irrelevant. (D) fails because /0 is least specific and applies only when nothing longer matches.",
      },
      {
        question:
          "X links cost 2 to A and 5 to B; A advertises 3 to Y, B advertises 1; direct cost 9. X distance and next hop? (A) 6 via B (B) 5 via A (C) 4 via B (D) 9 direct",
        answer:
          "Correct: (B). Candidates are 2+3 equals 5, 5+1 equals 6 and 9, so Bellman-Ford minimum is 5 via A. (A) forgets to add local link cost to B advertisement. (C) is no candidate sum. (D) treats directness as automatic victory.",
      },
      {
        question:
          "Two routes both match a destination at /24, one via R1 metric 10, one via R2 metric 20. Longest-prefix alone chooses: (A) R1, listed first (B) Neither, the /24 tie needs metric or policy (C) R2, larger metric wins (D) The default route",
        answer:
          "Correct: (B). Longest-prefix only compares prefix lengths, and equal /24 lengths tie; metric, administrative trust or stated equal-cost sharing must decide. (A) fails because table order is not a tie-breaker. (C) fails because larger cost is worse, not better, and metric matters only after the tie. (D) fails because /0 is shorter than /24 and loses before any tie is considered.",
      },
      {
        question:
          "Words 4500, 0073, 9C46 and 4000 (hex) are summed with folding. The checksum stored is: (A) DE46, complement of 21B9 without folding the overflow (B) DE45, complement after folding 121B9 to 21BA (C) 21BA, the folded sum itself (D) 121B9, the raw sum",
        answer:
          "Correct: (B). The raw sum overflows to 121B9, folding the carry gives 21BA, and its complement DE45 makes a receiver's total come to FFFF. (A) forgets the fold and would not verify. (C) stores the sum instead of its complement, doing the opposite of the scheme. (D) keeps a 17-bit value that cannot fit the 16-bit field and again skips folding.",
      },
      {
        question:
          "Which set summarises exactly into one prefix? (A) 192.168.1.0/24, 192.168.2.0/24, 192.168.3.0/24, 192.168.4.0/24 into 192.168.0.0/22 (B) 192.168.0.0/24 through 192.168.3.0/24 into 192.168.0.0/22 (C) Any four /24s into the first one's /22 (D) 192.168.0.0/24 through 192.168.3.0/24 into 192.168.0.0/21",
        answer:
          "Correct: (B). Blocks 0 to 3 start at a multiple of 4 with no gap, so their shared 22 bits form 192.168.0.0/22 covering exactly 1024 addresses. (A) starts at 1, which is not /22-aligned, and the covering /21 would overclaim blocks 0 and 5 to 7. (C) ignores both contiguity and alignment. (D) uses /21, whose 2048 addresses also claim blocks 4 to 7 that are not in the set, so the summary is not exact.",
      },
      {
        question:
          "OSPF default reference is 10^8. Path via B costs links 10 Mbps then 100 Mbps. Path via C costs 100 Mbps then 1000 Mbps (minimum cost 1). OSPF chooses: (A) Via B, cost 11, because it has fewer slow links counted separately (B) Via C, cost 2 against 11 (C) Either; costs tie at 1 per link (D) Via B, because 1000 Mbps saturates and is ignored entirely",
        answer:
          "Correct: (B). Via B is 10 plus 1 equals 11; via C is 1 plus 1, the 1000 Mbps link raised to minimum cost 1, totalling 2, and OSPF minimises total cost. (A) invents a per-link counting rule that ignores the 10 Mbps cost of 10. (C) mistakes each link's minimum for the path total. (D) overreads saturation: the fast link is not ignored, it costs the minimum 1, which is why the via-C path wins.",
      },
      {
        question:
          "BGP holds route 1 at LOCAL_PREF 100 with AS-PATH length 2, route 2 at LOCAL_PREF 200 with length 3, and route 3 at LOCAL_PREF 200 with length 1. Best route? (A) Route 1, shortest preferred path (B) Route 2, highest LOCAL_PREF alone (C) Route 3, highest LOCAL_PREF then shortest AS-PATH (D) None until MED is compared first",
        answer:
          "Correct: (C). LOCAL_PREF is compared before AS-PATH, eliminating route 1 at 100; routes 2 and 3 tie at 200, and the shorter AS-PATH of route 3 then wins. (A) applies path length before local policy, reversing BGP's decision order. (B) stops halfway, ignoring that two routes share the top preference. (D) promotes MED above both LOCAL_PREF and AS-PATH, which is not the standard order.",
      },
      {
        question:
          "Routers A and B each reach network N through the other after A's link to N fails, each advertising an ever-rising metric. In RIP this ends at metric: (A) 15, the largest usable hop count (B) 16, defined as infinity (C) The length of the longest path in the network (D) 255, the byte maximum",
        answer:
          "Correct: (B). RIP defines 16 hops as unreachable infinity, so the count-to-infinity climb between A and B is capped there, at the cost of slow convergence. (A) is the largest finite, genuinely usable metric, not the stopping value. (C) describes a path length, which keeps growing precisely because the phantom path lengthens each exchange. (D) imports an unrelated field maximum; RIP's metric semantics stop at 16.",
      },
    ],
    cheat: [
      "Network = address AND mask; broadcast sets host bits.",
      "Total 2^(32−p); usable usually minus 2; watch /31, /32.",
      "Block boundaries every 2^h addresses in boundary octet.",
      "VLSM: largest first, aligned starts, no overlap.",
      "Fragment capacity = MTU − header; non-final multiple of 8.",
      "Offset = preceding payload/8; header excluded; final MF 0.",
      "Longest prefix wins; /0 default is least specific.",
      "Private 10/8, 172.16/12, 192.168/16; IPv6 routers never fragment.",
      "DV gossips distances; LS floods maps for Dijkstra; summarise aligned blocks only.",
      "DV vs LS key: DV trusts neighbour distances and can count to infinity; LS floods one shared map, then Dijkstra runs at each router.",
      "OSPF cost = 10^8 divided by link bandwidth, minimum 1; 100 Mbps costs 1, 10 Mbps costs 10, faster links saturate at 1 by default.",
      "BGP policy beats path length: highest LOCAL_PREF wins before shortest AS-PATH, then MED; own AS already in AS-PATH means reject as a loop.",
      "RIP uses hop count: 15 is the largest usable metric and 16 is infinity, where the count-to-infinity climb finally stops.",
    ],
    recap: `Prefix length converts an IPv4 address into aligned blocks: mask AND finds the network, host bits set the broadcast, and total minus two gives ordinary usable hosts. Longest-prefix matching forwards each packet to the most specific route, with /0 only as fallback. Fragmentation repeats headers per piece, rounds non-final payloads to 8-byte multiples and records payload-only offsets. NAT translates private endpoints rather than routing them globally, IPv6 widens addresses to 128 bits, and distance-vector or link-state routing computes the tables that forwarding merely consults. The whole lesson compresses to three habits: count bits before hosts, align blocks before placing them, and compare candidates by specificity first and cost only within a tie. The added depth separates gossip from maps and from policy: distance-vector estimates can count upward after a failure, link-state routers flood an identical map each runs Dijkstra on, and summarisation is safe only over contiguous, aligned address space.`,
    code: {
      title: "IPv4 subnet calculator",
      language: "python",
      code: `def ip_to_int(address):
    parts = address.split(".")
    value = 0
    for part in parts:
        value = value * 256 + int(part)
    return value


def int_to_ip(value):
    octets = []
    for _ in range(4):
        octets.append(str(value % 256))
        value = value // 256
    return ".".join(reversed(octets))


def subnet_info(address, prefix):
    host_bits = 32 - prefix
    total = 2 ** host_bits
    mask = (2 ** 32 - 1) ^ (total - 1)
    network = ip_to_int(address) & mask
    broadcast = network + total - 1
    print("address", address + "/" + str(prefix))
    print("network", int_to_ip(network))
    print("broadcast", int_to_ip(broadcast))
    if prefix < 31:
        print("first usable", int_to_ip(network + 1))
        print("last usable", int_to_ip(broadcast - 1))
        print("usable hosts", total - 2)
    else:
        print("special prefix convention applies")


subnet_info("192.168.1.130", 26)
subnet_info("192.168.10.77", 27)`,
      explanation:
        "The mask is built from the host-bit count, AND finds the aligned block, and broadcast is the block end. The /31 and /32 guard marks where the minus-two convention stops.",
    },
    diagram: {
      title: "Forwarding by longest-prefix match",
      caption:
        "Every packet is matched against all prefixes; specificity, not table order, selects the next hop.",
      mermaid: `flowchart TD
  A[Packet destination arrives] --> B[Find all matching prefixes]
  B --> C{Any specific match?}
  C -->|yes| D[Choose longest prefix next hop]
  C -->|no| E[Use default route /0]
  D --> F[Send frame to next hop on link]
  E --> F`,
    },
  },
  "gate-cs-computer-networks-transport-application-layers-udp-tcp-congestion-dns-http": {
    intro: `Imagine the letter finally reaches the right building and a mail room must put it on the right desk, in the right pile, in order. Some senders drop a single postcard and walk away, while others number every page, wait for signed receipts naming the next missing page, and resend from the gap. Transport protocols deliver data to the correct process on the correct host, while application protocols define what the messages mean. IP finds the computer; ports find the endpoint inside it. UDP gives connectionless datagrams with ports and checksum but no reliability, ordering or congestion control. TCP gives a reliable ordered byte stream from sequence numbers, cumulative acknowledgements, retransmission, a receiver window and a congestion window. Sockets, DNS and HTTP then sit above: endpoints for programs, name-to-record mapping with TTL caching, and stateless request-response semantics extended by cookies and tokens. Picture IP as the postal service that finds the building, and transport as the internal mail room that finds the right desk (process) inside the building: the port number is the desk number written inside the envelope. UDP is an ordinary postcard slipped under the door, fast and unchecked, with message boundaries intact. TCP is registered mail with numbered pages, signed receipts and resends: the receiver returns a receipt naming the next page it expects, and the sender keeps resending from any gap until the pages line up in order. One packet journey through the rest of this lesson is a postcard or a set of numbered pages crossing that mail room; the centre question is always which desk, which page next, and how much may be sent before waiting for receipts.`,
    foundations: `A TCP connection is the 4-tuple source IP, source port, destination IP and destination port, allowing many connections to share one host and server port. Sequence numbers count bytes: start x plus L bytes leaves next expected x+L, and SYN and FIN each consume one position. ACK y means all bytes below y arrived and byte y is expected next. Simplified effective window is min(rwnd, cwnd), and throughput is at most effective window divided by RTT. DNS records include A, AAAA, CNAME, MX, NS and TXT, with TTL bounding cache life. HTTP classes: 1xx informational, 2xx success, 3xx redirection, 4xx client error, 5xx server error. Plain words for the machinery: a socket is one endpoint (address plus port) a program sends and receives through, and bind (for servers) attaches a chosen port to that socket. RTT, round-trip time, measures one receipt round trip and drives both retransmission timers and window throughput. MSS, maximum segment size, is the largest data chunk TCP typically packs into one segment, so windows are often counted in MSS units. ssthresh, slow-start threshold, is the flight size where exponential probing hands over to gentle additive growth. Every window below is a permission measured in bytes or MSS; the exam skill is naming whose permission it is.`,
    concepts: [
      {
        title: "TCP keeps track of what the network loses",
        body: `UDP is a thin transport protocol: it multiplexes processes by port, checks errors with a checksum, and sends datagrams without connection setup, ordering, or retransmission. TCP adds a reliable, ordered byte stream. It opens with a three-way handshake, numbers every byte, acknowledges received data, and retransmits after a timeout.

Flow control keeps the sender from overwhelming the receiver via the advertised window. Congestion control keeps the sender from overwhelming the network: cwnd limits unacknowledged data. Slow start doubles cwnd each round trip until it reaches ssthresh; congestion avoidance then grows cwnd by roughly one segment per round trip. A timeout means serious loss, so ssthresh becomes half of cwnd and cwnd resets to 1. Modern TCP also reacts to three duplicate ACKs with fast retransmit and fast recovery.

\`\`\`widget
{"kind":"tcp","mode":"reno"}
\`\`\`

**Try it.** Pause at round 11 before the timeout, predict ssthresh and cwnd at round 12, then move the slider to check. Switch to “Slow start to 32” and find where the curve changes from doubling to linear growth.`,
      },
      {
        title: "Building address outside, desk number inside",
        body: `Follow one packet in plain words through the mail room. IP carries the envelope to the correct building using IP addresses. Inside that building, transport reads desk labels: a destination port (desk number) delivered by a full return label of source IP, source port, destination IP and destination port together called the 4-tuple. UDP postcards are handed to whichever desk the destination port names. TCP registered pages go to the one connection whose 4-tuple matches on both ends, because many simultaneous conversations can share one famous desk, such as a web server port, differing only in who wrote to it. Receipts travel back by reversing the same 4-tuple. If no desk matches, the building rejects the delivery; that plain rule explains most refused-connection questions before any header detail is needed.`,
      },
      {
        title: "Ports, multiplexing and demultiplexing by 4-tuple",
        body: `Sender transport collects data from sockets, attaches ports and passes segments to IP. Receiver transport demultiplexes UDP by destination port and TCP by the full 4-tuple, so simultaneous connections to one server port stay distinct. Example: two browsers reach the same server port using different source ports, and replies return to the correct process. Destination port alone looks shared, but differing source addresses and ports make each connection endpoint unique. The 4-tuple rule explains a fact that surprises students: a server can hold thousands of simultaneous connections all destined to port 443, because uniqueness lives in the whole tuple, not the server port alone. It also explains connection reuse discipline: after teardown, the closing side lingers in TIME_WAIT so delayed duplicate pages from the same tuple cannot be mistaken for a fresh conversation reusing the same labels. Demultiplexing breaks, in exam terms, when a question supplies only destination port and asks for a unique TCP endpoint; the missing source half of the tuple makes the delivery ambiguous, whereas UDP, which keys only on destination port, would be determined. When ports appear, always ask which tuple or which single port the protocol actually matches on.`,
      },
      {
        title: "Sockets in depth: listening sockets accept, connected sockets talk",
        body: `A socket is the endpoint object a program reads from and writes to, identified on one host by its address and port. A TCP server builds its side in a fixed order. Step one: socket creates the endpoint. Step two: bind attaches a local IP address and port to it, either one specific interface address or all interfaces, reserving the familiar server port such as 443. Step three: listen converts the bound socket into a passive listener holding a queue of pending connections, the backlog, without yet talking to anyone. Step four: accept blocks until a client connects, then returns a brand-new socket for that single connection, stamped with the full 4-tuple of client IP, client port, server IP and server port, while the listening socket stays alive purely to accept the next client. Only the accepted socket can send and receive application bytes. A TCP client runs a shorter order: socket, then connect naming the server IP and port. If the client never called bind explicitly, connect binds implicitly and the operating system assigns a temporary ephemeral port chosen to avoid collisions with existing connections on that host. Connect also drives the TCP handshake, unlike a UDP connect, which merely fixes the peer address and filters incoming datagrams without any handshake or accept step. Closing the listening socket stops new accepts but does not close already accepted conversations, and writing to a listening socket directly is a category error the call order exists to prevent.`,
      },
      {
        title: "UDP: datagrams, preserved boundaries, checksum without reliability",
        body: `UDP adds ports, length and a checksum over header, data and IP pseudo-header, with no handshake, retransmission, ordering or congestion control. Boundaries survive: one receive returns one datagram, unlike stream reads returning arbitrary byte counts. Example: a DNS query is one datagram and the application decides any retry. Checksum detects many corruptions and misdelivery cues, yet without retransmission that is still not reliable delivery. Detection and recovery are different services. UDP has no sequence numbers, receipts or resend machinery, so loss, duplication and reordering all reach the application unchanged, and any retry policy, timeout or ordering buffer must be built above UDP by the program itself. That absence is the point: DNS queries, streaming media and game state updates trade guaranteed arrival for low delay and simplicity, because a late retransmitted answer is often worse than a fresh one. The checksum still earns its place by discarding corrupted datagrams and, through the pseudo-header copied from IP addresses, catching many misdeliveries to the wrong host. Boundaries survive precisely because each UDP send becomes one datagram and each receive returns at most one datagram whole, never a merged stream of bytes requiring the application to find message edges itself.`,
      },
      {
        title: "TCP byte stream, sequence numbers and cumulative ACK",
        body: `TCP moves bytes in sequence, not application messages: writes may split or coalesce, so application protocols must frame their own records. Example: a segment at sequence 1000 carrying 500 bytes makes next expected 1500, and ACK 1500 confirms bytes through 1499. SYN consumes one position, so a SYN segment at 1000 carrying 500 data bytes ends at next expected 1501. ACK names the next byte wanted, never the last byte received. Cumulative acknowledgement creates a characteristic stall worth recognising on sight. Because ACK names only the next expected byte, one lost segment blocks the receipt number even while later segments arrive safely and sit buffered; the sender sees repeated ACKs for the same next byte, called duplicate ACKs, and infers a gap somewhere ahead. Receiver buffering therefore grows at the head of the line while useful delivery to the application waits behind the missing bytes, which is head-of-line blocking. Retransmission then resends from the first missing byte, and in classic models the arrival pattern of duplicate ACKs is itself the signal that triggers fast recovery without waiting for a timer. Sequence arithmetic stays mechanical: add payload lengths and one each for SYN and FIN to the starting number, and the result is always the next expected value an ACK would carry.`,
      },
      {
        title: "Handshake, teardown, half-close and loss signals",
        body: `Handshake runs SYN with sequence x, SYN+ACK with sequence y acknowledging x+1, then ACK acknowledging y+1, synchronising both directions. Teardown commonly spends four segments because each direction sends its own FIN and ACK, allowing half-close. Example: one side stops sending while the peer continues, and full close waits for the second FIN acknowledgement. RTT-estimated timeouts and duplicate ACKs are signals, but the loss-response model named in the question decides the exact cwnd reaction. Three-way handshake exists because both directions need synchronised starting numbers and proof that the other end is alive and not an old delayed SYN: client proposes x, server answers with its own y plus acknowledgement of x, client acknowledges y, and only then is each side certain the other received. Teardown needs separate FINs because half-close is legal: one side may finish sending while still receiving, so four segments close the two directions independently. Timers are estimates, not constants: retransmission timeout is set from smoothed RTT plus a safety margin scaled by RTT variation, so a sudden delay spike can trigger a spurious timeout and resend of data that was merely slow. That is why the same lost flight produces different congestion reactions under timeout versus triple duplicate ACK: the signals carry different information about how bad the loss was.`,
      },
      {
        title: "Retransmission timeout from SRTT and variation, with Karn's rule",
        body: `TCP cannot wait forever for an acknowledgement, so it estimates a retransmission timeout from measured round trips using two smoothed quantities. SRTT is the smoothed round-trip time, updated per valid sample by moving one eighth of the way from the old SRTT toward the new measured RTT. RTTVAR tracks how much measurements wander around SRTT, updated by moving one quarter of the way toward the absolute error of the newest sample. The timeout margin deliberately scales with that variation: RTO equals SRTT plus 4 times RTTVAR, so a jittery path earns a longer fuse than a steady path with the same average. Constants 1/8 and 1/4 are the classic Jacobson/Karels choices named in study questions. Two defences surround the estimator. On timeout, TCP retransmits and doubles the RTO, exponential back-off, because silence suggests the current estimate was too brave for present conditions. And under Karn's rule, an acknowledgement arriving for a retransmitted segment must not update SRTT or RTTVAR: nobody can tell whether it answers the original transmission, which may merely have been slow, or the retransmission, which really was fast, so the sample is ambiguous and is ignored for estimation until a clean sample from a first transmission arrives. When a question simplifies the estimator with its own stated constants or a plain average, those stated rules govern; the invariant being rehearsed is timeout equals average plus a variation margin, with ambiguous samples excluded.`,
      },
      {
        title: "Flow control protects the receiver; congestion control the network",
        body: `Flow control asks whether receiver buffer space remains, advertised as rwnd. Congestion control asks whether the network can carry more, enforced as sender-side cwnd. Flight size is bounded by both. Example: rwnd 65536 bytes, cwnd 32768 bytes and RTT 40 ms limit throughput to about 6.55 Mbps. A vast receiver buffer cannot help when cwnd is tiny, and a large cwnd does not license overrunning a small receiver. The two windows guard different resources. Window stalls are the central failure mode of flow control, and they look different from congestion. If the receiving application reads slowly, its buffer fills, rwnd shrinks toward zero, and the sender must stop even though the network is empty and healthy: permission from the receiver, not capacity, is exhausted. If rwnd is advertised large but cwnd (congestion window, permission from the network) has been cut after loss, the sender stalls for the opposite reason while the receiver buffer sits mostly empty. Throughput equals the smaller permission divided by RTT only while the sender continuously has data and ACKs keep returning; an application that writes in bursts lowers real throughput below that bound without any packet being lost. Naming which window is smaller, and whose buffer or path it protects, is the fastest diagnostic in the whole lesson.`,
      },
      {
        title: "Probing fast, then growing gently: slow start and AIMD in plain words",
        body: `In the classic model slow start roughly doubles cwnd per RTT until ssthresh, then avoidance adds about one MSS per RTT. Loss decreases multiplicatively: timeout commonly halves ssthresh and restarts cwnd at 1 MSS, while triple duplicate ACK halves flight size into avoidance. Example: avoidance flight grows 16, 17, 18, 19 MSS, then a halving signal takes it near 9. Modern variants differ, so CUBIC or BBR behaviour must not be imported into classic AIMD questions. AIMD means additive increase, multiplicative decrease: grow by about one MSS per RTT while things succeed, and cut the flight roughly in half when loss is signalled. That asymmetry is deliberate and it is why competing flows converge toward fairness: the largest flow loses the most bytes in absolute terms when its window halves, while a small flow loses little, so repeated cycles pull unequal windows toward equality. Timeout draws the harsher response because a timeout suggests congestion severe enough that even the receipt stream stopped, possibly several losses deep, whereas three duplicate ACKs prove the path is still delivering other segments and only one flight is missing. Slow start is misnamed in one respect: it is exponential probing per RTT, doubling only while ACKs return for the whole flight, and it stops doubling at ssthresh precisely because exponential growth near capacity would overshoot into collapse.`,
      },
      {
        title: "DNS resolution chain and HTTP caching: delegation, TTLs and validators",
        body: `A host's stub resolver, the small library inside its operating system, normally delegates the whole iterative walk to a configured recursive resolver and asks it to do the asking. The recursive resolver first proves its own cache: a fresh cached answer is returned at once. On a miss it iterates down the delegation chain, asking a root server, receiving not the answer but a referral to the top-level-domain servers for the suffix, asking those, receiving a referral to the domain's authoritative servers, and asking them for the actual record. It caches every answer for exactly the TTL, time to live, the authoritative server attached to that record, counting down as it serves copies, and after expiry it must walk the chain again. Record types steer what is asked and used: A gives an IPv4 address, AAAA an IPv6 address, CNAME an alias pointing at a canonical name whose target must then be resolved as well, MX lists mail exchangers for a domain in preference order, NS names the servers delegated a zone, and TXT carries arbitrary text such as verification strings. HTTP caching repeats the same freshness idea one layer up. A response marked fresh by Cache-Control max-age or an Expires time is reused from cache with no request at all. Once stale, the cache revalidates with a conditional request naming its validator, an ETag value in If-None-Match or a modification date in If-Modified-Since. If the origin's copy is unchanged it answers 304 Not Modified with headers only, and the cache legally reuses its stored body while refreshing freshness; if the copy changed it answers 200 with the new body. The validator, TTL and 304 combination is the entire mechanism: ask cheaply, reuse the body when told nothing changed.`,
      },
      {
        title: "Email protocols: SMTP routes the envelope, mailbox protocols deliver the message",
        body: `Email splits into sending, routing and reading, and the envelope is the routing truth. A mail user agent submits outgoing mail to an SMTP server, classically on port 25 between servers and on the authenticated submission port 587 from users, with TLS protecting the conversation in modern practice. The sending server looks up DNS MX records for the recipient's domain, learns the mail exchangers in preference order, and connects to the most preferred reachable one. The SMTP dialogue then speaks in envelopes and numeric replies: HELO or EHLO greeting, MAIL FROM naming the reverse-path sender used for bounces and errors, one RCPT TO per recipient, then DATA, after which the message headers and body flow, terminated by a line containing only a dot. The envelope recipients decide delivery. They need not match the displayed To and Cc headers inside DATA, and the hidden Bcc recipients appear in RCPT TO but never in the headers, which is why Bcc works. After acceptance the receiving server files the message in the recipient's mailbox, and reading happens by a separate protocol. POP3 is the download model: one client fetches messages to itself, commonly deleting the server copies afterwards, so mail lives on one device. IMAP is the synchronisation model: the server mailbox stays the master copy with folders and seen flags, and several devices see the same state. MIME, Multipurpose Internet Mail Extensions, stretches the originally text-only message format to carry binary attachments, international character sets and multipart bodies, using boundary markers and content-transfer encodings such as base64, while the SMTP envelope underneath stays plain ASCII commands.`,
      },
      {
        title: "HTTP evolution: from ordered responses to independent streams",
        body: `HTTP/1.1 keeps one request-answer conversation per TCP connection in strict order: responses must be sent in the order requests arrived, so one slow response on a connection blocks every later response behind it on that same connection, the application-layer head-of-line blocking. Pipelining tried to ask for several resources before answers returned, but responses still marched out in request order, and browsers instead opened several parallel connections per host to hide the stall. HTTP/2 keeps a single TCP connection but multiplexes many streams inside it: frames from independent streams interleave on the wire, each stream can finish whenever its frames are done, and header compression shrinks the chatter. A fast stream can therefore be delivered while a slow stream is still generating, removing the HTTP-layer queue. What HTTP/2 cannot remove is TCP itself: TCP presents one ordered reliable byte stream, so a single lost segment pauses delivery of every stream's bytes behind the gap until retransmission fills it, transport-layer head-of-line blocking in new dress. HTTP/3 moves the streams into QUIC over UDP, where each QUIC stream has its own ordering and retransmission space: packet loss stalls only the stream whose data was lost, and the other streams keep delivering. QUIC also folds the entry handshake into its TLS 1.3 exchange. The progression is three distinct stalls in sequence: response-order blocking in 1.1, byte-order blocking between streams in HTTP/2 over TCP, and per-stream isolation in HTTP/3.`,
      },
      {
        title: "Sockets, DNS records and HTTP semantics",
        body: `A TCP server typically calls socket, bind, listen and accept before send and receive; a client calls socket and connect. DNS maps A to IPv4, AAAA to IPv6, plus CNAME, MX, NS and TXT records cached for their TTL. HTTP requests carry method, target, version, headers and optional body; responses carry status and headers. Example: a missing resource yields 404, a 4xx client-error response. DNS is not always UDP, HTTP alone is stateless, and HTTP/3 uses QUIC over UDP. DNS caching is a freshness-versus-load tradeoff governed entirely by TTL: a long TTL serves stale addresses after a server moves but shields the authoritative server from repeat queries, while a short TTL tracks changes quickly at the cost of more lookups, and stub resolvers honour the TTL rather than inventing their own lifetime. HTTP status classes compress the retry decision: 3xx invites following a new location, 4xx says fix the request before retrying it, and 5xx says the server failed and a later retry may succeed, so identical resend behaviour for all errors is wrong. Stateless means each HTTP request arrives with no server memory of earlier requests from the same client; cookies carry a presented ticket and tokens carry signed or referenced identity so that continuity is rebuilt per request instead of per connection. Socket call order mirrors the mail room: servers create, bind to a desk, listen for knocks and accept new conversations, while clients create and connect before any bytes move.`,
      },
      {
        title: "Closing concept: symmetric speed, public-key exchange and keyed hashes",
        body: `This closing concept introduces, inside the transport-and-application chapter, the cryptographic primitives that application security such as TLS is built from. Three services must not be confused. Confidentiality hides contents, integrity detects change, and authenticity establishes who produced a message. Symmetric encryption uses one shared secret key for both directions: AES is the standard example, fast enough to encrypt bulk data, and its authenticated modes such as AES-GCM add integrity to confidentiality in one operation. The weakness is distribution, because both parties must already share the secret. Asymmetric public-key cryptography uses a key pair: anything encrypted with the public key opens only with the private key, and anything signed with the private key verifies only with the public key. RSA rests on factoring and ECC on elliptic-curve mathematics; both are far slower than AES and RSA additionally limits message size, so real systems are hybrid: public-key mathematics establishes or wraps a fresh random AES session key, and AES then carries the bulk data. The TLS handshake below is exactly this pattern. A cryptographic hash is a one-way fingerprint of fixed output length: tiny input changes avalanche the digest, and the digest is cheap to recompute, which is precisely why an unkeyed hash alone gives integrity against accidents but no authenticity against an attacker, who can simply recompute the fingerprint after changing the message. HMAC fixes that for shared secrets by keying the hash: both parties holding the secret recompute the same tag over the message, forgery requires the key, and it authenticates among key holders without encrypting anything. A message authentication code proves origin to fellow key holders only, whereas a digital signature, made with a private key and checked with the corresponding public key, convinces anyone holding the public key and supports non-repudiation so long as the private key stayed private.`,
      },
      {
        title: "Closing concept: signatures, and certificates that chain trust to a root",
        body: `Signing and verifying are mirror operations over a hash. The signer hashes the document, applies the private-key operation to that digest (with the padding real schemes such as RSA-PSS require, a step toy examples omit), and sends document plus signature. The verifier recomputes the hash of the received document, applies the public-key operation to the signature, and accepts only if the two digests match. A changed document produces a different hash, the comparison fails, and the signature also proves the holder of the private key produced it, unlike a shared-secret MAC. Signatures alone leave one question open: whose public key is this, really? A certificate answers by binding a subject name to a public key under a certification authority's signature. Real trust is a chain: the server presents its leaf certificate plus intermediate certificates, each certificate is signed by the next authority up, and the chain terminates at a root certificate already trusted because the browser or operating system shipped it in a trust store, roots usually not being sent over the wire at all. Verification walks the whole chain: every signature checks with the issuing authority's public key, the terminal root matches a trusted store entry, validity dates cover today, the subject name matches the host the client intended to reach (the SNI name in TLS), and usage and revocation policy pass. One broken signature, one expired link or one untrusted root condemns the whole chain, which is why a correct hostname on an untrusted certificate still warns. The trust anchor is software and policy distributed with the client, not anything the server can assert about itself.`,
      },
      {
        title: "Closing concept: the TLS handshake turns certificates and ECDHE into AEAD keys",
        body: `TLS, Transport Layer Security, sits between TCP and the application protocol, OSI presentation in older textbooks and application security in modern practice, and its handshake converts certificate trust plus fresh secret agreement into encrypted records. In a classic ECDHE handshake the client opens with ClientHello: supported versions and cipher suites, a random nonce, the SNI server-name extension naming the host it wants, and supported groups. The server answers ServerHello choosing one suite and sending its own random nonce, then its certificate chain for the SNI host, then its ephemeral ECDHE public share, since ECDHE (elliptic-curve Diffie-Hellman ephemeral) generates a throwaway key pair per handshake. The client verifies the certificate chain to a trusted root, checks dates and that the certified name matches the SNI host, and only then trusts the server's share. Each side combines its ephemeral private share with the other's public share and arrives at the same shared secret, which is never transmitted: a wire observer sees both public shares and still cannot compute the secret. Both sides expand that secret plus the exchange transcript into distinct directional keys, the client sends a Finished message proving its key derivation over the whole handshake, the server verifies it and sends its own Finished, and application data then flows as AEAD records (AES-GCM or ChaCha20-Poly1305) supplying confidentiality and per-record integrity with replay protection inside the connection. TLS 1.3 compresses this into one round trip: the client already puts a key share in its first flight, so the server can complete the handshake and send application data in its first reply, and the client can send application data after one RTT, with optional riskier 0-RTT early data caveated against replay. Guarantees: content confidentiality and integrity on the wire, server authenticity through the verified certificate, and forward secrecy when ephemeral ECDHE secrets are discarded, so later theft of the server's long-term key does not decrypt recordings of past sessions. Non-guarantees: IP destinations, timing and traffic volumes stay visible to a network observer (and the SNI name is readable in classic handshakes unless encrypted-client-hello is deployed), availability against denial of service is not provided, a compromised endpoint loses everything after decryption, and the client itself is authenticated only in mutual TLS with a client certificate. TLS protects the road between verified endpoints; it says nothing about the safety of either building.`,
      },
    ],
    worked: [
      {
        title: "Sequence and ACK arithmetic through handshake, data and FIN",
        body: `Step 1: client SYN uses initial sequence 1000. Step 2: server replies SYN+ACK, sequence 5000, acknowledgement 1001. Step 3: client ACKs 5001. Data now starts at 1001 client-to-server and 5001 server-to-client. Step 4: client sends 500 bytes from 1001, occupying through 1500, so server ACK is 1501. Step 5: a later FIN consumes one position, moving the next sequence position to 1502. Every ACK is the next expected byte; handshake control consumes space exactly like FIN does.`,
      },
      {
        title: "Effective window, throughput, RTT and a bottleneck",
        body: `Given rwnd 65536 bytes, cwnd 32768 bytes, RTT 0.04 s. Step 1: effective window is min(65536, 32768) equals 32768 bytes. Step 2: throughput bound is 32768/0.04 equals 819200 bytes per second, about 6.55 Mbps. Step 3: raise cwnd to 65536 and the bound doubles to about 13.1 Mbps. Step 4: a 5 Mbps physical bottleneck would instead cap delivery at 5 Mbps regardless of windows. Windows bound outstanding bytes; links bound service rate, and the tighter bound wins.`,
      },
      {
        title: "Slow-start trace: cwnd in MSS units until ssthresh 16",
        body: `Model: initial cwnd 1 MSS, ssthresh 16, no loss, doubling per RTT below threshold. RTT 1 flight 1, cwnd becomes 2. RTT 2 flight 2, becomes 4. RTT 3 flight 4, becomes 8. RTT 4 flight 8, becomes 16, reaching ssthresh. RTT 5 flight 16 in avoidance, becomes 17. RTT 6 flight 17, becomes 18. Flight sequence is 1, 2, 4, 8, 16, 17, 18. Doubling stops because the phase changed at threshold, not because ACKs stopped arriving.`,
      },
      {
        title: "AIMD from cwnd 19: triple duplicate ACK versus timeout",
        body: `Stated classic model: avoidance adds 1 MSS per clean RTT, loss halves flight size. Clean growth reaches flight 19. Triple duplicate ACK: ssthresh becomes floor(19/2) equals 9, cwnd becomes 9 in avoidance, then flights run 9, 10, 11. Timeout at the same flight: ssthresh becomes 9 but cwnd restarts at 1 in slow start, giving 1, 2, 4, 8, 9, then additive 10. Identical pre-loss flight, different signal, different restart. Without the signal type, a unique trace does not exist.`,
      },
      {
        title: "cwnd after a timeout: restart from one, step by step",
        body: `Variant, classic stated model: flight is 20 MSS in congestion avoidance, ssthresh was 32, no ACKs return and the retransmission timer expires. Step 1: timeout sets ssthresh to half the flight, floor of 20 divided by 2 equals 10 MSS. Step 2: timeout also restarts cwnd at 1 MSS in slow start, because silence may mean deep congestion, unlike triple duplicate ACK which would keep cwnd near 10. Step 3: RTT 1 flies 1 MSS, slow start doubles to 2. Step 4: RTT 2 flies 2, doubles to 4. Step 5: RTT 3 flies 4, doubles to 8. Step 6: RTT 4 flies 8, doubling would give 16 but growth is capped at ssthresh 10, so cwnd becomes 10 and the phase switches to congestion avoidance. Step 7: RTT 5 flies 10, avoidance adds 1 to 11. Step 8: RTT 6 flies 11, becomes 12. Flight sequence after timeout is 1, 2, 4, 8, 10, 11, 12. Contrast at the loss point: triple duplicate ACK would have set ssthresh 10 and cwnd 10 immediately, flying 10, 11, 12 with no restart, which is exactly why the question must name the loss signal.`,
      },
      {
        title: "Two connections to one server port stay distinct by their 4-tuples",
        body: `Server side, once: socket creates the listener, bind attaches 203.0.113.10 port 443, listen queues pending clients, and accept waits. Step 1: browser 1 on host 192.168.1.10 opens a connection; its operating system, never told a port, assigns ephemeral port 54321, and connect targets 203.0.113.10:443. Step 2: the server's accept returns a new connected socket whose identity is the 4-tuple source 192.168.1.10, source port 54321, destination 203.0.113.10, destination port 443, while the listening socket keeps its own identity, destination-only 203.0.113.10:443 awaiting further accepts. Step 3: browser 2 on the same host opens a second connection to the same server port; the OS assigns a different ephemeral port, 54322, because 54321 is already bound to the first connection on that host. Step 4: accept returns a second connected socket differing only in source port, 54322. Step 5: replies are routed by reversing each tuple: server bytes leave from port 443 toward 192.168.1.10:54321 for browser 1's socket and toward 192.168.1.10:54322 for browser 2's socket, so the host demultiplexes them even though both conversations share the server's bank-teller window at port 443. Only the tuples differ, and that difference is the entire reason thousands of clients can share one server port.`,
      },
      {
        title: "SRTT and variance numbers, then Karn's rule on a retransmission",
        body: `Stated classic constants: SRTT moves 1/8 toward each new sample, RTTVAR moves 1/4 toward the sample error, RTO equals SRTT plus 4 times RTTVAR. Step 1: the first sample measures 100 ms. Initialisation sets SRTT to 100 and RTTVAR to half the sample, 50, so RTO equals 100 plus 4 times 50 equals 300 ms. Step 2: the next sample, from a first transmission, measures 120 ms. The error is the absolute gap between sample and SRTT, 20 ms. Step 3: RTTVAR updates to three quarters of 50 plus one quarter of 20, which is 37.5 plus 5 equals 42.5 ms. Step 4: SRTT updates to seven eighths of 100 plus one eighth of 120, which is 87.5 plus 15 equals 102.5 ms. Step 5: the new RTO equals 102.5 plus 4 times 42.5, which is 102.5 plus 170 equals 272.5 ms, so the timer tightened because the second sample was steadier than the first feared. Step 6, failure case: a segment times out at 272.5 ms; TCP retransmits it and doubles the backed-off timer to 545 ms for the next attempt. Step 7, the trap avoided: an acknowledgement arrives 80 ms after the retransmission. Karn's rule forbids feeding 80 ms into SRTT, because the acknowledgement might answer the original segment after a slow journey rather than the retransmission, and treating a lucky slow original as a fast path would shrink the timeout dangerously. Estimation waits for the next unambiguous first-transmission sample while the backed-off timer serves in the meantime.`,
      },
      {
        title: "Resolve www.example.com from stub to authoritative, TTL attached",
        body: `Addresses here are documentation-range illustrations: the recursive resolver is 192.0.2.53, the authoritative answer will be 192.0.2.20, and every cache starts empty. Step 1: the browser asks its stub resolver for the A record of www.example.com. The stub sends a recursive-desired query to 192.0.2.53, asking it to do the walking. Step 2: the recursive resolver checks its cache on behalf of the client: no fresh entry for www.example.com, so it will iterate itself. It asks a root server for www.example.com and receives a referral, not an IP: ask the servers for the .com top-level domain, with their names and addresses and a TTL on the referral. Step 3: the resolver asks a .com server and receives the next referral: ask the authoritative servers for example.com, again with names, addresses and TTLs. Step 4: the resolver asks the example.com authoritative server, which owns the zone and answers with the A record 192.0.2.20 and TTL 300 seconds, and possibly an AAAA record alongside. Step 5: the resolver caches the answer (and the referrals) for their TTLs, returns 192.0.2.20 to the stub with 300 seconds of life, and the stub and browser cache it too. Step 6: any repeat query inside 300 seconds is answered from cache at the resolver or the stub with no root, TLD or authoritative traffic at all, the remaining TTL counting down each time. Step 7: after 300 seconds the cached copy is stale and the next query repeats the walk from step 2, which is the whole freshness-versus-load bargain of TTL.`,
      },
      {
        title: "A conditional request earns a 304 and reuses the cached body",
        body: `Timeline for one page, with a strong ETag validator naming the exact stored version. Time 0: the browser requests /index.html unconditionally and receives 200, a body, the header ETag with value v1 in quotes, and Cache-Control max-age 60. Time 30 seconds: the browser requests the page again, finds its cached copy still fresh inside 60 seconds, and reuses the body without contacting the server at all. Time 90 seconds: the copy is stale, so the browser sends a conditional GET carrying If-None-Match with the stored value v1. The server compares validators: its current version is still v1, so it answers 304 Not Modified, headers only and crucially no body, carrying a fresh max-age. The browser refreshes its stored copy's freshness clock and displays the body it already had, having paid one small request instead of re-downloading the page. Later, the page content changes to version v2 on the server. The next conditional request still offers v1, the server finds a mismatch, and it answers 200 with the new body and an ETag of v2, which replaces the cache entry. Two rules carry the exam marks: a 304 is only legal as the answer to a conditional request reusing a stored body, and the body in the cache must be the very bytes the offered validator described, since a validator that no longer matches the stored body certifies nothing.`,
      },
      {
        title: "SMTP envelope separates routing recipients from displayed headers",
        body: `Alice at example.org sends mail to Bob at example.net, whose domain publishes MX records preferring mx1.example.net at preference 10 over mx2.example.net at preference 20 (documentation names for the trace). Step 1: Alice's mail program submits to her outbound server, which resolves MX for example.net and learns to try mx1 first. Step 2: the server connects to mx1 on port 25 and receives the 220 ready greeting; it answers EHLO and is welcomed with 250. Step 3: it issues MAIL FROM with Alice's address as the envelope reverse-path, answered 250, the address bounces will return to. Step 4: it issues RCPT TO with Bob's address; mx1 accepts the envelope recipient with 250. If a second envelope recipient were hidden, a Bcc, there would be a second RCPT TO line even though that person appears in no header. Step 5: DATA draws a 354 invitation; the server sends the displayed headers (From, To, Subject) and body, then a lone dot line. Step 6: mx1 stores the message in Bob's mailbox and replies 250 queued, after which the sending server reports success to Alice and the greeting QUIT closes the session. Step 7: had mx1 refused the connection, the sending server would have fallen through to mx2 at the next MX preference rather than failing the message outright. Step 8: Bob later reads the stored mail by POP3 download to one device or by IMAP synchronisation across devices. Routing followed the envelope names in MAIL FROM and RCPT TO the whole way; the headers inside DATA were cargo, not directions.`,
      },
      {
        title: "One slow resource through HTTP/1.1, HTTP/2 and HTTP/3 stall rules",
        body: `A page requests three resources on one host: R1 needs 5 seconds of server generation before its first byte exists, while R2 and R3 are ready immediately; assume one connection throughout to expose the mechanisms (browsers historically hid the first stall with parallel connections). Step 1, HTTP/1.1: requests leave in order and responses must return in that same order on the connection, so R2's ready bytes wait in the server behind R1's unwritten response, and the user sees nothing useful at 0.1 seconds; the first usable bytes arrive only when R1 finally streams after about 5 seconds. Step 2, HTTP/2: all three requests multiplex onto one TCP connection as interleaved stream frames, so R2 and R3 frames flow at about 0.1 seconds while R1's stream is still empty, and the page renders progressively. Step 3, the HTTP/2 catch: a single TCP segment carrying R1 bytes is lost in transit. TCP owes the receiver every byte in sequence, so all stream data sitting behind that hole, including frames already generated for R2 and R3, stays buffered undelivered until the retransmission lands, stalling every stream together for about a loss-recovery round trip. Step 4, HTTP/3 over QUIC: streams keep separate ordering, so the lost packet stalls only R1's stream while R2 and R3 continue delivering at 0.1 seconds regardless, and R1 alone waits for its own retransmission. Same server, same slow resource, three different blast radii: one connection, one byte stream, one stream.`,
      },
      {
        title: "Toy RSA signature verifies, then a certificate chain reaches its root",
        body: `Part A, signature arithmetic on deliberately tiny teaching numbers that are not secure sizes. Step 1: choose primes 5 and 11, so the modulus n is 55 and the totient is 40; public exponent e is 3 with private exponent d 27, since 81 is 1 modulo 40. Step 2: let the hash of the document be represented by the value h 9, below the modulus. Step 3, signing: raise with the private exponent, 9 to the 27 modulo 55 equals 4, and that 4 is the signature sent beside the document. Step 4, verification: anyone with the public pair raises the signature with e 3, giving 4 cubed equals 64, and 64 modulo 55 is 9, exactly the recomputed hash, so the document is accepted as signed by the private-key holder and unchanged. Step 5, tamper case: change one document byte, the recomputed hash is no longer 9, the public operation still produces 9, and the comparison fails. Real RSA signing hashes then applies a standard encoding such as PSS padding before the private exponent; the toy skips padding so the arithmetic stays visible. Part B, certificate chain for a web server. Step 6: the client receives a leaf certificate naming the server host, its public key, signed by an intermediate authority, plus the intermediate certificate signed by a root authority. Step 7: the client verifies the leaf signature using the intermediate's public key, then the intermediate's signature using the root's public key. Step 8: it finds that root in its preinstalled trust store, checks both certificates are inside their validity dates, and checks the leaf name matches the intended host. Step 9: only with every link passing does the client trust the leaf public key; if the intermediate signature failed, or the leaf had expired, the whole chain is rejected however perfect the hostname looks.`,
      },
      {
        title: "ECDHE handshake trace: agree session keys that never cross the wire",
        body: `A client connects to www.example.com over TCP, then runs TLS with an ECDHE suite; random values are labelled only, never numerals. Step 1: ClientHello carries the client's random nonce, the offered cipher suites and groups, and the SNI extension naming www.example.com, so a shared server can present the right certificate. Step 2: ServerHello picks one suite and sends the server's random nonce; the server then sends its certificate chain for www.example.com and its ephemeral ECDHE public share, then ServerHelloDone. Step 3: the client verifies the chain to a trusted root and checks the leaf name against the SNI host and the dates before trusting anything from this server. Step 4: the client generates its own ephemeral ECDHE key pair, sends its public share in ClientKeyExchange, and computes the shared secret by combining its ephemeral private share with the server's public share. Step 5: the server, with its own ephemeral private share and the client's public share, computes the identical secret by the elliptic-curve agreement; neither secret value, nor any session key, ever traverses the wire, yet an observer watching both public shares cannot derive it. Step 6: both sides expand the shared secret plus the handshake transcript into separate client and server keys; the client sends ChangeCipherSpec and a Finished message containing proof over the transcript under its key, the server verifies that proof and answers with its own Finished. Step 7: HTTP bytes now travel as AEAD records under the derived keys, gaining confidentiality plus integrity per record. Step 8, the compression: in TLS 1.3 the client's key share rides inside ClientHello itself, so the server's first reply can already contain its Finished and encrypted application data, letting the client send application data after one round trip rather than the classic two.`,
      },
    ],
    exam: [
      {
        question:
          "SYN plus 500 data bytes starts at sequence 1000. Next expected number? (A) 1500 (B) 1501 (C) 501 (D) 1000",
        answer:
          "Correct: (B). SYN takes 1000, data takes 1001–1500, next expected is 1501. (A) forgets SYN consumption. (C) adds length to the wrong base. (D) is the already-passed starting position.",
      },
      {
        question:
          "Rwnd 65536 bytes, cwnd 32768 bytes, RTT 40 ms. Simplified throughput bound? (A) 13.1 Mbps via rwnd (B) 6.55 Mbps via cwnd (C) 26.2 Mbps via sum (D) Unlimited if reliable",
        answer:
          "Correct: (B): min window 32768 bytes over 0.04 s is about 6.55 Mbps. (A) uses the non-binding larger window. (C) wrongly adds simultaneous caps. (D) fails because retransmission reliability does not abolish window and RTT limits.",
      },
      {
        question:
          "Classic model, cwnd 1 MSS, no loss. Flight sizes in RTTs 1–4 are: (A) 1, 2, 3, 4 (B) 1, 2, 4, 8 (C) 2, 4, 6, 8 (D) 8, 4, 2, 1",
        answer:
          "Correct: (B). Slow start doubles per RTT below threshold. (A) is additive avoidance growth. (C) matches neither phase. (D) reverses direction and implies a loss response despite no loss being given.",
      },
      {
        question:
          "Which statement is correct? (A) DNS always uses UDP (B) 404 is server-error class (C) TTL bounds DNS cache lifetime (D) HTTP/3 runs over TCP",
        answer:
          "Correct: (C). (A) fails because TCP also carries DNS for large responses and zone transfers. (B) fails because 404 is 4xx client error, not 5xx server error. (D) fails because HTTP/3 uses QUIC over UDP.",
      },
      {
        question:
          "Classic model, cwnd 20 MSS in avoidance, then a timeout. New ssthresh and cwnd? (A) 10 and 10 (B) 10 and 1 (C) 20 and 1 (D) 10 and 20",
        answer:
          "Correct: (B). Timeout halves the flight for ssthresh (floor of 20 divided by 2 equals 10) but restarts cwnd at 1 MSS in slow start. (A) is the triple duplicate ACK reaction, which halves into avoidance instead of restarting. (C) leaves ssthresh unchanged, forgetting the halving rule. (D) keeps the old cwnd, which no loss signal permits in the classic model.",
      },
      {
        question:
          "A TCP server has called socket, bind and listen, then accept returns. Which socket carries the coming HTTP bytes? (A) The listening socket bound to port 443 (B) The new socket returned by accept, identified by the client's full 4-tuple (C) The socket created before bind (D) A fresh socket the client creates with connect on the server host",
        answer:
          "Correct: (B). Accept creates a connected socket per client carrying that client's ephemeral port in its 4-tuple, and only accepted sockets send and receive application data. (A) is the passive listener that only queues and accepts further clients. (C) names the same listening endpoint before accept, still not a conversation socket. (D) reverses roles: connect is the client's call, and its ephemeral port is what distinguishes this accepted socket from the next client's.",
      },
      {
        question:
          "A browser cache holding ETag v1 sends If-None-Match v1 and receives 304. What does the browser display? (A) Nothing; 304 means the request failed (B) The stored body, under refreshed freshness, with no new body sent (C) A freshly downloaded full body (D) The previous page from a different URL",
        answer:
          "Correct: (B). A 304 confirms the stored copy is still current, so the browser reuses the body its validator described and refreshes its freshness lifetime from the response headers. (A) mistakes a successful revalidation for an error. (C) describes a 200 answer, which the unchanged validator specifically avoided. (D) has no basis: revalidation is keyed to this URL's stored response.",
      },
      {
        question:
          "A segment is retransmitted after timeout and its acknowledgement arrives quickly. Karn's rule says the RTT estimator should: (A) Adopt the quick sample at once (B) Ignore this sample for SRTT and variance, keeping the backed-off timeout until an unambiguous sample arrives (C) Halve SRTT (D) Treat the acknowledgement as a duplicate and close",
        answer:
          "Correct: (B). The acknowledgement may answer the slow original or the fast retransmission, and an ambiguous sample used naively can shrink the timeout dangerously, so estimation waits for a clean first-transmission sample. (A) is exactly the error the rule prevents. (C) invents an adjustment no estimator performs on retransmissions. (D) confuses an ambiguous acknowledgement with a connection-closing event.",
      },
      {
        question:
          "After a verified ECDHE handshake, which statement is correct? (A) TLS hides the server IP address and all traffic timing from observers (B) TLS gives wire confidentiality and integrity plus certificate-based server authentication, with forward secrecy from discarded ephemeral ECDHE secrets (C) TLS proves the client's identity without a client certificate (D) TLS encryption makes a compromised server's stored plaintext safe",
        answer:
          "Correct: (B). Those are the handshake's actual guarantees: AEAD records protect content, the verified chain authenticates the server, and ephemeral agreement protects recorded sessions against later long-term-key theft. (A) overclaims: endpoints, timing and volumes remain observable metadata. (C) holds only in mutual TLS when a client certificate is presented and verified. (D) fails because TLS protects data in transit, never data at a compromised endpoint after decryption.",
      },
      {
        question:
          "On one HTTP/3 connection, a lost packet delays stream 1's bytes. Streams 2 and 3, already generated, are: (A) Blocked behind stream 1 exactly as in HTTP/1.1 (B) Blocked behind the TCP byte-order gap as in HTTP/2 (C) Delivered independently, since QUIC retransmits per stream (D) Forced onto new TCP connections",
        answer:
          "Correct: (C). QUIC streams order and retransmit independently over UDP, so loss in stream 1 stalls only stream 1 while streams 2 and 3 keep delivering. (A) describes HTTP/1.1 response ordering on one connection. (B) describes HTTP/2's remaining flaw, one ordered TCP byte stream shared by every stream. (D) contradicts HTTP/3's design, which multiplexes inside a single QUIC connection.",
      },
    ],
    cheat: [
      "ACK y: bytes below y received, y next expected.",
      "Sequence counts bytes; SYN and FIN consume one each.",
      "Effective window = min(rwnd, cwnd); rate ≤ window/RTT.",
      "rwnd guards receiver; cwnd guards network.",
      "Slow start doubles/RTT; avoidance +1 MSS/RTT.",
      "Timeout restarts ~1 MSS; triple ACK halves, classic model.",
      "Server: socket, bind, listen, accept; client: connect.",
      "TTL bounds DNS caching; HTTP stateless; 4xx vs 5xx.",
      "RTO ignores retransmit samples; SNI, cert and ECDHE build TLS AEAD keys; ETag earns 304.",
      "DNS chain on a cache miss: stub asks recursive resolver, which asks root, then TLD, then authoritative, caching each answer for its TTL.",
      "304 Not Modified means the stored ETag still matches: reuse the cached body with no new body sent; a mismatch earns a 200 with new bytes.",
      "RTO = SRTT + 4 times RTTVAR; on timeout retransmit and double the RTO, the exponential backoff.",
      "Forward secrecy discards ephemeral ECDHE secrets after use; HMAC, unlike a plain hash, needs the shared secret to forge a valid tag.",
    ],
    recap: `Ports and 4-tuples demultiplex processes after IP reaches the host. UDP preserves datagrams with checksum detection but leaves recovery to applications, while TCP builds an ordered reliable byte stream from byte-counting sequence numbers, next-expected cumulative ACKs, handshake and teardown control, and retransmission. Flight size is jointly capped by receiver window and congestion window, with slow start probing exponentially and AIMD withdrawing multiplicatively under the stated loss model. DNS TTLs, record types, HTTP status classes and stateless semantics complete the application protocols above those endpoints. The mail-room summary is: tuple finds the desk, sequence numbers find the next page, the smaller of receiver and congestion permission caps the flight, and the loss signal decides how painful the restart is. The added depth closes the stack honestly: sockets demultiplex by 4-tuple through ephemeral ports, DNS delegates down a chain bounded by TTLs while ETag revalidation reuses cached bodies, retransmission timing refuses ambiguous samples, and closing crypto concepts build from AES and signatures through certificate chains into the TLS handshake.`,
    code: {
      title: "Classic cwnd trace simulator",
      language: "python",
      code: `def simulate(rtts, ssthresh, loss_at=None, loss_kind="triple"):
    cwnd = 1
    phase = "slow start"
    for rtt in range(1, rtts + 1):
        print("RTT", rtt, "phase", phase, "cwnd MSS", cwnd)
        if loss_at == rtt:
            if loss_kind == "timeout":
                ssthresh = max(2, cwnd // 2)
                cwnd = 1
                phase = "slow start"
            else:
                ssthresh = max(2, cwnd // 2)
                cwnd = ssthresh
                phase = "congestion avoidance"
            print("  loss", loss_kind, "new ssthresh", ssthresh, "new cwnd", cwnd)
            continue
        if phase == "slow start":
            cwnd = cwnd * 2
            if cwnd >= ssthresh:
                cwnd = ssthresh
                phase = "congestion avoidance"
        else:
            cwnd = cwnd + 1
    return cwnd


print("no loss")
simulate(6, 16)
print("triple duplicate ack at RTT 5")
simulate(8, 32, loss_at=5, loss_kind="triple")`,
      explanation:
        "The phase variable is the invariant: growth law depends on slow start versus avoidance, and the loss signal decides whether cwnd restarts at 1 or halves into avoidance.",
    },
    diagram: {
      title: "TCP connection states in outline",
      caption:
        "Establishment synchronises sequence state in both directions; independent FINs and TIME_WAIT close each direction safely.",
      mermaid: `stateDiagram-v2
  [*] --> CLOSED
  CLOSED --> LISTEN
  CLOSED --> SYN_SENT
  LISTEN --> SYN_RECEIVED
  SYN_SENT --> ESTABLISHED
  SYN_RECEIVED --> ESTABLISHED
  ESTABLISHED --> FIN_WAIT
  ESTABLISHED --> CLOSE_WAIT
  FIN_WAIT --> TIME_WAIT
  TIME_WAIT --> CLOSED
  CLOSE_WAIT --> CLOSED`,
    },
  },
};
