import type { TopicLesson } from "../topicLessons.js";

/**
 * Engineering Foundations — 6 authored topic lessons.
 *
 * Rewritten with problem-solving mental models, diagnostic prerequisite tables,
 * scannable prose, embedded interactive labs, common-trap callouts, worked
 * production traces, scenario practice, and visual architecture diagrams.
 */
export const engineeringFoundations: Record<string, TopicLesson> = {
  "web-dev-engineering-foundations-git-and-github-workflow": {
    intro: `Imagine two engineers editing the same login page on a Friday afternoon. If the only copies of the project are folders on their laptops, the team has to email zip files, guess which file is newest, and merge changes by eyeballing duplicates. Git replaces that guessing with a shared notebook: every change is recorded as a named snapshot, every snapshot knows which snapshot came before it, and any two notebooks can be reconciled later because they use the same rules for naming.

That notebook is the whole subject. Git is a distributed version control system in which every clone is a complete repository with full history, and collaborating means exchanging commits between these full copies. This lesson explains how Git records work as content-addressed snapshots, how branches and merges move history forward, how rebasing rewrites a short private chain into a clean line, how pull requests turn local work into reviewed shared history on GitHub, and how to resolve the conflicts that inevitably arise when two people change the same lines.

Learn the object model first and every command later becomes a small, predictable move of pointers rather than a memorised spell.`,
    prereq: `Begin with everyday computing rather than any earlier chapter in this module. Recall one idea concretely: a project is a tree of folders containing text files on disk, and saving a file replaces its previous contents at a named path. If folder trees and editing text files are unfamiliar, practise those actions first: create a folder, place two text files inside, edit one, and save it. That picture is the only preparation assumed here before saved contents are turned into named snapshots.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Directory tree | Navigate project folders and edit files | Run \`pwd\` and \`ls -la\` in a test folder |
| Diffs | Read \`+\` added and \`-\` removed lines | Run \`git diff\` after editing one line |
| Remote URL | Know GitHub hosts a copy of your repo | Check \`git remote -v\` |`,
    foundations: `Git keeps four kinds of objects. A blob holds file contents, a tree holds a directory listing (names, modes, and the hashes of the blobs and subtrees below it), a commit holds a tree hash plus zero or more parent hashes, an author and committer identity, timestamps, and a message, and an annotated tag holds a message pointing at another object, usually a commit. Every object is named by a hash computed from its type and contents, so identical content gets the identical name in every repository on earth, and any tampering changes the name and is therefore detectable.

Refs are small named pointers to commits: branches move as you commit, tags stay fixed by convention, and HEAD records where you currently are. Three areas complete the picture. The working tree is the files on disk that you edit. The index, also called the staging area, is the prepared snapshot for your next commit.

The repository is the .git directory where objects and refs live. A commit captures the index, never the working tree directly, which is why staging is a deliberate act of choosing what the next snapshot will contain. GitHub adds pull requests, code review, and continuous integration checks on top of these primitives; those are collaboration agreements built over the same object graph, not a different version system.`,
    concepts: [
      {
        title: "Objects first: blobs, trees, and commits named by their contents.",
        body: `Start with the tiniest possible example. A file containing the words hello world is stored as a blob whose hash is computed from the byte string blob, a space, the length, a zero byte, and the contents. A directory is a tree whose entries point at blob hashes for files and subtree hashes for folders, so renaming a directory changes tree hashes along that path but reuses every unchanged blob.

A commit points at one root tree and at its parent commit, so history is a chain, or more precisely a directed acyclic graph, of commits where each commit knows only its parents and can be verified by hashing everything reachable beneath it. Three consequences explain most Git behaviour. First, deduplication is automatic: if ten commits share an unchanged file, there is one blob, not ten.

Second, objects are immutable: you never edit a commit, you create a new one and move a ref, which is why rewriting history always produces new hashes. Third, integrity is intrinsic: git fsck can walk the graph and confirm that every named object hashes to its name. When people say Git stores snapshots not diffs, this is the mechanism: each commit references a full tree, and diffs are computed on demand for display.`,
      },
      {
        title: "Refs, branches, and HEAD: history moves by moving pointers.",
        body: `A branch is nothing more than a file, or an entry in a packed-refs file, containing the hash of one commit. Creating a branch writes one small file, which is why branching is instantaneous and why the advice to branch freely is sound. HEAD is a symbolic reference: normally it points at the current branch, and committing advances that branch to the new commit and moves HEAD with it, because HEAD follows the branch.

When you check out a commit hash directly instead of a branch name, HEAD points at the commit itself — the detached HEAD state. Commits made there are real commits, but no branch name points at them when you move away, so they survive only in the reflog until something references them again; detach deliberately for inspection, branch deliberately for work. Tags are refs by convention kept fixed, for releases such as v1.2.0.

Remote-tracking branches such as origin/main are local refs recording where the remote branch was when you last fetched; they are not live views of the server. Keeping those three ideas — branch, HEAD, remote-tracking ref — separate prevents most beginner confusion about what a switch, a pull, or a push actually changed.

\`\`\`widget
{"kind":"gitgraph","preset":"workflow"}
\`\`\`

**Try it.** Step through the divergence between \`main\` and \`feat/checkout\`, then compare step 4 (3-way merge preserving hashes) against step 5 (rebase rewriting commit hashes).`,
      },
      {
        title: "The index: staging is choosing the next snapshot.",
        body: `Between the working tree and history sits the index. When you run git add on a file, Git hashes its current contents into a blob and records that blob hash in the index entry for its path. The index therefore always describes one complete candidate tree: whatever was staged last, file by file.

This is what makes partial commits possible: edit two fixes in one file, stage only the first hunk with git add -p, commit, and the second fix stays unstaged in the working tree for later. The status command reports two independent comparisons — staged changes are index versus HEAD, unstaged changes are working tree versus index — and reading that pair correctly tells you exactly what a commit would contain and what it would leave behind. git restore with a path discards working-tree changes back to the index version, while git restore --staged unstages without touching your files. Two common accidents follow from ignoring the index: committing a half-edited file because you assumed commit takes everything on disk, and losing an unstaged edit with a hard reset.

Treat the index as a draft snapshot you curate deliberately, and commits become exactly the changes you intended to record.`,
      },
      {
        title: "Merging mechanics: fast-forward, merge base, and the two-parent commit.",
        body: `Suppose main sits at commit A and your feature branch has commits B then C on top of A. Merging the feature into main can be a fast-forward: Git simply moves the main ref from A to C, because C already contains A in its ancestry and no new commit is needed; the log shows one straight line and the output says Fast-forward. Now suppose main also moved, to D, while you were working.

The histories diverged at their merge base A. A true merge asks Git to combine the changes from A to C with the changes from A to D. If the changed regions do not overlap, the merge succeeds automatically and Git creates a merge commit with two parents — D first, then C — whose tree reflects both sides.

That second parent is the durable record that this branch was integrated here, which is why merge-commited history shows the branch-and-join shape in a graph view. The --no-ff flag forces such a merge commit even when a fast-forward is possible, preserving the feature boundary as an explicit event. Neither shape is morally superior: fast-forward and rebased history read as one line, while merge commits preserve the fact and timing of integration.

What matters is that your team applies one merge strategy consistently so reviewers can follow the story.`,
      },
      {
        title: "Rebasing mechanics: replaying commits onto a new base rewrites them.",
        body: `Rebase answers a different question from merge. Instead of joining two diverged lines with a merge commit, it takes the commits unique to your branch and replays them, one by one, on top of a new base. Mechanically, Git computes the patch each original commit introduced relative to its parent, then applies that patch to the new base and creates a fresh commit.

The new commit has the same tree change and usually the same message, but a different parent, so its hash is necessarily new — tree, parent, author date handling, and committer timestamp all feed the hash. After a rebase the branch is a straight line sitting on the updated base, ready for a fast-forward merge. Interactive rebase, git rebase -i, opens a todo list over a range where each line is an instruction: pick keeps the commit, reword lets you edit its message, squash folds the commit into the previous one and asks for a combined message, fixup folds it in silently, reorder moves lines, and drop deletes the commit.

The golden rule follows directly from hash rewriting: never rebase commits that other people have already based work on, because their copies still reference the old hashes and the two histories cannot be reconciled by a normal push. Rebase your own unshared feature branch freely; treat shared history as published and immutable.`,
      },
      {
        title: "Remotes, fetch, push, and the safety of --force-with-lease.",
        body: `A remote is a named URL for another copy of the repository, conventionally origin. Fetching downloads new objects and updates remote-tracking refs such as origin/main, but it never touches your working tree or your current branch, so it is always safe to run. Pull is the combination of fetch plus merging the fetched branch into your current one — usually a fast-forward, sometimes a merge commit, occasionally a conflict.

Pushing sends your commits and asks the server to move the remote branch ref. The server refuses a non-fast-forward update: if the remote branch has commits you do not have, a normal push is rejected rather than overwriting work you have never seen. After you rebase your own feature branch, the remote branch still points at the old pre-rebase hashes, a normal push would be non-fast-forward, and you need a forced update.

The disciplined form is git push --force-with-lease: it succeeds only if the remote ref is still exactly where your last fetch left it, proving nobody pushed in the meantime. Plain --force skips that check and can silently destroy a teammate commit. The upstream flag, set by git push -u origin branch or by branch configuration, records which remote branch a local branch tracks, so later push and pull need no arguments and status can report ahead and behind counts reliably.`,
      },
      {
        title: "Pull requests on GitHub: review is a gate over a diff.",
        body: `Git itself has no pull request; that is a GitHub layer over the object graph. Opening a pull request publishes a proposal: the diff between the base branch and your head branch, plus conversation, check results, and review state. The workflow that makes this effective is short.

Branch from an up-to-date main. Make small, logically separated commits with messages that explain why. Push and open the pull request with a title and description stating what changes, why, and how it was tested. Let continuous integration build and test the exact tree.

Respond to review comments with new commits or amend-and-force-with-lease on your own branch, keeping the conversation attached to the lines it discusses. When checks pass and a reviewer approves, merge using the repository agreed strategy: a merge commit preserves branch structure, squash collapses the whole pull request into one commit on the base — often the tidiest default for feature work — and rebase-and-merge replays the commits without a merge commit. Then delete the branch, locally and on the remote.

Branch protection settings on shared branches such as main commonly require passing checks and approvals and forbid direct pushes, which turns the pull request from courtesy into the actual doorway for shared history.`,
      },
      {
        title: "Conflicts, rerere, reflog, and stash: the recovery toolkit.",
        body: `A conflict is not an error in Git; it is Git honestly reporting that both sides changed the same region relative to their merge base, so no mechanical combination is obviously correct. During a merge, rebase, or cherry-pick, Git stops, leaves conflict markers in the affected files, and marks those paths unmerged in the index. You edit the file to the intended final content, remove every marker, run git add on the path to mark it resolved, and then continue the operation — commit for a merge, git rebase --continue for a rebase.

The rerere mechanism, enabled with git config rerere.enabled true, records each resolution keyed by the conflicted hunks and replays it automatically the next time the identical conflict appears, which during long rebases happens constantly; you still inspect the result before continuing. Two safety nets deserve memorisation. The reflog records every position HEAD and branch refs have occupied, so a commit you thought was lost after a bad reset or a detached-HEAD detour can usually be found with git reflog and rescued by branching at its hash.

The stash temporarily shelves uncommitted work so you can switch branches or pull cleanly, then reapplies it later; treat the stash as a stack of unnamed commits and label it with git stash push -m a message so future you knows what each entry is. Conflicts in generated files such as lockfiles are usually resolved by fixing the source inputs and regenerating, not by hand-editing the output.

> **Common traps.** Rebasing a branch that teammates already pulled rewrites commit hashes and forces a destructive force-push. Use \`git merge\` on shared branches, and keep \`git rebase\` for cleaning up local commits before opening a PR.

**Quick self-check.** If two commits diverged from \`C2\`, why does \`git merge\` create a new commit with two parents while \`git rebase\` creates a brand-new hash \`C3'\`?`,
      },
    ],
    worked: [
      {
        title: "Worked trace — read a commit, its tree, and a blob from inside.",
        body: `Start from a repository with one commit and run the plumbing commands that expose the object model directly. The session reads as follows. First command: git cat-file -p HEAD. Output begins with a line naming a tree hash, then author and committer lines with timestamps, a blank line, and the message initial.

That is the entire commit object: one tree, usually one parent, identities, and words. Second command: git ls-tree HEAD. Output lists one line per entry, for example mode 100644, type blob, a hash, and the filename a.txt, meaning the root tree maps that name to that blob.

Third command: git cat-file -p HEAD:a.txt. Output prints the file contents exactly as stored in the blob. Notice what did not appear: no diff, no line-history, no author per line. To answer who changed a particular line you ask a different tool, git blame, which walks commit parentage.

The mental payoff is permanent: a branch ref pointing at a commit hash implicitly contains the whole project snapshot through tree hashes and the whole ancestry through parent hashes, and cloning copies that graph, which is why a clone can work fully offline.`,
      },
      {
        title: "Worked trace — fast-forward versus a true merge with a two-parent commit.",
        body: `Trace both shapes on the same starting point. Commit A lands on main. Branch feat and commit B there; main has not moved. Command: git switch main, then git merge feat. Output says Updating A..B and Fast-forward, creates no new commit, and the main ref now points at B; the graph is the single line A then B.

Now rewind the story: after committing B on feat, also commit D on main touching a different file. Command: git merge --no-ff feat. Because the histories diverged at A, a fast-forward is impossible, so Git merges the A-to-B changes with the A-to-D changes and creates merge commit M.

Inspect it with git cat-file -p HEAD and you see a tree line followed by two parent lines: first D, the branch you were on, then B, the branch you merged in. The graph view shows a diamond: A at the bottom, D and B on the two rising sides, M closing the top. Both merges combined the same content; they differ only in whether a new commit object and a second parent were needed to record how the lines converged.

When a learner can predict which of the two outputs Git will print before running the command, the DAG has stopped being abstract.`,
      },
      {
        title: "Worked trace — rebase a feature onto moved main, then push safely.",
        body: `Your feat branch has one commit, call its hash F1, based on A. Meanwhile main gained commit D, touching other files. Step one: git switch main and git pull, so your view of the base is current. Step two: git switch feat. Step three: git rebase main. Git replays the single feat patch onto D and creates a new commit F2 with a different hash, same message, and parent D; the output ends with Successfully rebased and updated refs/heads/feat.

A graph view now shows the straight line A, D, F2 with no diamond. Suppose origin/feat still points at F1 from an earlier push. A plain push is rejected as non-fast-forward, correctly, because F1 and F2 are different commits with the same intent. Step four: git push --force-with-lease -u origin feat.

The lease check compares origin/feat against what you last fetched; unchanged, so Git replaces F1 with F2. Had a teammate pushed to feat meanwhile, the lease would fail and protect you from overwriting their commit. That one flag is the difference between knowingly rewriting your own unshared branch and blindly clobbering a shared one.`,
      },
      {
        title: "Worked transcript — resolve a real content conflict marker by marker.",
        body: `Both branches appended a different line to the same file a.txt, so a merge stops with a conflict. The transcript: command git merge feat prints Auto-merging a.txt, then CONFLICT (content): Merge conflict in a.txt, then Automatic merge failed; fix conflicts and then commit the result. Command git status --short shows UU a.txt, Git notation for both sides modified the file.

Opening a.txt shows the shared first lines, then a marker line of seven less-than signs followed by HEAD, then your line, then a line of seven equals signs, then their line, then a marker line of seven greater-than signs followed by feat — here the conflict markers are described in words so the mechanism stays clear in prose; on disk they are the literal seven-character markers Git inserts. Resolution means deciding the intended final content, for example keeping both appended lines in a sensible order, deleting all marker lines, and saving. Then git add a.txt marks the path resolved, git status shows the merge still in progress with the path staged, and git commit completes the merge with the two-parent commit.

The discipline is to re-read the whole file after resolving, because a mechanically clean marker removal can still produce nonsense ordering or a dropped line.`,
      },
      {
        title: "Worked trace — squash work-in-progress commits before asking for review.",
        body: `Development produced nine commits on feat/report: three real changes, four fixup commits, and two typo corrections that embarrass nobody once folded away. Reviewers should read the logical change, not your typing history. Run git rebase -i main, which opens a todo list naming each commit oldest first with the instruction pick.

Edit the lines for the fixup commits to squash, meaning fold this commit into the previous one and combine messages, or fixup, meaning fold it in and discard its message entirely. Reorder is also possible here if a later commit must precede an earlier one, and reword fixes a misleading message. Save and close the editor; Git replays the range applying your instructions and may stop on a conflict if squashing two patches interact, in which case you resolve, git add, and run git rebase --continue.

The result is a short chain whose final messages describe the feature, not the journey. Because every hash in the rewritten range changed, update the remote with git push --force-with-lease. The pull request now shows a handful of meaningful commits, and review comments attach to stable lines of the final change rather than to a commit that is about to vanish.`,
      },
      {
        title: "Worked trace — rescue work committed to the wrong branch, and lost work via reflog.",
        body: `Scenario one: you committed directly to main by mistake. Nothing is lost yet. Command: git branch feat/report, which creates a new ref pointing at the current HEAD commit — your mistaken commit now lives safely on the feature branch. Command: git reset --hard origin/main moves only the local main ref back to the last fetched state; your objects are untouched because feat/report still references them.

Command: git switch feat/report and continue there. Scenario two is scarier: you ran a hard reset on the feature branch and a commit you needed is no longer pointed at by any branch. Command: git reflog prints a dated list of every position HEAD has occupied, newest first, with short hashes and the action that put HEAD there, such as reset or commit.

Find the hash of the lost commit in that list, then command git switch -c rescue-branch followed by that hash. The commit is reachable again through the new branch. Reflog entries expire after weeks, not instantly, so the recovery window is generous; the real lesson is to run reflog before creating new commits over a mistake.

Together with stash for uncommitted work, these two moves convert most Git panics into a one-minute procedure.`,
      },
    ],
    exam: [
      {
        question: "Practice: Why does interactive rebase require a force-with-lease push afterwards?",
        answer: `Rebase replays patches onto a new parent, so every replayed commit is a new object with a new hash, even when its tree change and message are identical to the original. The remote branch still points at the old pre-rebase hashes, and a normal push would be a non-fast-forward update that the server correctly refuses. --force-with-lease performs the forced ref replacement only after verifying the remote ref is still exactly where your last fetch observed it, which proves nobody else pushed in the meantime and makes rewriting your own unshared branch safe.`,
      },
      {
        question: "Practice: What is the difference between the index, HEAD, and the working tree in git status terms?",
        answer: `HEAD is the commit your current branch ref points at, representing the last committed snapshot. The index is the staged candidate snapshot for the next commit, built file by file and hunk by hunk with git add. The working tree is the files on disk you are editing.

Status reports staged changes as index versus HEAD and unstaged changes as working tree versus index. A commit captures exactly the index, which is why a file can be half-committed: the staged hunks enter history while the unstaged remainder stays on disk.`,
      },
      {
        question: "Practice: In a diverged merge, why does the merge commit have exactly two parents, and in which order?",
        answer: `The merge commit records convergence of two lines that diverged at a common ancestor, so it needs a parent pointer to the tip of each line: first the parent is the commit of the branch you were on when you ran the merge, and the second parent is the tip of the branch merged in. That pair of parents is what makes the graph a diamond closing at the merge, lets later ancestry checks find the merge base correctly, and preserves the integration event permanently in history.`,
      },
      {
        question: "Practice: When should a conflict be regenerated instead of hand-merged, step by step?",
        answer: `Regenerate when the conflicted file is mechanically derived from other inputs — lockfiles, generated clients, compiled assets — because hand-merging derived output drifts from its sources. The steps are: abort or resolve the conflicting source files first, delete or accept one side of the generated file temporarily so the operation can continue, run the generator or package manager to recompute it from the resolved sources, inspect the regenerated diff for sanity, and stage the result. Hand-merge only true source files, where human intent must be expressed directly.`,
      },
      {
        question: "Practice: What does rerere do, and why does it not remove the need to inspect a replayed resolution?",
        answer: `Rerere records how you resolved a conflict, keyed by the shape of the conflicted hunks, and automatically replays that resolution when the identical conflict recurs — common when a long rebase meets the same upstream change repeatedly. It saves re-deriving the same decision many times. It still requires inspection because the replay happens in a new surrounding context: the recorded hunk may apply cleanly yet interact badly with neighbouring changes made since, so the resolved file must be re-read before continuing.`,
      },
      {
        question: "Practice: You are in detached HEAD after checking out a release tag and you commit a fix. How do you keep the work?",
        answer: `Commits made in detached HEAD are valid objects, but no branch ref follows them, so switching away risks orphaning them to the reflog. The immediate fix, while still on the commit, is to create a branch pointing at HEAD with git switch -c a-name, which reattaches HEAD to a named ref that will advance with further commits. If you already switched away, run git reflog, find the hash recorded for that commit, branch at it the same way, and verify with git log that the fix is in the branch ancestry.`,
      },
    ],
    cheat: [
      "Objects: blob = contents, tree = directory, commit = tree plus parents; names are content hashes.",
      "Branch is a movable ref to a commit; HEAD says where you are; detached HEAD means at a commit, not a branch.",
      "Commit captures the index, not the working tree; stage hunks deliberately with git add -p.",
      "Fast-forward moves a ref when ancestry allows; a diverged merge creates a two-parent commit.",
      "Merge base is the common ancestor both sides diverged from; merge combines base-to-each-side changes.",
      "Rebase replays patches on a new base; new parents mean new hashes, always.",
      "Never rebase commits others have built on; published history is immutable by convention.",
      "Fetch only updates remote-tracking refs; pull is fetch plus merge; push -u sets the upstream once.",
      "Rewritten own branch: push --force-with-lease, never plain --force on shared branches.",
      "Conflict: edit out markers, git add the path, then commit or rebase --continue; re-read the file.",
      "Generated files: resolve sources, regenerate; do not hand-merge lockfiles.",
      "Recovery: git reflog finds lost commits; branch at the hash to rescue them; stash shelves dirty work.",
      "PR loop: branch from fresh main, small commits, CI, review, one agreed merge strategy, delete branch.",
    ],
    recap: `Git stores immutable blob, tree, and commit objects named by content hash, forming a directed acyclic graph in which branches and tags are movable or fixed refs and HEAD marks your current position. The index stages the next snapshot separately from the working tree, so commits contain exactly what you staged. Merges either fast-forward a ref along existing ancestry or create a two-parent merge commit joining diverged lines at their merge base, while rebases replay patches onto a new base and necessarily rewrite hashes, which is safe only for your own unshared branches and pairs with --force-with-lease.

Conflicts are honest stops where both sides changed the same region; you resolve them by editing, rerere remembers repeated resolutions, and the reflog plus stash recover almost every mistaken state. On GitHub, pull requests gate that graph with review and checks before one consistent merge strategy lands work on the shared branch.`,
    code: {
      title: "A safe rebase-and-PR session",
      language: "bash",
      code: `git switch main && git pull
git switch -c feat/report
git switch main && git pull
git switch feat/report
git rebase main
git push --force-with-lease -u origin feat/report`,
      explanation: `Branch from an updated main, rebase the feature branch onto the latest main so the pull request diff stays small, then update the remote branch with a lease-checked forced push because the rebase rewrote the branch hashes.`,
    },
    diagram: {
      title: "Git DAG: divergence, merge commit, and rebased line",
      caption: "Top path joins with a two-parent merge commit; bottom path replays onto main as a straight line.",
      mermaid: `flowchart BT
 A[Base A] --> D[Main D]
 A --> B[Feat B]
 B --> C[Feat C]
 D --> M[Merge commit M parents D then C]
 C --> M
 M --> R[Rebased alternative C replayed on D as C prime]`,
    },
  },
  "web-dev-engineering-foundations-terminal-shell-and-tooling": {
    intro: `Picture fixing a production log file with only a mouse: open the file, scroll ten thousand lines, hunt for the errors by eye, and repeat tomorrow. The terminal replaces that hunt with a sentence you can refine. You type the name of a small program, the shell runs it, pipes its output into the next program, and in one line you have counted every error code in the file.

The shell is the program that reads typed commands and executes them, wiring together the operating system's tools, and fluency with it multiplies every other skill because every command — git, npm, docker, your own scripts — becomes composable with pipes and redirections. This lesson explains the shell execution model of parsing, expansion, PATH lookup, fork and exec, and exit codes; the three standard streams and how redirection rewires them; quoting rules that decide whether a dollar sign expands or stays literal; environment variables and startup files; job control for background work; SSH for reaching other machines without passwords; and defensive scripting so that repeated work runs reliably instead of half-failing silently. Learn the shell once and every other tool in this course becomes easier to drive.`,
    prereq: `This chapter builds on Git and GitHub Workflow, where a project lives in a folder, one folder inside it is named .git, and files on disk are the working tree you edit. Recall one idea from that chapter: commands act in a current directory and changes are visible as altered files at named paths. If that folder picture is shaky, revisit Git and GitHub Workflow before continuing. This chapter keeps the same folders and files and adds a way to act on them by typing commands.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| File paths | Distinguish absolute \`/etc\` vs relative \`./src\` | Run \`cd\` and \`ls\` |
| Exit codes | Know \`0\` means success and non-zero means failure | Run \`echo $?\` after any command |
| Env vars | Read \`$PATH\` and \`.env\` secrets safely | Run \`printenv PATH\` |`,
    foundations: `When you press Enter, the shell parses your line into words, performs expansions such as variable substitution, globbing, and tilde expansion, and then either runs a built-in itself or forks a child process that searches PATH — a colon-separated list of directories, searched left to right — for a matching executable and execs it, replacing the child image with the new program. The parent shell waits and records the exit code: zero means success, any non-zero value means failure, and that single number is what scripts and CI systems branch on. Every process inherits three open streams: standard input numbered 0, standard output numbered 1, and standard error numbered 2.

Redirection attaches those streams to files, and a pipe attaches one process standard output to the next process standard input, with all pipeline stages running concurrently. Quoting governs expansion: single quotes preserve characters literally, double quotes allow variable and command expansion while suppressing word splitting, and a backslash escapes the next character. Environment variables are inherited name-value pairs set with export; startup files such as .zshrc for interactive shells and .zprofile or .profile for login shells define PATH, aliases, and functions once so every new terminal starts configured.

Together, parsing, streams, PATH, and exit codes are the entire execution model; everything else in this lesson is vocabulary built on those four ideas.`,
    concepts: [
      {
        title: "How a command actually runs: parse, expand, resolve, fork, exec, wait.",
        body: `Trace one typed line end to end. You type a command name followed by arguments. The shell tokenises the line respecting quotes, then expands: tildes at the start of a word become your home directory, dollar-prefixed variables are substituted, command substitutions in parentheses run first and splice their output in, and unquoted asterisks glob-expand to matching filenames.

If the command name is a shell built-in such as cd or export, the shell executes it in its own process — which is the only way cd can change the shell working directory. Otherwise the shell forks a child, the child searches PATH in order for an executable with that name, and successful resolution ends in exec, which replaces the child program image while keeping its open streams. The parent waits, collects the exit status, and prints a new prompt.

This order explains classic surprises. A command not found error means PATH search failed, not that the program is broken. Repeated words from globbing mean arguments expanded before the program ever saw them. And because exec replaces rather than layers, a program cannot change its parent shell environment: run export in a child program and the shell never sees it, which is why environment changes belong in your shell or its startup files.`,
      },
      {
        title: "Streams, redirection, and pipes: rewiring input and output.",
        body: `Every process reads stdin 0, writes normal output to stdout 1, and writes diagnostics to stderr 2. Redirection rewires these before exec: a greater-than sign sends stdout to a file, truncating it first; double greater-than appends; 2> sends only stderr to a file; and the special form 2>&1 duplicates stderr onto wherever stdout currently points. Order matters and is testable: command >out.txt 2>&1 sends both streams to out.txt because stderr is duplicated after stdout moved, while command 2>&1 >out.txt sends stderr to the terminal first and only then moves stdout, a classic ordering trap.

A pipe, the vertical bar, is stronger than a file: the shell creates an OS pipe, points the left process stdout at its write end and the right process stdin at its read end, and runs both concurrently, streaming data through a kernel buffer. That concurrency is why pipelines process unbounded input without temp files. By default a pipeline exit code is only the last stage code, which can hide a failing first stage; the pipefail option, set with set -o pipefail, makes the pipeline fail if any stage fails.

The tee command occupies a useful middle ground, copying its stdin to a file and onward to stdout at once.

\`\`\`widget
{"kind":"shellpipe","preset":"pipe"}
\`\`\`

**Try it.** Click through stages 1 → 3 of \`cat access.log | grep "^5" | sort | uniq -c\` to see how Unix streams filter production 5xx logs without loading the file into RAM.`,
      },
      {
        title: "Quoting, expansion, and word splitting: keeping arguments intact.",
        body: `The shell treats spaces as argument separators after expansion, which is both powerful and dangerous. Consider a variable holding a path with a space in it. Written unquoted, the variable expands and then word-splits into two arguments, neither of which is your path; written in double quotes, the variable still expands but the result stays one argument.

Single quotes are stricter: nothing inside expands at all, so a dollar sign, an asterisk, or a backtick stays literal — ideal for regex patterns and literal text, wrong for values you meant to substitute. A backslash escapes the next character outside quotes, removing its special meaning. Glob characters such as the asterisk expand to sorted filename lists in unquoted words, which is why rm with an unquoted star pattern is not the same operation as rm with a quoted literal star.

Tilde expansion happens only at the start of a word, unquoted, so a tilde in the middle of a path or inside quotes stays literal. A reliable habit follows: always double-quote variable expansions, use single quotes for literal patterns, and when a command misbehaves, echo the would-be arguments first or prefix with printf '%s\\n' style debugging to see the exact words the program received. Most shell mysteries dissolve once you can picture the final argument list.`,
      },
      {
        title: "Environment, PATH, and startup files: configuring every new terminal.",
        body: `Environment variables are the configuration channel processes inherit at exec. An assignment before a command, such as VAR=value command, sets it only for that child; export VAR=value sets it in your shell and passes it to all children thereafter; plain assignment without export sets a shell variable that children do not inherit. The env and printenv commands list the exported set.

PATH deserves its own mental model: it is an ordered directory list, the first match wins, so putting a personal bin directory such as HOME/bin near the front lets your own script shadow a system tool, and putting a version-manager directory at the front selects that Node or Python version for every invocation. Startup files run automatically in defined order: login shells read profile files for zsh as .zprofile, interactive non-login shells read .zshrc, and bash follows analogous .bash_profile, .bashrc, and .profile conventions, with sh reading .profile portably. Aliases give one-word shortcuts for interactive use but do not expand inside scripts, whereas functions work everywhere and can take arguments.

Keeping dotfiles in a git repository means a new machine becomes your machine in minutes, and a secret belongs in an untracked environment file or OS keychain, never committed alongside the dotfiles.`,
      },
      {
        title: "Filters and pipelines: small tools composed into data processing.",
        body: `The Unix filter tradition says each tool reads stdin, does one transformation well, and writes stdout. grep selects lines matching a pattern, with flags for case-insensitive, line numbers, invert, and counting. sort orders lines, and uniq collapses adjacent duplicates — hence the idiom sort piped into uniq -c to count occurrences of each distinct line, the counting step most beginners miss. cut extracts fixed fields, awk applies a small field-aware language for selecting columns, computing, and reformatting, sed applies stream edits by regex, wc counts lines words and bytes, head and tail slice the ends, and tee copies a stream to a file while passing it on. xargs turns lines from stdin into command arguments, bridging text pipelines to commands that need filenames, and find walks directory trees emitting paths that can feed xargs or -exec. Composition is the point: a log investigation becomes collect with grep, normalise with sort and uniq, rank with sort again, and display the top entries with head, all in one line that can be saved into a script unchanged. When a pipeline grows past comprehension, promote it into a named script with comments rather than shrinking your ambition back to manual clicking.`,
      },
      {
        title: "Job control, background processes, and signals.",
        body: `The shell is also a process supervisor for your interactive session. Appending an ampersand runs a command in the background and returns control immediately, printing the background job pid. The jobs command lists background and stopped jobs with their job numbers and states.

The fg command brings a job to the foreground, bg resumes a stopped job in the background, and wait blocks until background children finish and yields their exit status. Two keyboard signals are daily tools: Ctrl-C sends SIGINT to the foreground process group asking it to stop, and Ctrl-Z sends SIGTSTP suspending the foreground process and returning you to the prompt with the job preserved rather than killed. Termination signals follow a politeness ladder: SIGTERM asks a process to shut down cleanly, SIGINT is the interactive cousin, and SIGKILL, sent with kill -9, cannot be caught or ignored and should be the last resort because the process gets no chance to flush files or release locks.

Long-running work belongs in background with output redirected to a log, or detached under a proper supervisor; never leave an important job tied to a terminal you might close, because closing the terminal can deliver SIGHUP and end it.`,
      },
      {
        title: "SSH: keys, agent, config, tunnels, and rsync.",
        body: `Secure Shell gives an encrypted remote terminal and file transfer, and key authentication replaces passwords with mathematics. You generate a key pair, conventionally with ssh-keygen -t ed25519, keep the private key on your machine, and install the public key into the authorized_keys file on servers you may enter; the server challenges with a cryptographic proof that never sends the secret. The ssh-agent process holds decrypted keys in memory so you authenticate once per session instead of per connection, with ssh-add loading keys into it.

A per-host configuration file at HOME/.ssh/config names short aliases and stores HostName, User, Port, IdentityFile, and jump settings, so a long address collapses to one word. Port forwarding with the -L flag listens locally and tunnels each connection through SSH to a host and port as seen from the remote side — the standard way to reach a private database from a laptop through a bastion. ProxyJump chains connections through intermediate hosts.

Two cautions are non-negotiable: verify the host key fingerprint on first connection and treat prompts about changed host keys as stop-and-investigate events, and never copy a private key onto a shared machine or into a repository. For bulk copying, rsync -avz preserves attributes, compresses in transit, resumes sensibly, and can be dry-run before it touches anything, which scp cannot match.`,
      },
      {
        title: "Scripting defensively: strict mode, quoting, and honest failure.",
        body: `A script is a pipeline you intend to rerun, so it must fail loudly and exactly. Start with a shebang line naming the interpreter through the env dispatcher, for example the hash-bang form that selects bash from PATH, then set -euo pipefail: -e exits on the first failing command, -u makes unset variable references an error instead of an empty string, and -o pipefail surfaces failures in any pipeline stage rather than only the last. Validate inputs at the top using the positional parameter count, and print usage to stderr with a non-zero exit when arguments are missing.

Quote every variable expansion in embedded commands, use double-bracket tests for string comparisons, declare locals inside functions, and echo progress or errors to stderr so stdout stays a clean data channel that callers can consume. Resolve paths deliberately rather than assuming the caller current directory, and prefer a dry-run echo mode for destructive operations until the script has earned trust. Secrets enter through the environment, never hardcoded in the file.

The payoff is boring reliability: the script either completes the whole job or stops at the first honest error with a message, instead of producing a half-copied tree that looks finished. When in doubt, make the script shorter and stricter rather than longer and cleverer.

> **Common traps.** Piping output with \`|\` only forwards \`stdout\` (fd 1), not \`stderr\` (fd 2). When an error message escapes your \`grep\`, redirect \`2>&1\` before the pipe.

**Quick self-check.** Why does \`uniq -c\` require \`sort\` immediately before it when counting duplicate error endpoints in an access log?`,
      },
    ],
    worked: [
      {
        title: "Worked transcript — count and rank error codes in a log file.",
        body: `Given a file app.log whose lines mention error codes, the investigation pipeline is: grep ERROR app.log — selects matching lines; then cut or awk to extract the code field; then sort to group equal codes adjacent, because uniq only collapses neighbours; then uniq -c to count each run; then sort by the count descending; then head to keep the worst offenders. A concrete session reads: command grep -c ERROR app.log prints a single total count of matching lines. Next command: grep ERROR app.log piped into awk selecting its fields piped into sort piped into uniq -c piped into sort -nr piped into head -5 prints at most five lines, each a count followed by a code, highest first.

Reading the pipeline left to right mirrors the reasoning: find the evidence, normalise it, group it, count it, rank it, truncate. Two traps are visible in the trace. Removing the first sort makes uniq -c count runs rather than totals, silently undercounting codes that reappear later in the file.

And awk field numbers assume a stable log format; when the format changes, selecting by a labelled field or a regex capture in grep -o is safer than a brittle column index. The same pipeline, saved verbatim into a script, becomes tomorrow diagnostics with no retyping.`,
      },
      {
        title: "Worked transcript — redirection order decides where errors go.",
        body: `Run a command that fails and writes to both streams, such as listing a missing directory. Form one: ls missing-dir with stdout redirected to out.txt and then stderr duplicated onto stdout, written 1>out.txt 2>&1. Both the listing output and the error land in out.txt, and the terminal shows nothing; the file argument string sits in out.txt followed by the error line.

Form two: ls missing-dir written 2>&1 1>out.txt, reversing the operators. Now stderr is duplicated onto the original stdout — the terminal — before stdout is moved to the file, so the error still prints to your screen while only normal output reaches out.txt. The transcript proves the rule: redirection operators execute left to right against the live descriptor table, and 2>&1 is a copy of wherever descriptor 1 points at that instant, not a permanent pairing.

The practical uses are immediate. Capturing both streams into one log calls for the first order. Showing errors live while saving clean output for later processing calls for the second, or for tee. A related check: redirecting stdout to a file truncates that file at command start, so a failing command can leave an empty file behind — one more reason scripts inspect exit codes instead of trusting file existence.`,
      },
      {
        title: "Worked transcript — pipefail exposes a failure the last stage hides.",
        body: `Create fruit.txt containing apple, banana, and apple pie lines. Command one: grep zzz fruit.txt piped into wc -l. Output is 0, and the pipeline exit code is 0, because wc succeeded at counting zero matching lines; grep actually exited 1 for no match, but that status was discarded.

In an interactive terminal that masking is harmless; in a build script it lets a failed search pass as success. Command two repeats the identical pipeline inside a bash invocation with pipefail enabled via set -o pipefail. Output is still 0 on stdout, but the pipeline exit code is now 1, because pipefail reports failure if any stage fails, preferring the rightmost non-zero status when several fail.

The trace demonstrates why defensive scripts always pair strict mode with pipefail: without it, the classic pattern producer chained into consumer can fail in the producer while the consumer happily processes partial input and the script marches on. The companion lesson is diagnostic: when a pipeline misbehaves in CI, run each stage alone against saved sample input and compare individual exit codes before composing them again.`,
      },
      {
        title: "Worked transcript — background a slow job and bring it back with job control.",
        body: `You need a two-minute report while you keep using the terminal. Command: run the report command followed by an ampersand, with output redirected to report.log. The shell prints a job number and the background pid, then immediately returns the prompt. Command: jobs lists that job as Running with its command line echoed.

You continue other work in the same terminal. Command: fg with that job number brings it to the foreground; the terminal now waits, and Ctrl-Z would suspend it back to the jobs list rather than killing it. When the job finishes in the foreground its exit status is available like any command, and jobs shows nothing.

Alternatively, command wait with no argument blocks until all background jobs finish and then returns their combined success status, which is exactly what a script needs before reading report.log. The failure mode to avoid is closing the terminal window with a job still attached and nohup or redirection protection: session teardown can deliver SIGHUP. The durable pattern for work that must outlive the terminal is background plus redirect to a log file plus, for real services, a proper process supervisor such as systemd or a container runtime rather than a forgotten shell job.`,
      },
      {
        title: "Worked trace — a correct timestamped backup script, line by line.",
        body: `The script file backup.sh begins with the shebang selecting bash and then set -euo pipefail, so any failure aborts before a partial archive pretends to be complete. Next, an argument guard: if the positional parameter count is less than two, echo a usage line to stderr and exit with status 2 — stderr because usage is a diagnostic, and non-zero because the caller must notice. Then src is assigned from the first positional parameter and dest from the second, each quoted at every later use so paths containing spaces survive as single arguments. mkdir -p on the destination creates it if absent and succeeds silently if present.

A timestamp variable captures command substitution output from date formatted as year month day hour minute second. The tar command then archives the source into a gzipped file in the destination whose name embeds that timestamp, and an echo reports the written path. Making the file executable with chmod +x and invoking it with a project directory and a backups directory produces one timestamped archive per run.

Retention is a separate small line using find with a modification-time predicate to delete archives older than thirty days. Each line earns its place: strict mode for honest failure, guard for misuse, quoting for spaces, timestamp for non-overwriting runs.`,
      },
      {
        title: "Worked trace — reach a private database through an SSH tunnel and a config alias.",
        body: `Your laptop cannot route to a database host named db.internal, but a bastion host can. The direct form is: ssh with the -L flag specifying local port 5432, remote host db.internal, remote port 5432, followed by your user and the bastion hostname. While that session runs, your machine listens on its own port 5432, and any local client connecting there has its bytes carried encrypted through the bastion to db.internal port 5432, as if the database were local.

A database GUI or psql pointed at localhost port 5432 now works without exposing the database port to the internet. The durable form moves these choices into HOME/.ssh/config: a Host block with a short alias, its HostName, your User, an IdentityFile pointing at your key, and a LocalForward line mirroring the -L specification. After that, one short ssh command using the alias opens the same tunnel, and the ssh-agent supplies the key without a password prompt.

The verification habit is to test the tunnel with a trivial query before trusting it with real work, and to close the session when done rather than leaving a forwarded admin port open indefinitely. Host key prompts on first connection are verified against a fingerprint obtained out of band; a changed key is treated as a possible attack, not waved through.`,
      },
    ],
    exam: [
      {
        question: "Practice: What is the difference between > and the pipe operator in bash, mechanically?",
        answer: `The greater-than redirection truncates or creates a file and attaches the command stdout descriptor to it before exec; >> appends instead of truncating. A pipe creates a kernel pipe buffer, attaches the left command stdout to its write end and the right command stdin to its read end, and runs both processes concurrently so data streams through. Redirection talks to the filesystem and persists output; a pipe talks process to process and consumes output as it is produced, which is why pipelines need no temporary files.`,
      },
      {
        question: "Practice: A pipeline's first stage fails but the pipeline reports success. Explain and fix precisely.",
        answer: `By default a pipeline exit status is the exit status of its last stage only. If the first stage fails but the last stage runs and exits zero on partial input, the pipeline reports zero and trailing stages can mask the failure completely. The fix in bash is set -o pipefail, included in the standard set -euo pipefail strict header, which makes the pipeline fail if any stage fails. Diagnose by running stages individually against captured sample input and checking each exit code, because pipefail proves failure occurred without saying which stage caused it.`,
      },
      {
        question: "Practice: Why single quotes block expansion while double quotes allow it, and which failure follows from choosing wrong?",
        answer: `Single quotes preserve every enclosed character literally: variables, globs, and command substitutions inside them are never expanded, so the text reaches the program unchanged. Double quotes preserve word boundaries by suppressing word splitting but still allow variable, command, and arithmetic expansion. Choosing single quotes where expansion was intended passes a literal dollar-prefixed name as the argument, causing missing-file errors; choosing no quotes where a variable holds spaces splits one path into several wrong arguments. The rule is double-quote variables, single-quote literal patterns.`,
      },
      {
        question: "Practice: What does the SSH -L forwarding specification achieve, end to end?",
        answer: `The -L flag with a local port, a remote host, and a remote port makes your machine listen on that local port and tunnel every accepted connection, encrypted inside the SSH session, to the named remote host and port as reachable from the SSH server. Clients on your machine then talk to localhost at the local port believing a service is local, while traffic actually traverses the bastion to a private host. It is verified by connecting a normal client to the local port, and should be torn down when the session ends rather than left forwarding indefinitely.`,
      },
      {
        question: "Practice: Diagnose command not found for a tool you just installed, in order.",
        answer: `First ask the shell what it resolves, using type or which with the tool name, to learn whether any PATH entry contains it. Second, inspect PATH ordering with echo on the variable, remembering earlier entries win and that a per-machine location such as a Homebrew prefix or a user bin directory must appear there. Third, confirm the binary actually exists where you expect with ls on the candidate directory.

Fourth, fix the startup file that sets PATH for your shell type, open a fresh terminal or re-source it, and re-run type to prove the resolution changed. The program was rarely broken; resolution was.`,
      },
      {
        question: "Practice: Contrast fg, bg, Ctrl-Z, and kill -9 as ways a job leaves your foreground.",
        answer: `Ctrl-Z suspends the foreground process with SIGTSTP and returns the prompt, preserving the job in the jobs list rather than ending it. fg brings a suspended or background job back to the foreground to run and receive terminal input. bg resumes a suspended job in the background and frees the prompt. kill -9 sends SIGKILL, which the kernel cannot let the process catch, so the process dies immediately with no cleanup, no flushing, and no lock release. Suspend and background when you may want the work; reserve SIGKILL for a process that ignores SIGTERM and must be stopped.`,
      },
    ],
    cheat: [
      "Execution: parse, expand, PATH lookup, fork, exec, wait; exit 0 success, non-zero failure.",
      "Streams: stdin 0, stdout 1, stderr 2; > truncates, >> appends, 2> captures errors only.",
      "Redirection runs left to right; 2>&1 copies wherever stdout points at that instant.",
      "Pipes stream concurrently through the kernel; default exit code is only the last stage.",
      "set -euo pipefail in scripts: stop on error, error on unset vars, any stage failure fails.",
      "Quoting: single quotes literal, double quotes expand without splitting, always quote variables.",
      "PATH order decides resolution; earlier wins; put user bin and version managers deliberately.",
      "Startup: login profile files versus interactive rc files; aliases are interactive, functions script-safe.",
      "Filters: grep, sort, uniq -c needs sorted input, awk fields, wc, head, tail, tee, xargs, find.",
      "Jobs: ampersand backgrounds, jobs lists, fg foregrounds, bg resumes, wait collects status.",
      "Signals: Ctrl-C SIGINT, Ctrl-Z suspend, SIGTERM polite, SIGKILL last resort only.",
      "SSH: ed25519 keys, agent holds decrypted keys, config Host aliases, verify host fingerprints.",
      "Tunnels: -L forwards a local port through the server; rsync -avz for copying with resume.",
    ],
    recap: `The shell parses a line, expands words under quoting rules, resolves external commands through PATH, forks and execs them, and branches on exit codes while built-ins run in the shell itself. Its power comes from rewirable streams: redirection attaches stdin, stdout, and stderr to files in left-to-right order, and pipes connect processes concurrently, with pipefail ensuring mid-pipeline failures surface. Filters such as grep, sort, uniq, and awk compose into data-processing sentences, environment variables and startup files configure every terminal, and job control plus signals supervise background work. SSH keys, the agent, host config, and port forwarding turn remote access into revocable, encrypted channels, while defensive scripts with strict mode, quoting, and stderr diagnostics make repeated work fail honestly instead of partially.`,
    code: {
      title: "A minimal defensive script",
      language: "bash",
      code: `#!/usr/bin/env bash
set -euo pipefail
if [ $# -lt 2 ]; then
  echo "usage: backup.sh SRC DEST" >&2
  exit 2
fi
src="$1"
dest="$2"
mkdir -p "$dest"
cp -av "$src" "$dest"`,
      explanation: `The shebang picks the interpreter via PATH, strict mode with pipefail stops on the first honest failure, the argument guard reports misuse to stderr with a non-zero exit, and quoted variables keep paths containing spaces as single arguments.`,
    },
    diagram: {
      title: "How a command reaches output through a pipeline",
      caption: "Parse and expand, resolve via PATH, fork and exec stages wired by pipes.",
      mermaid: `flowchart LR
 C[Typed command line] --> P[Parse and expand words]
 P --> R[Resolve via PATH order]
 R --> A[Stage one process]
 A -->|stdout piped to stdin| B[Stage two process]
 B --> E[Exit codes collected pipefail checks every stage]
 E --> F[Terminal or redirected file]`,
    },
  },
  "web-dev-engineering-foundations-package-managers-and-dependency-hygiene": {
    intro: `Two engineers clone the same repository on the same day. The first runs install on Monday and everything works. The second runs install on Tuesday and the build breaks, even though neither touched a line of code. The difference is invisible unless you know to look: between Monday and Tuesday a maintainer published a new patch release, one range quietly resolved to a newer library, and that library changed behaviour in a way the Tuesday machine faithfully installed.

A package manager is the tool that installs, upgrades, and tracks third-party libraries, turning declared intent in a manifest into a working node_modules tree with a lockfile pinning every transitive version, and this lesson is about making that invisible step deterministic. The subject is how npm resolves ranges into an exact tree, what the lockfile guarantees and why it must be committed, how semantic versioning ranges express how much drift you accept, how workspaces organise monorepos under one lockfile, and how supply-chain hygiene — auditing known advisories, gating install scripts, reviewing provenance, and minimising the tree — keeps convenience from becoming compromise. Dependency management is where reproducibility and trust meet, and hygiene there pays for itself on every clone, every CI run, and every release.`,
    prereq: `This chapter assumes Terminal Shell and Tooling and Git and GitHub Workflow. Recall one idea from both: you run commands inside a project folder, and the commands read and write files there, with the changes then committed as a git snapshot. If running commands, inspecting files, or committing changes is unfamiliar, revisit Terminal Shell and Tooling or Git and GitHub Workflow. With that picture in place, this chapter adds a manifest declaring wanted libraries and a lockfile recording the exact versions chosen.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| JSON manifests | Read \`dependencies\` vs \`devDependencies\` | Open \`package.json\` |
| CLI scripts | Run \`npm run build\` and \`npm test\` | Check the \`scripts\` block |
| Lockfiles | Know why \`package-lock.json\` is committed | Compare \`npm install\` vs \`npm ci\` |`,
    foundations: `Three artefacts must never be confused. The manifest, package.json, declares intent: the project name and version, a private flag for applications that must never be published, the module type, the supported runtime under engines, the script commands that form the project interface for development, test, and production, and dependency ranges split into dependencies needed at runtime and devDependencies needed only to build, test, and check the source. The lockfile, package-lock.json for npm, records the resolved reality: exact versions for every direct and transitive package, their resolved registry URLs, and integrity hashes, so that the tree can be rebuilt byte-for-byte anywhere.

The node_modules directory is merely the installed result of applying the lockfile, hoisted so shared versions sit at the top level and conflicting versions nest beneath their dependents. Semantic versioning gives ranges their meaning: major signals breaking change, minor adds backward-compatible features, patch fixes bugs, and range symbols such as caret and tilde state how far future installs may drift from the declared floor. The registry is the public source the tarballs are fetched from, and lifecycle scripts may run during install with your user privileges — which is why installing a package is always partly an act of trust.

A reproducible project pins the runtime with engines and a version file, commits manifest and lockfile together, and installs in CI from the lockfile alone.`,
    concepts: [
      {
        title: "Manifest, lockfile, and tree: intent, record, and result.",
        body: `package.json is a declaration of acceptable ranges, not a record of what was installed. When you write a caret range, you are telling the resolver that any version from the declared floor up to the next major is acceptable in principle. The lockfile is where that principle becomes a specific historical fact: on a certain day, the resolver chose these exact versions, fetched these URLs, and verified these integrity hashes.

The deep reason the lockfile must be committed for applications is that ranges drift over time as new releases publish, while a lockfile freezes one coherent, tested combination of the whole transitive graph — direct dependencies, their dependencies, and their dependencies recursively — so that every machine and every CI run reconstructs the identical tree that the developer tested. Without it, two installs a day apart can differ, which is the precise mechanism behind works-on-my-machine failures. The node_modules folder itself is never committed: it is a build product of applying the lockfile, large, platform-flavoured, and regenerable.

A useful review habit follows: read lockfile diffs in a pull request as attentively as code diffs, because a new transitive package appearing in the lockfile is a new piece of code entering your supply chain whether or not any source file changed.`,
      },
      {
        title: "Resolution, hoisting, and nesting: how one version wins per branch.",
        body: `Resolution starts at your direct dependencies and walks downward, gathering every range constraint on each package name. Where one version satisfies all constraints, the resolver installs a single copy, hoisted to the top of node_modules for convenience and deduplication. Where two dependents demand incompatible ranges, both versions must exist, so one is hoisted and the other nests inside the node_modules folder of its dependent, and Node module lookup walks upward from the requiring file, finding the nearest copy first.

This placement machinery is optimisation and compatibility, not correctness magic: the lockfile records the final placement, and npm ls prints the installed tree while npm explain on a package name answers why it is present and which chain of dependents requested it. Two failure modes recur in practice. Phantom dependencies arise when hoisting lets your code import a package you never declared, because it happened to sit at the top level as someone else transitive hoisted copy; the fix is to declare what you import, enforced by modern strict installers and lint rules.

And duplicate heavy versions bloat installs when ranges diverge unnecessarily, which npm dedupe and deliberate range alignment can reduce. Reading npm explain output for a surprising package is the fastest honest answer to the question of how it got there.

\`\`\`widget
{"kind":"shellpipe","preset":"semver"}
\`\`\`

**Try it.** Toggle between \`^2.4.1\`, \`~2.4.1\`, and pinned \`2.4.1\` to see which upgrades are permitted, and why CI must run \`npm ci\` instead of \`npm install\`.`,
      },
      {
        title: "Semantic versioning and ranges: declaring how much drift you accept.",
        body: `A semantic version reads MAJOR.MINOR.PATCH: major for incompatible API changes, minor for backward-compatible additions, patch for backward-compatible fixes, with an optional pre-release suffix that sorts before its release, so a release candidate is older than the final version. Range operators translate that promise into install behaviour. An exact version permits only itself.

A caret range on a normal major version, such as caret on 1.2.3, permits versions from 1.2.3 up to but not including 2.0.0, accepting minor and patch drift under the publisher promise that those releases will not break the public API. A tilde range permits patch-level drift only, up to but not including the next minor. The special zero-major cases tighten caret semantics because pre-1.0 software makes no stability promise: caret on 0.2.3 permits up to but not including 0.3.0, and caret on 0.0.3 permits essentially only that patch, so treat zero-major libraries as explicitly unstable.

Pre-release versions are excluded from ordinary ranges unless a range names a pre-release, which stops beta code leaking into production installs by arithmetic accident. Choosing a range is therefore a risk statement: caret trusts the publisher semver discipline and gains fixes automatically at next install, tilde gains only fixes, exact pins buy determinism at the cost of manual updates, and the lockfile ultimately records which choice history actually made.`,
      },
      {
        title: "npm ci versus npm install: the reproducible install boundary.",
        body: `The two install commands answer different questions. npm install resolves ranges, may update the lockfile when the manifest and lockfile disagree or a range now selects a newer permitted version, and is the correct tool when you intentionally change dependencies locally. npm ci never resolves and never writes the lockfile: it deletes node_modules, installs exactly the versions and integrity hashes the lockfile records, and fails fast if package.json and package-lock.json are out of sync. That refusal is a feature, giving CI a hard guarantee that the tested tree is the committed tree rather than a silently re-resolved variant, and typically a faster, cleaner install because resolution is skipped. The corollary is operational discipline: when CI reports a ci sync failure, the fix is local — run the normal install to regenerate the lockfile, review its diff, commit manifest and lockfile together — never delete the lockfile in CI to make the error vanish.

Production deployments follow the same rule, commonly adding the omit-dev flag so only runtime dependencies install, which is precisely why runtime and development dependencies must be categorised honestly in the manifest: a runtime library mistakenly placed in devDependencies works on a developer laptop and vanishes in production. Private applications also set the private flag so the project itself can never be accidentally published to a registry.`,
      },
      {
        title: "Workspaces and monorepos: many packages, one lockfile, one install.",
        body: `Workspaces extend the same manifest ideas to a repository containing several packages. The root package.json declares a workspaces array of globs such as packages/*, and a single lockfile at the root then governs the entire tree. During install, shared dependencies that satisfy every workspace are hoisted once at the root, workspace packages are symlinked into the root node_modules under their package names so they import each other like ordinary dependencies, and versions that genuinely conflict nest as usual.

The workspace flag on npm commands targets one package for install or script execution, and the combined workspace flag runs a script across all workspaces, which is how a root test script fans out to every package test suite. The engineering wins are coherence and locality: a shared configuration or types package stops being copy-pasted between applications, a breaking change in a shared package is caught by every consumer test in the same pull request, and there is exactly one lockfile to review. The costs are real and should be named: installs involve the whole tree, version variance between workspaces disappears by design, and release versioning needs a deliberate policy.

Higher-level tooling such as Turborepo or Nx layers caching and task graphs on top, but plain npm workspaces are the foundation those tools assume, and a single-package application should not adopt monorepo complexity just because it is fashionable.`,
      },
      {
        title: "Lifecycle scripts and the install-time trust boundary.",
        body: `Installing an npm package can execute arbitrary code before you ever import it. Packages may define lifecycle scripts that run at defined install phases, most importantly the install, postinstall, and prepare hooks, and legitimate uses exist — compiling native addons, downloading prebuilt binaries — but so do malicious ones, from credential theft to quietly modifying files. The threat model is simple: an install script runs with the privileges of the user running the install, which on a developer laptop is effectively the whole account, and in CI is whatever the job token can reach.

The hardened workflow therefore bootstraps with scripts disabled on a first or untrusted install, inspects the pending lifecycle script source in the new packages, approves only the minimum named exceptions under a committed project policy rather than blanket approval, and then verifies behaviour with a clean ci-style frozen install once approved. Reviewing a new dependency means asking who maintains it, under what organisation, with what release history, whether the package name could be a typosquat of a popular one — one letter different, visually almost identical — what license applies, how many transitive packages it drags in, and whether a small local implementation would remove the trust requirement entirely. An audit passing proves nothing about a package never yet reported malicious; audits match known advisories only.

Scripts approval is therefore a supply-chain review of executable code, not paperwork.`,
      },
      {
        title: "Audits, outdated, provenance, and overrides: signal, not proof.",
        body: `Four commands form the routine hygiene loop, each answering a narrower question than beginners assume. npm ls shows the installed tree, npm outdated compares installed versions against newer permitted and available releases, and npm explain traces why a package is present. npm audit compares the locked tree against the public advisory database and reports known vulnerabilities by severity. Triage by reachability matters more than the raw count: a high-severity flaw in a dev-only tool never shipped may rank below a moderate flaw in a runtime path processing untrusted input, and every deferral should carry a written reason and a review date rather than silent neglect. Forced automatic remediation is dangerous because it can cross declared ranges and major versions; preview fixes, read changelogs, and test each upgrade deliberately.

Where a vulnerable transitive package has no fixed release reachable through declared ranges, the npm overrides field can pin that one transitive package to a patched version — used deliberately, documented with its reason, and proven by tests, because an override can just as easily force an incompatible version into a dependent that never expected it. Beyond advisories, modern registries support provenance attestations linking a published tarball to a specific source repository and build workflow, and signature verification commands can check registry signatures and attestations where present. Treat verified provenance as positive evidence, and treat its absence as a prompt to investigate ownership and release process rather than automatic proof of compromise.`,
      },
      {
        title: "Update policy and runtime pinning: keeping the tree current without roulette.",
        body: `A dependency set rots on a schedule set by other people: releases fix bugs and close vulnerabilities, but also introduce the occasional breaking minor despite a semver promise, so updates are neither ignorable nor safe to batch blindly. The disciplined policy separates cadence from risk. Inspect outdated output regularly, read changelogs and migration guides for anything beyond patch level, upgrade a controlled group — ideally one meaningful dependency per pull request so failures are attributable — then run the full verification ladder: typecheck, unit tests, integration tests, build, and a production-startup smoke test, deploying through staging before production.

Patch and minor updates inside declared ranges still deserve the lockfile regenerated deliberately through a normal local install and reviewed, because a range permission is not a tested fact until your suite has run against that exact resolved tree. Runtime pinning completes the picture: the engines field declares the supported Node range, a version file records the team chosen major, and the package manager itself is pinned by project convention so every machine uses the same installer generation rather than whichever happens to be on PATH. Automated dependency pull requests are valuable input to this policy, but a green build after an automated bump proves compatibility with your tests, not safety of the new code; the diff, the maintainer, and the changelog remain human review responsibilities.

> **Common traps.** Running \`npm install\` in CI can silently resolve newer minor/patch versions and mutate the lockfile. Always use \`npm ci\` in automated pipelines for deterministic, hash-verified installs.

**Quick self-check.** Under \`^2.4.1\`, is \`2.9.0\` allowed? Is \`3.0.0\` allowed? What changes if you switch to \`~2.4.1\`?`,
      },
    ],
    worked: [
      {
        title: "Worked trace — fresh clone to a running, reproducible install.",
        body: `A teammate clones your repository and follows the documented path. Command one: npm ci at the repository root. Because the lockfile is committed and in sync, npm deletes any stale node_modules, verifies integrity hashes as it fetches tarballs, and installs the exact recorded tree without resolving anything new; a sync failure would stop the install at the first step with a clear message instead of producing a subtly wrong tree.

Command two: npm ls with depth zero prints only the direct dependencies, letting the newcomer confirm the top level matches the manifest intent in seconds. Command three: run the project test script through the manifest script interface, proving the installed tree actually executes, not merely downloads. Command four, only when intentionally changing dependencies: npm install with the specific package name, which resolves, regenerates the lockfile, and updates the manifest range; the resulting lockfile diff is reviewed and committed alongside.

Notice the division of labour the trace teaches: ci for reproduction, install for deliberate change, and the lockfile diff as the auditable record of every dependency decision. A README that encodes exactly these four steps removes the most common first-hour confusion on any project, and the Notion project-structure chapter rightly elevates that clone-to-production path into the definition of a finished repository.`,
      },
      {
        title: "Worked trace — repair a CI failure caused by manifest and lockfile drift.",
        body: `CI fails at install with the message that npm ci can only install when package.json and package-lock.json are in sync. Diagnosis is mechanical: someone edited the manifest — added a dependency, changed a range, or hand-edited a version — without regenerating the lockfile, so the recorded tree no longer satisfies the declared intent, and ci correctly refuses to guess. The repair sequence runs locally.

First, reproduce with npm ci and read the full error rather than the last line, confirming sync drift rather than a network or registry failure. Second, run the normal npm install, which resolves the manifest intent and rewrites the lockfile to match. Third, inspect the lockfile diff deliberately: confirm the intended new or changed packages appear, scan for unexpected transitive additions, and check that no unrelated version churn was swept in; if unrelated churn appears, revert and redo the change in a narrower way.

Fourth, run the test suite against the regenerated tree before committing. Fifth, commit manifest and lockfile in the same change and push; CI now installs the recorded tree and the failure cannot recur until the next uncommitted drift. The anti-pattern to name and refuse is deleting the lockfile in CI or switching CI to plain install, both of which convert a loud correctness signal into silent reproducibility loss.`,
      },
      {
        title: "Worked trace — explain a surprising transitive package with npm explain.",
        body: `The lockfile diff shows a compression library you never declared. Before accusing anyone, ask the tool. Command: npm explain on that package name. The output prints a dependency path chain: the package, the version recorded, and the sequence of dependents leading from your direct dependencies down to it — for example, that your direct test tool depends on a runner package, which depends on a snapshot helper, which in turn depends on the compression library at a specific range.

That chain converts suspicion into ownership: the package entered because a declared tool needs it, at the version the lockfile recorded. Next, npm ls on that name or examining the lockfile entry shows whether one hoisted copy serves everyone or nested copies exist because ranges conflict. If the chain reveals dead weight — your direct dependency is itself unused, as a dependency checker run over imports would confirm — the remedy is removing the direct dependency and regenerating the lockfile, which removes its whole subtree.

If the library is load-bearing, the remedy is acceptance with awareness: it is now part of your auditable supply chain, its license and maintenance state belong on your review list, and any future advisory against it will surface through the audit against your lockfile. Explain first, judge second, prune third is the order that keeps hygiene honest.`,
      },
      {
        title: "Worked trace — upgrade across a major version without breaking the release.",
        body: `A router library publishes a new major with a migration guide, and a major means breaking changes by definition, so the upgrade is a project, not a chore. Step one: read the changelog and migration guide before touching anything, listing the renamed options, removed APIs, and behavioural changes, and search your codebase for each affected symbol. Step two: branch, bump exactly that one dependency in the manifest, and run the normal install to regenerate the lockfile, reviewing its diff for transitive surprises.

Step three: run the full ladder — typecheck, unit suite, integration suite, build — then manually smoke-test the critical user flows that the router touches, because routing breaks often surface as silent wrong-screen bugs that type checking cannot see. Step four: fix breakage against the migration list, keeping the pull request labelled with notes linking the guide, so reviewers can verify each breaking change was addressed deliberately. Step five: if the surface is large, ship behind a flag or to a staging environment, watch error rates after release, and keep the pre-upgrade lockfile state recoverable by simply reverting the commit pair.

The failure this procedure prevents is the blind bulk bump, where ten majors change at once, the suite goes red for five unrelated reasons, and nobody can attribute the breakage. One dependency per pull request is slower on paper and dramatically faster in the incident.`,
      },
      {
        title: "Worked trace — triage a high-severity audit finding in a transitive dependency.",
        body: `npm audit reports a high-severity advisory in a transitive package three levels below a direct dependency. Step one: read the advisory itself — what flaw, which versions affected, what fixed version exists, and is the vulnerable code path reachable in how your application uses the parent package or only in an unused feature. Step two: npm explain on the vulnerable package to see the chain that pulls it in, which identifies the direct dependency that must move.

Step three: prefer the honest fix, upgrading that direct dependency to a release whose own ranges admit the patched transitive version, then regenerate the lockfile and rerun the full test ladder. Step four arrives only if no fixed parent release exists: use the overrides field in the manifest to pin the single transitive package to the patched version, add a comment or pull request note recording why, which advisory it answers, and when it should be revisited, then test as though you shipped the patch yourself — because you did. Step five: never reach for forced automatic remediation, which can blast through declared ranges and major boundaries without your consent.

If the finding proves unreachable and unfixable today, document the deferral with a review date in the project record. The audit count drops either way; the discipline is that it drops for a reason a reviewer can audit later.`,
      },
      {
        title: "Worked trace — add a shared workspace package to a monorepo.",
        body: `The repository already declares workspaces for its packages in the root manifest, with one root lockfile. You create a new folder under packages for a shared configuration package, give it its own manifest with a scoped name and version 0.1.0, set it private so it can never be published by accident, and place its entry point where the convention expects. In the consuming application manifest under apps, add that workspace package as a normal dependency using the workspace protocol form the team has standardised on, or with a plain version range the root resolver can satisfy from the workspace itself.

Run the normal install at the root: npm resolves the whole workspace graph, updates the single root lockfile with the new package as a link, hoists any shared dependencies once, and symlinks the shared package into the root node_modules under its scoped name so an ordinary import in application code resolves to your source through the link. Run the scoped test through the workspace flag to prove the new package works alone, then run the root test script across workspaces to prove consumers still pass. The commit contains the new package, the manifest edit, and the regenerated root lockfile together.

What you have gained is that configuration now has one owner, one test suite, and one version for every consumer, instead of drifting copies in each application.`,
      },
    ],
    exam: [
      {
        question: "Practice: Why does CI use npm ci instead of npm install, and what does each command guarantee?",
        answer: `npm install resolves declared ranges and may rewrite the lockfile when intent or available versions have changed, which makes it the correct tool for deliberate local dependency changes but a reproducibility hazard in automation. npm ci deletes node_modules, installs exactly the versions, URLs, and integrity hashes recorded in the committed lockfile, performs no resolution, and fails if the manifest and lockfile disagree. CI therefore tests the identical tree developers tested, and any drift between manifest and lockfile becomes a loud early failure instead of a silent behavioural change between environments.`,
      },
      {
        question: "Practice: Compare caret, tilde, and exact pinning on version 1.2.3, including the zero-major special cases.",
        answer: `Caret on 1.2.3 admits from 1.2.3 up to but not including 2.0.0, accepting minor and patch drift under the semver promise of backward compatibility. Tilde admits from 1.2.3 up to but not including 1.3.0, accepting patch drift only. An exact pin admits only 1.2.3.

For zero-major versions caret tightens because stability is not promised: caret on 0.2.3 admits up to but not including 0.3.0, and caret on 0.0.3 effectively pins that patch. In every case the lockfile, not the range, records the exact version a given install actually used.`,
      },
      {
        question: "Practice: Why must package-lock.json be committed for an application, and when is it acceptable to regenerate it?",
        answer: `The lockfile is the shared record of the exact resolved tree — every direct and transitive version with its registry URL and integrity hash — so committing it makes installs on any machine and in CI identical to the tree that was tested. Without it, range resolution drifts as new releases publish, producing works-on-my-machine failures and silently changing security-relevant code. Regenerate it locally whenever dependencies intentionally change, through the normal install command, review the diff including transitive additions, run the full verification ladder, and commit manifest and lockfile together; never delete it in CI to bypass a sync failure.`,
      },
      {
        question: "Practice: npm audit reports a high-severity flaw in a transitive dependency. Give the ordered response.",
        answer: `First read the advisory and judge reachability: affected versions, fixed version, and whether your usage exercises the vulnerable path, remembering dev-only findings triage differently from runtime exposure. Second, use npm explain to find the direct dependency whose chain pulls the vulnerable package in, and prefer upgrading that direct dependency so its ranges admit the fix. Third, if no fixed parent exists, pin the transitive package through a documented, tested overrides entry with a reason and a revisit date.

Fourth, defer with a written reason and review date only when the path is genuinely unreachable. Never apply forced automatic remediation that crosses declared ranges unreviewed, and never treat a clean audit as proof a novel or malicious package is safe.`,
      },
      {
        question: "Practice: What trust does an install lifecycle script represent, and how is it gated?",
        answer: `An install, postinstall, or prepare script executes arbitrary code with the privileges of whoever runs the install — your full developer account locally, or the job credentials in CI — before any imported code runs. The gated workflow bootstraps untrusted installs with scripts disabled, inspects the pending script source of new packages for downloading binaries, compiling native code, or running external commands, approves only the minimum named exceptions under a committed project policy instead of blanket approval, and verifies the result with a clean frozen-style install. Packages that cannot justify their scripts are replaced, because convenience at install time is not worth silent code execution.`,
      },
      {
        question: "Practice: Contrast hoisting in a workspace monorepo with a single-package install, and name the shared rule.",
        answer: `In a single package, hoisting places one satisfying copy of each dependency at the top of node_modules and nests additional copies under dependents whose ranges conflict; Node lookup finds the nearest copy walking upward. In a workspace monorepo the same placement logic runs once over the combined graph of all workspaces under one root lockfile: shared satisfying versions hoist once at the root, conflicting versions nest, and workspace packages themselves are symlinked into the root tree so cross-package imports resolve like ordinary dependencies. In both cases the lockfile records final placement and versions exactly, your code must declare what it imports rather than relying on hoisted phantom availability, and one lockfile at the installation boundary is the reproducibility contract.`,
      },
    ],
    cheat: [
      "Manifest declares ranges; lockfile records exact versions, URLs, integrity hashes; commit both together.",
      "node_modules is a regenerable result of the lockfile; never commit it, never hand-edit it.",
      "CI and production use npm ci: exact lockfile tree, no resolution, fails on manifest drift.",
      "Caret trusts minor and patch drift; tilde patch only; exact pins, with tighter zero-major rules.",
      "Major means breaking; pre-releases sort before release and stay out of ordinary ranges.",
      "Hoisting dedupes satisfying versions upward and conflicts nest; declare every import you use.",
      "dependencies ship to production; devDependencies do not — categorise honestly or prod breaks.",
      "private true stops accidental publication; engines and a version file pin the runtime contract.",
      "Lifecycle scripts run code at install: bootstrap scriptless, inspect, approve minimum, commit policy.",
      "Audit matches known advisories only; triage by reachability; document deferrals with review dates.",
      "Overrides pin one transitive package deliberately, documented and tested; avoid forced auto-remediation.",
      "One meaningful upgrade per PR: changelog, tests, build, smoke test, then staged release.",
      "Workspaces: one root lockfile, hoisted shared deps, symlinked packages, scoped script runs.",
    ],
    recap: `npm turns the intent declared as ranges in package.json into a recorded reality in package-lock.json — exact versions, resolved URLs, and integrity hashes for the whole transitive graph — and installs that record into a hoisted node_modules tree. Committing manifest and lockfile together and installing with npm ci in CI makes every environment reconstruct the tested tree, while semantic versioning ranges from caret through tilde to exact pins declare how much future drift each dependency may absorb. Workspaces extend the model to monorepos under one root lockfile with symlinked shared packages. Because install-time lifecycle scripts execute code and audits detect only known advisories, hygiene means gating scripts with minimal committed approvals, auditing and triaging by reachability, using documented overrides sparingly, verifying provenance where present, pinning the runtime and manager, and upgrading deliberately one dependency at a time under full verification.`,
    code: {
      title: "A reproducible application manifest",
      language: "json",
      code: `{
 "name": "fullstack-api",
 "version": "1.0.0",
 "private": true,
 "type": "module",
 "engines": { "node": ">=20" },
 "scripts": {
   "dev": "tsx watch src/server.ts",
   "build": "tsc -p tsconfig.json",
   "typecheck": "tsc --noEmit -p tsconfig.json",
   "start": "node dist/server.js",
   "test": "vitest run"
 },
 "dependencies": { "express": "^4.0.0" },
 "devDependencies": { "typescript": "^5.0.0", "tsx": "^4.0.0" }
}`,
      explanation: `The private flag prevents accidental publication, engines declares the runtime contract, scripts form the project interface used identically by developers and CI, and the split between dependencies and devDependencies decides what a production install contains; exact resolved versions live in the committed lockfile, not here.`,
    },
    diagram: {
      title: "From declared intent to audited tree",
      caption: "Manifest ranges resolve into a committed lockfile, which installs the exact tree CI and production use.",
      mermaid: `flowchart LR
 PJ[package.json declared ranges] --> R[Resolve graph]
 R --> L[package-lock.json exact versions and hashes]
 L --> CI[npm ci in CI exact tree or fail]
 CI --> T[Typecheck test build]
 T --> P[Production install runtime deps only]`,
    },
  },
  "web-dev-engineering-foundations-text-encoding-and-unicode-from-zero": {
    intro: `Copy the word café from one app, paste it into another, and sometimes it arrives as cafÃ©, with a strange extra letter where the accented e used to be. Send an emoji in a message, store it in a database, and read it back on a different phone, and the picture can turn into a row of question marks. Nothing about the human meaning changed; the bytes underneath were read with the wrong rule.

A human thinks in characters, pictures, and words, while a computer stores numbered bytes, and the system that translates between the two is a character encoding. This lesson makes that translation visible. You will be able to explain what a byte, a code point, and a glyph each are, encode a short string into UTF-8 bytes by hand, recognise the byte pattern that garbling produces, reverse common decoding mistakes, count characters in the three senses that matter, and handle files, databases, and web pages so text survives the journey intact.

By the end, garbled text stops being mysterious: you will be able to name which rule was applied, in which order, and where it went wrong.`,
    prereq: `This chapter assumes Terminal Shell and Tooling, where files on disk were opened, searched, and printed by commands, and it uses the file picture from Git and GitHub Workflow, where saved text files live at named paths in a folder tree. Recall one idea from both: a file on disk is a stored sequence that commands can display without changing its meaning for a human reader. If viewing file contents in a terminal is unfamiliar, revisit Terminal Shell and Tooling first. This chapter now asks what sequence of bytes is stored, and how a reader recovers characters from it.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Bytes & hex | Read \`0x41\` as 65 in decimal | Each hex pair is 1 byte (8 bits) |
| Strings | Know JS strings index UTF-16 code units | Test \`"🚀".length\` in a console |
| HTTP headers | Read \`Content-Type: text/html; charset=utf-8\` | Check DevTools Network headers |`,
    foundations: `A byte is eight bits, where a bit is one binary digit holding 0 or 1, so a byte holds a value from 0 to 255. Eight bits written as two hexadecimal digits, called hex for short, make values readable: the byte written C3 in hex is the number 195 in decimal. A code point is an integer in the Unicode code space that names an abstract character, written U+ followed by hex, so U+00E9 means the code point whose hex value is E9.

A glyph is the visible shape a font draws for a character; one code point normally has many glyph shapes across fonts, and shapes are not stored in text files. An encoding is a rule that maps each code point it covers to a sequence of bytes, and decoding applies the inverse rule. In UTF-8, U+0000 through U+007F use one byte each, and the ASCII subset, code points 0 to 127 shared with the older ASCII standard, therefore has identical bytes in ASCII and in UTF-8.

Higher code points use two, three, or four bytes. A single-byte encoding instead maps each byte directly to one code point, as Latin-1 maps byte E9 to U+00E9. Text handed between systems is assumed valid under a named encoding; invalid byte sequences have no code point to decode to, which is why decoders need a stated policy for them.

A byte order mark is a leading code point U+FEFF stored at the start of some UTF-16 and occasionally UTF-8 files to signal the encoding and byte order.`,
    concepts: [
      {
        title: "Bytes carry no characters until a decoding rule maps byte sequences to code points.",
        body: `Picture identical crates labelled only with numbers sitting in a warehouse. The numbers are present, but whether crate 195 means a letter depends on a catalogue that says how numbers become items. Files are the warehouse: the stored contents are bytes, and the catalogue is the encoding.

Formally, an encoding is a mapping from a set of code points to distinct byte sequences, and decoding is the reverse mapping. UTF-8 covers every Unicode scalar value, which means code points from U+0000 to U+10FFFF excluding the surrogate range reserved for UTF-16 halves, so every abstract character has one UTF-8 byte sequence and every valid UTF-8 sequence decodes to one code point. The reason the layer matters is that programs copy, cut, store, and transmit bytes long before any human reads characters, so a wrong catalogue can be applied silently at any handoff.

The trap is the one-byte assumption formed on English text: because ASCII letters occupy one byte in UTF-8, beginners conclude characters and bytes are the same unit, then truncate a name at a fixed byte count and cut a multi-byte character in half. Whenever a length matters, name the unit first: bytes, code points, or perceived characters. Those three units answer different questions and are rarely equal outside plain ASCII.`,
      },
      {
        title: "UTF-8 announces each character length in its leading bits, so readers stay synchronised after any character.",
        body: `Hold a paper strip where each symbol announces how many boxes it occupies. The first box declares the total length. UTF-8 works that way. A byte beginning 0xxxxxxx is a one-byte character, where each x is a payload bit carrying part of the code point value. A byte beginning 110xxxxx announces a two-byte character, followed by one continuation byte beginning 10xxxxxx.

Leading 1110 announces three bytes in total and 11110 announces four, each followed by continuation bytes beginning 10. To encode, write the code point in binary, split its bits into payload groups, and place the groups into the x positions demanded by the range the code point falls in. To decode, read a leading byte, count its announced length, gather that many payload groups, and recombine them into the code point.

Self-synchronisation follows structurally: continuation bytes begin 10, leading bytes never begin 10, and ASCII bytes are below 128, so a reader who lands mid-sequence can step forward at most three bytes to a boundary, and an ASCII byte can never be mistaken for part of a multi-byte character. The trap is counting ones without the range rules or slicing at byte offsets: the boundary comes from the leading byte at the start of each character, not from counting forward from an arbitrary position a fixed number of bytes.

\`\`\`widget
{"kind":"shellpipe","preset":"utf8"}
\`\`\`

**Try it.** Click \`A\`, \`é\`, \`₹\`, and \`🚀\` to inspect their Unicode code points, exact UTF-8 byte lengths (1–4 bytes), and why \`"🚀".length\` returns \`2\` in JavaScript.`,
      },
      {
        title: "Reading bytes through the wrong one-byte rule turns one accented letter into two visible wrong letters.",
        body: `Write café on two different instruction sheets. On the Latin-1 sheet, the accented e is the single byte E9. On the UTF-8 sheet, the same character is bytes C3 A9. Now hand the UTF-8 sheet to a reader trained on Latin-1: byte C3 becomes Ã and byte A9 becomes ©, so the screen shows cafÃ© even though the stored bytes never changed.

That visible doubling pattern is called mojibake, meaning garbled text produced by decoding with the wrong encoding. The formal rule is that mojibake is deterministic: each stored byte was mapped through a complete catalogue, so applying the reverse catalogue to the displayed characters recovers the original bytes, provided every displayed character survived storage. This reversibility is why re-decoding can repair a message that was decoded wrongly once and stored as text.

It is not available when a system replaced unknown bytes with question marks or the replacement character instead of displaying them. The trap is diagnosing a font problem: fonts draw glyphs for code points already chosen, and no font choice can turn Ã© glyphs back into é, because the wrong code points were selected during decoding. English-only text hides the defect because ASCII bytes map identically in UTF-8, Latin-1, and Windows-1252, so the bug surfaces exactly when the first non-ASCII character arrives.`,
      },
      {
        title: "One perceived character can be built from several code points, joined by invisible combining and connector code points.",
        body: `Think of handwriting a letter and then adding a small stroke above it: the stroke is a separate mark, yet the reader perceives one finished character. Unicode spells the accented e two ways: the precomposed code point U+00E9, and the sequence U+0065 for e followed by U+0301, combining acute accent, which instructs a renderer to place an acute mark over the preceding base character. The combining code point has no glyph alone; rendered alone it sits on a placeholder.

Emoji extend the same idea. A family picture can be spelled as several person code points joined by U+200D, zero width joiner, an invisible code point that asks a renderer to draw one combined glyph. A flag is spelled as two regional indicator code points that a renderer draws as one flag.

Rules that segment text into user-perceived characters, called grapheme clusters in Unicode terminology, know which code points belong together. The trap is treating every length function as counting perceived characters. Python string length counts code points, JavaScript length counts UTF-16 code units, so an astral emoji counts as two there, and UTF-8 byte length counts bytes.

A limit of 280 perceived characters, a database column sized in bytes, and a program string length are three different contracts, and surprising truncation follows whenever one is silently substituted for another.`,
      },
      {
        title: "Text that looks identical can carry different code point sequences, and normalization picks one standard sequence for comparison.",
        body: `Two spellings can print identically while storing differently: the precomposed é is one code point, and e followed by combining acute accent is two code points that render as the same glyph. Unicode calls these canonically equivalent, meaning they represent the same abstract text with different internal sequences. Byte-for-byte equality says they differ; a human reader says they are the same word.

Normalization is the standard repair: a deterministic algorithm rewrites a sequence into one chosen form. NFC, the composed form preferred for interchange, composes base and combining marks where a precomposed code point exists. NFD, the decomposed form, splits every precomposed character into base plus combining marks.

After normalization to a common form, equivalent sequences become byte-identical, so equality checks, hashes, sorting keys, and unique indexes behave as readers expect. The trap is assuming lowercasing or trimming spaces unifies text: case folding never merges a composed sequence with a decomposed one. File systems add a second hazard, since some store names decomposed while displaying them composed, so a path typed with one form may fail to match a file stored in the other on a strict system.

The discipline is to normalize at the boundary where text enters your system, choosing NFC unless a stated reason demands otherwise, and to normalize again before any comparison or uniqueness decision.

> **Common traps.** Slicing a UTF-8 string by byte offset or slicing a JS string with \`.slice(0, 1)\` on an emoji splits a multi-byte/surrogate sequence in half, producing replacement characters (\`\`) or mojibake.

**Quick self-check.** Why does \`"₹"\` take 3 bytes in UTF-8 yet have \`.length === 1\` in JavaScript, whereas \`"🚀"\` takes 4 bytes and has \`.length === 2\`?`,
      },
    ],
    worked: [
      {
        title: "Worked derivation — encode café as UTF-8 bytes bit by bit.",
        body: `The word café consists of c (U+0063), a (U+0061), f (U+0066), and é (U+00E9). The first three code points are ASCII, below U+0080, so each takes one byte with the same hex value: 63, 61, 66. The accented e has value E9 in hex, also 233 in decimal, also binary 11101001.

That value exceeds 127, so one byte is unavailable, and it is below 2048, so the two-byte form applies: 110xxxxx followed by 10xxxxxx, giving eleven payload bit positions. Write E9 in binary padded to eleven bits: 00011101001. Split into a first group of five bits and a second group of six bits: 00011 and 101001.

Place the first group after the prefix 110 to form 11000011, which is C3 in hex. Place the second group after the prefix 10 to form 10101001, which is A9 in hex. The full UTF-8 byte sequence is therefore 63 61 66 C3 A9. A hex dump of a file containing the word shows exactly those five bytes, and decoding reverses the steps: C3 announces two bytes, payload groups 00011 and 101001 recombine to 11101001, which is U+00E9.`,
      },
      {
        title: "Worked diagnosis — read cafÃ© and â€™ backwards to the bytes that made them.",
        body: `A screen shows cafÃ©. Work backwards from the displayed characters. The final two characters are Ã, U+00C3, and ©, U+00A9. Under Latin-1, code point U+00C3 is stored as the single byte C3, and U+00A9 as byte A9. So the displayed text, re-encoded as Latin-1, yields bytes 63 61 66 C3 A9.

Decoding those bytes as UTF-8 gives café, because C3 A9 is the two-byte form of U+00E9 worked out in the previous example. Case two: a page shows â€™ where an apostrophe should be. The characters are â U+00E2, € U+20AC, and ™ U+2122. Through Windows-1252 they correspond to bytes E2, 80, and 99.

Decoded as UTF-8, E2 80 99 is the three-byte form with payload bits giving U+2019, the right single quotation mark used as a typographic apostrophe. Both repairs follow the same two steps: encode the garbled display with the rule that was wrongly applied, then decode the recovered bytes with UTF-8. The repair succeeds only because every byte survived as a displayable character.

Had a step replaced unknown bytes with question marks, the information needed for step one would already be lost.`,
      },
      {
        title: "Worked count — one short string measured in bytes, code points, code units, and perceived characters.",
        body: `Take the string made of a, then e plus combining acute accent U+0301, then the flag for France made of regional indicators U+1F1EB and U+1F1F7. Count code points first: a is one, the decomposed accented letter is two, the flag pair is two, total five code points. Count perceived characters next: a is one cluster, the decomposed accented letter renders as one cluster, and the regional pair renders as one flag, total three grapheme clusters.

Count UTF-8 bytes: a uses one byte, e uses one, combining acute U+0301 uses two bytes CC 81, and each regional indicator uses four bytes, eight in total for the pair, giving twelve bytes altogether. Count JavaScript string length, which counts UTF-16 code units: the first three code points are in the basic multilingual plane and count one each, while each regional indicator is astral and counts two, giving seven. A tool such as wc -m in a UTF-8 locale counts characters closer to perceived units depending on its segment rules, which is why command output must be read with its counting unit in mind.

The lesson is procedural: before enforcing any limit, write down which of the four counts the limit governs, then measure the string in that unit.`,
      },
    ],
    exam: [
      {
        question: "Practice: Users see cafÃ© on your site and someone proposes installing a different font. Diagnose and fix correctly, naming why the font proposal fails.",
        answer: `The displayed Ã© pair is the signature of UTF-8 bytes C3 A9 decoded through a one-byte rule such as Latin-1 or Windows-1252, which maps C3 to Ã and A9 to ©. A font only draws glyphs for code points already selected, so changing fonts changes the shapes of Ã and © without ever producing é, because the wrong code points exist before rendering begins. The fix is at the decoding boundary: ensure the page, file, or database connection declares UTF-8 and actually decodes bytes as UTF-8, then re-decode the stored bytes.

If garbled text was already saved as text, reverse it as in the worked diagnosis, encoding the display through the wrong rule to recover bytes and decoding those bytes as UTF-8. English pages hid the defect because ASCII bytes decode identically under both rules, which is also why the bug typically appears when the first non-ASCII character is published rather than during English-only testing.`,
      },
      {
        question: "Practice: Two accounts named café exist, one stored composed and one decomposed, and the login lookup cannot tell them apart. Explain the failure and give the ordered fix.",
        answer: `The composed account stores code point U+00E9, while the decomposed account stores U+0065 followed by U+0301. They render identically, but their byte sequences differ, so a byte-equality lookup or unique index treats them as different names and permits both registrations. Lowercasing does not help because case folding never converts one sequence into the other; trimming whitespace changes neither sequence either.

The fix is to normalize with NFC at every entry boundary, so typed decomposed input becomes the composed sequence before storage and before lookup, and to migrate existing rows by normalizing the stored name column, merging any collisions that normalization reveals under a reviewed rule. Unique enforcement then operates on normalized values, which is why normalization must happen before comparison rather than as a display cosmetic applied afterward.`,
      },
      {
        question: "Practice: A fixed-size buffer holds received text and the last received emoji is cut in half, producing a replacement character. Explain what was cut and give the correct handling, with two wrong approaches named.",
        answer: `An astral emoji occupies four bytes in UTF-8, and a byte-count cutoff can fall between its leading byte and its continuation bytes. The stored prefix then ends with an incomplete sequence that has no valid decoding, so a decoder following its error policy emits the replacement character U+FFFD or raises an error. Correct handling is to budget capacity in bytes while cutting only at character boundaries: decode incrementally as bytes arrive, buffer an incomplete trailing sequence until the rest arrives, and if the buffer is genuinely full, drop whole trailing characters by decoding and re-encoding to the boundary.

Two wrong approaches fail predictably. Blindly enlarging the buffer only postpones the cut to a longer message. Deleting invalid bytes hides corruption by joining the surviving fragments into text nobody sent, whereas boundary-aware truncation keeps every retained character valid UTF-8.`,
      },
    ],
    cheat: [
      "Byte = 8 bits, values 0 to 255; hex is the readable shorthand for byte values.",
      "Code point = abstract character number, written U+ plus hex; glyph = drawn shape, never stored.",
      "Encoding maps code points to byte sequences; decoding is the inverse mapping, applied at every handoff.",
      "UTF-8: ASCII one byte, then two, three, four bytes; leading bits announce length, continuations begin 10.",
      "ASCII bytes never occur inside multi-byte UTF-8 sequences, so ASCII searches stay byte-safe.",
      "Wrong one-byte decoding of UTF-8 bytes makes mojibake: C3 A9 read as Latin-1 shows as two wrong letters.",
      "Repair mojibake by encoding the display with the wrong rule, then decoding the recovered bytes as UTF-8.",
      "Perceived characters are grapheme clusters: combining marks, joiner emoji, and flag pairs count as one each.",
      "Code points, UTF-16 code units, bytes, and grapheme clusters are four different counts; name the unit.",
      "NFC composes, NFD decomposes; normalize before storing, comparing, hashing, or enforcing uniqueness.",
    ],
    recap: `Computers store bytes and people read characters, and an encoding maps code points to byte sequences and back. UTF-8 covers every Unicode scalar value in one to four bytes, announcing length in leading bits and continuing with bytes that begin 10, keeping readers synchronised and ASCII intact. Reading UTF-8 bytes through a one-byte rule produces deterministic mojibake, reversible while every byte survives as a character.

Code points, bytes, code units, and grapheme clusters are different counts for different questions. Normalizing to NFC before storage and comparison makes visually identical text behave as one value.`,
    diagram: {
      title: "From stored bytes to perceived characters",
      caption: "Bytes decode to code points, normalization standardises sequences, and rendering groups code points into perceived characters.",
      mermaid: `flowchart LR
 B[Stored bytes] --> D[Decode with stated encoding]
 D --> C[Code point sequence]
 C --> N[Normalize NFC]
 N --> G[Grapheme clusters and glyphs]`,
    },
  },
  "web-dev-engineering-foundations-git-internals-objects-refs-and-the-index": {
    intro: `Delete a branch that held the only copy of a fix, reset a branch one commit too far, or check out an old release tag to inspect it, and Git commands start to feel like spells that occasionally injure the caster. The feeling comes from treating branches as folders of files and commits as saved copies, when the system underneath keeps a library of immutable objects that name themselves by their contents. Think of a content-addressed library: shelve a document once, and its shelf address is a fingerprint of everything on its pages, so the same document always receives the same address in every library on earth, and altering a page creates a new address rather than editing the old one.

Git, the version control system, works exactly that way, and this lesson opens the library doors. You will be able to read blobs, trees, and commits by hand, explain what HEAD and each ref point at, predict what the index will contain after each command, stage part of a file deliberately, and recover apparently lost commits from the reflog. Those plumbing skills make the friendly everyday porcelain commands predictable.`,
    prereq: `This chapter assumes Git and GitHub Workflow, where commits, branches, merges, and pull requests were used as daily tools, and it reuses the file and folder picture from Terminal Shell and Tooling. Recall one idea from Git and GitHub Workflow: a commit captures the staged index rather than whatever happens to be on disk at that moment. If staging, branching, or the difference between fetch and pull is fuzzy, revisit Git and GitHub Workflow before continuing. This chapter keeps those commands and opens the machinery underneath them: the objects, refs, index entries, and reflog records that the commands move around.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Git basics | Stage, commit, and switch branches | Review Git and GitHub Workflow |
| Hashing | Know a hash fingerprints exact content | Same bytes always yield the same SHA |
| DAGs | Read parent pointers from child to ancestor | Run \`git log --oneline --graph\` |`,
    foundations: `Every Git object has a type and a payload, and its name is a hash of a header plus that payload. The header is the type word, a space, the payload length in bytes as decimal text, and a zero byte. A blob payload is raw file contents. A tree payload is a sorted sequence of entries, each entry being a mode in octal text, a space, a filename, a zero byte, and twenty bytes of the child hash in binary; displayed through tools, an entry reads as mode, type, hash, tab, and filename.

Mode 100644 means a regular non-executable file, 100755 an executable file, 120000 a symbolic link, 040000 a subtree, and 160000 a submodule commit reference. A commit payload is text lines: one tree line naming the root tree hash, zero or more parent lines naming earlier commit hashes, author and committer lines with timestamps, a blank line, and the message. A tag object payload names another object, a type, a tag name, a tagger, and a message.

With the SHA-1 algorithm a hash displays as forty hexadecimal digits; the short forms of seven or more digits shown in logs are abbreviations of that full name. A ref is a named pointer stored either as a small file or in a packed file: branches live under refs/heads, remote-tracking refs under refs/remotes, and tags under refs/tags. HEAD is a special ref whose file normally contains text such as ref colon space refs/heads/main, meaning it symbolically points at that branch.

The index is a binary file recording, for each staged path, its mode, blob hash, and stage number, plus cached file metadata used to detect working-tree changes quickly. Objects are never modified in place; recording a change always writes new objects and moves refs.`,
    concepts: [
      {
        title: "An object name is a fingerprint of its type and contents, so identical contents receive the identical name everywhere.",
        body: `Imagine stamping every document with a fingerprint made from the document itself, then shelving it under that fingerprint. Two librarians given the same document stamp the same fingerprint and shelve it in the same place, and any later alteration changes the fingerprint, exposing the change. Git hashes the header and payload described in the foundations with a cryptographic hash function, meaning a function designed so that small input changes produce unpredictable names while identical inputs always produce identical names.

File contents hello world with a trailing newline therefore hash to one fixed blob name in every repository, wherever it is created. Deduplication follows mechanically: a repository holding ten thousand commits that never touched a particular file stores one blob for it, referenced by many trees. Integrity follows the same way: a tool such as git fsck recomputes hashes across the object graph and reports any object whose contents no longer match its name.

The trap is expecting edits in place or treating the hash as a random serial number assigned by a central server. There is no server in the naming step and no edit operation: changed contents are new contents, receive a new name, and replace the old reference. The known empty tree and empty blob have the same names in every repository for the same reason.`,
      },
      {
        title: "Commits point at trees and parents, so history is a graph of snapshots rather than a list of diffs.",
        body: `Think of each commit as a photograph label pasted on the back of a folder. The label names one folder arrangement, the root tree, and also names the labels of earlier photographs that this arrangement descends from. Formally, a commit holds one tree hash and zero or more parent commit hashes, and each tree holds hashes of blobs and subtree entries below it.

History is therefore a directed acyclic graph, a directed graph with no cycles, where edges run from a commit to its parents and every path eventually reaches a root commit with no parents. Branching needs no copying because a second ref can point at the same commit, and merging is recorded by a commit with two parents. Diffs shown on screen are computed between two trees when requested; they are views, not the stored form.

That is why the same change can be described relative to different bases, and why rebasing, which replays a tree change onto a new parent, necessarily creates a new commit hash even though resulting files look familiar. The trap is picturing commit files stacked as patches applied in order to an evolving folder. No such master folder exists inside the repository; reachability from refs defines what a clone contains, and an object unreachable from every ref and reflog becomes eligible for garbage collection.

\`\`\`widget
{"kind":"gitgraph","preset":"internals"}
\`\`\`

**Try it.** Click Commit, Tree, Blob, and HEAD in \`.git/objects\` to trace how content-addressed hashes link snapshots and why \`git reflog\` rescues "lost" resets.`,
      },
      {
        title: "Branches, tags, and HEAD are plain pointers, and symbolic HEAD pointing at a branch explains most everyday motion.",
        body: `Picture sticky notes pasted onto photographs in an album. Moving a sticky note does not change any photograph, copying a note is cheap, and whichever note you are currently reading tells you where you stand. A branch ref is the sticky note for a line of work, containing one commit hash in a small file.

HEAD is the note that says where you currently are: usually its file contains a symbolic reference, a pointer to another ref, naming the current branch. Committing writes a new commit object, then advances the branch that HEAD points at, so HEAD appears to move with the branch while remaining unchanged itself. Checking out a branch rewrites HEAD to name that branch and updates the working tree and index from its commit.

Checking out a commit hash or a tag writes that hash directly into HEAD, called detached HEAD state, because no branch note is being followed. Tags are refs kept fixed by convention for releases. Remote-tracking refs such as origin/main are ordinary local refs recording where the remote branch stood at the last fetch.

The trap is believing fetch moves your branch: fetch moves only the remote-tracking note, leaving your branch note, index, and working tree untouched, which is why local and remote views can disagree until you integrate deliberately.`,
      },
      {
        title: "The index is a staged tree in its own right, recording one blob hash and mode per path until a conflict gives it stages.",
        body: `Between the photograph album and the desk where you edit sits a preparation tray holding exactly the pages chosen for the next photograph. The index, also called the staging area, is that tray in data form: one entry per path recording a mode, a blob hash, and a stage number. Stage zero means the normal resolved entry.

Running git add on a path hashes the working-tree file into a blob and writes its hash into that path entry, so the index always describes one candidate tree. Committing turns the index into tree objects and a new commit, which is why an unstaged edit on disk cannot leak into a commit. Partial staging follows: staging selected hunks writes a blob containing only those hunks, while the remaining edits stay in the working tree.

During a conflict the index instead holds three entries for one path: stage one is the merge base version, stage two is your side, stage three is their side. Editing the conflict away and running git add collapses the three entries into one stage-zero entry naming your resolution. The trap is treating the index as a passive queue of filenames.

It actually stores which contents and which mode, executable or not, the next commit will record, independent of later disk contents. Reading index entries makes staged decisions inspectable.`,
      },
      {
        title: "The reflog remembers where refs pointed, so commits that lost their branch can usually be found and given a new ref.",
        body: `Keep a visitors book at the album table recording which photograph each sticky note rested on, and a note knocked to the floor can be traced late at night. Git keeps such a book for HEAD and for each branch ref: the reflog, a per-ref record of the hash a ref held after each movement, with the action and time. Deleting a branch deletes its note and its reflog, but the commits themselves remain in the object store, unreachable yet present, until expiration and garbage collection prune them.

The HEAD reflog survives branch deletion, so a commit made in detached HEAD or lost by a hard reset can be located by reading git reflog, identifying the hash recorded after the creating action, and creating a fresh branch at that hash. The trap is believing deletion erases objects immediately, or believing the opposite, that lost work is safe forever. Reachability decides survival: objects reachable from refs or reflogs are kept, and pruning policy eventually removes unreachable objects, with reflog entries expiring sooner than the objects they named may afterwards survive.

A second boundary matters: the reflog records committed positions only. Unstaged or staged-but-uncommitted work destroyed by a hard reset or checkout overwrite lives solely as index and working-tree state, and no reflog entry can restore it. Commit early, then reflog has something to remember.

> **Common traps.** Assuming \`git reset --hard\` permanently destroys commits immediately. Commits remain in \`.git/objects\` and reachable via \`git reflog\` until garbage collection expires them.

**Quick self-check.** If two directories contain an identical 10 KB image file, how many blob objects does Git store in \`.git/objects\`?`,
      },
    ],
    worked: [
      {
        title: "Worked trace — create a blob, stage it, write its tree, and read the resulting commit.",
        body: `Start in a fresh folder with the file hello.txt containing the line hello world and a newline. Step one: run git hash-object -w hello.txt. The plumbing command hashes the file contents with the blob header, writes the new blob object into the repository, and prints its forty-digit hash; running it again prints the same hash and writes nothing new, demonstrating content naming.

Step two: run git add hello.txt, then git ls-files -s. The output lists mode 100644, the same blob hash printed, stage 0, and the path hello.txt, proving the index now records that exact blob for that path. Step three: run git write-tree. Git converts the index entries into tree objects and prints the root tree hash, which is the same hash the eventual commit will name in its tree line.

Step four: inspect history with git cat-file -p HEAD, reading the commit line by line: a tree line matching the printed root tree hash, a parent line if this is not the first commit, author and committer lines, a blank line, and the message. Step five: git ls-tree HEAD prints the mode, type blob, hash, and filename form of the same entry. Each command viewed the same graph from a different level: blob, index entry, tree entry, and commit.`,
      },
      {
        title: "Worked trace — commit in detached HEAD, lose the pointer, and rescue the commit from the reflog.",
        body: `You check out release tag v1.0 to inspect the shipped code. Because a tag is not a branch, HEAD now contains the tagged commit hash directly instead of a symbolic reference, the detached state. You spot a defect and commit a fix there. The commit object is written correctly, but no branch ref advanced, so v1.0 and every branch still point where they pointed before.

Step one: run git switch main. HEAD again names refs/heads/main, the working tree resets to the main snapshot, and your fix commit is now referenced by no branch. Step two: run git reflog. The list shows recent HEAD positions newest first, including the commit action with the fix commit short hash and the checkout action that moved HEAD to main.

Step three: identify the short hash on the commit line and run git switch -c rescue-fix followed by that full hash taken from git rev-parse. A new branch ref now points at the rescued commit, and HEAD names the new branch. Step four: verify with git log on the branch that the fix commit sits above the tagged commit.

Nothing was recovered from any server or backup; the commit survived because the HEAD reflog still recorded a path to it. Branching at the moment of the detached commit would have avoided the detour entirely.`,
      },
      {
        title: "Worked trace — read the three index stages during a conflict and the single entry after resolution.",
        body: `Both branches edit the same line of notes.txt, and a merge stops with a conflict. Step one: run git ls-files -u, the unmerged listing. It prints three lines for the same path: stage 1 with the merge base blob hash, stage 2 with your branch blob hash, and stage 3 with their branch blob hash, each line carrying the mode 100644.

Those three hashes are the complete evidence for the conflict: the common ancestor, your version, and their version. Step two: open notes.txt and decide the intended merged content, combining both changes where the intent allows, and delete every conflict marker line. Step three: run git add notes.txt.

Git hashes the resolved file into a new blob and replaces the three stage entries with one stage 0 entry naming the resolution blob hash. Step four: run git ls-files -s and confirm exactly one line remains for the path, then git status reports the merge still in progress with the path resolved and staged. Step five: commit, and the resulting two-parent merge commit names a root tree built from an index whose notes entry is the resolution blob.

The trace shows why git add after editing is the act that records a decision, rather than a bookkeeping courtesy: before it, the index held three competing blobs; after it, the index holds one chosen blob.`,
      },
    ],
    exam: [
      {
        question: "Practice: After fetch, origin/main shows three new commits but your local main is unchanged and a push is rejected. Explain each fact from refs, with the safe integration steps.",
        answer: `Fetch writes downloaded objects and advances only the remote-tracking ref origin/main, a local record of where the remote branch stood when you last fetched. It deliberately never moves your local main ref, your index, or your working tree, so local main remaining unchanged is fetch working as designed. The push is rejected because the remote branch now contains commits your local branch does not descend from, so accepting the push would move the remote ref non-fast-forward and discard those commits.

The safe steps are to inspect the divergence with a graph log comparing main and origin/main, integrate the fetched commits by fast-forward or merge depending on whether local main also moved, resolve any conflict through the index stages until stage zero entries remain, and then push a fast-forward update. The dangerous shortcut is a hard reset of local main to origin/main before checking for local commits, because that moves your branch note and can strand local work with no ref pointing at it.`,
      },
      {
        question: "Practice: You deleted a feature branch with an unpushed commit and then reset main too far. Give the recovery procedure and state exactly when recovery stops working.",
        answer: `Run git reflog first, before creating further commits that bury the trail. The HEAD reflog lists positions HEAD occupied, so find the hash recorded for the feature commit and for the pre-reset main position, then create new branches at those hashes with git switch -c using the full hashes obtained from git rev-parse. Verify each rescued branch with a log inspection showing the expected commits above their parents.

Recovery works while the commit objects still exist and some reflog entry still names a path to them. It stops working after reflog expiration and garbage collection prune unreachable objects, at which point no local operation can recreate contents that were never pushed, and only a remote copy or another clone holding the commits can restore them. A permanently tempting wrong approach is the fresh clone: a clone receives only objects reachable from advertised refs, so an unpushed commit held solely on the damaged machine is absent from every clone.`,
      },
      {
        question: "Practice: A commit is missing half of a fix and also lacks an executable bit the script needs. Diagnose both faults through the index.",
        answer: `Run git ls-files -s and compare each entry with the HEAD tree entry and the cached diff. The index stores one blob hash per path, so if only the first hunk was staged with a partial add, the entry names a blob containing that hunk while the second fix remains only in the working tree, invisible to the commit. The mode digit group in the same entry explains the second fault: the entry still records 100644 although the disk file became executable, because a mode change enters history only when the path is staged again.

The repair is to stage the remaining hunk deliberately, stage the path after the permission change so the entry records 100755, and confirm with the cached diff that both the content change and the mode change appear before committing. Committing from the editor view fails both tests at once, since saving a file changes the working tree without touching the index that a commit actually captures.`,
      },
    ],
    cheat: [
      "Object name = hash of type header plus payload; identical contents get identical names in every repository.",
      "Blob = file contents, tree = directory entries, commit = tree plus parents, tag = named pointer with message.",
      "Tree entry shows mode, type, hash, filename; modes include 100644, 100755, 120000, 040000, 160000.",
      "History is a directed acyclic graph of commits pointing at parents; diffs are computed views, not storage.",
      "Branch is a movable ref to one commit; tags stay fixed by convention; remote-tracking refs record last fetch.",
      "HEAD usually symbolically names the current branch; at a raw hash it is detached and no branch advances.",
      "Fetch moves only remote-tracking refs; push, pull, and merge move local refs and then the index and tree.",
      "Index entry = mode, blob hash, stage per path; stage 0 normal, stages 1 to 3 are base, ours, theirs in conflict.",
      "Commit captures the index tree, never the working tree directly; staging is the deliberate choice.",
      "Reflog records ref movements; rescue lost commits by branching at their hashes before pruning removes them.",
    ],
    recap: `Git stores blob, tree, commit, and tag objects named by a hash of their type header plus payload, so identical contents share one name everywhere. Commits point at a root tree and parent commits, forming a directed acyclic graph of complete snapshots. Branches, tags, and remote-tracking refs are named pointers to commits, and HEAD follows the current branch or detaches at a raw hash.

The index records one mode and blob hash per staged path, holding stages 1 to 3 for competing versions during conflicts. Reflogs remember ref positions, enabling recovery of lost commits until pruning removes unreachable objects.`,
    code: {
      title: "Reading the object graph with plumbing commands",
      language: "bash",
      code: `git hash-object -w hello.txt
git ls-files -s
git write-tree
git cat-file -p HEAD
git ls-tree HEAD
git reflog`,
      explanation: `Hash-object writes the blob and prints its content-derived name, ls-files -s shows the staged mode, hash, and stage per path, write-tree converts the index into a root tree hash, and cat-file with ls-tree read the commit and its entries level by level; reflog lists recent HEAD positions for recovery.`,
    },
    diagram: {
      title: "Three areas and the object graph they feed",
      caption: "The working tree is staged into the index, the index becomes trees and a commit, and HEAD follows the current branch ref.",
      mermaid: `flowchart LR
 W[Working tree files on disk] -->|git add hashes blobs| I[Index staged entries]
 I -->|commit writes trees| C[Commit object]
 C -->|parent chain| H[History graph]
 B[Branch ref] --> C
 HEAD[HEAD symbolic ref] --> B`,
    },
  },
  "web-dev-engineering-foundations-operating-systems-for-developers-processes-files-and-permissions": {
    intro: `Your development server runs happily in a terminal, then fails as a background service with permission denied on its log file. You free port 3000 by killing a process, and the one you killed turns out to be the database tooling the whole team was using. A teammate stops a hung worker with the strongest possible signal, and the job queue wakes up holding half-written records.

None of these failures is about application code; each is a conversation with the operating system that went wrong. Think of a building manager controlling keys, rooms, and announcements. Programs are tenants requesting resources under rules, and that manager is the operating system.

This lesson gives you those rules. You will be able to tell a program file from the running process it becomes, inspect what a process has open, decode and repair permission errors including directory traversal problems, choose the correct signal for stopping work gracefully, and find the true owner of a busy port. With those skills, permission denied, address already in use, and hung process stop being riddles and become messages you can answer precisely.`,
    prereq: `This chapter assumes Terminal Shell and Tooling, where typed commands started programs, background jobs were listed and foregrounded, and exit codes reported success or failure. Recall one idea from Terminal Shell and Tooling: when the shell runs a command, a separate running program carries out the work and hands an exit status back when it finishes. If background jobs, kill, or exit codes are unfamiliar, revisit Terminal Shell and Tooling first. This chapter now looks underneath those commands at the running programs they created, the open files and sockets they hold, and the permissions and signals that govern them.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Shell basics | Run commands and inspect PIDs | Try \`ps aux\` or \`lsof -i :3000\` |
| Env & files | Read file paths and home directory \`~\` | Review Terminal Shell and Tooling |
| Ports | Know servers bind to a TCP port | See \`EADDRINUSE\` when two apps share a port |`,
    foundations: `An operating system is a program that manages hardware on behalf of other programs, running in a privileged kernel mode while applications run in restricted user mode, with system calls as the controlled crossing between them. A system call is a request such as open a file or create a socket that the kernel either grants or refuses. A process is a running program together with the resources the kernel associates with it: a private virtual address space, one or more threads of execution, a set of open file descriptors, a working directory, and credentials consisting of a user identifier and group identifiers.

A thread is a line of execution inside a process; threads of one process share its address space and open descriptors while each follows its own instruction sequence. A file descriptor is a small integer, local to one process, naming one open file, socket, pipe, or terminal device that the process may use; descriptors 0, 1, and 2 conventionally name standard input, standard output, and standard error. Permissions are nine bits arranged as three triples for owner, group, and other, where read contributes value 4, write 2, and execute 1, so 640 means owner read and write, group read, and other nothing.

A socket is a communication endpoint identified by an address and a port number from 0 to 65535, and binding links a socket to one such address. The model here follows Linux and macOS conventions; privileged user root receives special treatment, described with the permission rules.`,
    concepts: [
      {
        title: "A process is a running program plus its owned resources, and many processes can execute the same program file.",
        body: `Think of a recipe card in a drawer versus a cook following it at a stove. The card is the program file on disk; the cook, the stove, and the knives are the process. Formally, the shell creates a process by asking the kernel for a fresh address space, inherited and opened resources, and the program image loaded through the exec step described in the terminal chapter.

The kernel labels the process with a process identifier, a PID, which is unique among running processes, and records its parent process, usually the shell or a service supervisor that started it. A process then exists in states such as running, sleeping while waiting for input or a timer, stopped by a signal, or zombie, meaning finished while its parent has not yet collected the exit status by waiting. Many cooks can follow the same recipe: two shells running the same editor are two processes sharing one program file, which is why their windows, open files, and recorded positions differ.

The trap is identifying work by program name alone. Killing every process with the editor name can destroy a teammate session on a shared machine, and a recorded PID can be reused by an unrelated process after the original exits. Verify identity with the full command line, owner, and start context before sending any signal.`,
      },
      {
        title: "File descriptors are per-process numbers for open files, sockets, and pipes, inherited and rewired before a program starts.",
        body: `Picture a coat check at a theatre: each guest holds a small numbered ticket, and the meaning of ticket seven exists only at this cloakroom for this guest. A file descriptor is that ticket. When a process opens a file, the kernel returns the lowest unused descriptor number in that process, and numbers are meaningless outside the owning process.

Descriptor 0 reads the process standard input, 1 receives normal output, and 2 receives errors, yet a program may hold descriptors 3, 4, and beyond for a data file and a network socket simultaneously. On Linux, listing the symbolic links inside proc with the PID in the path reveals where each descriptor points: a log file path, a deleted temporary file still held open, a socket, or a pipe. The lsof command reports the same mapping portably across Linux and macOS.

Forking a process copies the descriptor table, so parent and child initially share references to the same open descriptions, which is how the shell wires a pipe between two pipeline stages before either program starts. Closing a descriptor releases that process reference, flushing buffered output the program itself accumulated and dropping the kernel reference. The trap is imagining the pathname travels with the data.

Renaming the path does not disturb access through the descriptor.

\`\`\`widget
{"kind":"shellpipe","preset":"os"}
\`\`\`

**Try it.** Toggle Owner, Group, and Others \`r/w/x\` bits to compute the live \`chmod\` octal mask and see why world-writable (\`666\`/\`777\`) fails security checks.`,
      },
      {
        title: "Permissions grant access by owner, group, or other, and every directory on a path must permit traversal before a file is reached.",
        body: `Imagine a building where each door states three rules: what the key holder may do, what badge holders may do, and what any visitor may do. Opening a room checks the visitor against the first matching rule only. File permissions work the same way in three triples named owner, group, and other.

Read, value 4, permits reading file contents or, for a directory, listing the names inside it. Write, value 2, permits modifying a file or, for a directory, creating and removing entries. Execute, value 1, permits running a program file or, for a directory, traversing through it to reach named entries, without granting a listing.

The kernel matches the process user identifier to the owner: if the process owns the file, only the owner triple applies, even when the group triple is wider. Otherwise a group match applies the group triple, and failing both, the other triple applies. Every directory component of a path must grant execute to the process, or the kernel refuses with permission denied before the file permissions are even consulted.

New files start from requested modes masked by the umask. The root user bypasses most checks, which is why a fault hidden under root reappears under a service account. The trap is the widest mode, which exposes the file while missing the parent directory at fault.`,
      },
      {
        title: "Signals are asynchronous notifications with a politeness ladder, and the strongest signal allows no cleanup at all.",
        body: `Think of announcements over a building speaker system. A polite notice gives occupants time to save work and leave in order; pulling the fire alarm emptying lever leaves belongings exactly where they stand. A signal is an asynchronous notification delivered to a process, interrupting its instruction flow so it can run a handler, a function the program registered for that signal, between instructions.

SIGTERM asks for termination and is designed to be caught: well-behaved programs use it to close files, finish or abandon the current transaction cleanly, release locks, and exit with a status. SIGINT is the interrupt tied to Ctrl-C for the foreground process group. SIGHUP reports that the controlling terminal went away.

SIGTSTP from Ctrl-Z suspends a process for later resumption, while SIGSTOP suspends with no handler permitted. SIGKILL stands alone at the top of the ladder: the kernel terminates the process immediately, no handler runs, no buffers flush, and no cleanup code executes, although the kernel does reclaim memory and close descriptors. A shell reports death by signal as status 128 plus the signal number, so SIGTERM death reads as 143 and SIGKILL as 137.

The trap is using the strongest signal first, converting a recoverable hang into lost output and corruption. Send SIGTERM, wait a bounded grace period, inspect the result, and escalate only when the process refuses.`,
      },
      {
        title: "A bound listening port has exactly one owner at a time, so address in use errors are solved by identifying that owner.",
        body: `Picture numbered appointment windows in a public office. A service business rents window 3000 by posting its name there; a second business asking for the same window is refused. A port is a number from 0 to 65535 combined with an IP address to form the endpoint a socket binds to.

A TCP listener binds an address such as all interfaces, written 0.0.0.0 for IPv4, or one specific address such as 127.0.0.1, and then accepts connections there. Two listeners cannot hold the same address and port pair simultaneously, while a specific address and the wildcard address overlap and conflict because the wildcard already claims every specific address on that port. Clients also use ephemeral ports chosen automatically for outbound connections, and recently closed client connections can linger in a TIME_WAIT state holding the client endpoint, not a listener waiting for work.

Tools such as ss or lsof name the PID and user holding a listener. The trap is retrying in a loop or killing every process with a familiar name. The error is the kernel truthfully reporting an existing binding; the engineering task is to identify that binding owner, decide whether it should keep running, and only then stop it, move your service to a free port, or fix the supervisor that launched a duplicate.

> **Common traps.** Running \`chmod 777\` to "fix" a permission error exposes executables and secrets to every local user and causes SSH to refuse private keys outright (SSH requires \`600\`).

**Quick self-check.** What is the difference between \`SIGTERM\` (15) and \`SIGKILL\` (9) when shutting down a Node.js API server during a deploy?`,
      },
    ],
    worked: [
      {
        title: "Worked repair — a world-readable log file that the service still cannot read, traced through every path directory.",
        body: `A web service running as user www fails to open the log at srv/app/logs/app.log with permission denied. The file itself lists as read and write for owner, read for group, read for other, mode 664, owned by user ana. Step one: list every component of the path with ls -ld on srv, then srv/app, then srv/app/logs.

The logs directory lists owner read, write, and execute, group read and execute, other nothing, owned by ana with group ana. The service user www is neither owner nor group member, so the other triple grants no execute on logs, and traversal stops before the file is considered. Step two: confirm by asking the system as the service user, running a read test for the path under user www, which fails at the directory step.

Step three: repair narrowly. Add www to a dedicated logging group, set the logs directory group to that logging group, and grant group execute only, giving mode 710 on the directory: owner 7, group 1, other 0. Step four: re-run the read test as www written to the log, which now traverses each directory under the other or group triples and reads the world-readable file.

Note the rejected repair: setting the file to mode 666 changes nothing, because the refusal happens at its parent directory, and setting the directory to 777 would grant every local user write access to create and delete entries.`,
      },
      {
        title: "Worked diagnosis — address already in use on port 3000, from socket listing to owner identification to a chosen fix.",
        body: `A new development server exits immediately reporting address already in use for port 3000 in IPv4. Step one: list listening sockets for port 3000 with process details. The listing shows a LISTEN entry bound to all IPv4 interfaces at port 3000, owned by a node process with a recorded PID, and no competing entry for the new server.

Step two: inspect that PID with the process listing to read its full command line, real user, start time, and parent. It is yesterday development server left running in a forgotten terminal, parented to a shell that has long since closed and now owned by a service supervisor. Step three: check for the misleading case before acting.

A separate TIME_WAIT entry appears on a high ephemeral port from a finished client connection; it holds no listener and names no process here, so it is ignored. Step four: choose between the two honest fixes. To reuse the forgotten server, stop that specific PID with SIGTERM, confirm the listener disappears from the socket listing, then start the new server and verify with a request to the port.

To keep both, configure the new server for a different free port through its environment setting. The rejected move is killing every node process on the machine, which would also destroy an unrelated database tool and a teammate build whose PIDs were visible in the process listing and never held port 3000.`,
      },
      {
        title: "Worked trace — inspect a running server process, its descriptors, and its two different endings.",
        body: `Start a small static file server in the background with both output streams redirected to server.log, and note the PID the shell prints. Step one: list the process with its parent, user, state, and command line. The parent is the interactive shell, the state shows sleeping because the server waits on network input, and the command line proves which program and port this PID is, distinguishing it from similar processes.

Step two: inspect descriptor targets. On Linux, listing proc entries for the PID shows descriptor 0 pointing at the terminal device or a null device, descriptors 1 and 2 both pointing at server.log, and descriptor 3 pointing at a listening socket for its port. The lsof view reports the same four rows with program name and PID attached.

Step three: send SIGTERM with kill and the PID, then wait for the shell job. The server handler closes the listening socket, flushes log output, and exits, so the waited status is the chosen exit code rather than a signal death. Step four: repeat the experiment with a second instance and send SIGKILL instead.

The waited status is 137, which is 128 plus signal 9, the log loses its final buffered lines, and the shell reports the process as killed. The comparison isolates the variable: identical descriptors and data, opposite cleanup, because one ending offered the handler a chance to run and the other structurally cannot.`,
      },
    ],
    exam: [
      {
        question: "Practice: A service user gets permission denied opening a log file whose own mode is 644. Give the ordered diagnosis and the narrow repair.",
        answer: `Start from the path, not the file. List every directory component from the rootward components down to the file parent with ls -ld, reading the owner, group, and other triples against the service identity: the process user identifier, its group memberships, and whether it owns each directory. A component granting no execute to the matching triple refuses traversal, and the kernel reports permission denied on the file open even though the file triple would have allowed reading, including the common case where the file is world-readable under a directory closed to other users.

Confirm by testing access as the service user on each component. Repair narrowly by granting execute to the correct group on the single closed directory, usually by placing the service account in the owning group and setting group execute, or by moving logs into a directory the service owns. The wrong repairs fail instructively: changing the file mode cannot cure a refusal that occurs before the file is reached, and opening the directory to all users grants write-capable access far beyond the traversal the service needs.`,
      },
      {
        question: "Practice: A hung production worker is stopped by a colleague with kill -9 and the queue contains half-written jobs afterwards. Explain the damage mechanism and give the correct stopping procedure.",
        answer: `SIGKILL terminates the process at the next kernel scheduling point with no handler execution: application buffers holding the current job record never flush, a transaction the program intended to commit or roll back as one unit stops between its writes, and lock files the program would have removed remain in place for the next starter to misread. The kernel still reclaims memory and closes descriptors, so the damage is logical rather than a descriptor leak, which is why the queue state is corrupt while the machine looks clean. The correct procedure is diagnostic first: read recent logs, inspect the process state and its open descriptors, and check whether it is computing, blocked on a socket, or deadlocked on a lock.

Then send SIGTERM and allow a bounded grace period for handlers to cancel the current unit, flush output, and release locks, verifying exit through the supervisor or a waited status. Escalate to SIGKILL only after SIGTERM is ignored past the grace period, accepting that escalation is for a process that has forfeited graceful behaviour, and verify queue consistency before restarting work.`,
      },
      {
        question: "Practice: A second instance of your server crashes with address already in use in CI. Give the full diagnosis distinguishing listener ownership from leftover connection states.",
        answer: `List sockets for the port with listening state and process ownership, on Linux with ss showing listening entries and processes, or with lsof filtered by port and listening state on Linux and macOS. A LISTEN entry naming a PID identifies a live process bound to that address and port, and inspecting that PID gives its command line, user, parent, and age, which usually reveals a duplicate instance spawned by a supervisor, a retry step, or a previous test job that never exited. Entries in TIME_WAIT on ephemeral ports are finished client connections awaiting timeout; they hold no listener and are not the cause when a distinct LISTEN entry exists, although a bind option allowing reuse exists precisely for restarting a listener through such states.

Choose the fix by intent: stop the specific owning PID gracefully, fix the supervisor or script that launched a duplicate, or assign the test instance a distinct free port through configuration. Blind retries race the real listener forever, and killing every process sharing the program name destroys unrelated workers while leaving the duplicate launcher ready to respawn the conflict.`,
      },
    ],
    cheat: [
      "Program file on disk is not the process; a process adds address space, threads, descriptors, credentials, and a PID.",
      "Descriptor = per-process number for an open file, socket, or pipe; 0 stdin, 1 stdout, 2 stderr by convention.",
      "Lowest unused descriptor is assigned on open; fork copies the table, so children inherit open resources.",
      "Permissions: read 4, write 2, execute 1 per triple for owner, group, other; first matching triple decides.",
      "Directory execute allows traversal, read lists names, write creates and removes entries inside it.",
      "Every path directory needs execute for the caller, or the file mode is never consulted: classic permission denied.",
      "Umask masks bits from newly created files; owner match wins over group even when group is wider.",
      "Signal ladder: SIGTERM polite with cleanup, SIGINT Ctrl-C, SIGHUP terminal loss, SIGKILL unstoppable last resort.",
      "Death by signal reports 128 plus signal number; 143 is SIGTERM, 137 is SIGKILL, neither flushed its buffers.",
      "Port conflict means a LISTEN binding exists: find its PID with ss or lsof, then stop it, move, or fix its launcher.",
    ],
    recap: `The operating system mediates requests from user mode through the kernel. A process is a program with an address space, threads, credentials, a working directory, and file descriptors; many processes can run one program file. Descriptors are per-process numbers for open files, sockets, and pipes, inherited across fork and rewired before exec.

Permissions select owner, group, or other triples of read, write, and execute, and directory execute controls traversal to files beneath it. Signals form a ladder from SIGTERM, permitting cleanup, to unstoppable SIGKILL. A listening port has one owner, so conflicts are resolved by identifying the owning process.`,
    code: {
      title: "Inspect a process, its port, and its path permissions",
      language: "bash",
      code: `pid=4213
ps -o pid,ppid,user,stat,cmd -p "$pid"
ss -ltnp
lsof -nP -iTCP:3000 -sTCP:LISTEN
ls -l "/proc/$pid/fd"
ls -ld srv srv/app srv/app/logs`,
      explanation: `The process listing proves identity, parent, owner, and state for the recorded PID, the socket and lsof views name any listener on port 3000, the proc descriptor listing shows where descriptors 0 to 3 point on Linux, and the directory listing walks traversal permissions along the log path.`,
    },
    diagram: {
      title: "One process and the resources it owns",
      caption: "Threads share one address space while descriptors, working directory, and credentials belong to the process as a whole.",
      mermaid: `flowchart LR
 P[Process PID user and groups] --> A[Private address space]
 P --> T[Threads executing]
 P --> F[Descriptor table files sockets pipes]
 P --> W[Working directory]`,
    },
  },
};
