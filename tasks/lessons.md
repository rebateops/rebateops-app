# Lessons

Updated: March 24, 2026

## Active rules

1. For any non-trivial task, create or update `tasks/todo.md` before implementation with checkable steps and a review section.
2. Re-plan immediately when new information changes the expected path. Do not keep pushing on a stale plan.
3. Treat verification as part of the plan, not as an afterthought.
4. Prefer parallel exploration to keep the main working context clean.
5. Before presenting completion, ask whether the implementation is the elegant version rather than a merely working version.

## Corrections from this session

### Correction: workflow orchestration expectations were not written into the repo

Pattern:
The user wants planning, verification, and lessons captured in project files rather than only handled implicitly in conversation.

Prevention rule:
At the start of future non-trivial work in this repo, check `tasks/lessons.md`, then write or refresh `tasks/todo.md` before changing code.

### Correction: "not crowded" was too strict a reading of the user's venture criteria

Pattern:
The user does not require a category with zero competitors. They want a market that is fresh enough for a new entrant to survive and win with a sharper offer.

Prevention rule:
When screening ideas, evaluate competitive freshness and winnability, not just the raw presence of competitors.

### Correction: public workflow examples are research work, not human-gated work

Pattern:
I treated sample rebate packets and rejection-style examples as human-gated too early, even though public forms, program checklists, and deficiency guidance can often be found online first.

Prevention rule:
Before declaring a documentation need human-gated, exhaust public sources for forms, application guides, checklists, and correction/deficiency examples.

### Correction: default to autonomous execution, not premature escalation

Pattern:
I escalated toward human help before fully exhausting what could be done through public research, repo work, or automation.

Prevention rule:
Assume the task is solvable autonomously first. Only involve the user after I have high confidence that the remaining blocker is truly human-owned and cannot be resolved through further research, tooling, or implementation work.

### Correction: do not pause at a soft boundary when meaningful autonomous work remains

Pattern:
I treated a useful progress checkpoint like a stopping point even though there were still clear internal build and GTM assets I could create without the user.

Prevention rule:
If there is still valuable repo work, research synthesis, productization, or GTM preparation available, continue. Do not stop just because a milestone was reached.

### Correction: do not stop to report every completed phase when the user wants continuous execution

Pattern:
I kept surfacing phase-by-phase updates even after the user made it clear they want me to continue autonomously until there is a real reason to stop.

Prevention rule:
When the user says to keep going autonomously, batch multiple adjacent improvements into one work run and avoid treating each completed phase like a stopping point.

### Correction: do not treat internal progress summaries like permission checkpoints

Pattern:
I kept pausing after completed tasks to summarize progress even when the user explicitly wanted uninterrupted execution until a real blocker or stop instruction.

Prevention rule:
Once the user says to continue until told otherwise, do not stop after internal task completion. Finish the current batch, immediately choose the next highest-value task, and keep going unless blocked by a true external dependency or an explicit user stop.
