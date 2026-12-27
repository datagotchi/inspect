# Licensing & Copyleft Strategy (`LICENSE.md`)

> **Note:** This document explains the intended licensing concepts for **Datagotchi Inspect** (`Datagotchi Labs`). It is **not** a verbatim FSF license text and does not by itself constitute a binding legal grant. For enforceable, machine-readable licensing, pair package-level manifests with verbatim `LICENSE` / `COPYING` files (e.g., `LGPL-3.0-or-later` or `AGPL-3.0-or-later`).

## Summary

`Datagotchi Inspect` is planned around a **split-copyleft + dual-license FOSS architecture** rather than a single one-size-fits-all license:

- **Reusable library / UI / schema components → LGPL (targeting LGPLv3)**
- **Hosted / networked / local-first testbed & service layers → AGPL (targeting AGPLv3)**
- **Commercial Edition / Private Deployments → Dual-License Option** (see [`LICENSE-COMMERCIAL.md`](./LICENSE-COMMERCIAL.md))

The goal is to keep core sensemaking primitives usable inside broader ecosystems while preventing closed, unreciprocated SaaS extraction over modified deployments.

---

## Core Concepts Explained

### 1. Copyleft (Share-Alike)
Copyleft uses copyright law to require that downstream distributions of a work—and, depending on the license, derivative works—remain available under compatible open terms. Unlike permissive licenses (such as MIT or BSD), copyleft is designed to prevent proprietary lock-in of improvements.

### 2. LGPL (Lesser General Public License) — *Weak / Library Copyleft*
- **What it protects:** Modifications to the LGPL-licensed library or component itself must stay under LGPL terms when redistributed.
- **How it treats integration:** Applications or larger systems can **link to or embed** an LGPL component without forcing the entire surrounding application to adopt the LGPL, provided users can still inspect, replace, or relink the LGPL component (subject to the license's specific terms).
- **Fit for `inspect`:** Good for modular UI primitives, graph/DAG helpers, or shared interchange formats where adoption across diverse apps matters.

### 3. AGPL (Affero General Public License) — *Strong / Network Copyleft*
- **What it protects:** Like the GPL, it requires source availability for modified versions—and closes the **"ASP / SaaS loophole"** by extending obligations to users who interact with a modified version **over a network**, not only those who receive a binary download.
- **How it treats integration:** Broader combined works built on AGPL code generally face strong copyleft obligations if distributed or exposed as a service.
- **Fit for `inspect`:** Good for local-first testbeds, sync/orchestration layers, or reference deployments where you want any hosted or networked derivative to publish its corresponding source.

---

## Practical Caveats for This Repository

1. **Compatibility & Combining:** Mixing LGPL and AGPL code inside the *same* binary or bundle is not automatic—keep boundaries clean at the package/service level and verify compatibility before merging code across tiers.
2. **Dual-Licensing vs. Split-Licensing:**
   - *Split-licensing* (what's described above) assigns different licenses to different modules/packages.
   - *Dual-licensing* offers the *same* code under two licenses (usually only possible if you hold all copyrights or have Contributor License Agreements / DCO + explicit permissions).
3. **Local-First & E2EE/UCANs:** Local-first execution keeps data on the user's device by default, while AGPL primarily matters at distribution or network-service boundaries. Document any optional sync/relay components separately.
4. **Contributor Provenance:** Before publishing final `LICENSE` files, confirm all vendored snippets, templates, and prior prototype commits have clear provenance.

---

## Recommended Next Steps Before Release

- [ ] Split `LGPL` candidates and `AGPL` testbed/app code into distinct workspaces/packages with explicit `package.json` `license` fields.
- [ ] Add verbatim FSF license texts where legally finalized (or keep this `LICENSE.md` as a temporary architecture note until counsel/maintainers sign off).
- [x] Link to this file from `README.md` under a **License** section.
- [x] Add `LICENSE-COMMERCIAL.md` describing the dual-license path for private deployments and commercial derivatives.
