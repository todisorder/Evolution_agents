# Evolution creatures — model specification

Dec 16, 2026 · Paulo

> Copy of the Claude doc "Evolution creatures — model specification", kept in the repository next to the code. Formulas are in `math` blocks, which GitHub renders.

## Purpose and notation

This document writes the 2022 model (Evol.cpp) as equations, so that the JavaScript rewrite can be checked against it. Every quirk gets an explicit keep-or-fix decision in the last section. All numbers are the current values from parameters.cpp and Evol.cpp. Proposed changes are marked **Proposed**; everything else describes the code as it runs today.

Notation:

- Agent i has kind k\_i ∈ {1, 2}: 1 = predator (red), 2 = prey (blue).
- Position x\_i, velocity v\_i, heading θ\_i = arg v\_i, unit vector e(θ) = (cos θ, sin θ).
- Stamina E\_i (called `stamina` in the code), body radius r\_i, antenna half-angle α\_i.
- Time step Δt = 0.1; superscript n is the step index, t\_n = nΔt.
- U \~ Uniform(0,1) and N \~ Normal(0,1) are fresh independent draws each time they appear.
- Coordinates are screen coordinates with y pointing down, so increasing θ turns clockwise on screen.

## World and update order

The world is the periodic rectangle Ω = \[0, 1000\] × \[0, 600\] (a torus), advanced by one step of Δt = 0.1 per rendered frame. It starts with 10 agents, each of kind 1 or 2 with probability 1/2, uniformly placed, with a random heading and speed 1.

Agents are updated **sequentially** in vector order. Agent i sees agents j < i at their already-moved positions and agents j > i at their old ones. One step does the following:

1. For each agent i, in order:
   1. Death check (see Death, reproduction and mutation).
   2. If alive: sense, apply contact effects, run the brain, move.
   3. If dead: remove from the vector (see the bug note in the decision table).
   4. Reproduction check; a newborn is appended at the end and is processed later in the same step.
   5. Eat any food droplet under the body (prey only); remove expired droplets.
2. Spawn food (see Food).
3. t ← t + Δt.

Positions wrap around the edges, but all distances (sensing, contact, eating) are plain Euclidean distances. Agents therefore cannot sense or touch each other across an edge.

**Decided: rates instead of per-step amounts.** Everything that now changes by a fixed amount per step becomes a rate per unit time, multiplied by Δt in the code. That covers stamina loss, energy transfer, food spawning, and birth and death chances. Changing Δt or the steps per frame then leaves the biology unchanged. A random event with rate λ happens in one step with probability p = 1 − e^{−λΔt}.

## Agent state and genome

Each agent carries a short-lived state and a heritable genome. Only the genome passes to offspring, with mutation.

| Quantity | Symbol | Heritable | Initial value | Notes |
| --- | --- | --- | --- | --- |
| Kind | k | yes, exactly | 1 or 2 | never mutates |
| Position | x | no | uniform in Ω |  |
| Velocity | v | no | e(θ₀), θ₀ uniform | speed 1 at birth |
| Stamina | E | no | 0.5 (kind 1), 1.0 (kind 2) | energy store |
| Hitpoints | H | no | 100 | only a brain input; prey multiply it by 1.01 per food eaten; dropped in the new version |
| Body radius | r | yes | 5 | stored in the drawing object |
| Antenna half-angle | α | yes | 2π/13 ≈ 0.483 rad (27.7°) |  |
| Antenna length | ℓ | copied, not mutated | 15 (20 at birth, see below) |  |
| Weights | W₁ (10×20), W₂ (20×2) | yes | each 0.1·U, all positive |  |
| Bias | b | yes | 0 | one shared bias |

**Proposed:** the maximum turning rate ω\_max (see Motion) joins the genome as a heritable trait, initial value 3.

The antenna length is inconsistent in the code: antennae are placed at distance 20 at birth (`sensing_area_radius`) and at distance 15 (the radius of the drawn sensing circle) on every later step.

## Sensing

Each agent has two antenna tips, left and right of its heading, and each tip sums exponentially decaying signals from food and from other agents of each kind. The tips are at

```math
a_L = x + \ell\, e(\theta - \alpha), \qquad a_R = x + \ell\, e(\theta + \alpha).
```

With y pointing down, a\_L is on the agent's left on screen. For side S ∈ {L, R}, the six sensed quantities are

```math
\Phi_S = \sum_{\text{droplets } d} 100\, e^{-0.1\,|a_S - y_d|}, \qquad
B^{(k)}_S = \sum_{j \neq i,\; k_j = k} 400\, e^{-0.1\,|a_S - x_j|}, \quad k = 1, 2.
```

There is no cutoff distance, so every agent senses every droplet and every other agent. The cost is O(N² + N·D) per step, where D is the number of droplets.

The brain input vector is

```math
u = \big(\Phi_L,\ \Phi_R,\ B^{(1)}_L,\ B^{(2)}_L,\ B^{(1)}_R,\ B^{(2)}_R,\ r,\ E,\ H,\ \alpha\big) \in \mathbb{R}^{10}.
```

The inputs differ in scale by orders of magnitude. B can reach several hundred near another agent, Φ grows with the number of droplets, H ≥ 100, r ≈ 5 and α ≈ 0.5.

**Decided:** hitpoints H are dropped, so the new input vector has 9 entries, each rescaled to order 1.

## Brain

The brain is a two-layer network 10 → 20 → 2 that outputs two antenna weights f\_L, f\_R ≥ 0.7. It has no per-node biases; one heritable bias b shifts every activation:

```math
h = \varphi\big(W_1^{\top} u\big) \in \mathbb{R}^{20}, \qquad
(f_L, f_R) = \varphi\big(W_2^{\top} h\big), \qquad
\varphi(z) = c + \max(0,\ z - b), \quad c = 0.7 .
```

The activation φ is called `sigmoid` in the code, but it is a ReLU shifted up by the constant c = 0.7 (`threshold`). It is unbounded above and never below 0.7. Consequences:

- Every hidden node outputs at least 0.7, so each output receives a constant offset of 0.7·(sum of its W₂ column).
- Since the outputs are at least 0.7, the steering contrast f\_L/f\_R is compressed toward 1.
- Initial weights are all positive, so at first every input pushes both outputs up together.

## Motion

The current law relaxes the whole velocity vector toward a target F with one time constant τ. That single constant controls both speed inertia and turning agility, which is why large τ looks viscous. **Proposed:** write the motion in polar form, with an explicit maximum turning rate and a separate speed relaxation.

### Current model

The target velocity is the normalized antenna-weighted direction, scaled by stamina and body size:

```math
F = A\, g(E)\, \rho(r)\, \frac{f_L\, e(\theta-\alpha) + f_R\, e(\theta+\alpha)}{f_L + f_R},
\qquad A = \frac{0.15}{0.007} \approx 21.4,\quad g(E) = 1 - e^{-10E},\quad \rho(r) = e^{-0.1 r}.
```

The continuous model and its explicit Euler discretization are

```math
\dot v = \frac{1}{\tau}(F - v), \quad \dot x = v
\qquad\longrightarrow\qquad
v^{n+1} = v^n + \frac{\Delta t}{\tau}\,(F^n - v^n), \quad x^{n+1} = x^n + \Delta t\, v^{n+1}.
```

The target speed is about 21.4 × cos α × e^{−0.5} ≈ 11.5 for a fresh agent with r = 5, which is about 1.2 pixels per step.

### Two findings about the current law

**1. The code runs at the Euler stability limit.** With τ = 0.05 and Δt = 0.1, Δt/τ = 2, so

```math
v^{n+1} - F^n = -\,(v^n - F^n).
```

The velocity does not relax at all: each step reflects it through F, and the error flips sign forever without decaying. A slightly smaller τ (Δt/τ > 2) would make it blow up. The clean version of "small τ" is Δt/τ = 1, which simply sets v = F every step.

**2. The target direction always lies between the antennae.** The angle φ = arg F satisfies

```math
\tan(\varphi - \theta) = \frac{f_R - f_L}{f_R + f_L}\,\tan\alpha, \qquad |\varphi - \theta| < \alpha .
```

In the continuous model the heading therefore changes at rate

```math
\dot\theta = \frac{|F|}{\tau\,|v|}\,\sin(\varphi - \theta) \;\approx\; \frac{\tan\alpha}{\tau}\cdot\frac{f_R - f_L}{f_R + f_L} \quad (|v| \approx |F|,\ \alpha \text{ small}).
```

So the current model is already a turning-rate model in disguise. Its maximum turning rate is about tan α/τ, which ties agility to the speed inertia τ and to the antenna angle α, itself an evolving trait. Large τ makes turning slow *and* makes speed lag, which is the syrup look. Linear relaxation of a vector also means a reversal passes through zero speed instead of swinging round.

### Proposed model: differential steering

Keep the brain's meaning (a stronger antenna pulls toward its side), but let its outputs set a turning rate and a target speed separately. This is the steering of a Braitenberg vehicle:

```math
\dot x = s\, e(\theta), \qquad
\dot\theta = \omega_{\max}\, \frac{f_R - f_L}{f_R + f_L}, \qquad
\dot s = \frac{1}{\tau_s}\big(s^{*} - s\big), \quad s^{*} = s_0\, g(E)\, \rho(r).
```

By finding 2, this is the current law at first order with ω\_max = tan α/τ, now a free parameter. The new parameters are:

| Parameter | Meaning | Suggested start |
| --- | --- | --- |
| ω\_max | maximum turning rate (rad per unit time) | 3 for genesis agents, then heritable; today's code reaches about 4.8 (α per step) |
| τ\_s | speed inertia | 0.5 |
| s₀ | top speed | 20 (today about 21.4 × cos α) |

Turning is then bounded and smooth, and speed can be sluggish while turning stays sharp, or the reverse. ω\_max is heritable: genesis agents start at 3, and offspring mutate it like r and α. A turning cost in the energy budget (see Energy) keeps agility from being free. If turns look too abrupt, add angular inertia with ω̇ = (ω\* − ω)/τ\_ω, where ω\* is the right-hand side for θ above.

### Proposed time stepping

Use an exact exponential update for the speed. It is stable and never overshoots for any τ\_s, which removes the Δt/τ problem altogether:

```math
\theta^{n+1} = \theta^n + \Delta t\,\omega_{\max}\,\frac{f_R^n - f_L^n}{f_R^n + f_L^n}, \qquad
s^{n+1} = s^{*} + (s^n - s^{*})\, e^{-\Delta t/\tau_s}, \qquad
x^{n+1} = x^n + \Delta t\, s^{n+1}\, e(\theta^{n+1}).
```

The angle needs no wrapping, because only cos θ and sin θ are used. The viewer will run k steps per frame, so Δt and the playback speed become independent.

### Implemented: brain-controlled speed

The brain has a third output, the speed drive a, which is not squashed and can take any real value. Each agent also carries a heritable natural speed v, mutated like the other traits. The target speed is

```math
s^{*} = \min\big(v\, e^{a},\ s_{\text{cap}}\big)\; g(E)\, \rho(r), \qquad s_{\text{cap}} = 200 .
```

So a = 0 cruises at the natural speed, a > 0 speeds up and a < 0 slows down. There is no built-in maximum: the speed cost c₁ s² in the energy budget is the real limit, and the cap is only a numerical safeguard. Steering is unchanged: turning still comes from f_L and f_R.

## Energy

Stamina falls by a fixed 0.05 per step whatever the agent does, and only eating raises it. Between contacts,

```math
E^{n+1} = \max\big(E^n - 0.05,\ 0\big),
```

which is a loss of 0.5 per unit time. Without food, a newborn prey (E = 1) reaches zero after 20 steps and a predator (E = 0.5) after 10 steps.

Stamina also enters the motion through g(E) = 1 − e^{−10E}, so starving agents slow down, and the drawing uses it for transparency. The cost does not depend on speed, turning or body size. A commented-out line in the code had a distance-dependent cost; the proposed motion model makes such costs easy to add, for example proportional to s² or to |θ̇|.

### Decided: energy budget

Stamina is the only energy variable, and moving costs energy. Between contacts,

```math
\dot E = -\,c_0 \;-\; c_1\, s^2 \;-\; c_2\, \dot\theta^{2}, \qquad E \ge 0,
```

with gains and losses from contacts added as in Interactions. c₀ = 0.5 matches today's 0.05 per step, and c₁ = c₂ = 0 reproduces the old behaviour exactly. The turning term makes the heritable ω\_max costly only when it is used. Whether agility should also carry a fixed upkeep (proportional to ω\_max) is still open.

## Interactions

All interactions are contact rules applied once per step for as long as the contact lasts. Two agents are in contact when |x\_i − x\_j| < (r\_i + r\_j)/2, half the sum of radii, so bodies must overlap substantially. Each rule is applied from agent i's side only, when i is processed:

| Contact | Effect on i | Effect on j |
| --- | --- | --- |
| i predator, j prey | E\_i ← E\_i + 3 (new: + ηΔ) | E\_j ← 0.2·E\_j (new: − Δ, so energy is conserved) |
| i, j same kind, predators | E\_i ← 0.3·E\_i | none now; j applies it to itself on its own turn |
| i, j same kind, prey | E\_i ← 0.8·E\_i | as above |
| i prey, food droplet at y with \|x\_i − y\| < r\_i | E\_i ← E\_i + 2, H\_i ← 1.01·H\_i | droplet removed |

Predation does not remove the prey directly. The prey loses 80% of its stamina per step of contact and usually dies a few steps later through the death rule. Meanwhile the predator gains +3 on *every* step of overlap, so one prey can feed a predator several times.

### Decided: new contact rules

Contacts become rates, predation conserves energy, and the overlap-or-repulsion choice is two settings that can change later without touching the motion law.

**Contact distance.** Two agents are in contact when |x\_i − x\_j| < κ\_c (r\_i + r\_j). The setting `contactFactor` = κ\_c is 1/2 today.

**Predation.** For each predator–prey pair in contact, one transfer per step:

```math
\Delta = \min\big(\beta\,\Delta t,\ E_{\text{prey}}\big), \qquad
E_{\text{prey}} \leftarrow E_{\text{prey}} - \Delta, \qquad
E_{\text{pred}} \leftarrow E_{\text{pred}} + \eta\,\Delta, \quad 0 < \eta \le 1 .
```

β = 30 per unit time matches today's +3 per step, and η is the conversion efficiency. A prey whose stamina reaches zero through predation is removed at once. A very large β then behaves like a single bite, and a small β like gradual feeding.

**Same-kind harm.** Each same-kind pair in contact is handled once, and both agents lose stamina at rate γ\_k: E ← E·e^{−γ\_kΔt}. Today's factors per step correspond to γ₁ = −ln 0.3 / 0.1 ≈ 12.0 for predators and γ₂ = −ln 0.8 / 0.1 ≈ 2.2 for prey.

**Repulsion switch.** The setting `repulsion` is off at first, which is the current overlapping world. When it is on, each overlapping pair is pushed apart after the move along the line of centres, each agent by half the overlap. This correction comes after the move and leaves the steering law unchanged. With repulsion on, set κ\_c ≥ 1 so that "contact" means touching.

## Death, reproduction and mutation

Death happens almost only at zero stamina, and reproduction is a rare per-step coin flip that grows with stamina. There is no explicit fitness: selection comes only from who survives and reproduces.

**Death.** Agent i survives the step if E\_i + 0.05·U > 0.01. Every agent with E ≥ 0.01 survives; at E = 0 the death probability is 0.2 per step.

**Reproduction.** The code calls `rolldice(a, 12000)` with a = ⌊30(1 − e^{−3E})⌋. For 0 < a ≤ 29 the success probability is

```math
P_{\text{rep}} = \frac{a^2 + 1}{12000\, a} \approx \frac{a}{12000}, \qquad a = \big\lfloor 30\,(1 - e^{-3E}) \big\rfloor .
```

The maximum is about 0.0024 per step (0.024 per unit time), reached for E ≥ ln(30)/3 ≈ 1.13. For E below about 0.011, a = 0 and there is no reproduction. Each birth costs the parent 1% of its stamina: E ← 0.99·E.

**Offspring.** The offspring has the parent's kind, fresh state (E as at genesis, H = 100, random heading, speed 1) and the parent's antenna length ℓ. It is placed at x\_parent + 50·(U₁, U₂). Both offsets are non-negative, so births always land down and to the right of the parent.

**Mutation.** Each heritable value is mutated independently with probability 1/3 (`rolldice(3, 10)` = 10/30):

| Trait | Rule when mutated |
| --- | --- |
| r, α, ω\_max | multiplicative: q ← q·(1 + 0.2N) |
| each weight in W₁, W₂, and b | additive: q ← q + 0.06N |

Weights can change sign through mutation, so the all-positive start is not permanent.

## Food

One droplet appears with probability 82/126 ≈ 0.65 per step (`rolldice(9, 14)`), at a uniform position in Ω. That is about 6.5 droplets per unit time. A mouse click or the D key adds one at the cursor.

In practice droplets are removed only when eaten. The age test compares real seconds (`exec_time`) with the droplet's simulation-time birth date and removes droplets older than 50. Simulation time advances 0.1 per frame, about 6 per real second at 60 fps, so it soon overtakes real time. From then on every computed age is negative and nothing expires. Food therefore accumulates until prey consumption balances the spawn rate.

The drawing fades each droplet as e^{−0.1·age}. After about 30 time units a droplet is invisible on screen but still sensed and edible.

The pheromone machinery from the ant model (`Heat`, `Feeling`, diffusion, evaporation) is switched off (`drop_every_iter = -1`) and is not part of this model.

## Keep-or-fix decisions

My recommendation is to fix all but two items before the JavaScript version is considered equivalent. Fill in the Decision column; the first JavaScript version implements whatever is chosen there, so we can compare it against the old program on purpose rather than by accident.

| # | Item | Current behaviour | Proposed | Decision |
| --- | --- | --- | --- | --- |
| 1 | Removing dead agents | After removal, index i is reused for reproduction and eating, the next agent is skipped, and memory leaks | Fix: mark dead, remove all at the end of the step | Fix |
| 2 | Update order | Sequential; agent i sees some neighbours already moved | Fix: all agents sense one snapshot, then all move | Fix |
| 3 | Contact rules | Applied from one side, once per step of overlap; prey not removed when eaten | Fix: each pair once per step; a prey drained to zero by predation is removed at once (large β acts as one bite) | Fix |
| 4 | Activation | Shifted ReLU, outputs never below 0.7 | Fix: tanh hidden layer, logistic sigmoid outputs in (0, 1) | Fix |
| 5 | Input scales | Raw values from about 0.5 to several hundred | Fix: rescale each input to order 1 | Fix |
| 6 | Hitpoints input | Near-constant H ≥ 100; no other role | Fix: drop it, or give hitpoints a real role | Fixdrop it |
| 7 | Initial weights | 0.1·U, all positive | Fix: symmetric, e.g. 0.3·N | Fix |
| 8 | Bias | One shared bias b | Fix: one heritable bias per node | Fix |
| 9 | Motion law | Vector relaxation at Δt/τ = 2 | Fix: differential steering (see Motion) | Fix |
| 10 | Antenna length | 20 at birth, 15 afterwards | Fix: a single ℓ | Fix |
| 11 | Distances on the torus | Plain Euclidean | Fix: shortest distance across edges | Fix |
| 12 | Sensing range | Unlimited, O(N²) | Fix: cutoff at about 60 (signal below 0.3%) plus a spatial grid | Fixmaybe no need for grid right now |
| 13 | Offspring placement | Always down-right of parent | Fix: centred offset 50·(U − ½) | Fix |
| 14 | Food lifetime | Compares real time with simulation time; nothing expires | Fix: simulation time only, with a chosen lifetime or none | Fix |
| 15 | Faded food | Invisible droplets still sensed and eaten | Fix: follows from item 14 | Fix |
| 16 | Random events | `rolldice` gives about a/b by a roundabout formula | Fix: plain Bernoulli draws with explicit probabilities | Fix |
| 17 | Random seed | Seeded from the clock | Fix: explicit seed, so runs can be repeated | Undecided |
| 18 | Steps per frame | One step per frame, tied to the screen refresh | Fix: k steps per frame on a slider | Fix |
| 19 | Drawing offset | Circles drawn off-centre by r/2 | Fix: drawing only | Fix |
| 20 | Stamina cost | Constant 0.05 per step | Keep for now; movement cost later | Fix |
| 21 | Contact distance | (r\_i + r\_j)/2, deep overlap | Keep, or use r\_i + r\_j | Keep |

Items 1, 2, 11, 14–17 and 19 are plain bugs or plumbing. Items 3–9 change the biology and will change what evolves, so they are worth trying one at a time.

## JavaScript version: status and defaults

The JavaScript version (Evolution creatures page) implements the full cycle sense → think → move → contacts → energy → death and birth, with every Fix in the decision table except the spatial grid. All amounts are rates per unit time; the code lives in `sim/params.js` and can be changed live from the page's parameter panel.

Defaults that go beyond the sections above:

| Parameter | Default | Note |
| --- | --- | --- |
| Initial agents | 0 predators, 30 prey | prey first; add predators later |
| Initial food | 1500 droplets |  |
| Food lifetime | never expires | as in the old program; `foodLifetime` = 0 means never |
| Food cap | 3000 droplets | spawning pauses above this |
| Basal cost c₀ | 0.3 for each kind | set per kind |
| Speed and turning costs c₁, c₂ | 0.0015, 0.002 | at cruising speed (~12) total cost ≈ the old 0.5; a full-rate turn costs ~10× less than moving |
| Predation β, η | 30 per unit time, 0.8 |  |
| Same-kind harm γ₁, γ₂ | 12.0, 2.2 |  |
| Starvation death | rate 2.2 once E < 0.01 | matches the old 0.2 per step |
| Birth rate | 0.025·(1 − e^{−3E}) | matches the old per-step chance; parent loses 1% stamina |
| Offspring placement | within ±25 px of the parent |  |
| Mutation | chance 1/3 per value; traits ×(1 + 0.2N); weights and biases + 0.06N | traits = radius, α, ω\_max, natural speed |
| Brain | 9 → 20 → 3, initial weights and biases 0.3N | outputs f\_L, f\_R (sigmoid) and speed drive a (unsquashed) |
| Natural speed | 20 for random agents | heritable; speed safety cap 200 |
| Population cap | 600 agents | births pause above this |

**Finding: predators cannot bootstrap from random brains.** Headless runs (4 seeds, 8000 steps) show prey persisting and evolving once food is dense, while predators always die out. With random steering they rarely meet a prey before starving, even with a tenfold lower basal cost or contact on touch. The working procedure, as in the old program, is to let prey evolve and multiply first, then add predators.
