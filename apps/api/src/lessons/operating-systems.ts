import type { TopicLesson } from "../topicLessons.js";

/**
 * Operating Systems — 6 authored topic lessons (08.1–08.6), rewritten from
 * the Notion CSE! tutorials. Subject-first prose, foundations, concepts,
 * worked traces, practice MCQs, cheat sheet, recap, code and diagram.
 */
export const operatingSystems: Record<string, TopicLesson> = {
  "gate-cs-operating-systems-operating-system-foundations-system-calls-processes-threads": {
    intro: `Picture many cooks sharing one stove area, each with a separate ticket, tools and progress note. A cook may be working, waiting for a free burner, or paused for an ingredient, and swapping cooks must not mix up their notes. An operating system is the resource manager that shares CPU time, memory, files and devices among programs behind controlled abstractions — processes, virtual memory, files and system calls. A program on disk is passive; the OS turns it into a running process with its own execution context, runs ordinary code in a restricted user mode, and admits privileged services only at a checked boundary. This chapter builds that model: what the OS manages and abstracts, how a system call crosses the mode boundary, what the process control block stores, how states change on events, how fork, exec and wait create and reap processes, how threads share one address space with private execution state, and how processes communicate. Scheduling, synchronisation, deadlock and paging are later chapters; here the goal is the state-and-ownership vocabulary they all depend on.`,
    foundations: `User mode is restricted execution for applications; kernel mode is privileged execution for OS code that touches hardware, page tables and interrupts. A system call is the controlled kernel interface (number plus arguments, then a trap or syscall instruction, validation, service, result, return); a library function is user-space code that may never cross that boundary — printf formats in user space, then may call the write system call. A program is passive executable code; a process is a live instance with PID, address space, registers, stack, heap and open files, recorded in the process control block (PCB): state, program counter, saved registers, priority, memory information, accounting, credentials, open resources. Five states: new, ready (runnable, awaiting CPU), running, waiting (blocked on an event, not runnable), terminated. Transitions: new→ready on admission, ready→running on dispatch, running→ready on pre-emption, running→waiting on a blocking request, waiting→ready only when the awaited event completes, running→terminated on exit. Two distinctions: blocked is not ready, and a mode switch (user⇄kernel, possibly the same process) is not a context switch (one execution context replaced by another). fork creates a child with a new PID and logically duplicated context, usually copy-on-write; exec replaces the current image without creating a process or normally changing the PID; wait collects a terminated child's status. Threads in one process share code, globals, heap, resources and address space; each owns program counter, registers, stack, state and thread-local storage.`,
    concepts: [
      {
        title: "The operating system turns one CPU into many running programs",
        body: `An operating system is a resource manager and a safety layer. It lets several programs share one CPU, memory, disk, and network without stepping on each other. Each running program is a process: its code, data, open files, and execution context, including the program counter, stack pointer, and registers.

The OS saves that context in a process control block (PCB) when it switches processes, then restores another PCB. A process moves through a small set of states: New, Ready, Running, Blocked, and Terminated. A system call is the controlled doorway from user mode into kernel mode, used for file I/O, process creation, and communication. Threads are lighter units inside one process that share memory but have their own stack and registers.

\`\`\`widget
{"kind":"process"}
\`\`\`

**Try it.** Admit a process, dispatch it, block it on I/O, complete the I/O, then exit. Try clicking preempt while the process is Blocked; the lab rejects the move because no arrow connects those states.`,
      },
      {
        title: "Start here, in plain words: a recipe is not the cook",
        body: `A program is a recipe card in a drawer. A process is one cook following that card, with a private chopping board, pans on the stove, a place in the queue, and a progress note saying which line comes next. The OS keeps each cook's notes together in a folder; that folder is the process control block, or PCB. A small trace, with the technical names added only after the picture: step 1, cook Maya takes the soup card, copies the starting line onto her ticket, and stands in the queue of cooks able to work but waiting for a free stove — the OS word is ready. Step 2, a stove frees and Maya is called to it — running. Step 3, the recipe needs an oven that is busy, so Maya steps away and cannot cook until a helper signals that the oven is free. She is not merely low in the queue; she cannot proceed at all — waiting, also called blocked. Step 4, the signal arrives, so Maya rejoins the able-to-work queue — ready again, but not yet at a stove, because whoever runs the stoves must still choose her. Step 5, she resumes at the exact line on her progress note and finishes — terminated. Every PCB field in the formal sections below is just one line of that progress note made precise: where she is, what she has saved, what she owns, and what event she is waiting for.`,
      },
      {
        title: "The kitchen manager and the guard door: user mode versus kernel mode",
        body: `The OS manages CPU time, memory and virtual address spaces, files, devices, protection and communication, hiding hardware behind abstractions: process, virtual memory, file, socket. Most processors enforce this with privilege modes. In user mode an application cannot execute privileged instructions — direct device I/O, page-table manipulation — so crashes normally kill only that process. In kernel mode OS code can do all of it, and a fault there can panic the machine. The CPU checks privilege on every sensitive instruction; protection is hardware-enforced, not cooperative. Example: two processes printing do not contend for printer hardware directly; each requests the OS service, which serialises the device. Low priority still means ready and runnable, while user mode means unprivileged — no priority value bypasses the boundary.`,
      },
      {
        title: "System-call path versus library function",
        body: `The crossing, simplified: the program prepares the call number and arguments; it executes a trap or syscall instruction; the CPU enters privileged mode at the kernel handler; the kernel validates arguments (copying user pointers, never trusting them) and performs the service; the result or error goes to the defined return location; the CPU returns to user mode. That is not a function call — privilege, stack and protection context all change. A library function is just callable code: printf formats into a buffer in user space and may then invoke write, so “every library call is a system call” is false, and purely in-memory library work never crosses. Example: on failure, the wrapper surfaces the error (for instance open on a missing path) only after the kernel crossing has been attempted. After a failed call the value in the return register signals failure; the library layer added formatting and error reporting, not a second crossing.`,
      },
      {
        title: "System calls classified: five jobs, three ways to pass arguments",
        body: `A system call is classified by the object it acts on, not by the shape of its C syntax. There are five standard classes. Process control creates, terminates, waits for and signals processes and threads, for example fork, exec, wait and kill. File management creates, opens, reads, writes, seeks, renames and deletes files and directories, for example open, read, write and unlink. Device management concerns attached devices and buffers, for example ioctl for device-specific control and a request to attach or detach a device. Information maintenance reads system or process state without doing the underlying work itself, for example asking for the time or a process identifier. Communications creates channels and sends or receives messages, for example socket and send or receive operations and pipe creation. The class follows purpose: read from a socket descriptor still moves bytes, but its purpose is communication, while read from a regular file is file management. Arguments then reach the kernel by one of three methods. Few scalar values, such as a numeric descriptor or flag, are placed in registers together with the call number. Variable data, such as a pathname, buffer or message, is normally described by a pointer held in a register while the actual block or table stays in user memory; the kernel must copy and validate it, never trust it. When there are more arguments than registers, the calling convention may push them onto the user stack and the kernel entry code pops or reads them. The exact division between registers and stack is an ABI convention, but the examinable methods are registers, a memory block named by a pointer, and the stack. A library wrapper is classified by the system call it eventually makes, if it makes one at all; formatting a string in user space is not yet information maintenance in the kernel.`,
      },
      {
        title: "Traps, faults, aborts and interrupts: classify the event before choosing the response",
        body: `Four exception names become unambiguous once three questions are asked: was the event caused by the currently executing instruction, was it intended, and can execution safely resume? An interrupt is asynchronous and external to the instruction stream: a timer expires, a disk finishes, or a device needs attention. It does not mean the interrupted instruction was wrong, and after service the context normally resumes. A trap is a deliberate synchronous transfer caused by executing an instruction: a system-call instruction requests a service, and a breakpoint instruction deliberately stops at a chosen point. A fault is a synchronous unexpected condition that may be recoverable: a demand page fault on a valid address can be repaired by loading the page and restarting the instruction, and an arithmetic fault may be delivered to a handler. An abort is the response when no safe resumption exists: the process is terminated, with a signal and possibly a core dump, rather than restarting. Terminology in questions can blur fault and abort, so classify by recoverability and resumption in the stem, not by the label alone. A divide-by-zero may be a fault whose default handler aborts the process; calling the whole event only an abort hides the recoverable exception underneath. A protection fault also stops the instruction, but no legitimate load can repair a write to a read-only page or access to an unmapped address, so the practical response is process termination.`,
      },
      {
        title: "Process, PCB and event-driven states",
        body: `Two processes running the same program differ in PID, address space, register state, open files and execution point — a process is the complete live context, not just its code. The PCB stores everything needed to resume it: state, program counter, saved registers, scheduling data, memory information, accounting, credentials and open resources. States move on events, one at a time: ready→running when dispatched; running→ready when pre-empted (slice expires); running→waiting when it blocks for disk or another event, freeing the CPU to another ready process; waiting→ready only when the awaited event completes — never directly to running, because the scheduler must still choose it; running→terminated on exit. Lab trace: a process reading from disk goes ready→running→waiting→ready→running→terminated while another process runs in the gap. A blocked process is not runnable at all, however high its priority; priority applies only inside the ready queue.`,
      },
      {
        title: "Context switch versus mode switch, and the cost",
        body: `A mode switch changes privilege level only: a system call enters kernel mode, the same process is served, and control returns to it in user mode — no process changed, so no context switch occurred. A context switch changes which context owns the CPU: save outgoing registers, program counter and status into its PCB, select the next runnable context, restore it, resume. The cost is pure overhead — during save/restore/selection the CPU does no useful user work for either process, and cache/TLB state may suffer, in architecture-dependent measure. Example: a lone process making a million system calls pays mode-switch costs but zero context switches. A process switch normally entails privileged kernel activity, while a mode switch may occur with no process switch; counting every system call as a context switch is a standard error.`,
      },
      {
        title: "fork, exec, wait; zombies and orphans",
        body: `fork duplicates the caller's logical context as a child process: different PIDs, both continue after the call, return values distinguish parent from child (child gets 0), later changes are isolated, and copy-on-write avoids copying pages until written. exec replaces the current process image with a new program — it creates no process and normally keeps the PID. Canonical pattern: parent forks, child execs the target program, parent waits, child exits, parent collects status. Lifecycle leftovers differ: a zombie has terminated but its parent has not collected the status, leaving a minimal process-table entry; an orphan is still running (or may finish later) after its parent terminated first, and is reparented to a designated adopter or subreaper. Example: counting processes, only fork changes the count; exec changes which program a counted process runs. A parent that never waits accumulates zombies even though those children consume no memory.`,
      },
      {
        title: "Threads: shared address space, private execution",
        body: `Threads in one process share code, globals, heap, open resources and the address space; each privately owns program counter, registers, stack, execution state and thread-local storage. Sharing makes communication free of IPC — one thread writes a heap object, another reads it — but one thread can corrupt memory all others depend on, unlike separate processes whose address-space boundary contains faults. User-level threads are scheduled by a user-space runtime; kernel-level threads are scheduled by the kernel. Mapping decides consequences: many-to-one puts many user threads on one kernel entity, so one blocking call stalls all of them and multi-core parallelism is impossible; one-to-one isolates blocking and enables parallelism at higher kernel cost; many-to-many mixes both. “lightweight process” is only an analogy — threads of a process have no separate address spaces, so process-style isolation does not apply. Why sharing fails here is the mirror of why it helps: one wild pointer in any thread can overwrite heap data that every other thread trusts, with no page-level wall between them, whereas a wild write in a separate process is caught by its own address-space boundary. A subtler failure is priority inversion, treated with locks in the synchronisation chapter: a low-priority thread holding a lock blocks a high-priority thread that needs it, and medium-priority work can keep delaying the low thread, so the high thread waits on work it outranks. Sharing the address space must therefore be paired with locking discipline; communication being free never means coordination is free. Why a thread switch inside one process is usually cheaper than a process switch follows from what must change. Both kinds of switch save and restore a program counter, registers and a stack context, and both pay scheduler and cache-disruption costs, so a thread switch is never free. When the next thread belongs to the same process, however, the address space itself does not change: the same page-table root stays installed, the same mappings and process-owned resources remain in place, and there is no address-space switch solely to announce a different virtual memory world. Translation-cache entries for that shared address space therefore do not have to be discarded merely because execution moved from one thread to another, although entries can still be lost through capacity pressure. A process switch to a different address space normally adds changing the page-table root and may flush or retag translation entries, depending on hardware support for address-space tags, plus switching per-process kernel structures. The rationale is comparative and architectural, not a universal number of microseconds. A thread of a different process gains none of this saving, because the address space still changes.`,
      },
      {
        title: "IPC: shared memory versus message passing",
        body: `Separate processes cannot read each other's private address spaces, so the OS supplies channels: shared memory, message passing, pipes/FIFOs, message queues, sockets, signals — with semaphores mainly for synchronisation. Shared memory maps a common region into several processes: efficient for large data (no per-exchange kernel copying), but every concurrent access needs explicit locks/semaphores; its risk is races and inconsistent state. Message passing (send/receive) supplies channel ordering and synchronisation partly by construction and a stronger boundary, at copying and kernel-mediation cost; its risks are blocking, ordering and size/loss semantics. Heuristic: large local data with careful locking → shared memory; decoupled producers/consumers → queues; anything networked → sockets. A shared mapping shares storage, not correctness — fast never means safe without synchronisation. Depth on mechanism choice starts with reach: a pipe is an anonymous unidirectional byte-stream channel normally between related processes, and it disappears when its ends close; a FIFO, or named pipe, has a filesystem name so unrelated local processes can find it, but it is still a local byte stream. A message queue is kernel-managed and preserves discrete message boundaries, so a receiver can take whole records and sometimes select by type, at kernel copying and queue-capacity cost. Shared memory attaches the same physical pages to several local address spaces, which is fastest for large or frequent data because bytes are not copied through the kernel on each exchange, but the processes own all synchronisation. Sockets name endpoints rather than a local file or queue, support stream or datagram semantics, and are the mechanism that crosses machines, with addressing, flow control and network failure as part of the contract. Signals are asynchronous notifications, not a data channel: they carry at most a small code, standard signals may coalesce, and handlers are severely restricted. Choose by five questions in order: does it cross a machine, how large and frequent is the data, are boundaries needed, who must synchronise, and what happens if the receiver is absent? That order prevents the common error of choosing shared memory for its speed and discovering later that no network peer can attach to it.`,
      },
    ],
    worked: [
      {
        title: "Blocking-read trace through all five states",
        body: `Process A starts ready. Step 1: scheduler dispatches A — ready→running. Step 2: A issues a blocking disk read — running→waiting; A cannot proceed until the device event occurs. Step 3: ready process B is dispatched and runs on the vacated CPU (A did not merely lose priority; it left the runnable set entirely). Step 4: the disk completes and interrupts — A moves waiting→ready, not to running, because dispatch is still the scheduler's separate decision. Step 5: B's slice expires — B running→ready. Step 6: scheduler chooses A — ready→running; A resumes after the read with data delivered. Step 7: A exits — running→terminated. Cause discipline: ready⇄running arrows are scheduler choices; running→waiting and waiting→ready are device events. Confusing the two causes is exactly how wrong traces are built.`,
      },
      {
        title: "Count PIDs through fork, exec and wait",
        body: `Start: parent PID 100, count 1. Step 1: parent forks — child PID 101 created, count 2; parent's fork returns 101, child's returns 0. Step 2: child execs a listing program — image replaced, PID stays 101, count stays 2 (exec created nothing). Step 3: parent forks again — child PID 102, count 3. Step 4: first child exits — it becomes a zombie; the table still shows 3 entries but only 2 live processes. Step 5: parent waits and collects PID 101's status — zombie reaped, live processes: parent 100 and second child 102. Reading rules: fork changes the count, exec changes the image, wait changes zombie bookkeeping; crediting any operation with another's effect is the error being tested. Generalisation worth noting: n unconditional forks in sequence double the process count each time, since every existing process forks.`,
      },
      {
        title: "One printf: two mode switches, zero context switches",
        body: `Step 1: user code calls the library print function; argument formatting into a buffer happens in user space — no crossing yet, because a library call is not automatically a system call. Step 2: the library issues write(fd, buffer, length); the syscall instruction switches user→kernel — mode switch one. Step 3: kernel validates the descriptor and arguments, copies the bytes out, performs the write, prepares the return value — still the same execution context throughout. Step 4: return to user mode with the byte count — mode switch two, same process, zero context switches so far. Step 5, contrast: the timer then pre-empts this process; its registers and program counter are saved to its PCB and another ready process is restored from its PCB. That rival restoration, not the write, is the context switch. Conclusion: printing crossed the privilege boundary twice and switched processes not at all.`,
      },
      {
        title: "Two threads: shared heap, private stacks, blocking blast radius",
        body: `One process, threads T1 and T2, heap counter shared. Step 1: T1 increments the heap counter; T2 sees the new value immediately with no IPC — sharing removes the channel, not the race risk if both increment concurrently. Step 2: T1 writes a local variable on its own stack; T2 cannot see it through the heap — each thread has private stack, registers and program counter. Step 3: under a many-to-one mapping, T1 issues a blocking read; the single kernel-scheduled entity blocks, so T2 — ready in user space, untouched by the disk — also stops making progress. Step 4: under one-to-one, only T1's kernel thread blocks; T2 continues, possibly on another core. Three deciding facts: heap/globals shared, stack/registers private, and the mapping model — not the source alone — sets the blast radius of one blocking call.`,
      },
      {
        title: "Variant trace: only the child forks, and the parent blocks in wait",
        body: `Start: one parent, PID 100, live count 1. Assumption stated first, because traces need one: after the fork, the scheduler runs the child before the parent resumes; the final counts below do not depend on that choice, but the order of state changes does. Step 1: parent 100 forks. Child 101 is created, live count 2. In the parent fork returns 101, in the child it returns 0, so the code can branch on that value. Step 2: the parent takes the parent branch and calls wait for any child. No child has exited yet, so wait blocks: parent goes running→waiting. Waiting here means exactly the kitchen picture from the opening concept: the parent cannot proceed, however many stoves are free, until a child-exit event signals it. Step 3: the child runs its branch and forks once more. Grandchild 102 is created, live count 3; parent 100, child 101 and grandchild 102 are all live. Step 4: child 101 execs a new program. Its image is replaced in place: PID stays 101, live count stays 3. Exec changed what 101 runs, never how many processes exist. Step 5: child 101 exits. It becomes a zombie: a table entry remains holding its exit status, but no live execution, so live count is now 2 (parent 100 and grandchild 102) while the table still shows 3 entries. Step 6: the exit event wakes the waiting parent: waiting→ready. The scheduler then dispatches it, ready→running, and its wait returns child 101's status. Step 7: the zombie entry is reaped and removed. The parent calls wait again and blocks again for the remaining child. Step 8: grandchild 102 exits; the same wake-up and reaping repeats, leaving only parent 100, live count 1. What the variant isolates: a conditional fork by one process adds one, not a doubling, because only the forking process executes that call in its branch; unconditional sequential forks double because every existing process reaches the fork call; and wait appears in two different roles at once, a blocking state transition while no child has exited and bookkeeping cleanup once one has. Counting a zombie as live, crediting exec with creation, or sending the parent waiting→running directly would each break a different step above.`,
      },
      {
        title: "Classify six calls by class and parameter passing",
        body: `Stated convention for this trace, because register-versus-stack details are ABI-specific: the call number and up to a few scalar arguments use registers; a pointer in a register names a user-memory block for variable data; extra arguments are pushed on the stack. Step 1, fork. It creates a process, so the class is process control. It needs no meaningful argument beyond the call number and flags in the common model, so parameters are register-resident. Step 2, open with a pathname and flags. It creates or opens a file, so the class is file management. The pathname is variable-length user text, so a register carries its address and the kernel copies and validates the block before use; small flags may be scalars. Step 3, read with descriptor, buffer and count. The class is file management. The descriptor and count are scalars in registers, while the buffer address names a memory block into which the kernel copies validated results. Step 4, ioctl with a device descriptor and an option structure. It asks a device for device-specific control, so the class is device management. Beyond scalar descriptor and request, this trace places the option argument by stack convention when the ABI has no free register, and the kernel validates the pointed-to structure. Step 5, getpid. It only maintains information about the calling process, so the class is information maintenance and there are no caller arguments to pass. Step 6, send on a socket with a message buffer. The purpose is communication, so the class is communications even though bytes move; the buffer is the memory-block method and length and flags are scalars. Reading the object acted on first, then the argument shape, gives both answers without memorising a table call by call.`,
      },
      {
        title: "Choose an IPC mechanism for six situations",
        body: `Step 1, a shell pipeline connects ls, sort and uniq inside one job. Use a pipe: the processes are related, the data is a byte stream, direction is fixed by the pipeline, and no name or network endpoint is needed. A socket would add endpoint and addressing machinery for a purely local parent-created channel. Step 2, two unrelated local logging programs must exchange a line stream through a stable name. Use a FIFO: the name lets unrelated processes rendezvous, and line-stream semantics fit; a message queue would instead be chosen if whole records had to stay discrete. Step 3, a local dispatcher hands numbered job records to a pool, records may wait while workers are busy, and record boundaries matter. Use a message queue: the kernel stores discrete messages up to its limits and the receiver takes complete records, decoupling sender timing from worker availability within capacity. Step 4, a local video pipeline moves large frames at a high fixed rate between adjacent pipeline stages. Use shared memory with a lock-and-signal ring buffer: frames are bulk local data, copying every frame through a pipe wastes bandwidth, and the synchronisation cost is explicit and bounded by the ring protocol. Step 5, sensors on other machines report readings. Use sockets: only sockets reach across machines, and stream or datagram choice then follows ordering and loss requirements. Step 6, an administrator merely needs a running daemon to reload its configuration soon. Use a signal: the payload is one fact, reload now, the handler can set a flag for the main loop, and bulk transfer or queueing would be machinery without a message to carry. The deciding facts were reach, relatedness, boundaries, volume and payload size, in that causal order.`,
      },
      {
        title: "Classify six exception events step by step",
        body: `Use the tests in order: asynchronous or instruction-caused, intended or accidental, and recoverable or fatal. Step 1, a disk finishes a read that a blocked process requested. The event originates in a device, not in a faulting instruction, so it is an interrupt; after service the waiting process becomes ready and may later resume. Step 2, a program executes the instruction that requests the write system call. The transfer is deliberate and synchronous and should return to the next user instruction, so it is a trap. Step 3, a program touches a valid page that is not resident under demand paging. The reference is legal but cannot yet complete, so it is a recoverable page fault: load the page, update the mapping and restart the instruction. Step 4, a program stores to a resident read-only page. Residency is not the problem and loading cannot make the store legal, so this is a protection fault; if no handler repairs the situation, the response is abort and termination. Step 5, a timer expires and pre-emption is required. The cause is periodic hardware signalling, so it is an interrupt, not an error in the running instruction. Step 6, execution reaches an illegal instruction encoding with no handler that can emulate it. There is no valid instruction to restart, so the event is treated as an aborting fault and the process is terminated. The labels differ because the resumption possibilities differ, which is exactly what a classification question is testing.`,
      },
      {
        title: "Process switch versus same-process thread switch, step costs",
        body: `Trace the same scheduler decision twice. First, execution moves from process P1 to process P2 in a different address space. Step 1: save P1 registers, program counter and stack context into its PCB. Step 2: choose P2 and restore its registers and program counter. Step 3: change the active address space by installing P2 page-table state, which may flush or retag translation-cache entries depending on hardware. Step 4: resume P2, now translating through a different virtual-memory world, with its different files and process structures. Second, execution moves from thread T1 to thread T2 inside P1. Step 1: save T1 registers, program counter and its private stack context. Step 2: restore T2 registers, program counter and stack pointer into the same process. Step 3: leave P1 page-table root and address space installed, because both threads share them; no address-space switch is needed for this reason. Step 4: resume T2 with the same heap, globals and open files visible. Conclusion: the thread switch still pays context save, restore and scheduler work, so it is not free and its measured saving is workload-dependent. The saved work is specifically the address-space change and its translation consequences, which is why same-process thread switches are normally cheaper than process switches.`,
      },
    ],
    exam: [
      {
        question: `A child calls exec and loads a new program. What happens to its PID and the process count? A) PID unchanged, count unchanged; only the image is replaced. B) PID unchanged, count increases by one. C) New PID issued, old process terminates. D) PID changes; the parent must fork again.`,
        answer: `Correct: A. exec replaces the image in place: same PID, no process created. B credits exec with fork's effect. C describes fork-plus-exit. D is wrong because the child simply continues executing the new program.`,
      },
      {
        question: `A process blocked on disk I/O completes its read. Next transition? A) Waiting→running directly. B) Waiting→ready; the scheduler then decides. C) Waiting→terminated. D) It stays waiting until chosen.`,
        answer: `Correct: B. Completion makes it runnable (ready); dispatch is a separate scheduler decision. A grants the CPU without a dispatch. C confuses completing a read with exiting. D reverses causality: the event ends the wait, scheduling acts afterwards.`,
      },
      {
        question: `Can privilege switch without a process switch during a system call? A) No, every system call is a context switch. B) Yes — user→kernel→user for the same process is a mode switch only. C) Yes, but only for threads. D) No, privilege changes only on interrupts.`,
        answer: `Correct: B. A mode switch changes privilege; a context switch additionally changes the execution context. A conflates them. C fails because the distinction is model-independent. D fails because the trap/syscall instruction itself performs controlled entry.`,
      },
      {
        question: `In a many-to-one thread model, one thread blocks in a system call. Key limitation? A) Private stacks are lost. B) All user threads may stall on the single kernel entity; no multi-core parallelism. C) The heap becomes per-thread. D) The process turns zombie.`,
        answer: `Correct: B. One kernel entity represents all user threads, so its block stalls them together and they cannot occupy multiple cores at once. A and C fail because private stacks and the shared heap exist in every model. D misuses zombie, which describes an unreaped terminated child.`,
      },
      {
        question: `One parent forks a child. Only the child then forks once. Nobody has exited yet. How many live processes are there? A) 2. B) 3. C) 4. D) 1.`,
        answer: `Correct: B. The first fork creates the child (2 total: parent and child), and the child's fork creates exactly one more (3 total: parent, child, grandchild). A stops after the first fork and misses the branch only the child executes. C assumes every existing process forked again, which is the unconditional-fork pattern, not this conditional one. D ignores both forks. Note the contrast worth memorising: when every existing process executes the same fork in sequence, the count doubles each time; when only one branch does, it grows by one.`,
      },
      {
        question: `Open is called with flags and a pathname string. Which pairing is correct? A) Communications class; the whole pathname is pushed by value in a register. B) File management; scalar flags use registers and a register holds the address of the pathname block for the kernel to copy. C) Information maintenance; no arguments cross. D) Device management because storage is a device.`,
        answer: `Correct: B. The object acted on is a file, and variable-length path data uses the memory-block method through a pointer, with validation and copying by the kernel. A misclassifies communication and imagines copying an unbounded string by value into a register. C would fit a call that merely reports data such as time and has no pathname. D confuses the eventual storage device with the abstract file-management operation the caller requested.`,
      },
      {
        question: `Local stages exchange large fixed-size frames continuously, and a tested ring-buffer protocol with locks already exists. Best mechanism? A) Signals, because they are fastest. B) Sockets, because frames are large. C) Shared memory under the ring protocol, because bulk local data need not be copied per exchange. D) A pipe, because frame boundaries never matter.`,
        answer: `Correct: C. Large frequent local data is precisely shared memory territory, provided synchronisation is handled, which the stated ring protocol does. A fails because signals notify and cannot carry frames. B adds network endpoint machinery inside one machine and still copies through kernel buffers. D can move a stream locally, but per-frame copying is the cost the scenario is highlighting, and framing must be reconstructed from the stream.`,
      },
      {
        question: `Which event is an interrupt rather than a trap or fault? A) Executing a system-call instruction. B) Touching a valid non-resident page. C) A disk signalling completion of an outstanding read. D) Executing a breakpoint instruction deliberately.`,
        answer: `Correct: C. Device completion is asynchronous external signalling, so the interrupted instruction stream is not at fault and normally resumes. A is a deliberate trap. B is a recoverable demand-paging fault. D is also a deliberate trap, even though its purpose is debugging rather than a service request.`,
      },
      {
        question: `Switching from one thread to another thread in the same process is often cheaper than switching processes mainly because: A) No registers are saved. B) The scheduler is bypassed. C) The same address space and page-table state remain installed. D) Threads never touch shared memory.`,
        answer: `Correct: C. Same-process threads share the address space, so no address-space switch is required and translation state for that space need not be discarded for that reason. A is false because register and program-counter state are private and must be saved and restored. B is false because a scheduler still chooses the next thread. D reverses the model: sharing heap and address space is the defining thread property.`,
      },
    ],
    cheat: [
      "Program = passive code; process = live context (PID, address space, registers, files).",
      "PCB: state, PC, registers, priority, memory info, accounting, open files.",
      "new → ready ⇄ running → waiting →(event) ready → running → terminated.",
      "Ready = runnable, lacks CPU. Waiting = unrunnable until its event completes.",
      "fork creates (new PID); exec replaces image (same PID); wait reaps a zombie.",
      "printf formats in user space, then may call write — library call ≠ system call.",
      "Mode switch can serve the same process; context switch changes the process.",
      "Threads share heap/address space; own PC, registers, stack. Many-to-one: one block stalls all.",
      "Syscall classes: process control, file management, device, information maintenance, communications.",
      "Trap is deliberate, interrupt is external, fault may restart, abort terminates the process.",
      "Zombie has exited awaiting wait collection; orphan still runs after its parent exits and is reparented.",
      "IPC choice keys: related local stream pipe, named local FIFO, whole records message queue, bulk local shared memory, network sockets, one-fact signal.",
    ],
    recap: `The OS mediates contested resources through controlled abstractions and a hardware-enforced privilege boundary. A process is a resumable context recorded in its PCB and moved between ready, running and waiting by scheduler choices and external events; fork creates it, exec replaces the program inside it, wait reaps it. Threads multiply execution paths inside one address space without multiplying address spaces. System calls cross into kernel mode for validated services — distinct from library calls that stay in user space and from context switches that change processes. Cross-address-space communication needs OS channels, and the fastest, shared memory, still leaves synchronisation to the programmer.`,
    code: {
      title: "fork–exec–wait spawn pattern in C",
      language: "c",
      code: `pid_t p = fork();
if (p == 0) {
    execlp("ls", "ls", "-l", (char *)0);
    _exit(127);
}
int status;
waitpid(p, &status, 0);`,
      explanation: "fork duplicates the context with a new PID; the child replaces its image via exec (same PID) and exits 127 on failure; the parent waits and collects status, leaving no zombie. Invariant: creation, replacement and reaping are three separate operations.",
    },
    diagram: {
      title: "Process state machine",
      caption: "Ready-to-running is a scheduler choice; waiting-to-ready occurs only when the awaited event completes.",
      mermaid: `flowchart LR
  N[New] --> R[Ready]
  R --> X[Running]
  X --> R2[Ready: pre-empted]
  X --> W[Waiting: I/O or event]
  W --> R
  X --> T[Terminated]`,
    },
  },
  "gate-cs-operating-systems-cpu-scheduling-fcfs-sjf-priority-round-robin-metrics": {
    intro: `Picture one stove and a rail of order tickets, each pinned when a cook becomes ready to work. The cook at the stove is working, others wait pinned on the rail, and the rule for choosing the next ticket decides how long each waits. CPU scheduling is the selection, from the ready queue, of which process runs next — and the rules for taking the CPU away again. Several processes may be runnable while one core executes a single instruction stream, so policy and pre-emption rule together determine response, waiting and turnaround time and throughput. This chapter defines those metrics from first principles, then applies FCFS, SJF and its pre-emptive form SRTF, priority scheduling with aging, and round robin to explicit arrival times, bursts and tie rules, reading every result off a Gantt chart. Most wrong answers come not from arithmetic but from running a process before it arrives, mistaking first start for completion, or silently assuming a tie or pre-emption rule the question never granted. Affinity, load balancing and real-time deadlines close the chapter as context beyond the single-CPU model.`,
    foundations: `For process i: arrival A, CPU burst B, completion C (end of last slice). Turnaround T = C − A. Waiting W = T − B (single-burst model): all ready-but-not-running time, accumulated over every ready interval including after pre-emptions. Response R = first start − A: only the wait for first dispatch, so W ≥ R, with equality only if the process never waits again after starting. Averages are arithmetic means. Non-pre-emptive: a dispatched process keeps the CPU until it finishes, blocks or yields. Pre-emptive: the OS may take it away (quantum expiry, preferred arrival). Blocked-for-I/O processes are not in the ready queue. Read three conventions from every problem before computing: which priority-number direction means higher, how ties break, and the order at the exact quantum-expiry/arrival instant — each can change queue order and every later completion. Context-switch cost is zero unless supplied.`,
    concepts: [
      {
        title: "Choose who gets the CPU next, and count the cost",
        body: `The scheduler decides which ready process runs on the CPU. Different policies optimise different things. First-come, first-served runs jobs in arrival order and is simple but suffers when a long job blocks short ones behind it.

Shortest-job-first picks the ready job with the smallest burst and gives the minimum average waiting time for non-preemptive jobs, though long jobs can starve. Round robin gives each process a small time slice (quantum), then moves it to the back of the queue; this improves response time for interactive users. Two formulas turn a Gantt chart into marks: turnaround = finish time − arrival time, and waiting = turnaround − burst time. Always draw the chart first, then compute the table.

\`\`\`widget
{"kind":"scheduler","algo":"fcfs"}
\`\`\`

**Try it.** Compare FCFS with SJF and round robin (q = 2). Find how long P3 waits under FCFS and watch the average waiting time change when SJF puts short jobs first.`,
      },
      {
        title: "Start here, in plain words: one stove, a rail of tickets",
        body: `Imagine one stove and many cooks, each with a ticket pinned on a rail. A ticket is pinned when a process becomes ready, meaning able to run but not yet running. The cook at the stove is the running process; the rail is the ready queue; choosing the next ticket is dispatch. A small trace, names last: tickets P1, P2 and P3 are pinned in that order. The cook takes P1 and cooks. A newcomer pins P4 behind them. If the cook finishes P4's neighbour or is told to pause mid-recipe and pin that ticket at the back of the rail, that pausing is pre-emption, and swapping cooks costs a few seconds of washed pans and re-read notes — the context-switch cost textbook problems usually set to zero. Only now add the formal words for the three clocks examiners ask about. Turnaround is pin-to-finish time for one ticket. Waiting is turnaround minus the time actually spent at the stove, so it gathers every minute spent pinned on the rail, whether before the first dispatch or after a mid-recipe pause. Response is only pin-to-first-time-at-the-stove. A ticket can be reached quickly, be paused twice more, and still finish late: response small, waiting large. Every policy below — first-come, shortest-first, priority, round robin — is just a different rule for which pinned ticket the cook takes next and when a running cook must step away.`,
      },
      {
        title: "Reading the ticket rail: turnaround, waiting and response",
        body: `Method: list arrival/burst/remaining; advance to the next arrival, completion or quantum event; maintain the ready queue explicitly; apply policy and tie rule; draw slices; read completion (right end of last slice) and first start (left end of first slice); then T = C − A, W = T − B, R = first start − A. Example: arrival 2, completion 12, burst 6 gives T = 10 and W = 4; if first start was at 3, R = 1 while W stays 4 — the process waited 1 unit, ran, was pre-empted, and waited 3 more. Response captures only the first interval; waiting collects all of them, which is why W = T − B replaces gap-spotting after any pre-emption. Averages: sum per-process values, divide by count. A process can have the best response time in the system and still finish last — never report first start as completion, or response as waiting.`,
      },
      {
        title: "CPU bursts and I/O bursts alternate: blocked is not waiting in the ready queue",
        body: `A process does not have one indivisible appetite for a computer. Between CPU bursts it normally issues I/O and blocks, then becomes ready again when the device completes, then runs another CPU burst. The burst that matters to a scheduler at a dispatch is the next CPU burst, while I/O bursts determine when the process leaves and re-enters the ready queue. In the single-burst formulae, B is the one CPU burst and waiting is all ready-but-not-running time. With alternation the accounting must be extended: turnaround from arrival to completion equals total CPU-burst time plus total blocked I/O time plus total time spent ready and not running. A CPU can even idle while unfinished processes exist, if every one of them is blocked rather than ready. Example shape: CPU 3, I/O 5, CPU 2 means two bursts for scheduling but one blocked interval that must not be charged as scheduler waiting. Response time still measures arrival to first dispatch only; after that, ready waiting can recur after every I/O completion and quantum expiry.`,
      },
      {
        title: "FCFS and the convoy effect",
        body: `First-come first-served dispatches in arrival order, normally non-pre-emptively, running each process to completion or blocking. Virtues: simplicity, and no starvation under finite arrivals. Defect: the convoy effect — one long CPU-bound job forces every short job behind it to wait out its full burst. Example: bursts 24, 3, 3 in arrival order give waiting 0, 24, 27 (average 17); serving the short jobs first would give waiting 0, 3, 6 (average 3) for identical total work. Interactive requests suffer most, sitting behind batch convoys. Note what FCFS never consults: burst length. Its fairness is purely order-of-arrival, so it must not be confused with good average waiting. A process still cannot run before it arrives, even in an otherwise idle queue — arrival order respects that floor automatically.`,
      },
      {
        title: "SJF: optimal average waiting, under its assumptions",
        body: `Non-pre-emptive SJF picks, among ready processes, the shortest next CPU burst and runs it until blocking or completion. It minimises average waiting time under the classical assumptions: all jobs present at once, bursts known, single CPU, non-pre-emptive. Each assumption is load-bearing. With staggered arrivals, at time 0 the scheduler cannot pick a job arriving at time 1 — it cannot idle-wait for a known-future short job under non-pre-emptive dispatch. In real systems future bursts are unknown and must be predicted from history. Example: P1 (arrival 0, burst 5), P2 (arrival 1, burst 3), P3 (arrival 2, burst 1): SJF runs P1 0–5 because it is alone at 0, then picks P3 over P2 — worked fully below. SJF decides once per dispatch; only its pre-emptive sibling SRTF interrupts a running burst. Future bursts are unknown, so SJF in a real scheduler uses a prediction. Exponential averaging updates the predicted next burst tau by tau next equals alpha times the just-observed burst t plus one minus alpha times the previous prediction tau. With alpha commonly one half, the newest burst receives the largest single weight, earlier bursts decay geometrically, and no complete history needs storing. The scheduler then treats the prediction as the job-size estimate and picks the smallest predicted tau among ready jobs, or the smallest predicted remaining time in a pre-emptive variant. The initial tau is an explicit starting guess, not a measured burst. Alpha near one forgets history almost immediately and chases the last burst, while alpha near zero reacts so slowly that a changed workload is mispredicted for many bursts.`,
      },
      {
        title: "SRTF: pre-emptive shortest remaining time",
        body: `SRTF runs the ready process with smallest remaining CPU time and pre-empts the incumbent when a newly arrived or readied process has strictly less remaining time, per the stated tie rule. It is SJF's pre-emptive counterpart and can beat non-pre-emptive SJF's average turnaround on the same arrivals, because short jobs no longer wait out a long job's remainder. The symmetric cost is starvation: continual short arrivals can postpone a long job indefinitely. Example: P1 (0, burst 8) starts; P2 arrives at 1 with burst 4 < P1's remaining 7 and pre-empts; P3 arrives at 2 with burst 2 < P2's remaining 3 and pre-empts again — full timeline worked below. Edge cases: recompute the incumbent's remaining time after elapsed service before comparing (never compare against its original burst), and state the tie rule when remaining times are equal.`,
      },
      {
        title: "Priority scheduling and aging",
        body: `Priority scheduling dispatches the highest-priority ready process; it may be pre-emptive (a higher-priority arrival seizes the CPU) or non-pre-emptive (choice only at dispatch). First establish direction: smaller number higher, or larger number higher — assuming either universally inverts the schedule. The structural risk is starvation: while higher-priority work keeps arriving, a low-priority process may never dispatch, however long it waits. Aging repairs this by steadily improving waiting processes' effective priority, guaranteeing eventual dispatch. Example: a lowest-priority batch job starved by a stream of urgent jobs crosses their effective priority after enough waiting intervals and finally runs. Optimising average waiting for favoured classes says nothing about any one process's response — a priority system can have excellent averages and unbounded response for its lowest class simultaneously. Two failure modes must be kept apart because their repairs differ. Starvation is a ready process repeatedly passed over by newer higher-priority arrivals; aging repairs it because the starved process is in the ready queue where its effective priority rises. Priority inversion is different: a high-priority process H blocks on a lock held by low-priority L, so H leaves the ready queue entirely, and a medium-priority CPU-bound M keeps pre-empting L. H is then delayed by M although H outranks both — L cannot release the lock because M will not let it run. Aging H does nothing, because blocked processes are not aged in the ready queue, and aging L is slow indirect relief. The mechanism-level repair is priority inheritance: L temporarily inherits H's priority while H waits on its lock, outranks M, runs, releases, and drops back, after which H becomes ready and is dispatched. Note the boundary of the repair: inheritance needs the lock holder recorded, works through that holder only, and does not cure starvation of a merely waiting ready process, which still needs aging. Examiners test the distinction by offering aging as the answer to an inversion trace.`,
      },
      {
        title: "Round robin: the quantum decides everything",
        body: `Round robin grants each ready process at most one quantum q from a FIFO queue: finish or block and leave; still need CPU at quantum end and rejoin the tail. It is pre-emptive by construction, bounding response: a newcomer waits at most one round of slices for its first run. Trade-off lives entirely in q. Huge q: no slice expires early, RR degenerates to FCFS with its convoy effect. Tiny q: rotation is constant, response slices are minuscule, but context-switch overhead (excluded from textbook arithmetic unless supplied) eats the CPU. Example with q = 2, bursts 5, 3, 1 at time 0: P1 0–2, P2 2–4, P3 4–5, P1 5–7, P2 7–8, P1 8–9. Edge cases: remaining time exactly equal to q finishes without rejoining; and arrival at the exact expiry instant needs a stated convention — newcomer before or after the pre-empted process — worked below because it changes the metrics.`,
      },
      {
        title: "Multilevel queues stay fixed; multilevel feedback queues learn from behaviour",
        body: `A multilevel queue partitions ready jobs into separate queues by a fixed property, commonly interactive work in a high queue, batch work lower, and background work lowest. A job belongs to its queue and does not move merely because it used CPU time; each queue can have its own policy and a higher queue is served before a lower one, subject to the stated rule. A multilevel feedback queue, or MLFQ, instead moves a job between queues from observed behaviour. A new job enters the top queue. If it exhausts its quantum there without blocking, it is demoted; if it blocks for I/O before using its quantum, it returns to the same queue, so short interactive bursts are not punished for waiting on devices. If it exhausts a longer quantum at the middle level, it sinks again. The feedback therefore separates interactive jobs, which keep returning after short bursts, from CPU-bound jobs, which repeatedly consume whole quanta and sink. Periodic priority boost moves waiting jobs back toward the top, preventing a long job sunk at the bottom from being postponed forever by a stream of short top-queue jobs and allowing behaviour changes to be relearned. Quantities such as quanta per level, boost period and whether a higher-queue return pre-empts a lower running job are policy parameters that a problem must state. Calling every layered scheduler feedback is wrong, because fixed multilevel queues have no demotion rule to learn from.`,
      },
      {
        title: "Placement and deadlines: beyond one CPU",
        body: `Multiprocessor systems add placement: load balancing spreads runnable work so no CPU idles beside an overflowing queue, while affinity pins a process to one CPU for cache warmth; migration improves balance but forfeits warm caches and TLB state. Real-time correctness makes time itself part of the spec: hard real-time treats a missed deadline as unacceptable, soft real-time as degraded quality. Tasks carry period, execution time and deadline, and analyses such as rate-monotonic or earliest-deadline-first ordering rest on stated assumptions. Example: a control loop actuating every 10 ms needs worst-case response guarantees, not a good average — the best-average policy can miss every deadline. Affinity and balance are reasoning context; importing them into a specified single-CPU Gantt problem silently changes answers the question never asked for. P2-selective: Rate-Monotonic scheduling is a fixed-priority method for periodic real-time tasks in which a shorter period receives a higher priority, and it is optimal among fixed-priority assignments under its classical assumptions. Its simple sufficient utilisation bound for n independent periodic tasks with deadlines equal to periods is U at most n times the quantity 2 to the power 1/n minus 1; that bound is about 0.828 for two tasks and approaches ln 2, about 0.693, as n grows, so exceeding the bound does not by itself prove unschedulability and exact response-time analysis may still admit the set. Earliest-Deadline-First is dynamic: whenever the CPU is allocated, the ready job with the earliest absolute deadline runs. For independent pre-emptive periodic tasks with implicit deadlines on one processor, utilisation at most one is the sharp schedulability condition, so EDF can admit sets that RM misses, at the price of priority behaviour changing as deadlines approach and of less predictable behaviour when the assumptions are violated.`,
      },
    ],
    worked: [
      {
        title: "FCFS versus SJF on identical arrivals",
        body: `P1: arrival 0, burst 5. P2: arrival 1, burst 3. P3: arrival 2, burst 1. FCFS: P1 0–5 (alone at 0), P2 5–8, P3 8–9. Completions 5, 8, 9; T = 5, 7, 7; W = T − B = 0, 4, 6; average W = 10/3 ≈ 3.33; R = 0, 4, 6. SJF non-pre-emptive: at 0 only P1 exists, so P1 still runs 0–5 (no waiting for future short jobs). At 5, ready = {P2 (3), P3 (1)}; pick P3: 5–6, then P2: 6–9. Completions P1 5, P3 6, P2 9; T = 5, 4, 8; W = 0, 3, 5; average W = 8/3 ≈ 2.67; R: P1 0, P3 3, P2 5. Lesson: SJF improved the average and P3's response, but P2 waits more than under FCFS — because the all-available assumption fails here (staggered arrivals), the gain is smaller than the classic simultaneous-arrival case.`,
      },
      {
        title: "SRTF with arrivals, every pre-emption",
        body: `P1: arrival 0, burst 8. P2: arrival 1, burst 4. P3: arrival 2, burst 2. t=0: only P1 ready; P1 runs, remaining 7 after 1 unit. t=1: P2 arrives, burst 4 < 7, pre-empts; P2 runs, remaining 3 after 1 unit. t=2: P3 arrives, burst 2 < 3, pre-empts; P3 runs 2–4, completes. t=4: ready {P2 (3 left), P1 (7 left)}; P2 resumes 4–7, completes. t=7: P1 resumes 7–14, completes. Timeline: P1 0–1, P2 1–2, P3 2–4, P2 4–7, P1 7–14. C: P3 4, P2 7, P1 14. T = C − A: 2, 6, 14 (P3, P2, P1). W = T − B: P3 0, P2 2, P1 6. R: all 0 — each process first ran at its arrival instant, yet P1 and P2 still accumulated waiting after pre-emption, which only W captures.`,
      },
      {
        title: "Round robin q = 2, bursts 5, 3, 1, all at time 0",
        body: `Queue initially P1, P2, P3. P1 runs 0–2 (remaining 3, tail: P2, P3, P1). P2 runs 2–4 (remaining 1, tail: P3, P1, P2). P3 runs 4–5, completes. P1 runs 5–7 (remaining 1, tail: P2, P1). P2 runs 7–8, completes. P1 runs 8–9, completes. Timeline: P1 0–2, P2 2–4, P3 4–5, P1 5–7, P2 7–8, P1 8–9. C = T (all arrivals 0): P1 9, P2 8, P3 5. W = T − B: P1 4, P2 5, P3 4; average 13/3 ≈ 4.33. R (first start − 0): P1 0, P2 2, P3 4. Check P2's W = 5 against the timeline: ready intervals 0–2 and 4–7 total 5, while R = 2 counts only the first. Formula and timeline agree; response is never total waiting after any pre-emption.`,
      },
      {
        title: "Arrival exactly at quantum expiry: convention changes metrics",
        body: `P1: arrival 0, burst 5. P2: arrival 2, burst 2. q = 2. Stated convention here: a newcomer at the expiry instant enqueues before the pre-empted process. P1 runs 0–2 (remaining 3), quantum expires at t=2 exactly as P2 arrives; by convention queue is P2, P1. P2 runs 2–4, completes. P1 runs 4–6 (remaining 1), then 6–7, completes. Metrics: P1 C=7, T=7, W=2, R=0. P2 C=4, T=4−2=2, W=0, R=0. Opposite convention (pre-empted P1 requeued first): P1 2–4 (remaining 1), P2 4–6, P1 6–7 — P2's W becomes 2 and T becomes 4. Same bursts, same quantum, different answers: the convention is part of the problem data, and inventing it silently yields a fully consistent but wrong schedule. Extract it from the question text before drawing any slice.`,
      },
      {
        title: "Variant: an exact remaining-time tie under SRTF",
        body: `Data, with the tie rule stated before any slice is drawn: P1 arrival 0 burst 6; P2 arrival 2 burst 4; P3 arrival 3 burst 1. Policy SRTF, and on an exact tie of remaining times the incumbent keeps the CPU (no pre-emption for zero advantage). Step 1, t=0: only P1 is ready, so P1 runs. Step 2, t=2: P1 has received 2 units, remaining 6 − 2 = 4. P2 arrives with burst and remaining 4. The comparison is 4 against 4: an exact tie. By the stated rule P1 stays; pre-empting now would pay a context switch and change nothing about shortest remaining time. Step 3: P1 runs 2–3, remaining now 3. Step 4, t=3: P3 arrives with remaining 1, and 1 is strictly less than 3, so P3 pre-empts and runs 3–4, completing. The tie rule did not protect P3 from pre-empting; it only refused a pointless switch at t=2. Step 5, t=4: ready set is P1 with remaining 3 and P2 untouched with remaining 4. Smaller remaining wins, so P1 resumes and runs 4–7, completing. Step 6: P2 finally runs 7–11, completing at 11. Timeline: P1 0–3, P3 3–4, P1 4–7, P2 7–11. Metrics: P1 completion 7, turnaround 7 − 0 = 7, waiting 7 − 6 = 1 (only the unit 3–4 spent ready while P3 ran), response 0. P2 completion 11, turnaround 11 − 2 = 9, waiting 9 − 4 = 5 (ready 2–7), response 7 − 2 = 5. P3 completion 4, turnaround 4 − 3 = 1, waiting 0, response 0. The counterfactual shows why the rule is data, not decoration: had P2 seized the CPU at the t=2 tie, its response would be 0 instead of 5 and every later slice would shift, under the same bursts. A solution that never states the tie rule has silently chosen one of these schedules.`,
      },
      {
        title: "Alternating CPU and I/O bursts: interleaved Gantt and honest waiting",
        body: `All processes arrive at time 0. Burst sequences alternate CPU, I/O, CPU: P1 is CPU 3, I/O 5, CPU 2, I/O 4, CPU 3; P2 is CPU 2, I/O 3, CPU 4, I/O 6, CPU 1; P3 is CPU 4, I/O 2, CPU 2. Policy stated before tracing: FCFS ready queue, non-pre-emptive bursts, a process joins the ready tail when its I/O completes, and simultaneous I/O completions order P1 before P2. Step 1, 0 to 3: P1 runs CPU 3 and blocks until 8. Step 2, 3 to 5: P2 runs CPU 2 and blocks until 8. Step 3, 5 to 9: P3 runs CPU 4 and blocks until 11; at time 8 P1 and P2 finish I/O and wait ready while P3 still owns the CPU. Step 4, 9 to 11: P1 runs its second CPU 2 and blocks until 15. Step 5, 11 to 15: P2, ready since 8 ahead of just-returned P3, runs CPU 4 and blocks until 21. Step 6, 15 to 17: P3 runs CPU 2 and completes. Step 7, 17 to 20: P1 runs CPU 3 and completes. Step 8, 20 to 21: CPU idle because P2 alone remains and it is blocked, not ready. Step 9, 21 to 22: P2 runs CPU 1 and completes. Gantt slices: P1 0-3, P2 3-5, P3 5-9, P1 9-11, P2 11-15, P3 15-17, P1 17-20, idle 20-21, P2 21-22. Decompose turnaround into CPU plus blocked plus ready-waiting. P1: 8 plus 9 plus 3 equals 20, response 0. P2: 7 plus 9 plus 6 equals 22, response 3. P3: 6 plus 2 plus 9 equals 17, response 5. The trap is now visible: turnaround minus total CPU gives 12, 15 and 11, but those sums charge blocked I/O time as if it were ready waiting, so they are not scheduler waiting times in this multi-burst model.`,
      },
      {
        title: "Exponential burst prediction: tau0 = 5, bursts 4, 6, 8",
        body: `Use alpha = 1/2 in tau next = alpha times t plus (1 minus alpha) times tau, where t is the burst just observed. Initial prediction tau0 = 5 is the estimate for the first burst; it is a stated starting guess, not an observation. Step 1: first actual burst t1 = 4. Prediction for burst 2 becomes 0.5 times 4 plus 0.5 times 5 = 2 plus 2.5 = 4.5. Step 2: second actual burst t2 = 6. Prediction for burst 3 becomes 0.5 times 6 plus 0.5 times 4.5 = 3 plus 2.25 = 5.25. Step 3: third actual burst t3 = 8. Prediction for burst 4 becomes 0.5 times 8 plus 0.5 times 5.25 = 4 plus 2.625 = 6.625. Resulting prediction sequence after each observation: 4.5, 5.25, 6.625. A shortest-predicted-burst scheduler would compare these tau values for ready jobs at dispatch; it never sees the future burst 8 before it happens. The check is directional: rising actual bursts pull the prediction upward, but each new prediction remains between the previous prediction and the latest observation.`,
      },
      {
        title: "Three-level MLFQ: demotion, an I/O-bound job staying high, and boost",
        body: `Levels are Q2 top with quantum 4, Q1 middle with quantum 8, and Q0 bottom run-first-come until a higher job or boost intervenes. Rules stated for this trace: new jobs enter Q2; exhausting a quantum demotes one level; blocking for I/O before exhausting a quantum leaves the job in the same level; the highest nonempty queue runs; at time 25 a boost moves every job to Q2. Jobs arrive at 0 in order A, B, C. A is interactive with CPU bursts 2, 2, 2 separated by I/O waits of 8. B is CPU-bound with one burst 20. C has one burst 6. Step 1, 0 to 2: A uses only 2 of its Q2 quantum then blocks, so it stays Q2. Step 2, 2 to 6: B exhausts Q2 quantum 4 and demotes to Q1 with 16 left. Step 3, 6 to 10: C exhausts Q2 quantum 4 and demotes to Q1 with 2 left; A returns at 10 to Q2. Step 4, 10 to 12: A again blocks after 2 and stays Q2, returning at 20. Step 5, 12 to 20: B runs its Q1 quantum 8 and demotes to Q0 with 8 left. Step 6, 20 to 22: A runs its final 2 from Q2 and completes. Step 7, 22 to 24: C runs its remaining 2 from Q1 and completes, ahead of lower-level B. Step 8, 24 to 25: B begins in Q0 for 1 unit, leaving 7. Step 9: boost at 25 pre-empts B and reseeds it in Q2 with a fresh quantum. Step 10, 25 to 29: B uses Q2 quantum 4, leaving 3, and demotes to Q1. Step 11, 29 to 32: B runs the last 3 and completes. Merged timeline: A 0-2, B 2-6, C 6-10, A 10-12, B 12-20, A 20-22, C 22-24, B 24-25, B 25-29, B 29-32. Demotion separated B from interactive A, blocking preserved A level, and boost rescued the sunk B before bottom-queue starvation could become permanent.`,
      },
    ],
    exam: [
      {
        question: `Arrival 2, burst 6, completion 12 (single burst). Turnaround and waiting? A) 10 and 4. B) 12 and 6. C) 10 and 10. D) 14 and 8.`,
        answer: `Correct: A. T = 12 − 2 = 10; W = 10 − 6 = 4. B uses raw completion/burst. C repeats T. D adds instead of subtracting. Response needs first-start time, not derivable here.`,
      },
      {
        question: `Which pairing is right? A) SJF pre-emptive, SRTF not. B) SRTF pre-empts on shorter remaining time; SJF chooses at dispatch only. C) Both always coincide. D) Neither uses arrivals.`,
        answer: `Correct: B. SRTF continuously applies shortest-remaining with pre-emption; SJF selects once per dispatch. A swaps them. C fails on the worked SRTF table. D fails because both are applied with staggered arrivals and updated ready sets.`,
      },
      {
        question: `Round robin with quantum far larger than bursts approaches: A) SRTF. B) Priority scheduling. C) FCFS. D) Pure switching overhead.`,
        answer: `Correct: C. No quantum expires early, so each dispatch runs to completion in queue order — FCFS behaviour. A compares nothing about remaining times. B consults no priorities. D is the tiny-quantum extreme, the opposite limit.`,
      },
      {
        question: `A low-priority process is never dispatched while urgent jobs keep arriving. This is: A) Convoy effect. B) Starvation, mitigated by aging. C) Deadlock. D) Thrashing.`,
        answer: `Correct: B. Indefinite postponement amid system progress is starvation; aging raises effective priority until dispatch. A is arrival-order trapping behind one long job. C needs a circular permanent block. D is excessive paging destroying useful work.`,
      },
      {
        question: `High-priority H blocks on a lock held by low-priority L. Medium-priority CPU-bound M repeatedly pre-empts L, so H waits far longer than M's own burst pattern first suggests, even though H outranks M. What is happening, and what directly repairs it? A) Starvation of H; age H in the ready queue. B) Priority inversion; L temporarily inherits H's priority until it releases the lock. C) Convoy effect; switch to FCFS. D) Deadlock; abort M.`,
        answer: `Correct: B. H is blocked, not ready, so inversion — the holder L cannot run because M outranks it — is the mechanism, and priority inheritance lends L H's priority exactly while H waits, letting L release quickly. A fails twice: H is not starved in the ready queue and cannot be aged there, and the delayed process is H by way of L. C names an arrival-order queueing effect and changing policy does not break the lock dependency. D is wrong because nothing is in a circular permanent block: M finishes or blocks eventually and L then runs, which is delay, not deadlock.`,
      },
      {
        question: `With alpha = 1/2 and tau0 = 5, observed bursts are 4, then 6, then 8. Prediction for the fourth burst? A) 5.25. B) 6.625. C) 8. D) 4.5.`,
        answer: `Correct: B. After 4, prediction is 0.5 times 4 plus 0.5 times 5 = 4.5. After 6, prediction is 0.5 times 6 plus 0.5 times 4.5 = 5.25. After 8, prediction is 0.5 times 8 plus 0.5 times 5.25 = 6.625. A is the previous prediction, C copies the latest observation and discards averaging, and D stops after the first update.`,
      },
      {
        question: `A process has total CPU bursts 7, blocked I/O 9 and ready waiting 6, with no time before arrival counted. Turnaround and scheduler waiting are: A) 22 and 15. B) 22 and 6. C) 16 and 6. D) 22 and 9.`,
        answer: `Correct: B. Turnaround includes every interval from arrival to completion: 7 plus 9 plus 6 = 22. Scheduler waiting counts only ready-not-running time, here 6; the 9 units blocked on I/O are included in turnaround but are not ready waiting. A charges blocked time as waiting. C omits blocked time from turnaround. D mistakes the blocked interval for waiting and ignores the ready interval.`,
      },
      {
        question: `In an MLFQ, a job repeatedly uses 2 units, blocks for I/O, and returns to find a quantum of 4 available in the top queue. It also sinks only after exhausting quanta. This design: A) Demotes it on every block. B) Keeps short interactive bursts high while CPU-bound jobs sink, with boost preventing permanent bottom starvation. C) Is a fixed multilevel queue because levels exist. D) Guarantees FIFO order globally.`,
        answer: `Correct: B. Blocking before quantum expiry leaves the job at its level, while CPU-bound jobs exhaust quanta and demote; periodic boost returns sunk jobs toward the top. A states the opposite demotion rule. C misses that movement based on behaviour is the feedback part. D is false because level precedence deliberately overrides global arrival order.`,
      },
      {
        question: `Two implicit-deadline periodic tasks have total utilisation 0.90 on one pre-emptive processor. Under the standard RM sufficient bound and EDF condition, which statement is correct? A) RM bound guarantees this set and EDF rejects it. B) The RM simple bound, about 0.828 for two tasks, does not guarantee it, although exact analysis might; EDF utilisation at most 1 makes it schedulable under the stated assumptions. C) Both reject every set above 0.693. D) Utilisation above 1 is schedulable by EDF if deadlines are near.`,
        answer: `Correct: B. For n = 2 the RM bound is 2 times (2 to the power 1/2 minus 1), about 0.828, and it is sufficient rather than necessary. At 0.90 the simple bound is inconclusive for RM. EDF under independent pre-emptive implicit-deadline assumptions accepts exactly up to utilisation 1. A reverses both results, C treats the large-n RM limit as a universal cutoff, and D violates the one-processor capacity meaning of utilisation.`,
      },
    ],
    cheat: [
      "T = C − A; W = T − B (single burst); R = first start − A; W ≥ R.",
      "FCFS: arrival order, convoy effect behind one long job.",
      "SJF: shortest burst at dispatch; optimality needs known bursts, all present, one CPU.",
      "SRTF: shortest remaining, pre-empts on shorter remaining; long jobs can starve.",
      "Priority: read number-direction first; aging bounds starvation.",
      "RR: unfinished at quantum end → tail; q→∞ → FCFS, q→0 → switch overhead.",
      "State tie rules and expiry-instant order before drawing slices.",
      "Blocked ≠ ready queue. Switch cost zero unless supplied.",
      "Burst prediction: tau-next = alpha times last burst t plus (1 minus alpha) times tau; alpha 1/2 weights newest most.",
      "Multi-burst turnaround = CPU time + blocked I/O time + ready waiting; blocked time is not scheduler waiting.",
      "MLFQ: new jobs enter top; exhausting a quantum demotes; blocking for I/O keeps level; periodic boost reseeds top.",
      "Priority inversion is not starvation: holder inherits waiter priority; aging a blocked waiter does nothing.",
    ],
    recap: `Every scheduling metric reads off the timeline: completion at the last slice's end, turnaround arrival→completion, waiting as turnaround minus burst accumulated over all ready intervals, response as arrival→first dispatch. FCFS serves arrival order and suffers convoys; SJF minimises average waiting at dispatch under known-burst, all-present assumptions; SRTF makes the preference pre-emptive against remaining time. Priority direction must be read, not assumed, and aging bounds its starvation. Round robin trades quantum against convoying and switch overhead, with expiry-instant conventions deciding close cases. Blocked work is never in the ready queue, and placement and deadlines lie outside the single-CPU model.`,
    code: {
      title: "Round-robin timeline simulator in Python",
      language: "python",
      code: `def round_robin(bursts, quantum):
    remaining = list(bursts)
    queue = list(range(len(bursts)))
    timeline = []
    time = 0
    while queue:
        pid = queue.pop(0)
        run = min(quantum, remaining[pid])
        timeline.append((pid, time, time + run))
        time = time + run
        remaining[pid] = remaining[pid] - run
        if remaining[pid] > 0:
            queue.append(pid)
    return timeline

print(round_robin([5, 3, 1], 2))`,
      explanation: "Pop the head, run at most one quantum, record the slice, requeue at the tail only if work remains. Remaining decreases by exactly the slice length, so endpoints match the hand-worked Gantt chart.",
    },
    diagram: {
      title: "Round-robin Gantt chart, q = 2, bursts 5, 3, 1",
      caption: "Unfinished processes return to the queue tail after one quantum; completion and response read from slice endpoints.",
      mermaid: `flowchart LR
  A["P1: 0-2"] --> B["P2: 2-4"]
  B --> C["P3: 4-5 done"]
  C --> D["P1: 5-7"]
  D --> E["P2: 7-8 done"]
  E --> F["P1: 8-9 done"]`,
    },
  },
  "gate-cs-operating-systems-process-synchronisation-critical-sections-locks-semaphores": {
    intro: `Picture two cooks sharing one order notebook and updating the pie count on its first page. If both read the same number before either writes back, one added pie silently vanishes even though nothing crashes. Process synchronisation is the rules and primitives that let concurrent threads and processes share data without corrupting it. Concurrency means overlapping progress — interleaved on one core, simultaneous on several — so operation order on shared state is partly timing, and unsynchronised code can give different results per run. The entry example is two threads incrementing one counter, where a lost update shows a source line is not an indivisible machine operation. From it this chapter builds the critical-section requirements (mutual exclusion, progress, bounded waiting), owned mutex locks and atomic hardware operations, semaphores as permit counters, the bounded buffer whose ordering prevents deadlock, readers–writers starvation, dining philosophers, and monitors whose condition-variable wake-ups demand predicate re-checking.`,
    foundations: `A race condition: outcome depends on interleaving of concurrent accesses to shared state. x = x + 1 compiles to load/add/store; interleaving two copies loses an update. A critical section accesses shared state under a rule. Correctness needs three properties checked separately: mutual exclusion (at most one inside), progress (when the section is empty, unrelated processes cannot postpone choosing an entrant forever), bounded waiting (a requester faces a bound on entries by others before its turn). A mutex is an owned lock — acquire before, release after, by the holder; spinlocks poll (short waits only), blocking mutexes sleep the waiter. Atomicity underneath comes from read-modify-write instructions: test-and-set, compare-and-swap, fetch-and-add. A semaphore is an integer permit counter with atomic wait (consume a permit or block) and signal (release one, maybe wake a waiter). Counting semaphores represent N identical units; binary ones are 0/1 but lack mutex ownership — another thread may signal them. A monitor encapsulates data with implicit one-at-a-time execution; condition variables sleep threads until a predicate may hold, and the predicate must be re-checked in a while loop after waking. Deadlock (permanent circular block) and starvation (indefinite postponement amid progress) are independent failures.`,
    concepts: [
      {
        title: "Interleaving creates bugs that never appear in one thread",
        body: `Two processes that share a variable can break it without either thread doing anything wrong in isolation. A counter increment is not one atomic step: it is load, add, store. If the OS switches from A to B after A's load but before A's store, both threads can read the same old value and one update disappears.

That is a race condition, and the block of code that must not interleave is a critical section. A lock or mutex allows only one thread inside at a time. A semaphore generalises the lock to a counter: wait/P blocks while the count is zero, and signal/V wakes a waiter. Correct solutions need mutual exclusion, progress when nobody is inside, and bounded waiting so no thread starves.

\`\`\`widget
{"kind":"race","mode":"locked"}
\`\`\`

**Try it.** Step through the locked run and note that counter reaches 2. Switch to “No lock”, step again, and point to the exact instruction that overwrote A's update.`,
      },
      {
        title: "Start here, in plain words: two cooks, one order notebook",
        body: `Two cooks share one order notebook on the counter, and the count of pies baked is written on its first page. Each cook, to add a pie, reads the number, adds one in her head, and writes it back. A small trace, formal names last: the page says 5 pies. Cook one reads 5. Before she writes, cook two reads the same page, also 5. Cook one writes 6. Cook two, still holding her in-head 5, writes 6 as well. Two pies were added but the page says 6, not 7, and no crash, error message or stopped cook explains it. Only now the names: the notebook page is shared state; the read-add-write stretch is a critical section; the outcome depending on the interleaving of the cooks is a race condition; and keeping one cook's hands on the notebook for the whole stretch is mutual exclusion. The repair in plain words is a hand resting on the notebook while its owner reads, adds and writes, so the second cook must wait with her hands off until the first lifts her hand. Every mechanism below — mutex, semaphore permit, monitor — is a different way of expressing that hand-on-the-notebook rule, with different answers to who may lift whose hand, what happens while waiting, and whether a waiter is guaranteed a turn eventually. Hold the notebook picture while reading the formal names; the examiners' traps are exactly the places where a mechanism looks like the picture but quietly lacks one of its properties.`,
      },
      {
        title: "When two cooks write at once: expand statements to machine steps",
        body: `Shared x = 5; two threads each execute x = x + 1 as load, add, store. Legal interleaving: T1 loads 5; T2 loads 5; T1 computes 6; T2 computes 6; T1 stores 6; T2 stores 6. Final x = 6, though two increments demand 7 — a lost update, impossible in any sequential execution. Nothing crashed; the failure lives only in the interleaving, which is the definition of a race condition and why such bugs hide until load rises. Contrast: sequential execution gives 7 every time. Rule: expand every shared update into load/modify/store steps before reasoning; atomicity belongs to the implementation, not the source line. A lock written as check-then-set without atomics races identically — the primitive meant to prevent the race reproduces it.`,
      },
      {
        title: "Three requirements: exclusion is not correctness",
        body: `Verify each property separately. Mutual exclusion: never two inside. Progress: with the section empty and entrants waiting, outsiders cannot defer the choice forever. Bounded waiting: after requesting, a process waits through at most a bounded number of others' entries. A lock that always favours the fastest re-acquirer keeps perfect exclusion while starving a slower thread forever — corruption-proof, yet incorrect. Conversely a fair turn-taking scheme can bound waiting yet admit two insiders through a bug. Example failure pairing: exclusion without bounded waiting starves; bounded waiting without exclusion corrupts. Edge case GATE exploits: any option arguing “exclusion holds, therefore the solution is correct” commits exactly this fallacy. Name which requirement each mechanism establishes and which it leaves unproved.`,
      },
      {
        title: "Mutexes and atomic read-modify-write",
        body: `A mutex wraps the shared update: atomic acquire, update, release by the owner. Atomicity is essential — if two threads can both observe “unlocked” before either sets it, the lock itself races. A spinlock repeatedly tests until success, wasting CPU, suited only to very short waits; a blocking mutex sleeps the waiter so another runnable process can use the CPU. Hardware supplies indivisible pieces: test-and-set; compare-and-swap (compare a location with an expected value, replace only if equal, report success/failure atomically, retry on failure); fetch-and-add and exchange. Single-instruction atomicity does not design the protocol above it — multi-location invariants, retry loops and memory ordering remain the designer's problem. Releasing another thread's mutex is invalid; ownership is what distinguishes a mutex from a semaphore permit, which a different thread may release. Why the wait style matters is a failure-mode question, not a taste question. A spinlock on a single CPU can be catastrophic: if the holder is pre-empted while a spinner polls on the same core, the holder never gets the CPU to release the lock, so courteous polling becomes indefinite delay — spin only when the holder is expected to run concurrently on another core or the wait is a few instructions. A blocking mutex avoids that waste by sleeping, but introduces its own named failure, priority inversion: the holder may be low priority, a waiting thread high priority, and unrelated medium-priority work pre-empts the holder, delaying the high thread indirectly. Priority inheritance repairs that specific chain by lending the holder the waiter's priority until release; it does not create fairness among equal waiters, which is the separate bounded-waiting requirement. Ownership is what makes inheritance possible at all — the system must know whose priority to raise — and it is also why releasing another thread's mutex is invalid rather than clever.`,
      },
      {
        title: "Peterson software lock for two, and test-and-set spinlock for many",
        body: `Peterson algorithm solves the two-process critical-section problem with ordinary flags and a turn variable. Process i sets flag i true, sets turn to the other process j, then waits while flag j is true and turn equals j; after the section it sets flag i false. Mutual exclusion proof sketch: if both were inside, both flags would be true. Consider the later of the two turn assignments for those entries, say process i sets turn to j last. Process j set flag j true before its own earlier turn assignment, so flag j is true when i later tests, and turn still equals j because i was the last setter. Process i therefore sees flag j true and turn equals j and must wait, contradicting i being inside. Progress: if only i wants entry, flag j is false so i enters; if both want entry, the process that did not set turn last passes its test while the last setter waits, so the section is not needlessly empty. Bounded waiting: a waiting last setter can be bypassed at most once, because when the other process next requests entry it sets turn back to the waiter, making the waiter condition turn equals other false and admitting the waiter before the other can pass. Test-and-set takes a different route: hardware atomically reads a lock word and writes one, returning the old value. A spinlock loops while test-and-set returns one, enters when it returns zero and leaves the word one, and unlocks by storing zero. Peterson needs exactly two entrants and correct ordering of ordinary loads and stores; test-and-set works for any number of contenders but busily spins and has no fairness queue, so a loser can be starved by repeated winners.`,
      },
      {
        title: "Semaphores: permits, queues and handoff",
        body: `wait (P/down) atomically consumes a permit or blocks the caller on the semaphore's queue; signal (V/up) releases a permit, waking one waiter if any (FIFO under the usual convention). A counting semaphore initialised to N models N identical units — buffer slots, frames, permits. A binary 0/1 semaphore can gate a single entry, but it is not a mutex: no ownership, so a different thread may signal it — precisely what event ordering needs, where one thread signals “the item is ready” and another waited for that fact. Example: S = 2 admits two waiters; the third queues; a signal hands the permit directly to the queued waiter (value stays 0, queue shrinks), while a signal with nobody waiting raises the value. Value alone under-describes state — queued waiters and their order are part of every trace, and non-atomic wait could hand one permit to two threads.`,
      },
      {
        title: "Bounded buffer: reserve the permit, then take the lock",
        body: `Buffer of N slots: mutex = 1 guards the structure; empty = N counts free slots; full = 0 counts items. Producer: wait(empty); wait(mutex); insert; signal(mutex); signal(full). Consumer mirrors: wait(full); wait(mutex); remove; signal(mutex); signal(empty). Order is the safety property. Waiting for a slot/item before mutex means nobody sleeps while holding the lock the other side needs to create a slot or consume an item. Taking mutex first deadlocks when the buffer is full: producer holds mutex blocked on empty = 0, consumer blocks on mutex — circular wait over a full buffer (traced below). signal(full) comes after releasing mutex so consumers only see completely inserted items. General pattern: reserve the resource permit first, hold the structural lock briefly second. Swapping just the first two producer lines converts a correct protocol into a deadlocking one — order, not the semaphore set, is the difference.`,
      },
      {
        title: "Readers–writers and dining philosophers: the classical traps",
        body: `Readers may read simultaneously; writers need exclusivity against readers and writers. Reader-preference admits new readers whenever any reader is active, so a continuous reader stream starves a waiting writer indefinitely despite perfect exclusion. Writer-preference starves readers symmetrically; fair queueing bounds both waits. Dining philosophers: five diners, each eating needs both adjacent single-instance forks; the naive take-left-then-right rule, when all arrive together, leaves each holding one fork and waiting for the next — circular wait, deadlock. Fixes break a deadlock condition: global fork ordering (take lower-numbered first; the last diner takes right fork first, so all-hold-one is unreachable), at most N−1 competitors, an arbitrator, or a monitor admitting a diner only when both neighbours are not eating. Lesson common to both: check progress per class and per participant, not merely the absence of simultaneous conflicting access. The mechanism behind reader-preference starvation is worth seeing step by step: a writer waiting for exclusivity needs the active-reader count to reach zero, but reader-preference admits each new reader immediately, so under a continuous stream of short reads that count never reaches zero during any window the writer can seize. The writer is not blocked by a deadlock cycle — readers keep completing — which is precisely why it is classified as indefinite postponement amid progress. Flipping the preference merely moves the indefinite wait to readers, so a fair scheme needs a turnstile or queue in which a waiting writer stops new readers from joining ahead of it.`,
      },
      {
        title: "Monitors and condition variables: while, never if",
        body: `A monitor bundles shared data with its operations and grants implicit mutual exclusion — one thread in monitor code at a time — so protection is structural. Condition variables sleep a thread until a predicate may hold: lock; while predicate false, wait (atomically releasing the lock while asleep, re-acquiring before return); act; unlock. The while is mandatory. A wake-up proves nothing about the predicate now: a competing thread may have consumed the resource (two consumers, one item, one signal — the loser must re-sleep, not act on an empty buffer), or the wake-up may be spurious. An if-test acts on a stale assumption. Contrast with semaphores: a signal there transfers a permit count; a condition signal transfers nothing, it merely permits re-checking under the lock. Treating wake-up as resource ownership double-serves one item to two threads — the canonical monitor bug questions are built on.`,
      },
    ],
    worked: [
      {
        title: "Lost update on x = 5, then the mutex repair",
        body: `x = 5. Unprotected, each thread expands x = x + 1 (expected 7): T1 loads 5; T2 loads 5; T1 computes 6; T2 computes 6; T1 stores 6; T2 stores 6. Final 6 — one increment lost, and 6 occurs in no sequential execution. Repair with a mutex around the whole read-modify-write: T1 atomically acquires; loads 5, computes 6, stores 6 while T2's acquire blocks; T1 releases. T2 acquires; loads 6 (not 5), computes 7, stores 7; releases. Final 7 under every interleaving. What changed is not arithmetic but the legal interleavings: one thread's three steps can no longer interleave with the other's. That sentence is the entire content of mutual exclusion for this example, and the template for locating lost updates in any shared update.`,
      },
      {
        title: "Semaphore trace: value, handoff and queue",
        body: `S starts 2, no waiters, FIFO queue. A waits: 2→1, proceeds. B waits: 1→0, proceeds. C waits: value 0, C blocks, queue [C]. D waits: D blocks, queue [C, D]. A signals: permit hands to C, C consumes and proceeds; value stays 0, queue [D]. C signals (finishing): hands to D; value 0, queue empty. B signals with nobody waiting: value 0→1 (no handoff target, so the count rises). D signals, nobody waiting: value 1→2, initial state restored. Two regimes read off the trace: signal-with-waiters transfers a permit (value unchanged, queue shrinks by one); signal-without-waiters increments the value. Any trace answer that reports only the integer and not the queue has discarded half the state.`,
      },
      {
        title: "Bounded buffer N = 2: one ordering deadlocks, the other runs",
        body: `Initial: buffer full, empty = 0, full = 2, mutex = 1. Wrong order (producer takes mutex, then waits empty): producer acquires mutex (0); waits empty = 0 and blocks holding mutex. Consumer waits full (2→1), then waits mutex — blocked by the producer. Producer awaits a free slot only the consumer can create; consumer needs the mutex the producer holds while waiting: deadlock on a full buffer. Correct order from the same state: consumer waits full (2→1), acquires mutex, removes an item, releases mutex, signals empty (0→1). Producer now waits empty successfully (1→0), acquires mutex, inserts, releases, signals full (1→2). No thread ever blocks while holding mutex, so the consumer can always enter and make progress. One swapped pair of lines is the whole distance between deadlock and correct operation.`,
      },
      {
        title: "Five philosophers: circular wait, then ordered repair",
        body: `Forks F0..F4; Pi eats only with both adjacent forks, naive rule left then right. Simultaneous hunger: P0 holds F0, P1 holds F1, P2 holds F2, P3 holds F3, P4 holds F4 (each left fork is the neighbour's right). Each then waits for its right fork, held by that neighbour: five holds, five waits, a perfect cycle — nobody eats, nothing releases, deadlock. Repair by global ordering — acquire the lower-numbered fork first. P4's forks F4 and F0 mean P4 takes F0 first. P0 also wants F0 first. Race outcome: one blocks holding nothing; the F0 holder proceeds to its second fork, eats, releases both, and progress cascades. Nobody got faster; the all-hold-one state became unreachable because acquisition orders can no longer ascend cyclically. Ordering breaks circular wait — the same lever as global lock ordering in the deadlock chapter and in real systems generally.`,
      },
      {
        title: "Variant trace: priority inversion, then inheritance",
        body: `Priorities, highest first: H, then M, then L. One mutex guards a shared queue; only L touches it first. Step 1: L acquires the mutex and begins updating the queue. Mutual exclusion is intact; exactly one thread is inside. Step 2: H arrives, becomes ready, and the scheduler pre-empts L to run H, because H outranks everyone ready. Step 3: H tries to acquire the mutex, finds L holding it, and blocks. H is now waiting, not ready: its high priority cannot be spent from inside a wait queue. Step 4: the CPU is free, so the scheduler chooses among ready threads. M, newly ready at middle priority, outranks the still-ready L, so M runs. Step 5: M executes a long CPU-bound burst without touching the mutex. L remains ready but unrun, so L cannot finish its update or release the lock. H remains blocked on a lock whose holder is being delayed by M. This is the inversion in one sentence: H waits indirectly on M. Step 6, without any repair: M eventually blocks or finishes, L finally resumes, completes the update and releases, H moves waiting→ready, is dispatched, acquires and proceeds. Nothing was corrupted and nothing deadlocked; H was simply delayed past work it outranks. Step 7, repeat the same trace with priority inheritance switched on: at step 3, the moment H blocks on L's mutex, L inherits H's priority. At step 4 L now outranks M, so the scheduler resumes L first; L releases quickly and drops back to its own priority, H becomes ready, and H is dispatched promptly. Step 7's lesson: inheritance did not speed L's own work, admit a second thread into the section, or age anyone in a queue. It repaired exactly one broken link — the holder's scheduling priority while a higher-priority waiter depends on it — which is why it is the textbook answer to inversion traces and the wrong answer to starvation traces, where the waiter is ready and merely passed over.`,
      },
      {
        title: "Peterson trace for two contenders",
        body: `Shared state initially flag0 = false, flag1 = false, turn = 0. Process P0 runs first. Step 1: P0 sets flag0 true. Step 2: P0 sets turn = 1, politely yielding the next turn to P1. Step 3: P0 tests flag1; it is false, so the wait condition flag1 true and turn equals 1 is false and P0 enters the critical section. While P0 is inside, P1 requests entry. Step 4: P1 sets flag1 true. Step 5: P1 sets turn = 0. Step 6: P1 tests flag0 true and turn equals 0; both are true, so P1 spins outside. Step 7: P0 leaves the section and sets flag0 false. Step 8: P1 retests; flag0 is now false, P1 enters. Check the properties in this trace: P0 and P1 were never simultaneously inside, P1 was not made to wait when the section became empty and remained its only contender, and P1 suffered only the one P0 entry already in progress. The busy loop is still a spin wait, and on modern hardware the proof also needs the loads and stores not to be reordered into a different algorithm; shared-variable source order alone is not a hardware guarantee.`,
      },
      {
        title: "Test-and-set spinlock trace, including the fairness gap",
        body: `Lock word L starts 0, meaning free, and test-and-set atomically returns the old L and installs 1. Threads T1 and T2 contend, then T3 arrives. Step 1 at time 0: T1 calls test-and-set, receives old value 0 and installs 1; receiving 0 means T1 acquired the lock and it enters the critical section. Step 2: T2 calls test-and-set, receives old value 1 and installs 1 again; receiving 1 means failure, so T2 spins and retries. Step 3: T3 also receives 1 and spins. Step 4: T1 finishes and stores L = 0. Step 5: T2 retries first, receives old value 0, installs 1, and enters. Step 6: T2 finishes and stores L = 0. Step 7: T3 retries, receives 0, installs 1, and enters. Every entry was won by a zero return, and no thread entered while L held 1 before its successful atomic operation. The fairness gap is step 5 ordering: if T3 retry had won the instant after step 4, T2 would wait through another entry, and repeated losses are possible because test-and-set provides atomicity, not a queue. That is why spinlocks suit very short holds on concurrently running threads and why bounded waiting must be proved separately, not inferred from atomicity.`,
      },
    ],
    exam: [
      {
        question: `X starts 5; two threads do x = x + 1 as load/add/store, unsynchronised. The lost-update outcome is: A) 7. B) 6. C) 5. D) 10.`,
        answer: `Correct: B. Both load 5 before either stores; both store 6 — a result no sequential execution gives. A is the correct sequential result. C needs both increments lost. D misreads the addend.`,
      },
      {
        question: `Exclusion always holds, but the fastest thread always re-acquires and another waits forever. Violated: A) Mutual exclusion. B) Bounded waiting. C) Load atomicity. D) Nothing — exclusion suffices.`,
        answer: `Correct: B. Never two inside (exclusion fine), but the waiter faces no bound on others' entries. A fails by construction. C mislocates a policy flaw in an instruction. D is the fallacy: the three requirements are independent.`,
      },
      {
        question: `Why wait(empty) before wait(mutex) in the producer? A) Speed. B) Never block holding mutex while the consumer needs it to free a slot. C) Alphabetical rule. D) To signal full first.`,
        answer: `Correct: B. Permit-first ordering means a blocked producer holds no lock; the consumer can always proceed and signal empty. A misses the safety point. C is not a rule. D reverses publication: full is signalled after insertion.`,
      },
      {
        question: `After a condition-variable wake-up, why re-test in a while loop? A) Wake-up transfers the resource. B) Another thread may have consumed it, or the wake-up is spurious. C) Condition variables cannot wake. D) The mutex is gone after wake-up.`,
        answer: `Correct: B. Signalling permits re-checking; it reserves nothing. A confuses condition signals with semaphore permits. C contradicts the mechanism's purpose. D fails because wait re-acquires the mutex before returning — under which the predicate must be re-tested.`,
      },
      {
        question: `Shared x is 5. Thread T1 executes compare-and-swap expecting 5 and installs 6, succeeding. Thread T2 then executes compare-and-swap expecting 5, hoping to install 6. What happens? A) T2 writes 6 anyway and one update is lost. B) The compare fails, x stays 6, and T2 retries by re-reading 6 before installing 7. C) T2 blocks forever. D) x becomes 10.`,
        answer: `Correct: B. Compare-and-swap is indivisible: compare-with-expected and install happen as one atomic step, so T2's expected 5 no longer matches the actual 6, the operation fails without changing x, and the retry loop re-reads the fresh value. A describes the unsynchronised load-add-store race, which CAS exists to prevent — there is no window in which T2 can act on the stale 5. C confuses a failed CAS retry loop with blocking on a lock; CAS never sleeps the thread. D misreads the operation as addition of the installed value to the current one rather than replacement after a successful compare.`,
      },
      {
        question: `Both Peterson flags are true and P1 was last to assign turn = 0. Process i waits while the other flag is true and turn equals the other index. Which statement is correct? A) P0 waits and P1 enters, because turn = 0 names P0 as the waiter. B) P1 waits, because P1 sees flag0 true and turn equals 0, while P0 sees turn not equal to 1 and can enter. C) Both enter because both flags are true. D) Both wait forever, so progress fails.`,
        answer: `Correct: B. For P1 the other index is 0, so its condition is flag0 true and turn equals 0, both true after it set turn last, and it stays outside. For P0 the condition needs turn equals 1, which is false, so P0 can enter. A reverses who is blocked by the last assignment. C mistakes both wanting entry for both passing their tests. D contradicts progress: exactly the non-last setter is admitted.`,
      },
      {
        question: `A spinlock word is 0. T1 test-and-set returns 0. T2 test-and-set returns 1. T1 stores 0 and T2 immediately test-and-sets again. Result? A) Both are inside. B) T1 held the lock, T2 spun, then T2 acquires on receiving 0. C) T2 blocks in a queue. D) The lock becomes 2.`,
        answer: `Correct: B. A zero return grants acquisition and installs 1; a one return means the attempt failed and the spinner retries. After T1 stores 0, T2 next atomic operation can receive 0, install 1 and enter. A would require two zero returns before a release. C describes a queued blocking lock, not a spinlock. D misreads a binary lock word as a counter.`,
      },
    ],
    cheat: [
      "Expand x = x + 1 to load/add/store; interleavings lose updates.",
      "Correct = exclusion + progress + bounded waiting; verify all three separately.",
      "Mutex: owned, atomic; spinlock polls, blocking mutex sleeps. CAS retries on failure.",
      "Semaphore: wait consumes permit or blocks; signal hands permit to waiter or increments.",
      "Buffer: empty = N, full = 0, mutex = 1; permit first, lock second — never block holding mutex.",
      "Reader preference starves writers (and vice versa); exclusion ≠ fairness.",
      "Condition variables: while (!predicate) wait; re-check after every wake-up.",
      "Deadlock = circular permanent block; starvation = indefinite wait amid progress.",
      "Peterson, two entrants only: set own flag true, set turn to other, wait while other flag true and turn = other.",
      "Test-and-set spinlock: return 0 acquires and installs 1, return 1 retries; atomicity gives no fairness queue.",
      "Semaphore handoff: signal with waiters keeps value and shrinks FIFO queue; signal without waiters increments value.",
      "Dining philosophers break circular wait: take lower-numbered fork first, or admit at most N-1 competitors.",
    ],
    recap: `Synchronisation begins where concurrent accesses interleave at machine-step granularity, as the lost update shows. A correct critical section must simultaneously exclude concurrent insiders, progress when empty, and bound waiting — each failing independently. Mutexes give owned atomic exclusion over hardware read-modify-write primitives; semaphores count permits without ownership, suiting resource pools and event signalling. The bounded buffer makes operation order a safety property: reserve the permit before the structural lock or deadlock becomes reachable. Readers–writers and dining philosophers expose starvation and circular wait, while monitors make exclusion structural and demand predicate re-checking after every wake-up.`,
    code: {
      title: "Bounded buffer with semaphores in Python",
      language: "python",
      code: `import threading

mutex = threading.Semaphore(1)
empty = threading.Semaphore(2)
full = threading.Semaphore(0)
buffer = []

def produce(item):
    empty.acquire()
    mutex.acquire()
    buffer.append(item)
    mutex.release()
    full.release()

def consume():
    full.acquire()
    mutex.acquire()
    item = buffer.pop(0)
    mutex.release()
    empty.release()
    return item

produce(1)
produce(2)
print(consume(), buffer)`,
      explanation: "Permit-before-lock is the invariant: empty/full are waited on before mutex is touched, so no thread sleeps holding the lock the other side needs. empty starts at capacity 2, full at 0 — the textbook initialisation.",
    },
    diagram: {
      title: "Bounded buffer: permits around the critical section",
      caption: "Both sides wait for a permit before acquiring mutex, so a blocked thread never holds the lock needed to unblock it.",
      mermaid: `flowchart LR
  P[Producer] --> E["wait empty"]
  E --> M1["wait mutex"]
  M1 --> B[(Buffer)]
  B --> M2["signal mutex"]
  M2 --> F["signal full"]
  C[Consumer] --> F2["wait full"]
  F2 --> M3["wait mutex"]
  M3 --> B
  B --> M4["signal mutex"]
  M4 --> E2["signal empty"]`,
    },
  },
  "gate-cs-operating-systems-deadlocks-conditions-resource-graphs-banker-s-algorithm-recovery": {
    intro: `Picture two cars entering a one-lane bridge from opposite ends and meeting head-on in the middle. Each waits for the other to clear the lane, and neither can move forward or back out easily once trapped. Deadlock is a set of processes permanently blocked, each holding a resource the next needs and waiting for one the following holds, so none can proceed or release. One person holding room 1's only key while awaiting room 2's key, mirrored by a second, is the entire trap in miniature. This chapter characterises it exactly: the four Coffman conditions, resource-allocation and wait-for graphs with the instance-count rule for cycles, and the four responses — prevention by breaking a condition, avoidance by admitting only safe requests (Banker's algorithm, traced number by number), detection, and recovery by termination, pre-emption or rollback. The discipline throughout is keeping three states distinct: safe, unsafe-but-not-deadlocked, and deadlocked now.`,
    foundations: `Resources have one or several identical instances (mutexes, printers, frames). Processes request, acquire, use, release, and block when ungranted. Coffman conditions, all necessary: mutual exclusion (a resource is non-shareable), hold-and-wait (holding while requesting more), no pre-emption (resources cannot be seized), circular wait (a cycle of waits). Break any one permanently and classical deadlock cannot occur. Resource-allocation graph: circles are processes, squares are resource types; process→resource is a request, resource→process is an assignment. One instance per type: cycle iff deadlock. Multiple instances: cycle necessary, not sufficient (a free instance or finishing outsider may resolve it). Banker data: Available (free per type), Max (declared maximum per process), Allocation (held), Need = Max − Allocation, all compared componentwise — every type must fit, never a summed total. Safety test: Work starts at Available; a finishable process returns its Allocation to Work. Unsafe = no guaranteed completion order under declared maxima; deadlocked = current waits already block permanently. Detection uses current outstanding Request, not Need.`,
    concepts: [
      {
        title: "Circular waiting is what freezes a system",
        body: `Deadlock happens when a set of processes each holds a resource and waits for another resource held by someone else in the same set. Four conditions must all hold: mutual exclusion, hold-and-wait, no preemption, and circular wait. Break any one and deadlock becomes impossible.

The OS can prevent deadlocks by refusing one condition, avoid them by checking every request against a safe state, detect them after the fact, or ignore them. Banker's algorithm is avoidance: before granting a request, pretend to grant it and ask whether every process can still finish in some order. Work starts as the available resources; a process can finish if its remaining Need is at most Work, and then it releases its Allocation back to Work. If every process finishes, the state is safe.

\`\`\`widget
{"kind":"banker"}
\`\`\`

**Try it.** Try P1 first: if its Need does not fit Work the lab rejects it. Find a safe sequence such as P1, P3, P4, P0, P2, then reset and try starting with P0 to see why order matters.`,
      },
      {
        title: "Start here, in plain words: two guests, two keys, nobody moves",
        body: `A small hotel has two rooms, red and blue, and each room's only key opens it. Guest Ana takes the red key and settles in, then decides she also wants the blue room tonight. Guest Ben, in the mirrored situation, holds the blue key and also wants red. A small trace, formal names afterwards: step 1, Ana holds the red key. Step 2, Ben holds the blue key. Step 3, Ana asks the desk for the blue key and waits, still holding red. Step 4, Ben asks for red and waits, still holding blue. Step 5, the desk has no further key to give either guest, Ana cannot enter blue until Ben releases it, and Ben cannot enter red until Ana releases it. Nobody is working, nobody can be helped by waiting longer, and the only exits are someone giving up a key or the desk taking one back. Now the formal names for the four ingredients that had to coincide: each key can be held by only one guest at a time (mutual exclusion); each guest holds one resource while waiting for another (hold-and-wait); the desk never seizes a key from a guest mid-stay (no pre-emption); and the waiting links loop back on themselves, Ana needing Ben needing Ana (circular wait). Remove any one ingredient permanently — hand out both keys together, let the desk reclaim a key, give every guest a numbered order she must follow — and this exact trap cannot form. The whole chapter is learning to spot those four ingredients, and to refuse to call a merely uncomfortable situation a deadlock until all four plus the instance counts have been checked.`,
      },
      {
        title: "Why the trap needs all four locks on the door",
        body: `All four must hold together for the trap to close: exclusion (one key per room), hold-and-wait (keys held while awaiting), no pre-emption (keys cannot be seized), circular wait (A waits on B waits on A). Prevention permanently removes one: share where genuinely safe (rare — read-only data); request everything at once or release before re-requesting (breaks hold-and-wait, costs utilisation, invites starvation for popular resources); allow seizure plus rollback of restorable resources (breaks no-pre-emption, impossible for a printer mid-page); impose a global acquisition order on resource types (breaks circular wait — waits only ascend the order and can never cycle back). Each lever's price is structural and permanent, unlike avoidance's per-request check. With any condition structurally absent, deadlock is impossible however careless the code — necessity is joint, so one absence suffices for safety. Why prevention is not free is itself examinable. Breaking hold-and-wait by demanding every resource before starting means a process that truly needs a popular device only briefly must still seize everything else first, holding scarce resources idle, lowering concurrency, and — when the full set is rarely free at once — risking indefinite wait for a process that can never assemble its set while others keep arriving, which is starvation created by the prevention rule itself. Breaking no-pre-emption works only where state can be saved and restored faithfully: a pre-empted computation rolled back to a checkpoint can resume, but a printer seized mid-page or a device operation with external side effects cannot be un-happened, so seizure plus rollback is a real option for CPU-like and checkpointable resources and a fiction for uninterruptible ones. Breaking circular wait by a global order is the cheapest lever where it applies because it costs no idle holding, which is why lock ordering is the first advice in real systems and the dining-philosophers repair in the synchronisation chapter. A strong answer names which condition a proposed scheme breaks and then prices that break; naming the condition alone is half an answer.`,
      },
      {
        title: "Resource-allocation graphs: count instances before concluding",
        body: `Circles process, squares resource type. Direction first: process→resource is a request, resource→process an assignment; reversing either inverts the graph's meaning. Then count instances. Single instance each: P1 holds R1 awaits R2, P2 holds R2 awaits R1 — the cycle P1→R2→P2→R1→P1 is necessary and sufficient for deadlock, no alternative instance or rescuer existing. Multiple instances: the same-looking cycle proves nothing alone — R2 may have a free second instance satisfying P1, or an outsider may finish and release one (both traced below). Example of the trap: questions draw by type and expect you to consult instance counts and Available before pronouncing. “cycle iff deadlock” stated without establishing single-instance resources is an unjustified claim, full stop.`,
      },
      {
        title: "Wait-for graphs: the skeleton, single-instance only",
        body: `Contract out the resource squares: edge Pi→Pj means Pi waits for a resource Pj holds. In the single-instance model a cycle here is deadlock — the two-process example collapses to P1→P2→P1. Longer cycles read identically, one wait per edge. Limits follow the same instance rule: with several instances a waiter may await a type with multiple holders, edges fan out, and cycles become suggestive rather than conclusive — which is why multi-instance detection works from numeric Allocation/Request tables. Example: a process waiting on a currently free resource has no holder edge and cannot belong to any wait-for cycle, however long it waits. Wait-for graphs inherit every caveat of the resource-allocation graph with the squares removed; they add readability, not new proof power.`,
      },
      {
        title: "Safe, unsafe, deadlocked: avoidance's conservatism",
        body: `Avoidance grants a request only if the resulting state is safe: some ordering exists where each process can obtain its remaining declared needs from the free pool plus earlier finishers' releases, complete and release all. One witnessed ordering proves safety; exhaustive failure proves unsafe under the model. Unsafe is not deadlocked: processes may never issue their declared maxima, and an unsafe system can run to completion uneventfully — avoidance protects against every permitted claim because it cannot foresee which will arrive. A safe state, with maxima honoured and only safe grants admitted, cannot deadlock. Example: abundant free resources today do not make granting automatically safe; the question is always whether a completion order survives the tentative allocation. “enough free right now” is not avoidance at all. Keep the three states apart with one concrete contrast. Suppose a tentative grant passes the availability check but fails the safety test, so the state becomes unsafe if granted. In that unsafe state no process is necessarily blocked at all: the failure is a statement about guarantees — there exists a way for the declared maxima to arrive, step by step, that ends with every process unable to obtain its next need from what is free plus what finishers would release. If the processes instead request less than their maxima, finish early, or release in a friendly order, the identical unsafe state completes with no deadlock ever occurring. Deadlocked, by contrast, is a statement about the present: current outstanding requests cannot be satisfied from free resources plus any sequence of completions, the detection algorithm marks nobody further, and in the single-instance picture the wait-for graph already contains its cycle. Unsafe therefore justifies refusal at grant time, deadlocked justifies recovery after the fact, and confusing them produces two opposite errors: aborting healthy processes in an unsafe-but-running system, and granting recklessly in a safe-looking system because nobody happens to be blocked yet.`,
      },
      {
        title: "Banker's algorithm: safety test plus request algorithm",
        body: `Need = Max − Allocation per process. Safety: Work = Available, Finish all false; repeatedly select an unfinished process whose entire Need vector is componentwise ≤ Work (one short type disqualifies it), mark finished, add its Allocation (not Need, not Max) to Work, record the sequence; all finished ⇒ safe, stuck ⇒ unsafe. Request by Pi: check Request ≤ Need of Pi (else exceeds declared maximum — an error); check Request ≤ Available (else Pi waits, no state change); tentatively allocate (Available and Need decrease, Allocation increases); safety-test the tentative state; commit iff safe, else roll back exactly and wait. The classic table and both a grant and a wait are traced below. Handing back Need in the safety test fabricates resources never held and corrupts every subsequent comparison.`,
      },
      {
        title: "Detection and fair recovery",
        body: `Detection allows deadlocks, then checks periodically: Work = Available; a process whose current outstanding Request fits componentwise is marked finishable and returns its Allocation; unmarked processes are the deadlocked set (multi-instance case). Request ≠ Banker's Need — substituting matrices is a systematic error. Recovery: terminate all deadlocked processes, or one at a time re-checking after each abort; pre-empt resources from a victim rolled back to a checkpoint; or roll back to a safe prior state. Victim choice minimises cost — work done, resources held, restart cost, priority — and must remember past victimisations: repeatedly rolling back the same process starves it without progress. Example below: one abort frees the cycle and re-detection verifies emptiness. Pre-emption presupposes restorable state; an uninterruptible device operation cannot be seized safely. Why the detection marking is sound, in one induction: initially Work is exactly what is free. Any marked process can obtain its current outstanding Request because that vector fits componentwise in Work, so it can run to completion under the model and genuinely will release its Allocation, which is why adding Allocation to Work never invents resources. Each newly marked process therefore extends the set of processes that can finish with real releases. If the loop stalls with unmarked processes, no unmarked process can be first to finish — its Request exceeds Work however the marked ones are ordered — so the unmarked set is exactly the set that cannot complete on current requests. That is the numerical counterpart of the single-instance cycle rule, and it explains why detection needs current Request vectors: substituting declared Need would mark processes finishable only after future requests they may never make, corrupting the induction.`,
      },
    ],
    worked: [
      {
        title: "Cycles: single instance proves, multiple instances merely warn",
        body: `Part A: R1, R2 one instance each. P1 holds R1, requests R2; P2 holds R2, requests R1. Cycle P1→R2→P2→R1→P1. Neither releases while blocked, no spare instance, no outsider: deadlock, necessarily and sufficiently. Part B: R2 has two instances; P2 holds one, the second is free (Available ≥ 1 for R2). The type-drawn cycle looks identical, but P1's R2 request is immediately satisfiable: P1 proceeds, finishes, releases R1, P2 completes. No deadlock — instance count and Available overturned the cycle. Part C: R2's second instance is held by outsider P4, waiting for nothing new. P4 finishes, releases R2; P1 then proceeds and releases R1 in turn. Resolution again without any cycle member being rescued from a true deadlock. Verdict procedure: instances → Available → finishable outsiders → only then pronounce.`,
      },
      {
        title: "Banker safety test on the classic table",
        body: `Available (3,3,2) over A,B,C. Needs (Max−Allocation): P0 (7,4,3) from Allocation (0,1,0), Max (7,5,3); P1 (1,2,2) from (2,0,0)/(3,2,2); P2 (6,0,0) from (3,0,2)/(9,0,2); P3 (0,1,1) from (2,1,1)/(2,2,2); P4 (4,3,1) from (0,0,2)/(4,3,3). Work = (3,3,2). P1 Need (1,2,2) fits; Work += (2,0,0) = (5,3,2). P3 (0,1,1) fits; Work += (2,1,1) = (7,4,3). P4 (4,3,1) fits; Work += (0,0,2) = (7,4,5). P0 (7,4,3) fits; Work += (0,1,0) = (7,5,5). P2 (6,0,0) fits; Work += (3,0,2) = (10,5,7). All finished: safe sequence P1, P3, P4, P0, P2, state safe. Each step compared componentwise and added Allocation only.`,
      },
      {
        title: "Request algorithm: grant, wait, and error cases",
        body: `Same initial state, proven safe above. Case 1 — P0 requests (1,0,0): ≤ Need P0 (7,4,3) yes; ≤ Available (3,3,2) yes. Tentative: Available (2,3,2), P0 Allocation (1,1,0), P0 Need (6,4,3). Safety with Work (2,3,2): P1 (1,2,2) fits → Work (4,3,2); P3 (0,1,1) fits → (6,4,3); P0 (6,4,3) fits → (7,5,5); P2 (6,0,0) fits → (10,5,7); P4 (4,3,1) fits. Safe: commit. Case 2 — P4 requests (4,0,0): ≤ Need P4 (4,3,1) yes, but A: 4 > Available 3, so P4 waits; no tentative change, no test. Case 3 — P1 requests (2,0,0) though Need P1 is (1,2,2): exceeds declared maximum on A, an error regardless of availability. In Case 1 free units existed, yet the tentative safety test — not availability — decided the grant.`,
      },
      {
        title: "Detection cascade, then one-victim recovery",
        body: `Resources A, B. Available (0,0). P1 Allocation (1,0), Request (0,1). P2 Allocation (0,1), Request (1,0). P3 Allocation (1,0), Request (0,0). Detection: Work (0,0). P3's Request (0,0) fits trivially; mark P3, Work += (1,0) = (1,0). P2's Request (1,0) fits; mark P2, Work = (1,1). P1's Request (0,1) fits; mark P1, Work = (2,1). All marked: no deadlock — P3 finishing cascades releases despite the P1–P2 apparent cycle. Variant: P3's Request is (0,1) instead. Nothing fits Work (0,0); the set {P1, P2, P3} is deadlocked — certified numerically, where cycle-spotting in state one could not decide. Recovery: abort the cheapest victim (least work done, fewest held, no repeat victimisation), say P2. B frees: Work (0,1); P1's (0,1) fits, finishes, frees A; P3's (0,1) fits. Re-detection: empty set. One well-chosen abort, not three.`,
      },
      {
        title: "Variant: Banker denial — resources free, request refused",
        body: `Two resource types A and B, three processes. Allocation: P1 (1,0), P2 (0,1), P3 (1,1). Declared Max: P1 (3,1), P2 (1,2), P3 (2,1). Need is Max minus Allocation, componentwise: P1 (2,1), P2 (1,1), P3 (1,0). Available is (1,1). Step 1, establish the starting state is safe: Work starts (1,1). P3's Need (1,0) fits componentwise (1 at most 1 on A, 0 at most 1 on B), so P3 can finish and Work becomes (1,1) plus P3's Allocation (1,1) = (2,2). P2's Need (1,1) fits, Work becomes (2,3). P1's Need (2,1) fits, Work becomes (3,3). A safe sequence P3, P2, P1 exists, so the starting state is safe. Step 2, the request: P1 asks for (1,1). First check, Request at most Need for P1: (1,1) against (2,1), yes on both types. Second check, Request at most Available: (1,1) against (1,1), yes exactly. By availability alone the grant looks harmless — this is the point of the variant. Step 3, allocate tentatively: Available becomes (0,0); P1's Allocation becomes (2,1); P1's Need falls to (1,0). Nothing else changes. Step 4, safety-test the tentative state: Work is (0,0). P1 needs (1,0): A is short. P2 needs (1,1): both are short. P3 needs (1,0): A is short. No process can be first to finish, the loop stalls immediately, and the tentative state is unsafe. Step 5, the decision: roll the tentative allocation back exactly — Available returns to (1,1), P1 returns to Allocation (1,0) and Need (2,1) — and make P1 wait. The refusal message is not "resources do not exist", since (1,1) was free; it is "granting would destroy the guaranteed completion order". Step 6, read the state honestly: P1 waiting after a denial is not a deadlock. P3 and P2 are not blocked, the original safe sequence still describes a way the system can complete under the maxima, and if the processes in fact request less than their maxima the system may finish without ever approaching the unsafe state. Denial protected a guarantee; it did not assert a present paralysis. That separation — free resources, refused request, safe state preserved, nobody deadlocked — is the whole avoidance idea in one trace.`,
      },
    ],
    exam: [
      {
        question: `Multiple instances per type and a cycle is present. Deadlock is: A) Certain. B) Not guaranteed — check instances, availability, finishable outsiders. C) Impossible. D) Same as unsafe.`,
        answer: `Correct: B. Multi-instance cycles are necessary, not sufficient. A misapplies the single-instance rule. C forgets fully-held cycles deadlock. D conflates graph shape with Banker safety under declared maxima.`,
      },
      {
        question: `An unsafe Banker state means: A) Processes are deadlocked now. B) No completion order is guaranteed under declared maxima. C) Available is zero. D) A maximum was exceeded.`,
        answer: `Correct: B. Unsafe = safety test fails under declared claims; actual requests may never arrive. A is the central conflation this chapter warns against. C: available can be positive. D is caught by the request algorithm's first check, a different event.`,
      },
      {
        question: `Max (5,4,2), Allocation (2,1,2). Need is: A) (7,5,4). B) (3,3,0). C) (2,1,2). D) (5,4,2).`,
        answer: `Correct: B. Componentwise Max − Allocation = (3,3,0). A adds. C repeats Allocation. D repeats Max, ignoring holdings — the error that poisons later safety comparisons.`,
      },
      {
        question: `A process is marked finishable in the safety test. Work increases by: A) Its Need. B) Its Max. C) Its Allocation. D) Available again.`,
        answer: `Correct: C. Finishers release what they hold. A returns resources never held. B double-counts the held portion. D creates instances from nothing each iteration.`,
      },
      {
        question: `A Banker safety test fails on the current state, yet no process is blocked on an outstanding request and several can still run. The correct description is: A) The system is deadlocked and a victim must be aborted now. B) The state is unsafe, meaning no safe completion order is guaranteed under the declared maxima, although actual requests may let it complete. C) Available must be the zero vector. D) Some process exceeded its declared maximum.`,
        answer: `Correct: B. Unsafe is a failed guarantee under declared maxima, computed from Need = Max − Allocation; it is not a statement about present blockage, which is what detection on current Request would certify. A applies recovery, the deadlocked-state response, to a healthy running system and would abort processes that may finish uneventfully. C is unnecessary: available resources can be positive while every process still needs a type that is exhausted, which is exactly how safety tests stall. D is a different event caught by the request algorithm's first check against Need, and nothing in the scenario asserts an over-claim.`,
      },
    ],
    cheat: [
      "Coffman (all four): exclusion, hold-and-wait, no pre-emption, circular wait. Break one to prevent.",
      "RAG: P→R request, R→P assignment. One instance: cycle iff deadlock. Many: cycle necessary only.",
      "Wait-for: waiter → holder; single-instance cycle indicates deadlock.",
      "Need = Max − Allocation, componentwise. Safety adds Allocation of finishers to Work.",
      "Safe ≠ currently quiet; unsafe ≠ deadlocked. Three distinct states.",
      "Request: ≤ Need? ≤ Available? Tentative allocate, safety-test, commit or roll back.",
      "Detection uses current Request, not Need; unmarked = deadlocked set.",
      "Victim choice: minimise cost, remember rollbacks — same victim starves.",
      "Prevention breaks one Coffman condition permanently: share safely, request all at once, allow seizure, or order resources.",
      "Multi-instance cycle is a warning only: check Available and finishable outsiders before declaring deadlock.",
      "Safety test: Work starts at Available, add Allocation of each process whose Need fits, safe only if all finish.",
      "Recovery: abort or roll back one victim, then re-detect; repeatedly choosing the same victim starves it.",
    ],
    recap: `Deadlock needs all four Coffman conditions; prevention breaks at least one permanently, at structural cost. Resource-allocation graphs draw requests and assignments, but cycles prove deadlock only with single instances per type — otherwise availability and finishable outsiders decide numerically. Avoidance grants only requests whose tentative state keeps a safe finishing sequence under declared maxima, making unsafe a statement about guarantees, not present paralysis. Detection works from current requests, and recovery by termination, pre-emption or rollback must choose victims for cost and fairness. Safe, unsafe and deadlocked are three different claims, and keeping them apart is the chapter's core discipline.`,
    code: {
      title: "Banker safety test in Python",
      language: "python",
      code: `def is_safe(available, allocation, maximum):
    rows = len(allocation)
    cols = len(available)
    need = [[maximum[i][j] - allocation[i][j] for j in range(cols)]
            for i in range(rows)]
    work = list(available)
    finish = [False] * rows
    sequence = []
    progressed = True
    while progressed:
        progressed = False
        for i in range(rows):
            if not finish[i] and all(need[i][j] <= work[j] for j in range(cols)):
                work = [work[j] + allocation[i][j] for j in range(cols)]
                finish[i] = True
                sequence.append(i)
                progressed = True
                break
    return all(finish), sequence

print(is_safe([3, 3, 2],
              [[0, 1, 0], [2, 0, 0], [3, 0, 2], [2, 1, 1], [0, 0, 2]],
              [[7, 5, 3], [3, 2, 2], [9, 0, 2], [2, 2, 2], [4, 3, 3]]))`,
      explanation: "Each pass finds one process whose whole Need fits Work componentwise, adds only its Allocation back, and records it. Work invariant: free resources plus allocations of finished processes. A full sequence proves safety.",
    },
    diagram: {
      title: "Resource-allocation cycle: P1 awaits R2, P2 awaits R1",
      caption: "One instance each makes this cycle deadlock; P to R is a request, R to P an assignment.",
      mermaid: `flowchart LR
  P1((P1)) --> R2[R2]
  R2 --> P2((P2))
  P2 --> R1[R1]
  R1 --> P1`,
    },
  },
  "gate-cs-operating-systems-memory-management-paging-virtual-memory-page-replacement": {
    intro: `Picture a hotel desk translating a guest room number into the actual storage cupboard for that guest. The shelf position inside the cupboard stays unchanged, and an item still in the basement must be fetched before it can be handed over. Virtual memory gives each process a private, contiguous-feeling address space while the OS and memory-management hardware map its virtual addresses onto shared physical RAM. Paging implements the map with fixed-size pages and frames: a virtual address splits into virtual page number plus page offset, the page table translates number to frame number, and the offset passes through unchanged. Around that core this chapter develops entry bits (valid, permissions, referenced, dirty), the TLB whose miss is not a page fault, demand paging's fault sequence, locality, working sets and thrashing, and replacement policies — FIFO with Belady's anomaly, LRU, optimal, clock — closing with segmentation's variable-size contrast and external fragmentation. Cache mapping belongs to computer organisation; everything here is the OS-level translation and residency machinery.`,
    foundations: `Page size 2^k bytes: low k bits are the offset, remaining high bits the VPN; 32-bit addresses with 4 KiB pages give 12 offset bits, 20 VPN bits. Physical memory divides into same-size frames indexed by PFN. PTE: PFN plus valid/present, read/write/execute permissions, referenced bit, dirty bit. Physical address = PFN concatenated with the unchanged offset (= PFN × page size + offset). Multi-level tables split the VPN into per-level indices — sparse spaces stay cheap, walks cost multiple accesses. TLB caches recent VPN→PFN translations: hit forms the address; miss walks the table, which may find a valid resident mapping and refill the TLB with no fault. A page fault is an exception needing OS handling: valid-but-non-resident under demand paging (load and restart), or invalid/impermissible (error to the process). Replacement at a fault needing a frame: FIFO evicts longest-resident (hits ignored), LRU evicts least-recently-used (hits promote), OPT evicts farthest-next-use (offline benchmark), clock approximates LRU with hand plus reference bits. FIFO can show Belady's anomaly; stack algorithms LRU/OPT cannot. Segmentation: segment + offset against base/limit/permissions, variable sizes, external fragmentation.`,
    concepts: [
      {
        title: "Give every process the illusion of its own large memory",
        body: `Programs use virtual addresses, but physical RAM has a fixed, shared size. The memory management unit translates each virtual address into a physical frame using a page table, and a translation lookaside buffer (TLB) caches recent translations so most lookups are fast.

A page that is not in memory causes a page fault: the OS loads it from disk, updates the page table, and restarts the instruction. When memory is full, a replacement policy chooses a victim page. FIFO evicts the page loaded earliest, which can suffer Belady's anomaly where adding frames increases faults. LRU evicts the page unused for the longest time and never suffers that anomaly because it is a stack algorithm. Optimal evicts the page needed farthest in the future; it is a benchmark, not an online policy.

\`\`\`widget
{"kind":"pagereplace","algo":"fifo","frames":3}
\`\`\`

**Try it.** Run FIFO with 3 frames and count faults, then switch to 4 frames and see Belady's anomaly. Finally switch to LRU with 3 frames and compare the fault total.`,
      },
      {
        title: "Start here, in plain words: a coat-check ticket is not the coat",
        body: `A theatre coat check gives every coat a paper ticket with two parts: a claim number saying which shelf section to look in, and handwriting on the back saying exactly where the coat hangs inside that section. The guest never needs to know the shelf itself. A small trace, formal names afterwards: a guest hands over ticket 20 with pocket position 3900 written on the back. The attendant looks up shelf 20 in the ledger, finds the coat actually hanging on shelf 7, and fetches position 3900 on shelf 7. The position never changes; only the shelf number is translated. Now the names, in the same order as the picture: the claim number is the virtual page number, or VPN; the position inside the section is the offset; the ledger is the page table; the real shelf is the frame, named by its PFN; and the attendant who does the lookup in hardware is the MMU. Two further people in the theatre explain the chapter's central distinctions. The attendant's short-term memory for recently fetched shelves is the TLB: if she remembers shelf 7 for ticket 20, the ledger is skipped, and if she has forgotten, she consults the ledger and relearns it — forgetting is a TLB miss, not a disaster. And if the ledger says the coat is not hanging anywhere yet because it is still in the basement store, she must summon the storekeeper, the OS fault handler, to fetch and hang it before the guest is served — that summoning is a page fault, a different event from the attendant merely forgetting. Carrying the coat, a translation, is never confused with fetching the coat, a fault service, in the theatre, and keeping or losing that distinction here is worth marks.`,
      },
      {
        title: "Ticket number translated, pocket position untouched",
        body: `The process generates virtual addresses as if it owned contiguous space from 0; the MMU translates each to a physical location and checks protection in hardware. Pages (virtual) and frames (physical) are same-sized fixed units. Low k bits of the address (page size 2^k) are the offset — position inside the page; high bits are the VPN. The page table maps VPN→PFN; physical address = PFN with the original offset appended, because a byte's within-page position is identical either side. Examples: 16-bit address, 1 KiB pages → 10 offset bits, 6 VPN bits; 32-bit, 4 KiB → 12 and 20. Payoffs: inter-process isolation, contiguous illusion over scattered frames, controlled sharing and per-page protection. Translation never adds page size to the VPN and never modifies the offset; the split by powers of two is the whole format arithmetic.`,
      },
      {
        title: "Page-table entries and multi-level tables",
        body: `Each PTE stores the holding frame's PFN plus: valid/present (resident and usable), permission bits (read/write/execute), referenced (set on access), dirty (modified in memory; must be written back before eviction, unlike a clean page which is simply dropped). A flat table over a large sparse space is prohibitively large, so multi-level tables index the VPN per level and allocate inner tables only for populated regions — trading k memory accesses per walk for proportional size. The table lives in memory, which is why uncached translation costs extra accesses and why walk length k appears in TLB-miss cost models. Example: valid = 0 with a known backing location is the normal pre-load demand-paging state, not an error. Resident but permission-violating access faults despite a perfect translation — residency, validity and permission are separate checks. Page-table sizing is a counting exercise. Split a virtual address into offset bits and VPN bits first: a 48-bit address with 4 KiB pages has 12 offset bits, because 4 KiB is 2 to the power 12, leaving 36 VPN bits. A flat table therefore needs 2 to the power 36 entries if every virtual page number has an entry, which is 68,719,476,736 entries; at an assumed 8 bytes per entry that is 549,755,813,888 bytes, exactly 512 GiB. Multi-level tables avoid paying for empty regions by splitting those 36 bits, for example 18 and 18 in two levels: the top table has 2 to the power 18 entries, and each allocated second-level table also has 2 to the power 18 entries and covers 2 to the power 18 pages, namely 1 GiB. A sparse process allocates an inner table only where its address space is populated, trading extra walk accesses on a TLB miss for memory proportional to used regions rather than the whole 48-bit space.`,
      },
      {
        title: "TLB hit, miss, fault — and the EAT model",
        body: `TLB hit: translation found, address formed at once. TLB miss: translation absent from this shortcut cache; hardware or software walks the page table, and a valid resident entry refills the TLB and the reference completes with no fault. Page fault: the reference needs OS handling — page non-resident (demand loading) or invalid/impermissible (error/termination). So miss ≠ fault, though every fault-causing reference also misses. Serial-model EAT with lookup t, memory m, hit ratio h, walk of k accesses on miss: EAT = h(t + m) + (1 − h)(t + k·m + m), excluding fault service, which is orders larger and added separately as probability × cost when supplied. Example below evaluates 150 ns from t = 10, m = 100, h = 0.8, k = 2. The TLB caches translations, not data — confusing it with the data cache corrupts every cost built on it. The three-way distinction to recite under pressure is miss-resident, fault-demand, fault-protection. A TLB miss says only that the shortcut did not contain the translation: the page-table walk decides what it means, and a valid resident entry ends the story with a refill and no OS involvement. A demand fault says the walk found a legitimate address whose page is valid as a concept but non-resident, so the OS must load it; the faulting instruction has not executed and is restarted after the load. A protection fault says the address or the access mode is impermissible — writing to a read-only page, executing data, or touching an unmapped address — and loading anything would be wrong, because the error is the answer. Every fault is reached through a TLB miss or a permission check, but the converse fails exactly in the miss-resident case, which is why option wordings that equate miss with fault are the cheapest trap in this chapter.`,
      },
      {
        title: "Demand paging: the fault sequence",
        body: `Pages load on first access only. Sequence: CPU references the address; PTE shows non-present (or impermissible); trap to OS; OS validates the reference and, if legitimate, locates the page on backing storage; selects a free frame or a victim; writes the victim back if dirty; loads the needed page; updates page table and TLB; restarts the faulting instruction transparently. Most faults in a running system are exactly this normal mechanism. Example: first touch of a code page faults, loads, retries successfully — the process never observes it. Edge cases branch at validation: invalid address or permission violation fails validation and errors to the process instead of loading; and the dirty-victim check is where correctness bites — discarding a dirty page without write-back destroys data.`,
      },
      {
        title: "Locality, working sets, thrashing",
        body: `Programs touch a phase-local subset — the working set — repeatedly. Working set resident → faults near zero after warm-up. Thrashing is the system failure beyond: aggregate working sets exceed RAM, each process faults constantly, CPU time goes mostly to waiting on storage, and admitting more processes (to raise utilisation) deepens frame shortage — a positive feedback loop. Example: one 10-frame working set on 12 frames runs cleanly; add a second 10-frame set sharing the same frames and both fall out of residency, throughput collapses amid frantic paging. Remedies attack the ratio: fewer processes (lower multiprogramming), working-set-based frame allocation, page-fault-frequency control. Warm-up faults are not thrashing; thrashing is sustained and measured in useful work lost.`,
      },
      {
        title: "Quantitative working set, page-fault frequency and admission control",
        body: `Let WSS of delta at time t be the number of distinct pages referenced in the last delta references, or in the time window of length delta under a time-based definition. The working-set model keeps each active process working set resident: if the sum of current working sets fits in available frames, faults should be rare after warm-up; if the sum exceeds frames, processes continually evict pages they are about to reuse and thrashing follows. Page-fault frequency control adjusts a process allocation from its observed fault rate: fault rate above an upper bound means increase frames, because the resident set is too small for its locality; fault rate below a lower bound means decrease frames, because frames are probably not helping. Admission control applies the same sum at entry: do not admit or resume another process whose working set would make total demand exceed memory; defer it or suspend a victim instead of letting every process degrade together. A process can have a large working set measured over a long window yet fault rarely if the reusable subset is resident, so window choice is part of the model, not an afterthought.`,
      },
      {
        title: "Replacement: FIFO (+Belady), LRU, OPT, clock",
        body: `FIFO evicts longest-resident; hits change nothing (insertion queue). Simple, but the oldest page may be the most-loved, and FIFO is no stack algorithm — Belady's anomaly: on 1,2,3,4,1,2,5,1,2,3,4,5 it faults 9 times with 3 frames, 10 with 4 (traced below). LRU evicts least-recently-used; every hit promotes its page to MRU — exact recency, hardware-expensive, often approximated. OPT evicts farthest-next-use, the offline minimum-fault bound (7 faults on that string), unimplementable online. Both LRU and OPT are stack algorithms — smaller caches subset larger ones — so no Belady. Clock approximates LRU: circular list, hand; bit 1 → clear and advance (second chance), bit 0 → evict. The classic trace error is forgetting hits update LRU but not FIFO; the wrong victim surfaces references later. When can Belady's anomaly actually happen? Three preconditions must coincide, and naming them turns the anomaly from magic into mechanism. First, the policy must be a non-stack policy: the contents of a smaller cache must not be guaranteed a subset of a larger cache's contents for the same reference prefix, as FIFO allows because insertion age, not use, orders victims. Second, the reference string must revisit pages in a pattern whose phase shifts when one extra frame changes which page is evicted at some fault: the classic string 1,2,3,4,1,2,5,1,2,3,4,5 does this through its partial repeats of 1 and 2 bracketing page 5, so the extra frame does not simply retain the same victims plus one survivor — it re-times the whole eviction sequence. A pure endless cycle 1,2,3,4,5,1,2,3,4,5 gives an equal number of faults at 3 and 4 frames, not an anomaly, because every reference faults under both; the anomaly needs the hits in the classic string to be distributed differently by the shifted sequence. Third, enough distinct pages must keep circulating that victim choice is exercised repeatedly; a string with only a few pages settles into hits under every size. LRU and OPT forbid the anomaly by the stack property: enlarging the cache by one frame adds a page to the resident set for every prefix and never evicts a page the smaller cache retained, so faults cannot increase. Clock, like FIFO, is not a pure stack algorithm in all formulations and must be traced, not assumed safe. The locality mirror image also deserves stating: a cyclic scan longer than the frame count faults on every reference under LRU as well, because the least-recently-used page is exactly the next one the scan needs — recency policies protect working sets, not loops larger than memory.`,
      },
      {
        title: "Segmentation versus paging",
        body: `Segmentation addresses variable-size logical units (code, data, stack, heap) by segment plus offset; entries hold base, limit, permissions; physical = base + offset when offset is within limit and permissions allow. It mirrors programmer-visible structure and lets regions grow naturally, but variable sizes strand differently-sized holes: external fragmentation. Paging's fixed units end external fragmentation and instead waste the tail of each allocation's last page: internal fragmentation. Example: 5 KiB under 4 KiB pages uses two frames, wasting 3 KiB internally; as a segment it needs one ≥5 KiB hole that may not exist despite 5 KiB free in fragments. Some systems combine both. The labels attach to unit discipline — fixed wastes inside the last unit, variable wastes between units.`,
      },
      {
        title: "Contiguous variable partitions: first, best, worst and next fit",
        body: `Variable-partition allocation keeps a list of free holes of different sizes. First fit scans from the beginning and takes the first hole large enough. Best fit scans all holes and takes the smallest hole large enough, leaving the tightest remainder. Worst fit takes the largest hole, leaving the largest possible remainder for later splits. Next fit begins its scan where the previous search stopped rather than at the head of the list, so it avoids repeatedly reopening the same early holes. Whichever hole is chosen is split into the allocated piece and a smaller remaining hole, and adjacent free pieces can coalesce when allocation ends. All four suffer external fragmentation in different distributions: free memory sufficient in total may still have no single hole satisfying a request. Next fit has no unique answer until the starting hole or search pointer is stated, because its whole identity is where the scan resumes.`,
      },
    ],
    worked: [
      {
        title: "Translation: VA 0x14F3C, 4 KiB pages, PFN 7",
        body: `32-bit VA 0x00014F3C, page size 4096 = 2^12. Step 1: offset bits 12, VPN bits 20. Step 2: split — low 12 bits offset 0xF3C = 3900; high bits VPN = VA shifted right 12 = 0x14 = 20. Step 3: PTE for VPN 20: valid set, permissions allow, PFN 7. Step 4: PA = 7 × 4096 + 3900 = 28672 + 3900 = 32572 = 0x7F3C — low 12 bits 0xF3C untouched, frame bits changed 0x14→0x7. Step 5, error branch: had valid been clear, no PA forms; the fault handler loads (legitimate demand reference) or errors (invalid). Order is fixed: derive split, read mapping, check valid/permission, concatenate PFN with the original offset. Adding page size to the VPN, or translating the offset, both break step 4 visibly.`,
      },
      {
        title: "EAT with TLB: 150 ns, fault cost kept separate",
        body: `Model: t = 10 ns TLB lookup, m = 100 ns memory, hit ratio h = 0.8, miss walk k = 2 accesses. Hit branch: t + m = 110 ns. Miss branch: t + k·m + m = 10 + 200 + 100 = 310 ns. EAT = 0.8 × 110 + 0.2 × 310 = 88 + 62 = 150 ns. Sanity: h = 1 gives 110, h = 0 gives 310; 150 sits between, nearer hits because they dominate. Fault cost is deliberately excluded: at disk scale it swamps 150 ns, so a supplied fault probability p and service F add p × F (per the question's model of whether retry is inside F). Explicit branches prevent the two standard errors: charging walks on hits, and attaching fault-scale costs to ordinary TLB misses whose walk finds the page resident.`,
      },
      {
        title: "String 1,2,3,4,1,2,5,1,2,3,4,5: FIFO Belady, LRU, OPT",
        body: `FIFO, 3 frames (oldest first): [1]; [1,2]; [1,2,3]; 4 faults evict 1 → [2,3,4]; 1 evicts 2 → [3,4,1]; 2 evicts 3 → [4,1,2]; 5 evicts 4 → [1,2,5]; 1, 2 hit (order fixed); 3 evicts 1 → [2,5,3]; 4 evicts 2 → [5,3,4]; 5 hit. Faults 9. FIFO, 4 frames: [1,2,3,4] (4 faults); 1, 2 hit; 5 evicts 1; 1 evicts 2; 2 evicts 3; 3 evicts 4; 4 evicts 5; 5 evicts 1. Faults 10 — more frames, more faults: Belady's anomaly by trace. LRU, 3 frames: fill [1,2,3]; 4 evicts 1; 1 evicts 2; 2 evicts 3; 5 evicts 4 → [1,2,5]; 1 hits promoting → [2,5,1]; 2 hits → [5,1,2]; 3 evicts 5; 4 evicts 1; 5 evicts 2. Faults 10. OPT, 3 frames: fill; 4 evicts 3 (farthest next use); 1, 2 hit; 5 evicts 4; 1, 2 hit; 3 evicts a never-again-used page; 4 faults; 5 hits. Faults 7, the minimum.`,
      },
      {
        title: "Clock second chance: one full sweep by hand",
        body: `Frames circular [1, 2, 4], reference bits (1, 1, 0), hand at page 1. Fault for page 7: page 1 bit 1 → clear to 0, advance; page 2 bit 1 → clear, advance; page 4 bit 0 → evict, load 7 with bit 1, hand advances past it to page 1. State [1 (0), 2 (0), 7 (1)]. Reference 1: hit, bit → 1. Fault for 9: hand at 1, bit 1 → clear, advance; page 2 bit 0 → evict, load 9 bit 1, hand advances to 7. Reference 7: hit, bit stays 1. Final circular [1 (0), 9 (1), 7 (1)], hand past 9. Exact LRU would have kept the two recently used pages 1 and 2 longest; clock gave each one reprieve sweep, then evicted 2 on its consumed bit — recency approximated by bits, no timestamps. The sweep discipline (clear-and-advance on 1, evict on 0, hand moves past the victim) is the whole algorithm.`,
      },
      {
        title: "Variant: one stream, a TLB miss, a demand fault, and a protection fault",
        body: `Setup, all stated before the trace: page size 4096, so offset is the low 12 bits and passes through unchanged. VPN 20 is resident in frame 7, readable and writable, and its translation is initially absent from the TLB. VPN 21 names a legitimate readable page whose PTE is marked non-resident with a backing-store location. VPN 22 is resident in frame 3 but marked read-only. Step 1, reference VPN 20 at offset 10: the TLB is consulted and misses, because no entry for VPN 20 is cached. That miss invokes a page-table walk, costing the table accesses, and the walk finds VPN 20 valid, resident, frame 7, permissions satisfied. The hardware refills the TLB with VPN 20→7 and forms the physical address frame 7 plus offset 10. No page fault has occurred, no disk was touched, and the instruction completes on this first attempt. A TLB miss ended with zero OS service. Step 2, reference VPN 20 again at offset 20: the TLB now hits, so no walk is needed at all, and the physical address is frame 7 plus offset 20 — same frame, different untouched offset. Step 3, reference VPN 21 at offset 0: the TLB misses, the walk finds the PTE non-resident but the address legitimate and readable, so this reference raises a genuine demand page fault and traps to the OS before the instruction executes. The handler validates the reference, selects a frame — say frame 9 is free here, so no victim and no dirty write-back is needed in this step; with no free frame, a dirty victim would first be written back — loads VPN 21 from backing store into frame 9, marks the PTE valid with PFN 9, refills the TLB, and restarts the faulting instruction, which now translates as a TLB hit to frame 9 plus offset 0. Step 4, write to VPN 22 at offset 5: assume the TLB misses and the walk finds the page resident in frame 3, so residency is not the problem; the PTE permission bits say read-only and the access is a write, so a protection fault is raised instead of any loading. The OS has nothing legitimate to load — the page is already present and the access itself is forbidden — so it delivers an error to the process rather than restarting successfully. Four outcomes, four different mechanisms: miss-resident refill, hit, miss-then-demand-fault-then-restart, and protection fault. Writing "TLB miss, therefore page fault" collapses steps 1 and 3 into one another and is wrong on the very first reference of the stream.`,
      },
      {
        title: "Segmentation translation and over-limit trap",
        body: `Segment table, with limit meaning the number of valid byte offsets 0 through limit minus 1: segment 0 code has base 10000, limit 600, read and execute only; segment 1 data has base 50000, limit 400, read and write; segment 2 stack has base 90000, limit 200, read and write. Step 1, access segment 1 offset 250. Compare 250 with limit 400: inside. Check permission: data allows read and write. Physical address is base plus offset = 50000 plus 250 = 50250. Step 2, access segment 0 offset 599. Compare 599 with 600: inside, because valid offsets end at 599. Permission allows execution or read. Physical address is 10000 plus 599 = 10599. Step 3, access segment 2 offset 200. Compare 200 with limit 200: not inside, because offset 200 is the first byte beyond a segment of size 200. The hardware raises a segmentation trap and no physical address is formed by adding the base. Step 4, attempt to write segment 0 offset 100. Translation arithmetic would be inside the limit, but code permissions do not allow write, so a protection trap results; adding base plus offset is not permission to use it. Exam contrast: an over-limit segmentation access names a byte that does not exist in the segment, so there is nothing to load and restart. A demand page fault names a valid virtual page that is merely non-resident, so the OS can load it and restart. Both can surface as a segmentation-style signal to an unhandled process, but the mechanism and recoverability differ.`,
      },
      {
        title: "Working set WSS with delta = 4, then fault-frequency and admission decisions",
        body: `Reference string, one reference per time step: 1, 2, 3, 1, 2, 3, 1, 2, 4, 5, 6, 4, 5, 6, 4, 5. Define WSS(4) at step t as distinct pages in the last four references including step t. Step 1, at t = 6 the window is 3, 1, 2, 3, distinct set 1, 2, 3, so WSS = 3. Phase one is stable on three pages. Step 2, at t = 9 the window is 3, 1, 2, 4, distinct 1, 2, 3, 4, so WSS = 4; page 4 has entered while 1 and 2 are still inside the short window. Step 3, at t = 10 the window is 1, 2, 4, 5, distinct size 4. Step 4, at t = 11 the window is 2, 4, 5, 6, distinct size 4. Step 5, at t = 12 the window is 4, 5, 6, 4, distinct set 4, 5, 6, so WSS falls to 3 as the old phase leaves the window. The working set is therefore a moving set, not a lifetime total. Admission step: machine frames = 12. Three processes have current WSS values 4, 4 and 4, sum 12, so all can be resident. A fourth process with WSS 4 would raise demand to 16, so admission control defers it or suspends a lower-value process rather than admitting everyone into thrashing. Page-fault-frequency step with stated thresholds: process A allocated 2 frames while its WSS is 4 and faults 18 times in the control window, above the upper threshold 10, so increase its allocation toward 4. Process B allocated 7 frames, WSS is 3 and faults once, below the lower threshold 2, so release frames down toward its working-set size. The controller moves frames from low-fault surplus to high-fault shortage instead of merely admitting more processes.`,
      },
      {
        title: "Holes 100, 500, 200, 300, 600: place a request of 212 four ways",
        body: `Apply each strategy independently to the original hole list 100, 500, 200, 300, 600 so the strategies do not consume one another holes. Request size is 212. Step 1, first fit: scan 100, too small; 500 is the first hole at least 212, allocate there. Remaining hole from that split is 500 minus 212 = 288. Step 2, best fit: sufficient holes are 500, 300 and 600; the smallest sufficient is 300, allocate there. Remainder is 300 minus 212 = 88. Step 3, worst fit: largest hole is 600, allocate there regardless of tightness. Remainder is 600 minus 212 = 388. Step 4, next fit: state the starting pointer first, here the third hole, size 200, because the previous search ended there. Scan 200, too small; next hole 300 fits, allocate there. Remainder is 300 minus 212 = 88, and the search pointer for a future request resumes after the allocated piece. Summary: first fit chooses 500, best fit chooses 300, worst fit chooses 600, next fit with the stated pointer chooses 300. If the next-fit pointer were unstated, step 4 would be underdetermined, which is why pointer state is part of the problem data.`,
      },
      {
        title: "Page-table sizing: 48-bit virtual addresses, 4 KiB pages",
        body: `Step 1, offset bits: page size 4096 = 2 to the power 12, so 12 offset bits. Step 2, VPN bits: 48 minus 12 = 36. Step 3, flat entries: 2 to the power 36 = 68,719,476,736 entries. Step 4, flat bytes with a stated 8-byte entry: 68,719,476,736 times 8 = 549,755,813,888 bytes. Divide by 1,073,741,824 bytes per GiB to get 512 GiB. Step 5, two-level split 18 plus 18. Top table entries: 2 to the power 18 = 262,144, costing 262,144 times 8 = 2,097,152 bytes, or 2 MiB. Step 6, coverage of one second-level table: 262,144 pages times 4096 bytes = 1,073,741,824 bytes, or 1 GiB of virtual space. Step 7, a sparse process populated in only three second-level tables: allocated entries are top 262,144 plus 3 times 262,144 = 1,048,576 entries. Times 8 bytes = 8,388,608 bytes, or 8 MiB, plus page frames themselves counted separately. Trade-off: a TLB miss walk now touches two table levels instead of one flat lookup, but unused regions of the 48-bit space cost no allocated inner tables.`,
      },
    ],
    exam: [
      {
        question: `4 KiB pages, 32-bit addresses. VPN/offset bits? A) 20/12. B) 12/20. C) 16/16. D) 32/0.`,
        answer: `Correct: A. 4 KiB = 2^12, so 12 offset bits and 32 − 12 = 20 VPN bits. B swaps fields. C implies 64 KiB pages. D implies 1-byte pages, a degenerate non-paging case.`,
      },
      {
        question: `TLB miss, walk finds valid resident mapping. Result? A) Page fault, terminate. B) Refill TLB, continue, no fault. C) Load from disk. D) Retranslate the offset.`,
        answer: `Correct: B. The shortcut cache missed; the table hit — cache the translation and proceed. A is the invalid-access branch. C is demand paging for non-resident pages. D: offsets are never retranslated.`,
      },
      {
        question: `FIFO order [A, B, C]; reference B hits, then D faults. Victim? A) B (just used). B) A (hits don't reorder FIFO). C) C (hits refresh). D) None needed.`,
        answer: `Correct: B. FIFO evicts longest-resident; B's hit leaves insertion order untouched, so A is head. A inverts the rule. C imports LRU's hit-promotion into FIFO — the classic trace error. D ignores that a full-cache fault needs a victim.`,
      },
      {
        question: `Which policy can show Belady's anomaly? A) LRU. B) OPT. C) FIFO. D) None — all are policies.`,
        answer: `Correct: C. FIFO is not a stack algorithm (9 faults at 3 frames, 10 at 4 frames on the classic string). LRU/OPT contents nest by size, forbidding regression. D fails: all three are standard policies, one of them anomalous.`,
      },
      {
        question: `A reference misses in the TLB. The page-table walk then finds the entry valid, resident and permitted. Which sequence is correct? A) Page fault, load from disk, terminate the process. B) Refill the TLB from the walk and complete the reference with no fault. C) A fault must have occurred because every miss is a fault. D) Translate the offset through the TLB as well.`,
        answer: `Correct: B. A TLB miss means only that the shortcut cache lacked the translation; the walk is the authority, a valid resident entry refills the TLB, and the instruction completes without OS fault handling. A chains three wrong consequences: no fault occurred, nothing is loaded, and the process certainly is not terminated for a successful translation. C states the exact converse error this chapter drills — faults imply misses, misses do not imply faults. D violates the format rule: the offset low bits are copied unchanged in every branch, on hits, walks and fault restarts alike.`,
      },
      {
        question: `Segment 1 has base 50000 and limit 400. Access segment 1 offset 400 for read. Result? A) Physical 50400. B) Over-limit segmentation trap; offset 400 is outside valid offsets 0 to 399. C) Demand page fault, load it and restart. D) TLB refill and continue.`,
        answer: `Correct: B. Limit 400 means valid offsets are 0 through 399, and physical address base plus offset forms only after the limit check passes. A skips the check. C describes a valid but non-resident page, not a byte outside the declared segment; there is no missing page to load. D confuses translation-cache refill for a resident mapping with an out-of-range segmentation reference.`,
      },
      {
        question: `Frames total 10. Current working sets are 3, 4 and 5 pages for three processes. Admission-control conclusion? A) Admit all because each working set fits alone. B) Sum is 12, exceeding frames, so defer an admission or suspend a process rather than keep all resident and thrash. C) Increase multiprogramming to raise utilisation. D) Working set size is lifetime distinct pages.`,
        answer: `Correct: B. Working-set admission compares the sum of current resident demands with frames: 3 plus 4 plus 5 = 12, greater than 10. A checks processes one at a time and misses aggregate pressure. C is the thrashing positive-feedback error. D replaces the sliding window definition with a lifetime total.`,
      },
      {
        question: `Holes are 100, 500, 200, 300, 600 and request is 212. Best fit allocates: A) 500. B) 600. C) 300. D) 100.`,
        answer: `Correct: C. Best fit chooses the smallest sufficient hole; sufficient holes are 500, 300 and 600, and 300 is smallest sufficient, leaving 88. A is first fit. B is worst fit. D is too small and cannot satisfy the request.`,
      },
      {
        question: `48-bit virtual addresses and 4 KiB pages. Flat page-table entries? A) 2 to the power 20. B) 2 to the power 36. C) 2 to the power 48. D) 2 to the power 12.`,
        answer: `Correct: B. Page size 2 to the power 12 gives 12 offset bits; remaining VPN bits are 48 minus 12 = 36, hence 2 to the power 36 flat entries. A would fit a 32-bit address with 4 KiB pages. C forgets to subtract offset bits. D counts offset positions, equivalently pages covered by one frame-sized range, not virtual page numbers.`,
      },
    ],
    cheat: [
      "2^k page: low k bits offset, rest VPN. PA = PFN × size + unchanged offset.",
      "4 KiB → 12 offset bits; 32-bit VA → 20 VPN bits.",
      "PTE: PFN, valid, permissions, referenced, dirty (write back dirty victim before reuse).",
      "TLB miss ≠ fault: walk may find resident page, refill TLB, continue.",
      "EAT = h(t+m) + (1−h)(t + k·m + m); fault cost added separately if given.",
      "Fault path: validate, evict (write back if dirty), load, update, restart instruction.",
      "FIFO: insertion order, hits ignored, Belady possible. LRU: hits promote. OPT: farthest next use, 7 here.",
      "Paging → internal fragmentation; segmentation → external fragmentation, PA = base + offset ≤ limit.",
      "Page-table sizing: VPN bits = address bits minus offset bits; flat entries = 2 to the power VPN bits.",
      "48-bit addresses, 4 KiB pages: 12 offset bits + 36 VPN bits; flat table at 8 bytes per entry = 512 GiB.",
      "WSS(delta) = distinct pages in last delta references; sum of working sets over frames invites thrashing.",
      "Fits for holes 100, 500, 200, 300, 600 and request 212: first fit 500, best fit 300, worst fit 600, next fit follows pointer.",
      "Clock replacement: hand clears reference bit 1 and advances for second chance, evicts first bit 0 page.",
    ],
    recap: `Virtual memory splits each address into a translatable page number and an offset that passes through untouched; entry bits add validity, permission, referenced and dirty state, and multi-level tables trade walk length for sparse economy. The TLB caches translations without changing semantics — miss means walk, fault means OS handling, and demand paging resolves the valid-but-absent case by loading and restarting, respecting dirty write-back. Replacement governs residency under pressure: FIFO by insertion age (Belady-prone), LRU by recency, OPT by future knowledge as bound, clock by second chances. Working-set locality decides whether pressure exists at all, up to thrashing; segmentation's variable units trade internal for external fragmentation.`,
    code: {
      title: "FIFO, LRU and OPT fault counters in Python",
      language: "python",
      code: `def faults_fifo(refs, frames):
    queue = []
    count = 0
    for r in refs:
        if r in queue:
            continue
        count = count + 1
        if len(queue) == frames:
            queue.pop(0)
        queue.append(r)
    return count

def faults_lru(refs, frames):
    order = []
    count = 0
    for r in refs:
        if r in order:
            order.remove(r)
            order.append(r)
            continue
        count = count + 1
        if len(order) == frames:
            order.pop(0)
        order.append(r)
    return count

def faults_opt(refs, frames):
    resident = []
    count = 0
    for i, r in enumerate(refs):
        if r in resident:
            continue
        count = count + 1
        if len(resident) == frames:
            def next_use(p):
                rest = refs[i + 1:]
                return rest.index(p) if p in rest else 10 ** 9
            resident.remove(max(resident, key=next_use))
        resident.append(r)
    return count

refs = [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5]
print(faults_fifo(refs, 3), faults_fifo(refs, 4))
print(faults_lru(refs, 3), faults_opt(refs, 3))`,
      explanation: "FIFO leaves order untouched on hits; LRU removes and re-appends on hits (promotion); OPT evicts farthest-next-use. Prints: 9 10 (Belady), then 10 and 7 — matching the hand traces exactly.",
    },
    diagram: {
      title: "Translation: TLB hit, walk, or fault",
      caption: "Offset copied unchanged in every branch; the three exits are hit, walk-resident refill, and fault handling.",
      mermaid: `flowchart LR
  VA["Virtual address: VPN + offset"] --> TLB{TLB hit?}
  TLB -->|"yes"| PA["Physical: PFN + offset"]
  TLB -->|"no"| WALK["Page-table walk"]
  WALK --> RES{Valid and resident?}
  RES -->|"yes"| PA
  RES -->|"no"| FAULT["Page-fault handling: demand paging"]`,
    },
  },
  "gate-cs-operating-systems-file-systems-directories-allocation-disk-structures": {
    intro: `Picture a post office sorting room where a name on a drawer points to a numbered compartment inside. The compartment record lists what is stored and who may open it, while your own receipt marks the exact spot you reached during your visit. A file system turns raw storage blocks into named, structured, persistent objects with permissions. Devices expose undifferentiated blocks; users expect paths, random access at a byte offset, and deletion that frees space — so the file system maintains name→metadata, offset→block, and free-block structures. In Unix-like systems the metadata object is the inode, directory entries map names to inodes, and the filename lives in the directory, not the inode. This chapter follows that model through directory structures and link types, the three allocation methods (contiguous, linked, indexed) with their access/growth trade-offs, direct and indirect inode arithmetic, free-space bitmaps, lists, grouping and counting, and finally caching and crash consistency — the reason these structures must survive power loss.`,
    foundations: `File: persistent named object (create/open/read/write/seek/close/rename/delete/stat). File descriptor: per-process handle to an open file with its own offset — neither pathname nor inode. Unix inode: size, owner/group, permissions, timestamps, type, link count, block pointers; directory entries map names→inode numbers, so names live in directories and one inode can carry many names (a model, not universal). Notation: block size B, pointer size P, pointers per index block = B/P. Data blocks for S bytes = ceil(S/B) — a partial last block still counts whole; index blocks counted separately. Inode d direct + single + double indirect addresses d + B/P + (B/P)^2 data blocks. Free space: bitmap 1 bit/block (N bits = ceil(N/8) bytes), linked free list, grouping (one free block lists several), counting (start + run length). Hard link: extra directory entry, same inode, link count tracks survival. Symbolic link: separate file storing a path; can dangle, can cross file systems.`,
    concepts: [
      {
        title: "A file is a name plus blocks on a disk",
        body: `A file system hides the block device behind names, directories, permissions, and metadata. An inode stores a file's size, owner, permissions, timestamps, and pointers to its data blocks; the directory maps human-readable names to inode numbers.

Storage allocation chooses where blocks go: contiguous allocation is fast to seek but fragments, linked allocation chains blocks together, and indexed allocation uses a block of pointers that can extend to multi-level indexes. A disk request also has a movement cost: the read/write head must travel to the right track. FCFS is fair and simple, SSTF picks the nearest track and can starve far requests, SCAN sweeps in one direction and reverses, and C-SCAN wraps to the start for more uniform waiting.

\`\`\`widget
{"kind":"disk","algo":"fcfs"}
\`\`\`

**Try it.** Compare total head movement for FCFS, SSTF, SCAN, and C-SCAN starting from track 53. Remember that SCAN and C-SCAN include travel to the disk boundary.`,
      },
      {
        title: "Start here, in plain words: catalogue drawer, book record, bookmark",
        body: `A library keeps three different things that beginners merge into one. The catalogue drawer holds a card for every title, saying only the title and a record number. The record card itself, filed elsewhere, says how thick the book is, who may borrow it, when it was last stamped, and the shelf positions of its pages. Your bookmark is a third thing again: it sits inside the copy you personally took off the shelf, marking the page you reached, and another reader's bookmark marks a different page in the same book. A small trace, formal names last: you look up the title in the drawer, copy its record number, pull the record card, follow its shelf pointers to the page you want, and place your bookmark there. A colleague looks up the same title, gets the same record number and the same record card, but takes her own bookmark to a different page. Renaming the title means rewriting one catalogue card; the record card and both bookmarks are untouched. Giving the book a second title in the catalogue means a second card pointing at the same record number. Now the names in the same order: the catalogue drawer card is the directory entry, mapping a name to an inode number; the record card is the inode, holding metadata and block pointers and deliberately not holding the filename; your bookmark is the file descriptor, a per-open handle with its own offset. Most file-system examination errors are catalogue errors: looking for the title inside the record card, crediting a bookmark with surviving a title's deletion, or counting titles instead of record cards when deciding whether the book still exists.`,
      },
      {
        title: "Catalogue card, record card, bookmark: keep them separate",
        body: `Directory entry ↔ name→object mapping (name→inode number in Unix). Inode ↔ metadata plus block locations; the filename is not inside it — hence multiple names per inode work. Descriptor ↔ per-process open handle with its own file offset, minted by open. Example: open one path twice → two descriptors, independent offsets, one inode; rename the file → directory entries change, both descriptors stay valid; delete a name → entry gone, object survives while link count or an open descriptor demands it. Non-inode file systems exist; the portable lesson is the separation itself — name, metadata object, open handle — and questions naming inodes are POSIX-model questions. Inode-field semantics make the permissions precise. The mode field stores file type plus nine permission bits read, write and execute for owner, group and other, and an access check chooses exactly one class: if the caller uid equals the file owner uid, owner bits apply; else if a caller group equals the file group, group bits apply; else other bits apply. Classes are not unioned, so an owner does not also borrow a more permissive group grant. For a regular file, read permits reading contents, write permits modifying them, and execute permits running the file as a program subject to format rules. For a directory the same letters change meaning: read lists names, write allows creating, deleting or renaming entries in that directory, and execute allows searching through the directory to a known name. Reaching a file therefore needs execute on every directory in the path plus the required file permission. Other inode fields are equally literal: size is the logical byte length, link count is the number of hard-link directory entries keeping the inode alive, atime is last access time, mtime is last content modification time, and ctime is last status or metadata change such as chmod or link-count change, not a universal creation timestamp.`,
      },
      {
        title: "Directories and links to them",
        body: `Structures: single-level (one global list — user collisions); two-level (per-user directories); tree (nested paths, unique route per object); acyclic graph via directory links (sharing, harder deletion/traversal); general graph (cycles possible). Sharing forces reference accounting: removing one path must not destroy a shared object other paths name. File-level links sharpen the same point. Hard link: another entry for the same inode, link count incremented; deleting a name decrements it; data freed only at zero (and no open handles). Symbolic link: a separate small file containing a path string, resolved at use, crossable across file systems, and dangling once the target vanishes. Example: three hard names, delete two — data intact at link count 1; a symlink to the file then dangles after the third name goes. Hard links normally cannot cross file systems (the target inode does not exist there); symlinks can. Why directory structure is a performance topic and not only a naming topic: resolving a path such as a nested sequence of directories costs one directory lookup per component, and a linear directory makes each lookup scan entries until the name matches, so deep paths in wide directories multiply work before any file data is touched. Tree structure buys a unique route and per-owner namespaces at exactly that repeated-lookup price, which is why large real systems accelerate directory search with hashing or B-tree structures while keeping the same name-to-inode semantics. Sharing through an acyclic graph trades the unique route for several routes to one object, and the price migrates from lookup time to lifetime accounting: deletion can no longer assume sole ownership, hence link counts. General graphs add cycle detection to traversal, which is why they are usually excluded from directory structures even though file-level symlinks can create apparent cycles through paths. When a question describes directory entries, links and path resolution together, decide which of these three costs — lookup steps, lifetime counting, or cycle-safe traversal — the wording is actually charging for.`,
      },
      {
        title: "Contiguous allocation: arithmetic addressing, relocation pain",
        body: `File = consecutive blocks; directory stores start and length. Logical block i is at start + i; byte offset o is at start + floor(o/B) — sequential and direct access both excellent, zero pointer chasing. Costs: external fragmentation (growth needs a contiguous run) and relocation — if the next block is occupied, the entire file moves to a free run or growth fails; pre-reserving space trades relocation for permanent waste. Example: start 100, byte 9000, B = 4096 → logical block 2 → physical 102, one addition (full steps below). In-place updates are also cheap: neighbours are predictable. Estimating final size in advance is the classic contiguous gamble — overestimate wastes, underestimate forces the move.`,
      },
      {
        title: "Linked allocation: chain growth, linear random access",
        body: `Each block stores a pointer to the next (FAT systems centralise the same chain in a table); directory keeps the first block. Virtues mirror contiguous's vices: no external fragmentation — any free block fits; growth is one append anywhere. Costs: logical block i needs i pointer hops from the head, so direct access is poor and degrades linearly; pointer bytes are unavailable for data; one corrupted pointer orphans the chain's tail. Example: offset 18000 (logical block 4) under a scattered chain reads blocks 50 → 81 → 23 → 77 → 60 — five reads for one byte, versus two under indexed allocation (traced below). Sequential streaming, conversely, costs the chain nothing extra. Cached positions rescue repeated nearby reads but not cold random access — questions count hops from the head unless a cached block is stated.`,
      },
      {
        title: "Indexed allocation and inode levels",
        body: `An index block lists every data-block pointer: logical block i reads pointer i — direct access, no external fragmentation, no chain — paid for in index storage. Levels scale reach: with B/P pointers per index block (4096/4 = 1024), d direct pointers plus single- and double-indirect reach d + B/P + (B/P)^2 data blocks; triple-indirect adds the cube in fuller designs. The canonical numbers (12 direct, B = 4096, P = 4): 12 + 1024 + 1048576 = 1049612 data blocks ≈ 4.0 GiB, plus 1026 index blocks of pure overhead at maximum size — data and metadata counted separately, always. Access: logical block 2000 reads double-indirect (1 read), the chosen single-indirect block (2nd read), then pointer 976, then data. Small files waste most of an index block; efficiency questions count that. Each allocation method fails in its own characteristic way, and recognising the failure shape is faster than re-deriving it. Contiguous allocation fails by geometry: free space exists in total yet no single run is long enough, so growth either relocates the whole file or fails, and the stranded holes are external fragmentation. Linked allocation fails by dependency: every random access and any recovery after a crash must traverse or trust the chain, so one damaged pointer disconnects everything after it and cold random reads decay linearly with position. Indexed allocation fails by overhead and latency in proportion to reach: small files pay a mostly empty index block, and deep indirect levels add one block read per level before data, which is why the same logical block number can cost one read under direct pointers and three under double-indirect. None of these is a defect of implementation effort; each is the price of the structure's one virtue — arithmetic position, append-anywhere growth, or levelled reach — purchased with the others. Questions that give an access pattern first, sequential streaming or random database pages, are asking you to match the file's dominant pattern to the virtue and then name the corresponding failure when the pattern changes.`,
      },
      {
        title: "Free-space management structures",
        body: `Bitmap: 1 bit/block — N blocks cost N bits, ceil(N/8) bytes (10^6 blocks → 125000 bytes ≈ 122.1 KiB); state at a glance, runs found by scanning. Linked free list: pointers threaded through free blocks themselves — zero extra space, no overview, runs awkward. Grouping: one free block records addresses of several others — batch locality with modest overhead. Counting: (start, length) per free run — one entry for a 40-block extent, ideal with contiguous runs and contiguous allocation. Example contrast: the same 40 free blocks cost 40 bitmap bits, 40 list nodes, or a single counting pair. Edge cases are arithmetic: bits→bytes needs the ÷8 with ceiling, and reporting bits as bytes is the standard slip.`,
      },
      {
        title: "Disk scheduling: order pending seeks, and fairness is part of the policy",
        body: `A disk scheduler chooses the next pending block request. In cylinder problems the cost model is usually head movement: sum absolute cylinder distances between successive serviced requests, with rotational latency and transfer time ignored unless supplied. FCFS services arrival order and can move the head far back and forth. SSTF, shortest seek time first, greedily services the nearest pending request; it lowers total movement in the worked queue but can starve a far request indefinitely if new requests keep arriving near the head. SCAN is the elevator rule: move in the current direction servicing requests passed, go to the physical end, reverse, and service the other side. C-SCAN services in one direction only, reaches the end, wraps to the opposite end, and continues in the same direction, giving more uniform waits at end regions. LOOK differs from SCAN by reversing at the last pending request in the current direction rather than travelling to the physical end. C-LOOK differs from C-SCAN by jumping from the last pending request in the serving direction directly to the first pending request in that same direction, without visiting the end cylinders at all. Direction, disk size, wrap travel and whether all requests arrive together must be stated before totals mean anything.`,
      },
      {
        title: "RAID levels: usable capacity and failures survived, not backup",
        body: `RAID spreads data and redundancy across disks at block level. RAID 0 stripes blocks across N disks: usable capacity is N times one disk, it survives zero disk failures, and one loss destroys the array. RAID 1 mirrors each block on two disks: for a mirrored pair usable capacity is one disk size, it survives the one copy failing in that pair, and writes update both copies. RAID 5 distributes one parity block per stripe across at least three disks: usable capacity is N minus 1 disk sizes, it survives any one disk failure, and a small write commonly needs read old data, read old parity, write new data and write new parity. RAID 6 distributes two parity blocks per stripe: usable capacity is N minus 2 disk sizes and it survives any two disk failures. RAID 10 stripes across mirrored pairs: raw capacity is halved, a pair survives one copy failure, and random performance is strong because reads can use either copy, at double-copy cost. RAID guards against disk loss, not deletion, corruption, ransomware or fire, because logical damage is faithfully propagated to every redundant copy; backup means separate versioned copies with tested restores.`,
      },
      {
        title: "Access patterns, caching and crash consistency",
        body: `Sequential access (streams/logs) vs direct access (chosen offsets, database pages) price allocations differently: contiguous/indexed serve direct naturally; linked serves sequential well, direct poorly. Above placement, block caching puts hot blocks in RAM and delayed writes batch updates — opening the crash-consistency problem: after power loss, data and metadata (inode, bitmap, directory) may reflect different moments, yielding dangling pointers or double-allocation. Journaling logs intended metadata changes for all-or-nothing replay at recovery; copy-on-write writes new data to fresh blocks and swings pointers atomically, never overwriting live copies. Example: a journaled rename is fully present or fully absent after a crash, never a name pointing at a half-written inode. Pure allocation questions abstract this away — crash/recovery wording is the signal it is being asked about. Journaling depth is an ordering rule. Before a metadata transaction is applied to its home locations in the inode, directory or bitmap, the filesystem writes the intended change as a journal transaction and flushes a commit record. Only after that commit is durable does checkpointing apply the change to the home blocks; when application is complete, the journal entry can be cleared. Recovery replays committed transactions that were not yet fully checkpointed and discards uncommitted intents, and replay operations are designed to be idempotent so repeating a partly applied step still converges. Metadata-only journaling, including ordered mode in ext-like systems, also flushes relevant file data before the metadata pointing to it, reducing the chance that a committed name references unwritten contents, while full data journaling logs file data as well for stronger but slower guarantees. The protected property is atomicity of the multi-block metadata change: after a crash the deletion, rename or allocation is either wholly present or wholly absent, never a directory entry pointing to a freed inode or a bitmap claiming a live block.`,
      },
    ],
    worked: [
      {
        title: "Contiguous: locate byte 9000, then grow into a wall",
        body: `B = 4096, start block 100, size 10000 bytes. Data blocks: ceil(10000/4096) = ceil(2.44) = 3 → blocks 100, 101, 102; last block holds 10000 − 8192 = 1808 bytes (2288 wasted). Byte 9000: logical block floor(9000/4096) = 2; within-block offset 9000 − 8192 = 808; physical block 100 + 2 = 102. Sequential reads walk 100 → 101 → 102. Growth by one block: block 103 free → extend length, done. Block 103 occupied → no linked fallback exists: relocate all 10000 bytes to a free run of ≥4 blocks and rewrite the directory start, or fail the growth. That relocation is external fragmentation plus growth cost in one step — the standard closing move of contiguous answers.`,
      },
      {
        title: "Inode capacity: 1049612 data blocks, 1026 index blocks",
        body: `B = 4096, P = 4, 12 direct + single + double indirect. Pointers per index block: 4096/4 = 1024. Data blocks by level: direct 12; single-indirect 1024; double-indirect 1024 × 1024 = 1048576. Total data blocks: 12 + 1024 + 1048576 = 1049612. Max data bytes: 1049612 × 4096 = 4299210752 (≈4.0 GiB, simplified layout). Metadata at maximum size, counted separately: 1 single-indirect block + 1 double-indirect top block + 1024 second-level blocks = 1026 index blocks storing no file data. Deepest access: double-indirect read, one intermediate index read, data read. Discipline: pointers-per-block first, per-level data blocks second, metadata once and separately — merging the two counts is the tested error.`,
      },
      {
        title: "Offset 18000 under linked versus indexed: hop counting",
        body: `Logical blocks physically: 0→50, 1→81, 2→23, 3→77, 4→60; B = 4096; target offset 18000 → logical block floor(18000/4096) = 4 (bytes 16384–20479), within-block 1616. Linked: read 50, follow pointer to 81 (hop 1), to 23 (hop 2), to 77 (hop 3), to 60 (hop 4) — five block reads deliver the byte; four fetched blocks' data was unwanted. Indexed: read index block, pointer 4 says 60, read 60 — two reads, position-independent. Contiguous (start 50): 50 + 4 = 54 by arithmetic, one read — best here, but it paid relocation risk on growth and scatter is impossible by construction. Sequential streaming reverses linked's penalty entirely. The counts — hops from head, one index read, one addition — are what allocation questions grade.`,
      },
      {
        title: "Bitmap bytes and hard-link deletion to zero",
        body: `Bitmap: 1000000 blocks × 1 bit = 1000000 bits = 125000 bytes (1000000/8) ≈ 122.1 KiB; non-multiple-of-8 counts ceil up to whole bytes. Hard links: one inode, names report, report-copy, archive-report; link count 3, one object. Delete report → entry removed, count 2, data intact, other names open normally. Delete report-copy → count 1, archive-report still opens full data. A symlink pointer-to-report stores the path string. Delete archive-report → count 0; assuming no open descriptors, inode and blocks are freed to the bitmap. pointer-to-report remains listed but dangles — its target path no longer resolves. Names removed: three. Data lifetime: governed by link count, not name count — the distinction every link question is testing.`,
      },
      {
        title: "Variant with checking: B = 1024, P = 4, 10 direct pointers, block 300",
        body: `New numbers, same discipline, every boundary checked. Block size B = 1024 bytes, pointer size P = 4 bytes, and the inode has 10 direct pointers plus single- and double-indirect pointers. Step 1, pointers per index block: B divided by P is 1024 divided by 4 = 256 pointers, each naming one data block. Step 2, capacity by level. Direct pointers address data blocks at logical indices 0 to 9, ten blocks. The single-indirect block addresses the next 256, logical indices 10 to 265 inclusive — note the inclusive endpoint, since 10 plus 256 minus 1 is 265. The double-indirect block addresses 256 times 256 = 65536 further blocks, logical indices 266 onward. Total addressable data blocks: 10 + 256 + 65536 = 65802. Maximum file data size, counting data blocks only: 65802 times 1024 = 67381248 bytes. Step 3, metadata counted separately, never merged into that byte total: at maximum size the file needs 1 single-indirect block, 1 top-level double-indirect block, and 256 second-level blocks under it, which is 1 + 1 + 256 = 258 index blocks storing pointers and no file data. Step 4, place logical block 300. It is past the direct range ending at 9 and past the single-indirect range ending at 265, so it must live under double-indirect addressing. Its offset within the double-indirect region is 300 − 266 = 34, zero-based, so it is reached through entry 34 of the top double-indirect block, then entry 34 of the chosen second-level block — the offset within the second-level block is also 34 in this case because 34 is below 256, leaving no remainder to carry. Step 5, count the reads for that block: read the inode's double-indirect pointer, read the top index block, read the chosen second-level index block, read the data block — three block reads before the needed bytes, against one for a direct block. Step 6, cross-check with a size: a 300000-byte file needs ceil(300000 divided by 1024), that is ceil(292.968...), equal to 293 data blocks; the first 292 blocks hold 299008 bytes, so the last block holds 992 bytes and wastes 32 bytes of its 1024. Boundary discipline is the variant's real content: state each level's logical range with its endpoint, subtract the ranges already exhausted before naming an entry, and keep the 258 index blocks out of the 67381248 data-byte figure.`,
      },
      {
        title: "Disk scheduling from head 53: FCFS, SSTF, SCAN, C-SCAN, LOOK and C-LOOK",
        body: `Requests arrive together in order 98, 183, 37, 122, 14, 124, 65, 67 on cylinders 0 to 199. Initial head is 53 and initial direction is increasing. Count only head movement; step totals are shown so each policy can be audited. FCFS order is arrival order: 53 to 98 is 45, to 183 is 85 running total 130, to 37 is 146 running total 276, to 122 is 85 running total 361, to 14 is 108 running total 469, to 124 is 110 running total 579, to 65 is 59 running total 638, to 67 is 2, total 640. SSTF repeatedly chooses nearest: 53 to 65 is 12, to 67 is 2 running total 14, to 37 is 30 running total 44, to 14 is 23 running total 67, to 98 is 84 running total 151, to 122 is 24 running total 175, to 124 is 2 running total 177, to 183 is 59, total 236. SCAN increasing to the physical end: serve 65, 67, 98, 122, 124, 183 with running total 130 at 183, continue to cylinder 199 for 16 more, total 146, reverse to 37 for 162, total 308, then to 14 for 23, total 331. C-SCAN: serve upward to 183 with total 130, continue to 199 for 16, total 146, wrap from 199 to cylinder 0 for 199, total 345, then serve 14 for 14, total 359, then 37 for 23, total 382. LOOK: serve upward to the last pending request 183 with total 130, reverse there without visiting 199, travel to 37 for 146, total 276, then to 14 for 23, total 299. C-LOOK: serve upward to 183 with total 130, jump directly to smallest pending request 14, a movement of 169 and running total 299, then to 37 for 23, total 322. Totals: FCFS 640, SSTF 236, SCAN 331, C-SCAN 382, LOOK 299, C-LOOK 322. SSTF wins this finite batch on movement, but its greedy nearest rule is exactly what can starve cylinder 183 if requests keep arriving near 53; SCAN and LOOK bound that wait by passing every region in each sweep.`,
      },
      {
        title: "RAID 5 on four 1 TB disks: usable space, failure and rebuild exposure",
        body: `Step 1: RAID 5 usable capacity is N minus 1 times disk size. With N = 4 and disk size 1 TB, usable capacity is 3 times 1 TB = 3 TB. The remaining aggregate disk capacity, one disk worth spread as rotating parity blocks, is redundancy overhead rather than user space. Step 2: any one whole disk can fail and the array continues degraded, reconstructing the missing blocks on the fly from the other three disks including parity. Step 3: a second disk failure before rebuild completes is fatal to the array, because one missing data block and one missing parity-bearing block can make a stripe unrecoverable. Step 4: expose the rebuild window with a stated rate. At a rebuild rate of 100 MB per second, reading 1 TB takes 1,000,000,000,000 divided by 100,000,000 = 10,000 seconds, about 2.8 hours, rounded in speech to roughly 3 hours. During that window the array is one more disk failure away from loss. Step 5: deletion check. If a user deletes the only copy of a file, RAID 5 faithfully recreates that deletion on every surviving copy, so RAID is availability against disk failure and not backup. The examinable numbers are 3 TB usable and one tolerated failure; the rebuild time follows only from the supplied rate.`,
      },
      {
        title: "Journal replay after a crash in the middle of deletion",
        body: `Deleting a file needs several metadata homes changed: remove the directory entry, drop link count to zero, free the inode and mark its blocks free. Journaling orders the transaction in four steps. Step 1: write the journal intent describing all those changes. Step 2: flush a commit record, making the whole transaction durable as one decision. Step 3: checkpoint by applying the changes to directory, inode and bitmap. Step 4: clear the journal entry. Crash point A, before the commit record is durable: recovery finds no committed transaction, discards any partial intent, and the file still exists intact with its name, inode and blocks consistent. Crash point B, after commit but before checkpoint: recovery replays the committed deletion. Redo removes the directory entry if still present, sets link count outcome to zero, frees the inode and marks the listed blocks free; repeating a step already applied changes nothing because the operations are idempotent. Crash point C, during checkpoint: whichever homes were already updated are redone to the same final deletion state, and blocks are never left claimed by a freed inode or freed while still named. Crash point D, after checkpoint and journal clear: nothing remains to replay and the file is simply gone. The property is atomicity across homes: wholly deleted or wholly present, dictated by whether commit became durable before the crash.`,
      },
      {
        title: "Permissions 0640, directory search, and inode fields in one access check",
        body: `A regular file has mode 0640. Decode octal digits: owner digit 6 is binary 110, read and write; group digit 4 is 100, read only; other digit 0 is no permissions. Step 1, owner Ana uid matches the file owner, so owner class applies: read and write are allowed, execute is not. Step 2, group member Ben does not match owner but matches group, so group class applies: read allowed, write and execute denied. Step 3, outsider Cy falls to other class: all denied. Class selection is exclusive, so Ana does not gain additional rights from any group membership. Step 4, the containing directory /shared has mode 0710: owner rwx, group execute only, other none. Ben has directory execute, meaning search, so knowing the exact filename /shared/report lets path resolution reach the file and then the file group-read rule applies. Ben still cannot list /shared names because directory read is absent. Cy cannot traverse /shared at all, so even a correct filename does not reach the inode through that path. Inode interpretation for the same file: size is its logical byte length, link count is the number of hard-link names currently keeping this inode alive, atime records last data access, mtime records last content change, and ctime records last metadata/status change such as a chmod. If Ben, with group read permission, reads the file, atime can update while mtime and ctime semantics remain tied to content and status changes respectively.`,
      },
    ],
    exam: [
      {
        question: `Unix inode model — where does the filename live? A) In the inode. B) In the directory entry mapping name→inode. C) In the descriptor. D) In the first data block.`,
        answer: `Correct: B. Entries map names to inode numbers; the inode holds metadata and pointers, enabling several names per inode. A is another design's picture. C: descriptors are post-open handles with offsets. D: data blocks hold contents, overwritten routinely.`,
      },
      {
        question: `B = 4096, P = 4. Data blocks addressed by one single-indirect block? A) 4. B) 1024. C) 4096. D) 1048576.`,
        answer: `Correct: B. B/P = 1024 pointers, one data block each. A confuses pointer size with count. C is bytes, not pointers. D is double-indirect reach (1024 squared), one level too far.`,
      },
      {
        question: `Pure linked allocation, logical block 100. Access requires: A) Start + 100. B) Index pointer 100. C) Following 100 pointers from the head. D) Nothing — blocks are contiguous.`,
        answer: `Correct: C. Chains offer no shortcut; random access is linear from the head. A is contiguous arithmetic. B is indexed mechanism. D contradicts scattered placement.`,
      },
      {
        question: `Link count 3, one hard-link name deleted, nothing open. Data? A) Freed now. B) Intact; count now 2. C) Truncated to zero. D) Remaining names dangle.`,
        answer: `Correct: B. Unlinking a name decrements the count; the object survives above zero. A happens only at count 0. C confuses unlink with truncate. D describes symlinks; hard names still resolve to the live inode.`,
      },
      {
        question: `A file has link count 2 from two hard-link names, plus one symbolic link stored elsewhere. Both hard names are deleted and nothing is open. What is the result? A) Data survives because the symbolic link keeps a reference alive. B) Link count reaches 0, the inode and blocks are freed, and the symbolic link dangles. C) The symbolic link is promoted to a hard link. D) One hard name is recreated automatically.`,
        answer: `Correct: B. Hard links are directory entries naming one inode, and only their count governs survival: two deletions move the count 2 to 1 to 0, and at zero with no open descriptor the inode and its blocks are freed. A credits the symbolic link with a hard-link reference it does not hold — a symlink is a separate small file storing a path string, contributes nothing to the target's link count, and simply resolves to a name that no longer exists, which is dangling. C invents a promotion mechanism that does not exist. D reverses unlink semantics: deleting entries never creates entries.`,
      },
      {
        question: `New requests keep arriving near cylinder 53 while a request at cylinder 183 waits under SSTF. The failure is: A) Deadlock. B) Starvation of the far request; sweep policies such as SCAN or LOOK eventually pass it. C) Belady anomaly. D) Internal fragmentation.`,
        answer: `Correct: B. SSTF greedily chooses nearest pending requests, so an endless near-head stream can bypass a far cylinder forever amid system progress, which is starvation. A requires a circular permanent block, absent here. C belongs to page replacement with frame counts. D belongs to allocation inside fixed units.`,
      },
      {
        question: `Four 1 TB disks form RAID 5, and one disk fails. Correct statement? A) Usable capacity was 4 TB and the second failure is also tolerated. B) Usable capacity is 3 TB, one failure is tolerated in degraded mode, and a second failure before rebuild loses the array. C) Deleted files are recoverable from parity. D) RAID 5 is a backup.`,
        answer: `Correct: B. RAID 5 capacity is N minus 1 disk sizes, here 3 TB, and it survives any one disk failure. A claims the parity disk worth as usable and overstates tolerance. C confuses reconstructing missing blocks from a failed disk with undoing a logical deletion replicated across the array. D fails for the same reason: corruption and deletion propagate to all copies.`,
      },
      {
        question: `A deletion journal commit record is durable, but the home directory entry has not yet been updated when power fails. Recovery must: A) Discard the transaction because checkpoint had not begun. B) Replay the committed deletion to completion, ending with the file absent. C) Restore the file because the directory still names it. D) Run until the disk is full.`,
        answer: `Correct: B. Durable commit is the atomic decision point. Recovery redoes the committed metadata transaction idempotently: entry removal, link-count and freeing actions finish even if some homes were untouched. A describes the pre-commit crash case. C preserves a half-applied state that journaling exists to prevent. D introduces an unrelated capacity failure.`,
      },
      {
        question: `File mode is 0640 in a directory with mode 0710. A group member who knows the filename can: A) List the directory and write the file. B) Traverse the directory by group execute and read the file, but not list names or write it. C) Do nothing because group has no permissions. D) Write the file because directory execute is write permission.`,
        answer: `Correct: B. Directory 0710 gives group execute only: search to a known name is allowed while listing needs directory read. File 0640 gives group read only, so reading succeeds after traversal and writing fails. A claims both denied operations. C overlooks the group execute and group read bits. D misreads directory execute as file write permission.`,
      },
    ],
    cheat: [
      "Directory: name→inode. Inode: metadata+pointers. Descriptor: per-process open handle.",
      "Name in directory entry, not inode (Unix model); one inode, many names.",
      "Hard link = same inode, count-tracked survival. Symlink = stored path, dangles, crosses volumes.",
      "Contiguous: start+length; fast both access types; external frag.; growth may relocate.",
      "Linked: chains; easy growth; random access O(position); FAT centralises pointers.",
      "Indexed: pointer i lookup; B/P per block (4096/4 = 1024).",
      "Capacity: d + B/P + (B/P)^2 data blocks; index blocks counted separately.",
      "Data blocks = ceil(S/B). Bitmap = ceil(N/8) bytes. Counting = (start, run length).",
      "Disk totals from head 53: SSTF 236, LOOK 299, C-LOOK 322, SCAN 331, C-SCAN 382, FCFS 640 cylinders.",
      "RAID usable and survives: 0 stripes N disks zero failures; 1 mirrors pair one disk; 5 N-1 one disk; 6 N-2 two disks.",
      "Journaling order: write intent, flush commit record, checkpoint metadata homes, clear journal; replay committed only.",
      "Directory bits: read lists names, write creates or removes entries, execute searches through to a known name.",
      "RAID is availability, not backup: deletion and corruption replicate, and a second RAID 5 failure during rebuild loses data.",
    ],
    recap: `A file system maps names to metadata objects and offsets to blocks while tracking free space. Directory entries carry names, inodes carry metadata and pointers, descriptors are private open handles — so rename and unlink act on entries while objects live by link count, and symbolic links, storing paths, dangle where hard links survive. Contiguous allocation addresses by arithmetic but relocates on growth; linked allocation grows anywhere but pays chain hops for random access; indexed allocation buys direct access with index blocks whose levels multiply reach as powers of pointers-per-block. Bitmap, list, grouping and counting structures price free-space bookkeeping differently, and journaling or copy-on-write keep updates consistent across crashes. Numerically everything reduces to ceiling block counts and B/P pointer arithmetic, data and metadata kept apart.`,
    code: {
      title: "Block and capacity calculator in Python",
      language: "python",
      code: `def data_blocks(size_bytes, block_size):
    return -(-size_bytes // block_size)

def pointers_per_block(block_size, pointer_size):
    return block_size // pointer_size

def inode_capacity(block_size, pointer_size, direct):
    per_block = pointers_per_block(block_size, pointer_size)
    return direct + per_block + per_block * per_block

def bitmap_bytes(num_blocks):
    return -(-num_blocks // 8)

print(data_blocks(10000, 4096))
print(pointers_per_block(4096, 4))
print(inode_capacity(4096, 4, 12))
print(bitmap_bytes(1000000))`,
      explanation: "Ceiling division for data blocks and bitmap bytes; B/P for pointers per block; direct + per-block + per-block squared for inode capacity. Prints 3, 1024, 1049612, 125000 — the worked values.",
    },
    diagram: {
      title: "Path to data block through the inode",
      caption: "Directories resolve names to an inode; direct and indirect pointers reach data blocks, distinct from index overhead.",
      mermaid: `flowchart LR
  DIR["Directory entry: name to inode number"] --> INODE["Inode: metadata, permissions, link count"]
  INODE --> D["Direct pointers to data blocks"]
  INODE --> SI["Single-indirect: index block"]
  SI --> D2["Data blocks by pointer i"]
  INODE --> DI["Double-indirect: pointers to index blocks"]
  DI --> SI2["Index blocks"]
  SI2 --> D3["Data blocks"]`,
    },
  },
};
