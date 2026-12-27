# 🔍 inspect

**The local-first Next.js engine for Joint Activity Workflows (JAWs), sensory field logging, and Bayesian systemic insight mapping.**

`inspect` is Datagotchi Labs' flagship sensemaking platform. It bridges qualitative human friction with executable structural models—allowing operators and stewards to capture in-situ observations, build directed **Joint Activity Workflows (JAWs)**, trace root causes across complex systems, and audit evidence-backed claims without black-box token waste.

---

## 🚀 Core Architecture & Integrated Primitives

`inspect` operates across three tightly coupled sensemaking primitives:

### 📝 1. Fieldnotes (Sensory Research & Observational Primitive)

_Originally an independent observational logger, now fully integrated into the `inspect` platform._

- **In-Situ Observational Capture:** Enables stewards operating in complex, high-stakes environments (Education, Healthcare, Community Organizing) to capture high-integrity, structured observations without relying on extractive cloud architectures.
- **Pill UI & Ergonomics:** Custom visual-salience components reduce cognitive overhead during real-time event logging.
- **LibSQL / SQLite Engine:** Local-first data architecture guarantees near-zero latency, total offline independence, and deterministic state transitions.

### ⚡ 2. JAWs & Collaborative Copilot (Orchestration & Validation Primitive)

_Translates Human-in-the-Loop orchestration and supervisory control into node-scoped operational flows._

- **Cognitive Work Analysis (CWA) & Joint Activity Design:** Maps human operators, system nodes, biological/sensory friction points, and processing engines into directed acyclic graphs (DAGs).
- **Validation Gates & Risk Console:** Enforces explicit confidence checks, schema validations, and unit tests prior to human review, keeping human agency firmly at the center.
- **Friction-to-Artifact Pipeline:** Traces raw inputs (_e.g., Sensory & Information Overload_) through sensemaking engines down to concrete public artifacts (_e.g., zines, reports, local ledgers_).

### 🕸️ 3. My Insights (Causal & Radial Networks)

_Structures subjective claims, Bayesian belief dependencies, and empirical evidence._

- **Bayesian Causal Slices ($a \rightarrow b$):** Isolates specific root-cause sub-graphs to prevent cognitive overload.
- **D3 Radial Graph Views:** Interactive radial and hierarchical layouts for exploring multi-variable system dependencies and trade-off surfaces.
- **Evidence Lineage:** Anchors every node and claim directly to verifiable point-of-origin fieldnotes and source data.

---

## 🎯 The Friction & The Solution

Modern teams suffer from **cognitive fragmentation**, **unvalidated black-box automation**, and **opaque system logic**:

- **Opaque Automation:** AI tools invent connections rather than exposing audited causal logic.
- **Context Overload & Burnout:** High-velocity feeds bombard operators, leading to burnout and executive exhaustion.
- **Locked Data Commons:** Graph intelligence is routinely gated behind proprietary cloud platforms.

**`inspect` solves this by:**

1. Logging raw field observations directly via offline-first **Fieldnotes**.
2. Converting operational friction into explicit, human-validated **Joint Activity Workflows (JAWs)**.
3. Rendering localized **Bayesian network slices** so teams focus only on task-relevant causal dependencies.
4. Maintaining **local-first, cryptographic data sovereignty** across dual database architectures (SQLite for local execution, with Postgres planned for production sync).

---

## 🏗️ System Data Flow

```mermaid
graph TD
    A[In-Situ Field Logs / Fieldnotes Pill UI] -->|Local LibSQL Engine| B[Sensory Logging & Tagging]
    B --> C{Workflow Canvas - JAWs}

    C -->|Validation Gates & Confidence Checks| D[Data/Frame CWA Engine]
    D -->|Failure Analysis / Risk Console| C

    D -->|Bayesian Slices| E[Insights Network & D3 Radial Views]
    E -->|Cite Encrypted Source Evidence| F[Public Sensemaking Artifacts]

    style A fill:#2b2b2b,stroke:#00ffcc,color:#fff
    style C fill:#2b2b2b,stroke:#00ffcc,color:#fff
    style D fill:#1f1f1f,stroke:#ff0055,color:#fff
```

---

## 🔐 Privacy, Security & Governance Roadmap

We are architecting `inspect` for high-integrity field environments:

- **Zero-Trust Local Storage:** Local-first storage ensuring total offline independence and user data ownership.
- **End-to-End Encryption (E2EE):** Encrypted synchronization for field logs and model metadata.
- **Delegated Collaboration (UCANs):** Scoped, time-bound, and revocable capability tokens via User-Controlled Authorization Networks (UCANs) for multi-user collaboration without central server lock-in.
- **Biometric Guarding & WebAuthn:** FaceID / TouchID session guarding for secure local sessions.
- **Hardware Sovereignty:** FIDO2 / Yubikey physical security key support to verify steward identity.

---

## 🛠️ Tech Stack

- **Framework:** Next.js 16 (App Router, Turbopack)
- **Database / ORM:** SQLite / LibSQL via `better-sqlite3`, Knex, and Objection.js (Postgres planned for production sync)
- **Styling & UI:** Bootstrap, Custom CSS modules
- **Visualizations:** D3.js (Radial graphs), Mermaid.js (DAGs)

---

## 🤝 Contributing

All external contributions must be submitted via GitHub Pull Requests and require affirmative sign-off under our contributor agreement. See [`CONTRIBUTING.md`](./CONTRIBUTING.md) before opening a PR—especially if you are contributing from a university lab, grant-funded project, or employer-owned machine.

---

## 📜 License

Licensing is currently in draft/WIP status (see [`LICENSE.md`](./LICENSE.md) for the split-copyleft concepts and caveats; verbatim `LICENSE` / `LICENSE-LGPL` files are not yet committed):

- **Core Platform (`inspect`):** Targeting **GNU AGPL-3.0** once finalized.
- **Shared Primitives / Libraries:** Targeting **GNU LGPL-3.0** for designated reusable modules.
- **Commercial / Alternative Licensing:** Available for private deployments, proprietary integrations, or custom distributions without AGPL-3.0 network-copyleft obligations. See [`LICENSE-COMMERCIAL.md`](./LICENSE-COMMERCIAL.md).

For institutional collaborations, research partnerships, or commercial licensing inquiries, contact **Datagotchi Labs** (`bob@datagotchi.net`).
