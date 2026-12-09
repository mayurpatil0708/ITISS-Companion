# ITISS Companion redesign handoff

The working branch is `codex/study-workspace`. Commit `3492888` checkpoints the original local site, content, and audit work. The redesign is the subsequent change. Run `git status --short` and `git log -3 --oneline` before resuming.

## Implemented

Home prioritizes the most recent unfinished attempt and otherwise offers CMCE practice. Stage dashboards expose available modules and their live question counts. Module pages link to scoped practice. Module exam links select the corresponding mock exam. Shared navigation and dialogs support keyboard focus. Results link directly to the current attempt’s incorrect answers.

## Verification and release

Run `pnpm test` and `pnpm run build`. For browser verification, open home, select CMCE → COSA → Practice this module, answer a question, return home and resume. Reload, submit, and open Review mistakes. Repeat the resume and submission flow for a mock exam. Test the drawer with Escape at phone width. The reviewed homepage captures are in `audit/study-workspace/`.

## Continuing across tools

Open this same checkout in Codex or Antigravity. Use one writer at a time. If a tool stops mid-task, inspect its diff against the latest commit, rerun the affected check and record the first outstanding action here. Production promotion requires the owner's preview approval.
