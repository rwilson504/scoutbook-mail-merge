# scoutbook-mail-merge — working agreement

## Spec Kit governs every requirement

This repository is a Spec-Driven Development case study as well as a working tool. **Every
requirement goes through Spec Kit — no exceptions.** The artifacts under `specs/` are the source
of truth for intent; the code is downstream of them.

Concretely:

- **A behaviour change starts in `spec.md`, not in code.** If a request adds, removes, or alters
  behaviour, the spec changes first (or in the same turn), and the code cites the requirement it
  satisfies.
- **Never settle an ambiguity silently in code.** Take it back to the spec with
  `/speckit-clarify`, record the answer in the Clarifications log, and let the requirement change
  flow forward. A decision made only in a function body is a decision nobody can find later.
- **Requirements are numbered and traceable.** New behaviour becomes an `FR-###`; new measurable
  outcomes become an `SC-###`. Tasks reference the requirement they implement, so any line of code
  can be traced back to a sentence someone agreed to.
- **Work the sequence.** `/speckit-constitution` → `/speckit-specify` → `/speckit-clarify` →
  `/speckit-plan` → `/speckit-tasks` → `/speckit-analyze` → `/speckit-implement`, with
  `/speckit-converge` when the code has drifted behind the spec.
- **The constitution wins.** `.specify/memory/constitution.md` is non-negotiable — especially
  Principle I (Privacy & PII) and Principle II (Spec-Driven Development). A MUST violation is a
  blocking defect, not a preference.

### Choosing the right command

| Situation | Command |
|---|---|
| New or changed behaviour described in prose | `/speckit-specify` |
| A requirement is ambiguous or under-specified | `/speckit-clarify` |
| Spec changed and the technical approach needs revisiting | `/speckit-plan` |
| Plan is settled and work needs breaking down | `/speckit-tasks` |
| Checking spec, plan, and tasks agree before building | `/speckit-analyze` |
| Building what `tasks.md` calls for | `/speckit-implement` |
| Code is behind the spec and the gap needs finding | `/speckit-converge` |

### What this rules out

Do not implement a feature "while we're in here", do not fix a defect by quietly widening a
requirement, and do not mark a task done that the code does not actually satisfy. If something
genuinely needs doing that no requirement covers, say so and add the requirement — an untracked
change is the one thing this repo is built to prevent.

## Environment notes

- Node is not on the default `PATH` in this workspace. Prefix terminal commands with
  `$env:Path = 'C:\Program Files\nodejs;' + $env:Path`.
- `src/core/` is pure and I/O-free. ESLint forbids it importing `adapters/`, `ui/`, or any document
  library — that boundary is what keeps the transformation core testable and deterministic.
