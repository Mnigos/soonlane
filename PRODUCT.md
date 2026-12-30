# Product

## Register

product

## Users

Anyone with a Google account, each planning their own days in a private list. They open Soonlane many times a day, mostly on a laptop in short bursts: add a task the moment it comes up, glance at what is due today, move what slipped, and look a week or two ahead. A desktop app is next; it uses the same `/api/rpc` API as the web app. Phones get a responsive layout, not a separate app.

## Product Purpose

Soonlane is a personal, Upcoming-first task list. It keeps the parts of Todoist the owner actually uses (Upcoming, Today, Overdue, labels, projects) and drops the rest. Success means the owner trusts it as the one place for "what do I have to do and when", opens it without friction, and never fights it for features meant for teams.

### Scope

- **Inbox** (`/inbox`): open tasks without a due date and without a project, then an "Add task" row whose task starts without a date. Upcoming and Today show the same tasks in an "Inbox" section.
- **Upcoming** (default view at `/`): the week strip, the Inbox section, the Overdue section, then one section per day with an "Add task" row.
- **Today** (`/today`): Inbox, Overdue and today's tasks.
- **Tasks without a date**: "No date" in the date picker or a task's "…" menu removes the due date, with its time and repeat rule. Such tasks sit above Overdue: in the Inbox section when they have no project, and in a label's or project's view in its "No date" section; both sections share one collapse remembered on the device. They are never overdue, never counted in the Dock badge and never in the calendar feed.
- **Do first**: a mark on a task with a due date that lists it before the others of its day and, once late, before the rest of Overdue. It is set in the task card, a task's "…" menu or with the F key, and is separate from the priority. A new date keeps it; removing the date clears it. A repeating task moves to its next occurrence without it, and Undo brings it back.
- **Labels**: tags on tasks, listed in the sidebar; each label's view (`/labels/$name`) lists its open tasks without a date, then by day.
- **Subtasks**: a task can be broken into subtasks, up to 4 levels deep and 50 per task, completed ones included. A subtask is a full task with its top-level task's project; it starts without a date and shows only under its parent task until it gets one. Completing a task completes its open subtasks, and Undo reopens them; a repeating task moving to its next occurrence reopens its subtasks and moves their dates along. Deleting a task deletes its subtasks.
- **Projects**: named lists, listed in the sidebar; a task belongs to at most one project and keeps its labels; each project's view (`/projects/$name`) lists its open tasks without a date, then by day. A task without a project is the normal case. Projects are free on every plan. Deleting a project keeps its tasks; they only lose the project.
- **Calendar subscription** (Pro): one private, read-only link per account that shows open tasks on their days in Apple Calendar or any calendar app; replaced or revoked from the user menu.
- **Agents** (Pro, not gated yet): AI apps such as Claude Code, Codex, claude.ai and ChatGPT connect to Soonlane's MCP server after the user allows them, to see tasks, projects and labels, or to see and edit tasks, projects and labels; never to delete. With Linear connected they also search the user's Linear issues and read a task's pinned ones, and with edit access pin and unpin them. "Connected agents" in the user menu lists them and disconnects one.
- **Linear** (Pro, not gated yet): connect one or more Linear workspaces, read only, from the user menu, to pin Linear issues to tasks; disconnecting a workspace revokes Soonlane's access to it in Linear, leaves the others and keeps its pins as links. On the web and in the Mac app, the edit card's "Linear" chip pins up to 10 issues to a task (a subtask has its own): your open assigned issues, a search, or a pasted issue link or identifier, from every connected workspace, each issue with its workspace's name once there are several. Connected agents can search issues and pin or unpin them too. Typing an issue's identifier (such as SOON-236 or [SOON-236]) in a task's title or description pins it when the task is saved. Pinned issues show with their current status from Linear and open in Linear, and a task row shows the first one's identifier. The iPhone app lists them in the task's details and opens them. Soonlane never writes to Linear and never copies issues as tasks.
- **Sign in with Google**; anyone can sign up, and anyone can delete their account with all its tasks.
- **Plans**: Free and Pro. The task list (Inbox, Upcoming, Today, labels, projects, the Mac app) is free; integrations, starting with the calendar subscription and agents, need Pro.

Out of scope: filters, reporting, sharing, collaboration, comments, reminders by email.

## Brand Personality

Quiet, quick, dependable. It should feel like a well-kept paper planner on a dark desk: nothing shouts except what is overdue. Copy is short, plain English, and talks about days the way people do ("Today", "Tomorrow", "5 Nov · Thursday").

## Anti-references

Not a project-management tool: no boards, no Gantt charts, no team avatars, no dashboards of counts. Not a productivity "system" with streaks, scores or gamification. Not a marketing site. No generic SaaS card grids, no gradients, no glassmorphism.

## Design Principles

A look of its own on a familiar layout: left sidebar, a centered list column, thin dividers, completion circles. Soonlane's teal marks actions and the current day; coral marks only what is overdue. Someone coming from another task list finds their way around, but the screen never passes for Todoist's, since Soonlane names Todoist in its comparisons and its import and is not affiliated with Doist.

Dates carry the structure. Day headings, the week strip and the Overdue section are the navigation; everything else stays out of their way.

"Today" is the owner's local day, wherever they are. The UI never shows a date computed in another time zone.

Adding a task is always one click away: the sidebar "Add task" and an inline "+ Add task" row under every day.

Desktop first, responsive down to phones: the sidebar becomes a drawer, nothing else changes.

## Accessibility & Inclusion

Keyboard reachable controls with visible focus, real headings for every day section, labelled icon buttons, sufficient contrast on the dark palette, and no meaning carried by red alone: overdue items also sit under the "Overdue" heading.
