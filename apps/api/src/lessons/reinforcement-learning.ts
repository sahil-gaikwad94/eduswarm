import type { TopicLesson } from "../topicLessons.js";

/**
 * Reinforcement Learning — 7 authored chapters.
 * MDPs & Dynamic Programming, Q-Learning & DQN, Policy Gradients,
 * RLHF & Preference Learning, Multi-Armed Bandits, Imitation Learning,
 * and Offline Reinforcement Learning.
 */
export const reinforcementLearning: Record<string, TopicLesson> = {
  "ai-ml-reinforcement-learning-mdps-and-dynamic-programming": {
    intro: `Supervised learning assumes someone hands you the right answer for every input, and your predictions never change the world. **Reinforcement Learning (RL)** solves sequential decision-making under uncertainty: every action you take changes the next state, and rewards may arrive 50 steps later! The mathematical bedrock of all RL—from robotics to AlphaGo to LLM post-training—is the **Markov Decision Process (MDP)** and the **Bellman Equation**.

| MDP symbol | Meaning | Concrete example (Grid Robot) |
|---|---|---|
| $S, A$ | State space & Action space | Robot $(x, y)$ cell; Up/Down/Left/Right |
| $P(s' \\mid s, a)$ | Transition dynamics | 80% moves intended way, 20% slips sideways |
| $R(s, a, s')$ | Immediate scalar reward | $+10$ at goal, $-10$ trap, $-0.1$ per step |
| $\\gamma \\in [0, 1)$ | Discount factor | Values rewards now over distant uncertain rewards |`,
    prereq: `Expectations, conditional probability, and geometric series.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Markov property | Know $P(s_{t+1} \\mid s_t, a_t, s_{t-1}, \\dots) = P(s_{t+1} \\mid s_t, a_t)$ | Present state summarizes **everything** needed for the future |
| Return $G_t$ | Compute $G_t = \\sum_{k=0}^{\\infty} \\gamma^k R_{t+k+1}$ | $\\gamma = 0$ is totally myopic; $\\gamma \\to 1$ is far-sighted |`,
    foundations: `### Value Functions & The Bellman Optimality Equation

A policy $\\pi(a \\mid s)$ maps states to actions. Its **State-Value** $V^\\pi(s) = \\mathbb{E}_\\pi[G_t \\mid S_t = s]$ is the expected total discounted reward from state $s$; its **Action-Value** $Q^\\pi(s, a)$ is the expected return after taking action $a$ in $s$ and following $\\pi$ thereafter.

The **Bellman Optimality Equation** turns an infinite-horizon optimization problem into a clean 1-step recursion:
$$V^*(s) = \\max_a \\sum_{s'} P(s' \\mid s, a) \\Big[R(s, a, s') + \\gamma V^*(s')\\Big]$$
Because the Bellman operator is a **$\\gamma$-contraction** in max-norm, repeatedly applying this backup (**Value Iteration**) is **guaranteed** to converge to the unique optimal $V^*$ from **any** initial guess!`,
    concepts: [
      {
        title: "Value Iteration vs Policy Iteration on a Gridworld",
        body: `When you know the exact environment model $P(s' \\mid s, a)$, Dynamic Programming solves the MDP without trial-and-error: **Value Iteration** backs up $\\max_a$ directly at every state until $\\max_s |V_{k+1}(s) - V_k(s)| < \\epsilon$, while **Policy Iteration** alternates evaluating a fixed policy and greedily improving it (often converging in far fewer iterations!).

\`\`\`widget
{"kind":"rllab","preset":"mdp"}
\`\`\`

**Predict → Test → Explain.** Adjust the discount factor $\\gamma$ in the MDP Gridworld lab: watch how low $\\gamma = 0.5$ makes the agent grab a nearby small reward, while high $\\gamma = 0.95$ makes it navigate around traps to reach the larger distant goal!

> **Common traps.** Designing a "dense shaped reward" carelessly (e.g., $+1$ every time a robot moves closer to the goal without penalizing moving away)! The agent immediately discovers **reward hacking**—oscillating back and forth forever for infinite reward instead of finishing the task. Use **potential-based reward shaping** ($\\gamma \\Phi(s') - \\Phi(s)$), which provably preserves the exact optimal policy!`,
      },
      {
        title: "The Curse of Dimensionality (why DP needs Deep RL)",
        body: `Tabular Value Iteration sweeps every state $s \\in S$. That works for a 10×10 grid (100 states), but Chess has $\\!10^{44}$ states and a robot camera has continuous $224 \\times 224 \\times 3$ pixels! That is why real RL replaces lookup tables with function approximators ($V_\\theta(s), Q_\\theta(s, a)$) and samples transitions instead of requiring $P(s' \\mid s, a)$.`,
      },
      {
        title: "Partial Observability (POMDPs) and state engineering",
        body: `A single Atari screenshot doesn't show which way the ball is moving—breaking the Markov property! Stacking the **last 4 frames** (or feeding a recurrent/Transformer history) restores velocity and turns a POMDP back into an approximate MDP.`,
      },
    ],
    worked: [
      {
        title: "One exact Bellman backup step on a 2-state MDP",
        body: `**States:** $A$ (start) and $G$ (terminal goal, $V(G) = 0$). $\\gamma = 0.9$.
- Action \`Fast\`: 70% reach $G$ ($R=+10$), 30% stay in $A$ ($R=-1$).
- Current estimate: $V_0(A) = 0$.

**Backup:** $V_1(A) = 0.7(10 + 0.9 \\cdot 0) + 0.3(-1 + 0.9 \\cdot 0) = 7.0 - 0.3 = \\mathbf{6.7}$.
**Next iteration:** $V_2(A) = 0.7(10) + 0.3(-1 + 0.9 \\cdot 6.7) = 7.0 + 1.509 = \\mathbf{8.509}$, converging monotonically to $V^*(A) = \\frac{6.7}{1 - 0.27} = \\mathbf{9.178}$!`,
      },
      {
        title: 'Hand-solving 2 steps of Value Iteration on a 2-state MDP',
        body: `**States:** $S_0$ (Start), $S_1$ (Goal, terminal $V(S_1) = 0$). Actions from $S_0$:
- Action \`Fast\`: prob $\\!0.5$ reaches $S_1$ ($r=+10$), prob $\\!0.5$ stays in $S_0$ ($r=-2$).
- Action \`Safe\`: prob $\\!1.0$ reaches $S_1$ ($r=+4$). Discount $\\gamma = 0.9$.

**Initialize $V_0(S_0) = 0$:**
- **Iteration 1:** $Q_1(S_0, \\text{Fast}) = 0.5(10 + 0) + 0.5(-2 + 0) = 4.0$; $Q_1(S_0, \\text{Safe}) = 4.0 \\implies V_1(S_0) = 4.0$.
- **Iteration 2:** $Q_2(S_0, \\text{Fast}) = 0.5(10) + 0.5(-2 + 0.9 \\times 4.0) = 5.0 + 0.8 = \\mathbf{5.8} > 4.0 \\implies V_2(S_0) = 5.8$ (\`Fast\` wins!).
**Exact fixed point:** $V^*(S_0) = 5.0 - 1.0 + 0.45 V^*(S_0) \\implies 0.55 V^* = 4.0 \\implies V^*(S_0) = \\mathbf{7.27}$.`,
      },
    ],
    exam: [
      {
        question: "Why does Value Iteration always converge to the unique optimal value function V* for any gamma < 1?",
        answer: "The Bellman optimality operator is a $\\gamma$-contraction mapping in the infinity norm ($\\|TV - TU\\|_\\infty \\le \\gamma \\|V - U\\|_\\infty$), so by the Banach Fixed-Point Theorem repeated backups converge exponentially to a unique fixed point.",
      },
      {
        question: "Why did DeepMind stack 4 consecutive frames as the input state for Atari DQN?",
        answer: "A single frame violates the Markov property because velocity and direction of moving objects (like a ball or enemy) are invisible; stacking 4 frames restores motion dynamics.",
      },
      {
        question: 'Why is the Bellman Optimality Operator $\\mathcal{T}^*$ guaranteed to converge to a unique fixed point $V^*$ from ANY initial guess $V_0$ when $\\!0 \\le \\gamma < 1$?',
        answer: 'Because $\\mathcal{T}^*$ is a **$\\gamma$-contraction mapping** in the $L_\\infty$ (max) norm: $\\|\\mathcal{T}^* U - \\mathcal{T}^* V\\|_\\infty \\le \\gamma \\|U - V\\|_\\infty$. By the Banach Fixed-Point Theorem, repeated application shrinks the error exponentially at rate $\\gamma^k \\to 0$ to a unique global optimum $V^*$.',
      },
    ],
    cheat: [
      "Bellman Optimality turns infinite-horizon planning into a 1-step recursive contraction.",
      "Discount $\\gamma$ controls the effective planning horizon $\\approx 1 / (1 - \\gamma)$.",
      "Never reward-shape carelessly—only potential-based shaping $\\gamma \\Phi(s') - \\Phi(s)$ avoids reward hacking.",
      "If velocity/history is hidden, stack frames or use a sequence model to restore the Markov property.",

      'Trap to avoid — Designing a "dense shaped reward" carelessly (e.g., $+1$ every time a robot moves closer to the goal without penalizing moving away)!',

      'The Bellman optimality operator is a $\\gamma$-contraction mapping in the infinity norm ($\\|TV - TU\\|_\\infty \\le \\gamma \\|V - U\\|_\\infty$), so by the.',
    ],
    recap: `Every RL algorithm—from Q-learning to PPO—is an approximation of the Bellman optimality recursion; get the state representation, discount horizon, and reward specification right before touching neural architectures.`,
    code: {
      title: "Exact Value Iteration on a 1D stochastic corridor MDP",
      language: "python",
      code: `gamma = 0.9
V = [0.0, 0.0, 0.0, 0.0]  # State 3 is terminal goal

for _ in range(50):
    V_new = V.copy()
    for s in range(3):
        # Action Right: 0.8 move s+1, 0.2 stay s; +10 on reaching state 3, else -0.2
        r_next = 10.0 if s + 1 == 3 else -0.2
        v_right = 0.8 * (r_next + gamma * V[s + 1]) + 0.2 * (-0.2 + gamma * V[s])
        v_left = -0.2 + gamma * V[max(0, s - 1)]
        V_new[s] = max(v_right, v_left)
    V = V_new

print("Optimal V*:", [round(v, 2) for v in V])`,
      explanation: "Runs exact Bellman optimality backups to convergence on a stochastic 4-state MDP.",
    },
    diagram: {
      title: "MDPS And Dynamic Programming — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Agent["Agent Policy pi(a|s)"] -->|Action a_t| Env["Environment P(s'|s,a)"]
  Env -->|Next State s_t+1 + Reward r_t+1| Agent
  Env --> Bell["Bellman Backup: V*(s) = max_a E[r + gamma V*(s')]"]`,
    },
  },

  "ai-ml-reinforcement-learning-q-learning-and-dqn": {
    intro: `Dynamic Programming requires knowing the exact transition probabilities $P(s' \\mid s, a)$—which you almost never have in the real world! **Q-Learning** learns optimal action-values purely from trial-and-error interactions, and **DQN (Deep Q-Network)** scaled it to raw pixels by solving a classic neural-RL instability (**the Deadly Triad**) with two simple tricks: **Experience Replay** and **Target Networks**.

| Method | Policy type | Exploration | Core breakthrough |
|---|---|---|---|
| Tabular Q-Learning | Off-policy TD(0) | $\\epsilon$-greedy | Learns $Q^*$ while following exploratory behavior |
| DQN | Deep neural $Q_\\theta(s, a)$ | Annealed $\\epsilon$-greedy | Replay Buffer + Frozen Target Net stabilize SGD |
| Double + Dueling DQN | Decoupled select/eval | Prioritized Replay | Eliminates Q-value overestimation bias |`,
    prereq: `MDPs, Bellman equation, and PyTorch MSE/Huber loss.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| TD Error $\\delta$ | Compute $r + \\gamma \\max_{a'} Q(s', a') - Q(s, a)$ | Measures surprise between predicted value and 1-step bootstrapped target |
| Off-policy learning | Learn optimal $Q^*$ from **any** past transitions | Lets you reuse old data in a replay buffer! |`,
    foundations: `### The Q-Learning Update & The Deadly Triad

Tabular Q-Learning updates:
$$Q(s, a) \\leftarrow Q(s, a) + \\alpha \\Big(\\underbrace{r + \\gamma \\max_{a'} Q(s', a')}_{\\text{TD Target}} - Q(s, a)\\Big)$$
When you replace the table with a neural network $Q_\\theta$, combining **Function Approximation + Bootstrapping + Off-Policy Learning** forms Sutton & Barto's **Deadly Triad**—training diverges wildly because (1) consecutive frames are highly correlated (violating i.i.d. SGD), and (2) the target $r + \\gamma \\max_{a'} Q_\\theta(s', a')$ moves on every gradient step like a dog chasing its own tail!

### DQN's Two Stabilizers + Double DQN

1. **Experience Replay Buffer**: Store $(s, a, r, s', \\text{done})$ tuples and sample random mini-batches—breaking temporal correlation and reusing each experience 10x!
2. **Target Network $Q_{\\theta^-}$**: Freeze target weights $\\theta^-$ (or Polyak-average $\\theta^- \\leftarrow \\tau \\theta + (1-\\tau)\\theta^-$) so the TD target stays steady!
3. **Double DQN**: Standard $\\max_{a'} Q_{\\theta^-}(s', a')$ systematically **overestimates** noisy Q-values. Double DQN selects the best action with the online net ($a^* = \\arg\\max_{a'} Q_\\theta(s', a')$) and evaluates it with the target net ($Q_{\\theta^-}(s', a^*)$)!`,
    concepts: [
      {
        title: "Exploration vs exploitation and Q-value overestimation",
        body: `If $\\epsilon$ decays too fast, the agent locks onto a mediocre local reward; if too slow, it wastes frames taking random actions. Meanwhile, always plot **mean predicted Q-value** during DQN training—if Q shoots up to $+10{,}000$ while true episode return stays flat, your Bellman updates are diverging from overestimation!

\`\`\`widget
{"kind":"rllab","preset":"mdp"}
\`\`\`

**Predict → Test → Explain.** Watch how value estimates propagate backward from the goal state in the RL lab: Q-learning performs the exact same backup **stochastically** from sampled trajectories—which is why sparse rewards (zero everywhere until step 500) make $\\epsilon$-greedy painfully slow!

> **Common traps.** Forgetting the \`(1 - done)\` mask on terminal states! Writing \`target = r + gamma * next_q\` instead of \`r + gamma * (1 - done) * next_q\` adds phantom future value after the episode already ended, silently corrupting every Q-value!`,
      },
      {
        title: "Huber (Smooth L1) loss and reward clipping",
        body: `Large outlier TD errors produce massive quadratic gradients under MSE loss, destabilizing Q-networks. Use **Huber / Smooth L1 loss** (linear for $|\\delta| > 1$) and gradient clipping ($\\|g\\|_2 \\le 10$) to keep updates rock-solid.`,
      },
      {
        title: "Where DQN stops working: continuous action spaces",
        body: `Q-learning requires computing $\\max_a Q(s, a)$ at every step. That is trivial for 4 discrete Atari buttons, but impossible over a continuous 7-joint robot arm ($a \\in \\mathbb{R}^7$)! Continuous control requires Actor-Critic algorithms (**SAC, TD3, PPO**).`,
      },
    ],
    worked: [
      {
        title: "Tracing why standard DQN overestimates Q and how Double DQN fixes it",
        body: `**Setup.** True value of all 4 actions is 0.0, but noisy estimates are $Q_\\theta = [+0.4, -0.3, +0.2, -0.1]$ and $Q_{\\theta^-} = [-0.1, +0.2, +0.1, -0.2]$.
- **Standard DQN:** $\\max_a Q_{\\theta^-} = \\mathbf{+0.20}$ (always picks the largest positive noise!).
- **Double DQN:** Online net picks $a^* = \\arg\\max Q_\\theta = 0$, then evaluates $Q_{\\theta^-}(a^*=0) = \\mathbf{-0.10}$. Across many steps, independent noise averages to **0.00** (unbiased!).`,
      },
      {
        title: 'Why standard Q-Learning overestimates Q-values (Jensen\'s Inequality) and how Double DQN fixes it',
        body: `**Overestimation proof.** Suppose true $Q^*(s', a) = 0$ for 10 actions, but noisy estimates have $\\epsilon_a \\sim \\text{Uniform}[-1, +1]$.
- Standard DQN takes $\\max_a \\hat{Q}(s', a) \\approx +0.82 > 0$! Because $\\mathbb{E}[\\max_a X_a] \\ge \\max_a \\mathbb{E}[X_a]$, bootstrapping feeds positive bias back into itself until $Q$ diverges!
- **Double DQN decoupling:** Select the greedy action with the **online** network $a^* = \\arg\\max_a Q_\\theta(s', a)$, but evaluate its value using the **target** network $Q_{\\theta^-}(s', a^*)$ — breaking the selection/evaluation correlation and slashing overestimation!`,
      },
    ],
    exam: [
      {
        question: "What two specific instabilities do Experience Replay and Target Networks solve in DQN?",
        answer: "Experience Replay breaks temporal correlation between consecutive frames (restoring near-i.i.d. SGD mini-batches and improving sample efficiency). Target Networks hold the bootstrapped TD target steady to prevent oscillating feedback loops.",
      },
      {
        question: "Why does forgetting the (1 - done) mask in the TD target break Q-learning?",
        answer: "At a terminal state, there is no future return; omitting (1 - done) bootstraps non-zero values past the end of the episode, biasing Q-values upward and preventing convergence.",
      },
      {
        question: 'What are the two specific instabilities in training neural Q-networks that Experience Replay and a separate Target Network solve?',
        answer: '**Experience Replay** breaks strong temporal correlations between consecutive frames $(s_t, s_{t+1}, s_{t+2})$ so mini-batches look approximately i.i.d. (stabilizing SGD). A **frozen Target Network** $Q_{\\theta^-}$ stops the Bellman target $r + \\gamma \\max Q_{\\theta^-}$ from shifting on every single gradient step — preventing the \'chasing a moving target\' divergence loop.',
      },
    ],
    cheat: [
      "TD Target = `r + gamma * (1 - done) * Q_target(s', argmax_a Q_online(s', a))` (Double DQN).",
      "Always include Experience Replay + Target Network + Smooth L1 (Huber) loss to tame the Deadly Triad.",
      "Monitor predicted mean Q alongside true episode return—diverging Q means overestimation blowup.",
      "DQN is for discrete actions; switch to SAC/TD3/PPO for continuous control.",

      'Trap to avoid — Forgetting the `(1 - done)` mask on terminal states!',

      'Experience Replay breaks temporal correlation between consecutive frames (restoring near-i.i.d.',
    ],
    recap: `Q-learning frees RL from needing an environment model, and DQN scales it to deep networks by neutralizing the Deadly Triad via Experience Replay, frozen Target Networks, Double-Q decoupling, and terminal masking.`,
    code: {
      title: "Exact Double DQN Huber TD-loss step in PyTorch",
      language: "python",
      code: `import torch, torch.nn.functional as F

def double_dqn_loss(q_net, target_net, s, a, r, s_next, done, gamma: float = 0.99):
    q_pred = q_net(s).gather(1, a.unsqueeze(1)).squeeze(1)
    with torch.no_grad():
        best_a = q_net(s_next).argmax(dim=1, keepdim=True)
        next_q = target_net(s_next).gather(1, best_a).squeeze(1)
        td_target = r + gamma * (1.0 - done) * next_q
    return F.smooth_l1_loss(q_pred, td_target)

net = torch.nn.Linear(4, 2)
print("TD loss:", round(double_dqn_loss(net, net, torch.randn(8, 4), torch.randint(0, 2, (8,)),
                                        torch.ones(8), torch.randn(8, 4), torch.zeros(8)).item(), 4))`,
      explanation: "Implements Double DQN action selection with online weights, evaluation with target weights, terminal masking, and Huber loss.",
    },
    diagram: {
      title: "Q Learning And DQN — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Env["Env Step (s,a,r,s',done)"] --> Buf["Replay Buffer (i.i.d. Batch)"]
  Buf --> Online["Online Q_theta (Select a*)"]
  Buf --> Target["Target Q_theta- (Eval a*)"]
  Online --> Loss["Huber TD Loss"]
  Target --> Loss
  Online -.->|Soft Polyak Update| Target`,
    },
  },

  "ai-ml-reinforcement-learning-policy-gradients": {
    intro: `Instead of estimating Q-values and taking an indirect $\\arg\\max$, **Policy Gradient** methods optimize the policy $\\pi_\\theta(a \\mid s)$ **directly** by nudging the probability of actions that turned out better than expected upward—and pushing worse-than-expected actions downward! This works naturally for **continuous actions** (robot joints), **stochastic policies** (Rock-Paper-Scissors), and **gigantic discrete vocabularies** (128,000 LLM tokens!).

| Algorithm | Variance | Stability | Where it shines |
|---|---|---|---|
| REINFORCE | Very high | Fragile | Teaching core policy-gradient intuition |
| A2C / Advantage Actor-Critic | Moderate | Good | Online control with learned baseline $V_\\phi(s)$ |
| **PPO** (Proximal Policy Opt.) | Low (GAE) | **Rock-solid** | Robotics, games, RLHF—the universal RL workhorse |
| **GRPO** | Low (group mean) | Rock-solid | LLM math/code RLVR without a memory-heavy critic |`,
    prereq: `Log-derivatives, expectations, and advantage intuition.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Log-derivative trick | Know $\\nabla_\\theta \\pi_\\theta = \\pi_\\theta \\nabla_\\theta \\log \\pi_\\theta$ | Lets us estimate policy gradients purely from sampled rollouts! |
| Advantage $A(s, a)$ | Read $Q(s, a) - V(s)$ | Positive = better than average in state $s$; Negative = worse |`,
    foundations: `### The Policy Gradient Theorem & Why Baselines Slash Variance

The **Policy Gradient Theorem** states:
$$\\nabla_\\theta J(\\theta) = \\mathbb{E}_{\\tau \\sim \\pi_\\theta} \\Big[ \\sum_t \\nabla_\\theta \\log \\pi_\\theta(a_t \\mid s_t) \\, A_t \\Big]$$
Why use Advantage $A_t = G_t - V_\\phi(s_t)$ instead of raw return $G_t$? Suppose every episode gets a positive reward between $+90$ and $+110$. Without a baseline, **every** action gets pushed up—creating huge gradient variance! Subtracting baseline $V_\\phi(s_t) \\approx 100$ keeps the gradient **mathematically unbiased** while cleanly reinforcing $+10$ actions and suppressing $-10$ actions!

### PPO's Clipped Surrogate Objective

In policy gradients, a single oversized step can wreck the policy so badly it only collects garbage data afterward (policy collapse!). **PPO** prevents catastrophic steps by clipping the importance ratio $r_t(\\theta) = \\frac{\\pi_\\theta(a_t|s_t)}{\\pi_{\\text{old}}(a_t|s_t)}$ to $[1 - \\epsilon, 1 + \\epsilon]$ (typically $\\epsilon = 0.2$):
$$L^{\\text{CLIP}}(\\theta) = \\mathbb{E}_t \\Big[ \\min\\big(r_t(\\theta) A_t, \\; \\text{clip}(r_t(\\theta), 1 - \\epsilon, 1 + \\epsilon) A_t\\big) \\Big]$$`,
    concepts: [
      {
        title: "PPO clipping, GAE, and entropy collapse",
        body: `PPO pairs the clipped objective with **GAE (Generalized Advantage Estimation)** to smoothly trade bias vs variance via $\\lambda \\in [0, 1]$, plus a small **entropy bonus** $+ c_2 H(\\pi_\\theta)$ so the policy doesn't become prematurely deterministic before discovering better strategies.

\`\`\`widget
{"kind":"rllab","preset":"ppo"}
\`\`\`

**Predict → Test → Explain.** Slide the clipping range $\\epsilon$ and advantage sign in the PPO lab: notice how when $A_t > 0$, increasing $r_t$ past $1 + \\epsilon$ hits a flat ceiling (zero extra gradient!), safely capping each policy update!

> **Common traps.** Forgetting to **normalize advantages** per mini-batch (\`(A - A.mean()) / (A.std() + 1e-8)\`)! Unnormalized advantages make learning rate wildly sensitive to reward scale—one environment has rewards in $[0, 1]$, another in $[0, 1000]$.`,
      },
      {
        title: "On-policy sample efficiency vs off-policy SAC",
        body: `Because PPO relies on fresh rollouts from $\\pi_{\\text{old}}$, it discards data after 3–5 epochs—making it less sample-efficient than off-policy **SAC (Soft Actor-Critic)** for expensive real-world robots, yet vastly faster and easier to scale in parallel GPU simulators (Isaac Gym / LLM rollouts).`,
      },
      {
        title: "Diagnostic telemetry for Policy Gradients",
        body: `Always log four PPO vitals: (1) **approx KL** between $\\pi_{\\text{old}}$ and $\\pi_\\theta$ (should stay $\\sim 0.01\\text{--}0.03$), (2) **clip fraction** (healthy: 5–20%), (3) **policy entropy** (should decline gradually, never crash to 0 on step 10), and (4) **critic explained variance** (should climb toward 1.0).`,
      },
    ],
    worked: [
      {
        title: "Tracing PPO clipping on a positive vs negative advantage action",
        body: `**Setup.** $\\epsilon = 0.2$ (clip window $[0.8, 1.2]$).
- **Case 1 (Good action, $A_t = +2.0$):** Policy already raised probability to $r_t = 1.35$. Unclipped = 2.70, clipped = **1.2 × 2.0 = 2.40**. $\\min(2.70, 2.40) = 2.40$ $\\implies$ **gradient = 0**, stops over-pushing!
- **Case 2 (Bad action, $A_t = -2.0$):** Policy lowered probability to $r_t = 0.65$. Unclipped = $-1.30$, clipped = **0.8 × (−2.0) = −1.60**. $\\min(-1.30, -1.60) = -1.60$ $\\implies$ **gradient = 0**, stops over-penalizing!`,
      },
      {
        title: 'Hand-computing Generalized Advantage Estimation (GAE) for a 2-step trajectory',
        body: `**Setup.** $\\gamma = 0.99$, $\\lambda = 0.95$. TD residuals $\\delta_t = r_t + \\gamma V(s_{t+1}) - V(s_t)$ are $\\delta_0 = +1.0$ and $\\delta_1 = +2.0$ (terminal after $t=1$).
- At $t = 1$: $\\hat{A}_1^{\\text{GAE}} = \\delta_1 = \\mathbf{2.00}$.
- At $t = 0$: $\\hat{A}_0^{\\text{GAE}} = \\delta_0 + (\\gamma \\lambda) \\hat{A}_1^{\\text{GAE}} = 1.0 + (0.99 \\times 0.95)(2.00) = 1.0 + 1.881 = \\mathbf{2.881}$.
**Bias–variance knob:** $\\lambda = 0$ recovers low-variance 1-step TD ($\\delta_t$); $\\lambda = 1$ recovers unbiased high-variance Monte Carlo return; $\\lambda = 0.95$ hits the sweet spot!`,
      },
    ],
    exam: [
      {
        question: "Why does subtracting a state-dependent baseline V(s) from the return G_t reduce variance without introducing bias?",
        answer: "Because $\\mathbb{E}_{a \\sim \\pi}[\\nabla_\\theta \\log \\pi_\\theta(a|s) \\cdot b(s)] = b(s) \\nabla_\\theta \\sum_a \\pi_\\theta(a|s) = b(s) \\nabla_\\theta (1) = 0$. The expected gradient is unchanged while centering rewards dramatically shrinks variance.",
      },
      {
        question: "What does it mean if PPO's policy entropy drops to near zero very early in training?",
        answer: "Entropy collapse: the policy became overly deterministic too early and stopped exploring, likely trapping itself in a suboptimal local strategy. Increase the entropy bonus or lower the learning rate.",
      },
      {
        question: 'Why does GRPO (Group Relative Policy Optimization, used in DeepSeek-R1) eliminate the separate learned Value/Critic network required by PPO?',
        answer: 'In LLM reasoning, a Value network must be as large as the policy LLM (doubling GPU VRAM!). GRPO instead samples a group of $G$ completions $\\{o_1, \\dots, o_G\\}$ for the same prompt $q$, scores them with a verifier, and computes each completion\'s advantage directly as its **group z-score** $A_i = (r_i - \\text{mean}(r)) / \\text{std}(r)$ — saving ~50% training memory!',
      },
    ],
    cheat: [
      "Policy Gradient: nudge $\\log \\pi_\\theta(a|s)$ proportional to Advantage $A_t = Q - V$.",
      "PPO clips $r_t(\\theta) \\in [1-\\epsilon, 1+\\epsilon]$ to prevent destructive policy updates.",
      "Always normalize advantages per batch and monitor approx KL, clip fraction, and entropy.",
      "Use PPO/GRPO for fast parallel sims & LLMs; use SAC for sample-scarce continuous robotics.",

      'Trap to avoid — Forgetting to **normalize advantages** per mini-batch (`(A - A.mean()) / (A.std() + 1e-8)`)!',

      'Subtracting any state-only baseline $b(s)$ from the return leaves the policy gradient strictly unbiased because $\\mathbb{E}[\\nabla_\\theta \\log \\pi_\\theta(a|s) \\cdot b(s)] = 0$.',
    ],
    recap: `Policy gradients directly optimize action distributions across discrete and continuous worlds—pair variance-reducing baselines (GAE) with PPO's clipped trust region and track KL/entropy vitals to guarantee steady improvement.`,
    code: {
      title: "Exact PPO clipped surrogate loss in 10 lines of PyTorch",
      language: "python",
      code: `import torch

def ppo_policy_loss(logp_new: torch.Tensor, logp_old: torch.Tensor,
                    adv: torch.Tensor, eps: float = 0.2) -> torch.Tensor:
    adv = (adv - adv.mean()) / (adv.std() + 1e-8)
    ratio = torch.exp(logp_new - logp_old)
    surr1 = ratio * adv
    surr2 = torch.clamp(ratio, 1.0 - eps, 1.0 + eps) * adv
    return -torch.min(surr1, surr2).mean()

loss = ppo_policy_loss(torch.tensor([-1.1, -0.5]), torch.tensor([-1.2, -0.4]), torch.tensor([2.0, -1.5]))
print("PPO loss:", round(loss.item(), 4))`,
      explanation: "Normalizes advantages and computes the exact conservative min-clipped PPO surrogate loss.",
    },
    diagram: {
      title: "Reinforcement Learning Policy Gradients — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Roll["Collect Rollouts (pi_old)"] --> GAE["Compute GAE Advantages (Normalized)"]
  GAE --> Clip["PPO Clipped Ratio [1-e, 1+e]"]
  Clip --> Update["Update Policy + Value Net + Entropy"]
  Update -->|Check KL & Clip%| Roll`,
    },
  },

  "ai-ml-reinforcement-learning-rlhf-and-preference-learning": {
    intro: `In Atari or Chess, the reward function is handed to you by the game engine. In open-ended AI ("Write a clear, honest, safe explanation"), nobody can write a Python \`if/else\` reward function! **RLHF & Preference Learning** infer the reward landscape from **human (or AI) pairwise comparisons** ($y_w \\succ y_l$), powering the alignment of every frontier assistant.

| Preference algorithm | Online rollouts? | Reward Model? | Best strength |
|---|---|---|---|
| Classic PPO-RLHF | Yes | Separate RM + Critic | Handles complex online exploration |
| **DPO** | No (offline pairs) | Implicit in policy | Dead-simple, fast, 1-stage supervised-like loss |
| **KTO** | No (thumbs up/down!) | Implicit | Works on unpaired binary feedback logs! |
| **GRPO / RLOO** | Yes | Verifier or RM (no Critic) | 50% less VRAM than PPO; dominates reasoning |`,
    prereq: `Policy gradients (PPO), Bradley-Terry rankings, and KL divergence.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Preference probability | Know $P(y_w \\succ y_l \\mid x) = \\sigma(r(x,y_w) - r(x,y_l))$ | Rankings are far more consistent for humans than 1–10 scores |
| Overoptimization (Goodhart) | Know proxy RM score keeps rising while **true** quality peaks then crashes | Always anchor with KL penalty + early stopping |`,
    foundations: `### Why Pairwise Comparisons Beat Absolute Ratings

Ask 5 humans to rate an essay from 1 to 10 and you get \`[5, 8, 6, 9, 7]\` (terrible calibration). Ask "Is Essay A better than Essay B?" and humans agree **>80% of the time**! The **Bradley-Terry model** converts those pairwise comparisons into a continuous reward function $r_\\phi(x, y)$.

### Reward Model Overoptimization & Length Bias

Reward models are imperfect proxies trained on finite human labels. Two classic failure modes:
1. **Length bias**: Humans unconsciously prefer longer, bullet-heavy answers, so the RM rewards fluff unless you explicitly balance or length-control preference pairs!
2. **Goodhart curve**: As KL divergence from $\\pi_{\\text{ref}}$ increases, proxy RM reward climbs linearly while **true** human quality rises, peaks, and then **collapses** into weird adversarial phrasing.`,
    concepts: [
      {
        title: "Comparing PPO, DPO, and KTO under real data constraints",
        body: `Don't force pairwise DPO if your production app only collects single-response **thumbs up / thumbs down** clicks! **KTO (Kahneman-Tversky Optimization)** optimizes directly from unpaired binary feedback—matching DPO quality without paying annotators to rank pairs.

\`\`\`widget
{"kind":"rllab","preset":"ppo"}
\`\`\`

**Predict → Test → Explain.** Watch how bounding policy drift in the RL lab prevents reward-hacking collapse—in RLHF, monitoring KL divergence $D_{\\text{KL}}(\\pi_\\theta \\| \\pi_{\\text{ref}})$ is your #1 safeguard against Goodhart's Law!

> **Common traps.** Evaluating your aligned model using the **same** Reward Model you trained against! That only measures how hard you overfit the proxy. Always evaluate on an independent held-out judge or blind human A/B test.`,
      },
      {
        title: "Constitutional AI & RLAIF (AI Feedback at scale)",
        body: `Human labeling costs \$2–\$10 per high-quality pair. **RLAIF / Constitutional AI** uses a strong model guided by an explicit written **Constitution** (principles for honesty, harmlessness, conciseness) to critique responses and generate hundreds of thousands of consistent preference pairs at 1/50th the cost.`,
      },
      {
        title: "Iterative (Online) DPO: closing the distribution gap",
        body: `Pure offline DPO trains on static pairs generated by an old model—as $\\pi_\\theta$ improves, those pairs become stale. **Iterative DPO** generates fresh candidates from the current checkpoint every round, scores them with a verifier/RM, and trains on the fresh on-policy pairs.`,
      },
    ],
    worked: [
      {
        title: "Spotting length-hacking in an RLHF checkpoint",
        body: `**Comparison of Checkpoint Step 200 vs Step 1000:**
- Proxy Reward Model score: \`+1.1\` $\\to$ \`+2.4\` (looks awesome!).
- Average response length: \`140 words\` $\\to$ \`490 words\` (3.5x longer!).
- Blind human A/B win-rate (length-controlled): **54% $\\to$ 46%** (worse!).

**Fix:** Apply length-normalized preference margins (SimPO / length penalty) and stop at KL $\\approx 4\\text{--}6$ nats.`,
      },
      {
        title: 'Diagnosing length hacking in preference datasets and fixing with length-normalized rewards',
        body: `**Symptom.** After DPO/RLHF training, average response length doubles from 180 tokens to 410 tokens and users complain responses are bloated and repetitive.

**Root cause.** Human raters and LLM judges systematically prefer longer, bulleted answers — creating a spurious correlation between length and preference win-rate!

**Fix.** Audit chosen vs. rejected token length distributions before training, filter/rebalance length-skewed pairs, and apply **SimPO / length-normalized log-likelihood** $\\frac{1}{|y|}\\log \\pi_\\theta(y|x)$ so the model earns higher reward only from better content, not extra filler words.`,
      },
    ],
    exam: [
      {
        question: "Why do preference datasets collect pairwise A-vs-B rankings instead of 1-to-10 scalar ratings?",
        answer: "Human raters have wildly different internal calibration scales for absolute numbers, whereas relative pairwise comparisons achieve much higher inter-annotator agreement.",
      },
      {
        question: "When should you choose KTO over DPO for aligning an LLM?",
        answer: "When you have abundant unpaired binary feedback (like production thumbs-up/thumbs-down or accept/reject logs) rather than expensive side-by-side (chosen, rejected) pairs for the same prompt.",
      },
      {
        question: 'Why does offline DPO sometimes suffer from \'likelihood displacement\' where BOTH chosen and rejected response probabilities decrease during training?',
        answer: 'DPO optimizes only the margin $\\log \\pi(y_w|x) - \\log \\pi(y_l|x)$. The optimizer can widen this margin by pushing $\\log \\pi(y_l|x)$ down steeply while letting $\\log \\pi(y_w|x)$ drift slightly down too, shifting probability mass onto out-of-distribution tokens. Adding a small SFT NLL regularizer on $y_w$ (RPO / DPO+SFT) or using online on-policy sampling fixes this.',
      },
    ],
    cheat: [
      "Pairwise comparisons beat 1–10 ratings; watch closely for length bias and sycophancy.",
      "Goodhart's Law: proxy RM score keeps climbing after true human quality peaks—monitor KL divergence!",
      "Use DPO for clean pairs, KTO for unpaired thumbs-up/down, and GRPO for verifiable rewards.",
      "Never evaluate an RLHF policy using the same reward model it optimized.",

      'Trap to avoid — Evaluating your aligned model using the **same** Reward Model you trained against!',

      'Human raters have wildly different internal calibration scales for absolute numbers, whereas relative pairwise comparisons achieve much higher inter-annotator.',
    ],
    recap: `Preference learning turns human judgment into scalable alignment—guard against length bias and Goodhart overoptimization with strict KL budgets, length-controlled blind evals, and on-policy iterative updates.`,
    code: {
      title: "Bradley-Terry pairwise reward model loss in PyTorch",
      language: "python",
      code: `import torch, torch.nn.functional as F

def bradley_terry_loss(r_chosen: torch.Tensor, r_rejected: torch.Tensor, margin: float = 0.0) -> torch.Tensor:
    return -F.logsigmoid(r_chosen - r_rejected - margin).mean()

# Chosen scores higher than rejected -> low loss; reversed -> high loss
print("Good ranking loss:", round(bradley_terry_loss(torch.tensor([2.1]), torch.tensor([0.4])).item(), 4))
print("Bad ranking loss: ", round(bradley_terry_loss(torch.tensor([0.4]), torch.tensor([2.1])).item(), 4))`,
      explanation: "Trains a reward model to assign higher scalar scores to human-preferred completions.",
    },
    diagram: {
      title: "RLHF And Preference Learning — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Pairs["(x, y_w > y_l) Prefs"] --> Choice{"Algorithm?"}
  Choice -->|Offline Pairs| DPO["DPO (Implicit RM)"]
  Choice -->|Thumbs Up/Down| KTO["KTO (Unpaired)"]
  Choice -->|Online + Verifier| GRPO["GRPO + KL Anchor"]
  DPO --> Blind["Blind Length-Controlled Eval"]`,
    },
  },

  "ai-ml-reinforcement-learning-multi-armed-bandits-and-exploration": {
    intro: `Suppose you have 4 landing-page headlines or 5 recommendation models. A traditional A/B test wastes 50% of traffic on the loser for 3 straight weeks! **Multi-Armed Bandits** solve the pure **exploration-exploitation trade-off** in real time—continuously shifting traffic toward winners while mathematically guaranteeing you never miss a hidden champion.

| Algorithm | How it explores | Regret bound | Production fit |
|---|---|---|---|
| $\\epsilon$-Greedy | Random arm with prob $\\epsilon$ | Linear $O(T)$ if fixed $\\epsilon$ | Simple baseline |
| **UCB1** (Upper Confidence Bound) | Optimism in the face of uncertainty | Optimal $O(\\log T)$ | Deterministic, clean theory |
| **Thompson Sampling** | Sample from posterior $\\text{Beta}(\\alpha, \\beta)$ | Optimal $O(\\log T)$ | **#1 production choice** (handles delayed rewards!) |
| **Contextual Bandits** (LinUCB) | Personalizes arm per user context $x$ | $O(d\\sqrt{T})$ | Ads, news feeds, dynamic LLM routing! |`,
    prereq: `Beta distributions, confidence bounds, and basic Bayesian updating.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Cumulative Regret | Compute $\\sum_{t=1}^T (\\mu^* - \\mu_{a_t})$ | Total reward lost compared to an oracle who knew the best arm |
| Beta-Bernoulli conjugate | Update $\\text{Beta}(\\alpha, \\beta)$ by $+1$ to $\\alpha$ (win) or $\\beta$ (loss) | Exact Bayesian posterior in 1 line of addition! |`,
    foundations: `### UCB1 vs Thompson Sampling

- **UCB1** picks the arm maximizing: $\\hat{\\mu}_a + \\sqrt{\\frac{2 \\ln t}{N_a}}$. Arms tried rarely have a huge uncertainty bonus, guaranteeing exploration until proven inferior.
- **Thompson Sampling** maintains a posterior belief $\\text{Beta}(\\alpha_a, \\beta_a)$ for each arm's click/win rate. On every user visit, draw one random sample $\\theta_a \\sim \\text{Beta}(\\alpha_a, \\beta_a)$ per arm and pick $\\arg\\max_a \\theta_a$.
  - **Why production teams love Thompson Sampling**: When rewards arrive in batches (e.g., hourly logs), deterministic UCB1 sends *100% of traffic* to one arm for the whole hour! Randomized Thompson Sampling naturally diversifies traffic even under delayed batch updates!`,
    concepts: [
      {
        title: "Exploring regret curves: Epsilon-Greedy vs UCB vs Thompson Sampling",
        body: `A fixed $\\epsilon = 0.10$ keeps throwing away 10% of revenue forever (linear regret!). UCB and Thompson Sampling shrink exploration automatically as confidence tightens—achieving logarithmic $O(\\log T)$ regret.

\`\`\`widget
{"kind":"rllab","preset":"bandit"}
\`\`\`

**Predict → Test → Explain.** Switch to the **Bandits** tab in the RL lab and compare Epsilon-Greedy vs UCB vs Thompson Sampling over 500 pulls: watch Thompson Sampling lock onto the best arm quickly while keeping cumulative regret flat!

> **Common traps.** Running a bandit on **non-stationary rewards** (e.g., breaking news or seasonal promos) without discounting old counts! If Arm A was great in January (100,000 wins), a standard bandit takes weeks to notice Arm A died in February. Multiply counts by a decay factor (e.g., 0.99 daily) or use a sliding window!`,
      },
      {
        title: "Contextual Bandits: personalizing the arm to each user",
        body: `Standard bandits assume one global best arm. **Contextual Bandits (LinUCB / Neural Thompson Sampling)** observe context vector $x_t$ (user device, region, query complexity) and predict $\\mathbb{E}[r \\mid x_t, a]$—powering personalized homepages and adaptive LLM routing!`,
      },
      {
        title: "Logging propensity scores for unbiased offline evaluation",
        body: `Whenever a randomized bandit chooses arm $a_t$ with probability $p_t = P(a_t \\mid x_t)$, **log $p_t$**! Logging propensities enables **Inverse Propensity Scoring (IPS)** so you can safely evaluate brand-new policies offline on historical logs before touching live users.`,
      },
    ],
    worked: [
      {
        title: "Updating Thompson Sampling posteriors after 100 clicks",
        body: `**Prior:** $\\text{Beta}(1, 1)$ (uniform) for Arm A and Arm B.
- **Arm A:** 18 clicks / 60 views $\\implies \\text{Beta}(19, 43)$ (mean 30.6%, tight).
- **Arm B:** 1 click / 4 views $\\implies \\text{Beta}(2, 4)$ (mean 33.3%, very wide!).
Because Arm B's posterior is wide, Thompson Sampling naturally samples high values for B often enough to test it quickly—and if B's true rate is only 10%, its posterior tightens rapidly and traffic shifts cleanly to A!`,
      },
      {
        title: 'Hand-computing UCB1 scores to decide which ad headline to show next',
        body: `**Formula:** $\\text{UCB1}(a) = \\hat{\\mu}_a + \\sqrt{\\frac{2 \\ln t}{N_a}}$ at total pull $t = 100$ ($\\ln 100 = 4.605$).
- **Arm A (well-tested):** $\\hat{\\mu}_A = 0.12$, $N_A = 80 \\implies 0.12 + \\sqrt{\\frac{9.21}{80}} = 0.12 + 0.339 = \\mathbf{0.459}$.
- **Arm B (under-explored):** $\\hat{\\mu}_B = 0.08$, $N_B = 10 \\implies 0.08 + \\sqrt{\\frac{9.21}{10}} = 0.08 + 0.960 = \\mathbf{1.040}$ (**Selected!**).
Even though Arm B's current mean is lower, its wide uncertainty bonus compels exploration until we are confident whether it beats Arm A.`,
      },
    ],
    exam: [
      {
        question: "Why is Thompson Sampling usually preferred over UCB1 when reward logs arrive with a 1-hour batch delay?",
        answer: "UCB1 is deterministic: between batch updates it sends 100% of traffic to the single arm with the highest score. Thompson Sampling is randomized, so it naturally explores proportionally to each arm's probability of being optimal even during batch delays.",
      },
      {
        question: "Why must a production bandit log the action probability (propensity score p_t) for every decision?",
        answer: "Without logged propensities, historical data is biased toward arms the old policy liked; logged $p_t$ enables unbiased Inverse Propensity Scoring (IPS) and Doubly Robust offline evaluation of new policies.",
      },
      {
        question: 'Why does Thompson Sampling often outperform UCB1 in real-world web/recsys systems with delayed batch feedback?',
        answer: 'UCB1 is deterministic: if feedback is delayed by 1 hour across 10,000 concurrent users, UCB1 sends **all 10,000 users to the exact same arm** until counts update! Thompson Sampling draws random posterior samples per user, naturally diversifying traffic across promising arms even under delayed batch updates.',
      },
    ],
    cheat: [
      "Bandits beat static A/B tests by shifting traffic dynamically toward winners with $O(\\log T)$ regret.",
      "Prefer Thompson Sampling in production—handles delayed batch rewards gracefully.",
      "Use sliding windows / exponential decay when arm rewards drift over time (non-stationarity).",
      "Always log propensity scores $p_t$ to unlock unbiased offline policy evaluation.",

      'Trap to avoid — Running a bandit on **non-stationary rewards** (e.g., breaking news or seasonal promos) without discounting old counts!',

      'UCB1 is deterministic: between batch updates it sends 100% of traffic to the single arm with the highest score.',
    ],
    recap: `Multi-armed and contextual bandits turn traffic allocation into continuous online optimization—use Thompson Sampling with non-stationary decay and propensity logging to maximize live reward without flying blind.`,
    code: {
      title: "Thompson Sampling Bernoulli Bandit in 14 lines of Python",
      language: "python",
      code: `import random

true_rates = [0.08, 0.14, 0.11]
alpha, beta = [1.0] * 3, [1.0] * 3
pulls = [0] * 3

random.seed(42)
for _ in range(1000):
    samples = [random.betavariate(a, b) for a, b in zip(alpha, beta)]
    arm = max(range(3), key=lambda i: samples[i])
    reward = 1 if random.random() < true_rates[arm] else 0
    alpha[arm] += reward
    beta[arm] += 1 - reward
    pulls[arm] += 1

print("Arm pulls over 1000 rounds:", pulls, "| Est means:", [round(a/(a+b), 3) for a, b in zip(alpha, beta)])`,
      explanation: "Demonstrates exact Beta-Bernoulli Thompson Sampling rapidly concentrating pulls on the 14% winner.",
    },
    diagram: {
      title: "Armed Bandits And Exploration — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  User["User + Context x_t"] --> TS["Sample Posterior (Thompson / LinUCB)"]
  TS --> Arm["Pick Arm a_t + Log Propensity p_t"]
  Arm --> Obs["Observe Reward r_t"]
  Obs --> Post["Update Posterior (with Decay)"]`,
    },
  },

  "ai-ml-reinforcement-learning-imitation-learning-behavior-cloning-and-its-limits": {
    intro: `Exploration from scratch in the real world is dangerous—you cannot let a self-driving car crash 10,000 times just to learn that red lights mean stop! **Imitation Learning** bootstraps directly from expert demonstrations—and understanding **Behavior Cloning (BC)**, **Covariate Shift**, **DAgger**, and **Diffusion Policies** explains both modern robotics and why LLM SFT alone isn't enough!

| Method | Needs expert at runtime? | Handles multi-modal actions? | Key failure mode |
|---|---|---|---|
| Behavior Cloning (BC) | Offline demos only | Single Gaussian averages modes! | **$O(T^2)$ compounding error** (covariate shift) |
| **DAgger** | Interactive expert queries | Yes | Expensive to keep human expert in the loop |
| **Diffusion Policy / ACT** | Offline demos (action chunks) | **Yes!** (multi-modal) | Still bounded by demo coverage |`,
    prereq: `Supervised learning, MDPs, and distribution shift.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Compounding error | Know $\\epsilon$ error/step compounds to $O(\\epsilon T^2)$ over horizon $T$ | Tiny steering drift takes car onto the shoulder—never seen in expert data! |
| Multi-modal action trap | Averaging "go left around tree" and "go right" drives straight **into** the tree! | Never use simple MSE on multi-modal trajectories |`,
    foundations: `### Why Behavior Cloning Fails: Covariate Shift ($O(\\epsilon T^2)$)

In supervised learning, inputs are i.i.d. In sequential control, your policy's tiny mistake at step 1 pushes the agent into a slightly unfamiliar state $s_2$ that the expert **never visited**! Because the policy has zero training examples on how to recover from the edge of the road, its error grows larger at $s_3$, spiraling off the cliff in $O(\\epsilon T^2)$ total cost!

### Three Practical Cures for BC's Limits

1. **DAgger (Dataset Aggregation)**: Roll out your **current** policy, ask the expert "What would you have done in these messy states?", and aggregate those recovery labels into the dataset—collapsing error from $O(\\epsilon T^2) \\to O(\\epsilon T)$!
2. **Noise Injection / Recovery Demos**: Deliberately perturb the robot/car slightly off-center during data collection so the dataset explicitly teaches **how to recover**.
3. **Action Chunking + Diffusion Policies (ACT)**: Predict the next $k = 16$ actions together via a diffusion head—cutting effective horizon $T$ by 16x and cleanly modeling multi-modal paths (left OR right, never the fatal average!).`,
    concepts: [
      {
        title: "Covariate shift and why SFT on LLMs has the exact same problem",
        body: `Notice the deep connection! **LLM Supervised Fine-Tuning (SFT) IS Behavior Cloning**—training on golden expert tokens under teacher forcing. The moment the LLM makes one small slip during free autoregressive generation, it enters an out-of-distribution prefix and snowballs into hallucination! That is why both robotics and LLMs follow BC/SFT with **online RL (PPO/GRPO)** to teach self-recovery.

\`\`\`widget
{"kind":"rllab","preset":"mdp"}
\`\`\`

**Predict → Test → Explain.** Look at the MDP trajectory in the RL lab: if a policy is only trained on the single optimal path, stepping one cell off-path leaves it completely blind—whereas RL visits neighboring cells and learns recovery arrows everywhere!

> **Common traps.** Training a robot arm with L2/MSE Behavior Cloning when human demonstrators sometimes go **over** an obstacle and sometimes **around** it! MSE minimizes squared distance by predicting the **average**—slamming the arm straight into the obstacle! Use **Diffusion Policy** or discrete action bins instead.`,
      },
      {
        title: "Inverse Reinforcement Learning (IRL) & GAIL",
        body: `Instead of copying actions directly, **IRL** infers the underlying **reward function** the expert is optimizing—allowing the agent to generalize to new obstacles or physics where memorized action trajectories fail.`,
      },
      {
        title: "Action Chunking and temporal ensembling",
        body: `Predicting 1 action at 50 Hz creates 500 compounding steps in 10 seconds. Predicting a smooth **16-step action chunk** (and blending overlapping chunks) slashes compounding drift and eliminates jerky robot jitter.`,
      },
    ],
    worked: [
      {
        title: "Fixing a lane-keeping BC model that drifts off the road in 4 seconds",
        body: `**Dataset:** 10 hours of perfect centered human driving.
- Validation MSE on expert frames: tiny (\`0.008\`)—looks great!
- Live closed-loop driving: drifts onto the curb in 4 seconds because it never saw a single recovery frame.

**Fix (NVIDIA DAVE-2 trick):** Mount two side-shifted cameras (left & right bumper) and label them with slight corrective steering angles toward center. Instantly triples recovery states with zero risky driving—closed-loop survival jumps from 4 sec to >30 minutes!`,
      },
      {
        title: 'Quantifying quadratic compounding error ($O(\\epsilon T^2)$) in autonomous lane keeping',
        body: `**Setup.** A behavior-cloned steering policy has per-step mistake probability $\\epsilon = 0.01$ over a $T = 100$-step episode.
- Under i.i.d. supervised learning, expected errors would scale linearly as $\\epsilon T = 1.0$.
- In sequential control, a single mistake at step $t$ pushes the car onto the road shoulder (a state **never seen** in clean expert demos!), where the policy makes mistakes on every remaining step ($T - t$ steps!).
- Summing across $t = 1 \\dots T$ yields total expected error $\\le \\epsilon T^2 = 0.01 \\times 10{,}000 = \\mathbf{100}$!
**Fix (DAgger):** Roll out the learner policy, ask the expert to label the recovery actions from those off-distribution states, and aggregate into the dataset — reducing error back to $O(\\epsilon T)$.`,
      },
    ],
    exam: [
      {
        question: "Why does offline validation loss on expert trajectories often fail to predict real closed-loop Behavior Cloning performance?",
        answer: "Offline validation evaluates the policy only on states visited by the expert (teacher forcing). In closed-loop execution, tiny errors cause covariate shift into unseen off-trajectory states where errors compound as $O(T^2)$.",
      },
      {
        question: "Why can MSE Behavior Cloning crash a robot when human demonstrations are multi-modal?",
        answer: "MSE predicts the conditional mean of expert actions. If 50% of demos go left around a pillar and 50% go right, the mean action drives straight into the center of the pillar.",
      },
      {
        question: 'Why does a standard MSE Behavior Cloning policy fail catastrophically when expert demonstrations are multimodal (e.g., 50% swerve left around an obstacle, 50% swerve right)?',
        answer: 'Minimizing MSE predicts the **conditional mean** $\\mathbb{E}[a \\mid s]$. Averaging \'steer left ($-1$)\' and \'steer right ($+1$)\' outputs `0` — driving straight into the obstacle! Multimodal control requires expressive generative policies like **Diffusion Policy** or Action Chunking Transformers (ACT) that sample a single coherent mode.',
      },
    ],
    cheat: [
      "Behavior Cloning = supervised learning on expert demos; suffers $O(\\epsilon T^2)$ compounding covariate shift.",
      "Always evaluate imitation policies in **closed-loop rollouts**, never offline teacher-forced MSE alone.",
      "Beat compounding error via DAgger, recovery perturbations, Action Chunking, or follow-up online RL.",
      "Use Diffusion Policies (not MSE) whenever expert trajectories have multiple valid modes.",

      'Trap to avoid — Training a robot arm with L2/MSE Behavior Cloning when human demonstrators sometimes go **over** an obstacle and sometimes **around** it!',

      'Offline validation evaluates the policy only on states visited by the expert (teacher forcing).',
    ],
    recap: `Imitation learning gets agents 80% of the way safely without blind exploration—conquer its $O(T^2)$ covariate shift and multi-modal averaging traps with recovery demos, action-chunked Diffusion Policies, and closed-loop online RL.`,
    code: {
      title: "Visualizing why MSE averages multi-modal actions straight into an obstacle",
      language: "python",
      code: `import numpy as np

# Expert demos around an obstacle at x=0: half steer -1.0 (left), half steer +1.0 (right)
demos = np.array([-1.0, -0.95, -1.05, 1.0, 0.95, 1.05])
mse_pred = demos.mean()
print(f"MSE optimal prediction: {mse_pred:.3f} -> CRASHES straight into obstacle at 0.0!")`,
      explanation: "Shows mathematically why mean-squared regression fails catastrophically on bimodal expert demonstrations.",
    },
    diagram: {
      title: "Cloning And Its Limits — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Demos["Expert Demos (+ Recovery States)"] --> BC["Diffusion Policy / Action Chunking"]
  BC --> Closed["Closed-Loop Rollout Eval"]
  Closed -->|Drift Found| Fix["DAgger / Online RL (PPO)"]
  Fix --> BC`,
    },
  },

  "ai-ml-reinforcement-learning-offline-reinforcement-learning-learning-from-logged-data": {
    intro: `In healthcare, industrial HVAC control, or live financial trading, you **cannot let an RL agent run random online experiments**—yet you already have millions of logged historical decisions! **Offline (Batch) RL** learns a policy better than the historical logger strictly from static logs—by solving the single deadliest trap in offline Q-learning: **extrapolation error on out-of-distribution (OOD) actions**.

| Paradigm | Environment interaction? | Can beat the data logger? | Main hazard |
|---|---|---|---|
| Online RL (PPO / SAC) | Live interaction | Yes | Unsafe / slow in real physical/clinical systems |
| Behavior Cloning | None (offline) | No (capped by demos) | Covariate shift |
| **Offline RL (CQL / IQL)** | None (offline logs) | **Yes** (trajectory stitching!) | Extrapolation error on unseen actions |`,
    prereq: `Q-learning, Bellman backups, and Behavior Cloning.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Trajectory stitching | Combine best half of Traj A + best half of Traj B | How offline RL beats **every** individual logged trajectory! |
| Extrapolation error | Know $\\max_{a'} Q_\\theta(s', a')$ exploits wildly overestimated OOD actions | Never query $Q_\\theta$ on actions absent from the dataset! |`,
    foundations: `### Why Standard DQN / SAC Explodes on Offline Logs

Suppose your historical dataset never tried action \`a = "set boiler to 900°C"\`. Because the neural net $Q_\\theta(s, a)$ has zero data there, random weights might assign it $Q = +500$! Standard Q-learning's $\\max_{a'}$ operator immediately latches onto that hallucinated OOD action—and in offline RL, the agent can never try it to discover it actually explodes! The hallucinated $+500$ backs up across the entire dataset until Q-values diverge to infinity.

### How CQL and IQL Tame OOD Actions

- **CQL (Conservative Q-Learning)**: Adds a regularizer pushing Q-values **down** on unseen OOD actions while pushing them **up** on real dataset actions—guaranteeing a safe lower bound on true policy value.
- **IQL (Implicit Q-Learning)**: Even cleaner—**never queries $Q_\\theta$ on an OOD action at all!** Uses expectile regression ($\\tau \\approx 0.7\\text{--}0.8$) over **in-dataset** actions only to estimate the upper envelope of logged behavior, then extracts the policy via advantage-weighted regression!`,
    concepts: [
      {
        title: "Pessimism under uncertainty & trajectory stitching",
        body: `Online RL uses **optimism** under uncertainty (UCB: try the unknown!). Offline RL flips the rule 180 degrees to **pessimism under uncertainty**: assume any action not supported by the logged dataset is risky, and only stitch together well-supported high-value sub-trajectories.

\`\`\`widget
{"kind":"rllab","preset":"ppo"}
\`\`\`

**Predict → Test → Explain.** Think of offline RL's conservatism penalty just like PPO's trust-region clip in the RL lab: keeping the learned policy close to the data-generating behavior policy $\\pi_\\beta$ prevents exploiting model hallucination gaps!

> **Common traps.** Deploying an offline RL policy directly to production because its **internal Q-value** looked high! Always validate offline policies using **Off-Policy Evaluation (OPE)**—such as **Fitted Q Evaluation (FQE)** or **Doubly Robust (DR)** estimators—and run shadow/canary tests before live control.`,
      },
      {
        title: "Decision Transformer: RL as conditional sequence modeling",
        body: `**Decision Transformer** reframes offline RL as pure autoregressive next-action prediction conditioned on a desired **Return-to-Go** ($\\hat{R}_t$): "Given that I want return $+100$ from here, what action should I take?" Stable to train (no Bellman bootstrapping!), though weaker at optimal trajectory stitching than IQL/CQL.`,
      },
      {
        title: "Off-Policy Evaluation (OPE): how do you know it works without deploying?",
        body: `Without a simulator, OPE estimates new policy value from logs using:
- **IPS (Importance Sampling)**: Reweights logged trajectories by $\\prod_t \\frac{\\pi(a_t|s_t)}{\\pi_\\beta(a_t|s_t)}$ (unbiased, but variance explodes over long horizons!).
- **Doubly Robust (DR)**: Combines a learned value model with IPS corrections—staying accurate if **either** the value model or the propensity model is accurate!`,
      },
    ],
    worked: [
      {
        title: "Seeing trajectory stitching beat every single logged path",
        body: `**Logged dataset (2 suboptimal trajectories):**
- Traj 1: \`Start -> A (r=0) -> BadEnd (r=0)\` (total = 0).
- Traj 2: \`BadStart -> A (r=0) -> Goal (r=+10)\` (total = +10, never starts from \`Start\`).

- **Behavior Cloning** from \`Start\` copies Traj 1 and scores **0**.
- **Offline RL (IQL/CQL)** backs up $V(A) = +10$ from Traj 2, sees \`Start -> A\` in Traj 1, and stitches \`Start -> A -> Goal\` to score **+10**—strictly beating every trajectory from \`Start\` using zero new interactions!`,
      },
      {
        title: 'How Conservative Q-Learning (CQL) stops out-of-distribution action hallucination',
        body: `**Failure of naive offline DQN.** On logged hospital/robotics trajectories, some action $a_{\\text{ood}}$ was never tried in state $s$. Random neural network extrapolation happens to assign $Q(s, a_{\\text{ood}}) = +99$, and $\\max_a Q$ locks onto that unverified action — crashing in deployment!

**CQL objective:** Add a conservative regularizer that pushes **down** $Q$-values for all actions (especially high-$Q$ OOD actions via log-sum-exp) while pushing **up** $Q$-values strictly for actions actually observed in the dataset $\\mathcal{D}$:
$$\\min_Q \\; \\alpha \\Big(\\mathbb{E}_{s \\sim \\mathcal{D}}[\\log \\sum_a e^{Q(s,a)}] - \\mathbb{E}_{(s,a) \\sim \\mathcal{D}}[Q(s,a)]\\Big) + \\frac{1}{2}\\text{BellmanError}(Q)$$
This guarantees the learned $Q$-function lower-bounds true policy value, keeping the policy safely inside the support of logged data.`,
      },
    ],
    exam: [
      {
        question: "Why does online RL rely on optimism under uncertainty while offline RL requires pessimism under uncertainty?",
        answer: "In online RL, trying an overestimated unknown action immediately reveals its true reward and corrects the error. In offline RL, the agent cannot test actions to correct errors, so optimism causes catastrophic exploitation of hallucinated OOD Q-values.",
      },
      {
        question: "How does Implicit Q-Learning (IQL) avoid OOD extrapolation error completely?",
        answer: "IQL replaces the explicit $\\max_{a'} Q(s', a')$ operator with asymmetric expectile regression evaluated strictly on actions that actually appear in the logged dataset.",
      },
      {
        question: 'Why is Off-Policy Evaluation (OPE) using naive Importance Sampling ($\\prod_{t=1}^T \\frac{\\pi_e(a_t|s_t)}{\\pi_b(a_t|s_t)}$) numerically unusable for long-horizon policies ($T = 50$)?',
        answer: 'Multiplying 50 density ratios causes **exponential variance explosion**: nearly all trajectories get weight $\\approx 0$ while a single lucky trajectory gets weight $\\!10^9$ (effective sample size $\\approx 1$). Practical OPE uses **Doubly Robust (DR)** or **Fitted Q-Evaluation (FQE)** estimators that combine a learned value model with clipped importance weights.',
      },
    ],
    cheat: [
      "Offline RL learns better-than-logged policies via trajectory stitching—strictly from static logs.",
      "Standard Q-learning explodes offline due to OOD action extrapolation; use pessimism (CQL / IQL).",
      "IQL avoids OOD queries completely via in-sample expectile regression.",
      "Never trust training Q-values alone—validate with Off-Policy Evaluation (Doubly Robust / FQE) before canary rollout.",

      'Trap to avoid — Deploying an offline RL policy directly to production because its **internal Q-value** looked high!',

      'In online RL, trying an overestimated unknown action immediately reveals its true reward and corrects the error.',
    ],
    recap: `Offline RL unlocks sequential optimization in high-stakes domains where online trial-and-error is impossible—enforce strict pessimism on OOD actions (CQL/IQL) and gate every deployment with Off-Policy Evaluation.`,
    code: {
      title: "Asymmetric Expectile Loss (the core engine of IQL) in PyTorch",
      language: "python",
      code: `import torch

def expectile_loss(diff: torch.Tensor, tau: float = 0.8) -> torch.Tensor:
    # Weights positive errors (Q > V) by tau=0.8 and negative errors by 0.2
    weight = torch.where(diff > 0, tau, 1.0 - tau)
    return (weight * diff.pow(2)).mean()

# Estimates upper envelope of in-dataset Q values without ever querying OOD max_a!
q_vals = torch.tensor([2.0, 5.0, 9.0, 3.0])
v_est = torch.tensor(4.0, requires_grad=True)
opt = torch.optim.Adam([v_est], lr=0.1)
for _ in range(100):
    opt.zero_grad()
    expectile_loss(q_vals - v_est, tau=0.8).backward()
    opt.step()
print(f"Mean Q={q_vals.mean().item():.2f} | IQL Expectile V(tau=0.8)={v_est.item():.2f}")`,
      explanation: "Shows how IQL's asymmetric expectile loss learns an optimistic upper value strictly from in-dataset actions.",
    },
    diagram: {
      title: "Learning From Logged Data — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Logs["Static Logged Trajectories (+ Propensities)"] --> Alg["Conservative Offline RL (IQL / CQL)"]
  Alg --> OPE["Off-Policy Evaluation (DR / FQE)"]
  OPE -->|Passes Safety Bound| Shadow["Shadow -> Controlled Canary"]`,
    },
  },
};
