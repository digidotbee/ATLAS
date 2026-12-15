# Switch agents without losing work

A checkpoint is a short note. It cannot transfer files or give another agent access to your workspace. Keep working notes outside the repository. Share only reviewed, public-safe text. Exclude secrets, personal data, private project notes and raw logs.

## Try it without editing anything

1. Open the repository in your first assistant. Say “Read AGENTS.md and the handoff. Use the context map to find the checks for the Set a date calendar. Report the branch and commit. Make no changes.”
2. Say “Pause. Fill out the checkpoint below in chat. Mark anything you did not verify. Do not push.” Pause after each meaningful step so a sudden cutoff costs less.
3. Stop the first assistant. Open the same checkout in your next assistant or use the same published commit for a read-only exercise. Paste the note and say “Read AGENTS.md and the handoff. Verify this checkpoint against the files. Tell me the next step before editing.”
4. Check that both assistants identify the same revision and checks. If the second assistant cannot see a file, stop and reconcile the workspace first.

## Copy this note

    Goal and story or issue
    Lane, branch and full commit
    Changed files including untracked files, or none
    Completed work and decisions
    Checks run, results and checks still due
    Blocker and next concrete step
    Actions still awaiting Dot

## Resume real work

Compare git branch --show-current, git rev-parse HEAD, git status --short and staged and unstaged diffs with the note. Check untracked files separately. Never reset or overwrite unexpected edits. If work exists only in another sandbox, use that workspace or arrange a reviewed transfer with Dot before continuing. A matching commit alone cannot prove the edits are present.

If the first assistant stopped abruptly, inspect the same checkout and reconstruct the note from the changes. Mark uncertain results unconfirmed. Run outstanding checks. Keep the handoff and decision records current under the repo rules. A note never grants approval.

## When to pause

Keep the handoff's earlier trigger at about 80% context or first summarization. Separately, when a provider reports 85% of a usage allowance consumed, stop starting work, record the checkpoint and pause. Identify the allowance and reset time if shown. Never infer subscription usage from context size. If usage is unavailable, checkpoint after each meaningful step. These instructions alone do not monitor usage.
