# Changelog

Each release opens with a summary written for users, then the list of changes git-cliff builds from conventional commits. Both are added in the release pull request.

## [0.4.0](https://github.com/Mnigos/soonlane/releases/tag/v0.4.0) - 2026-12-22

Soonlane 0.4.0 adds an OAuth MCP server so AI agents can read and update your tasks without deleting anything, lets you pin Linear issues from one or more workspaces to tasks, and adds task details, right-click menus, today's completed count and planned duration totals in day headings.

### AI agents (MCP)

- Connect AI apps such as Claude Code, Codex, Claude and ChatGPT to Soonlane through an OAuth MCP server, with dynamic client registration for clients that register themselves and a Connected agents dialog in the user menu to see and disconnect them.
- Pick read-only or edit access when allowing an agent. Connected agents can list, search, add, edit, reschedule and complete tasks, log goal progress, create and edit projects and labels, and search or pin Linear issues, with no delete tools.

### Linear

- Connect one or more Linear workspaces, read only, from the user menu, and disconnect or reconnect each workspace on its own.
- Pin up to 10 Linear issues to a task from its edit card or by typing an issue identifier (such as SOON-236 or [SOON-236]) in the title or description, with live status read from Linear and workspace names shown when several workspaces are connected.

### Tasks

- Click a task row to open its details, read its full description with clickable links and edit the title and description in place, or right-click a row to open its menu.
- Expand today's completed tasks behind a count in today's heading, see the total planned duration of open timed tasks in each day heading, and add a task directly under the Inbox in Today and Upcoming.
- Logging goal progress twice on the same occurrence of a repeating task no longer adds the second log to the next occurrence.

### Mac app

- Delete your account from the user menu inside the Mac app, with the re-sign-in prompt suggesting the account you are deleting.
- Connecting Linear or Todoist from the Mac app links only to the account signed in to the Mac app, and Quick Add finishes pinning typed Linear issues before closing.

### iPhone and Android app

- In testing on iPhone and Android: sign in with Apple on iPhone, view undated tasks in the Inbox, Today and Upcoming, see a task's pinned Linear issues and open them in Linear, and open the privacy policy, terms and support page from Settings.
- Stalled connections time out cleanly instead of loading forever, outdated builds prompt you to update and open the App Store on iPhone, and Google sign-in explains when an account uses email codes.

### Self-hosting

- Sign in to a self-hosted instance with email codes (over SMTP or Resend), Google, or both.
- Connect AI agents to a self-hosted instance at your server address followed by /mcp, with Caddy routing the MCP and OAuth discovery paths to the API and an optional MCP_DYNAMIC_REGISTRATION setting in .env.

### Account and website

- Follow new blog posts and releases in a feed reader over RSS, read a new support page with contact details and account-deletion steps, and see Linear pins and AI agents on the homepage alongside full-bleed square favicons and MCP server icons.
- Read updated privacy details covering error reports sent to Rethrows, plus new blog posts on MCP, Linear, self-hosting, Todoist plans and comparisons, and sharing one React UI between TanStack Start and Electrobun.

### Features › desktop

- Delete your account from the user menu in the Mac app ([ae1796b](https://github.com/Mnigos/soonlane/commit/ae1796ba9695486de54a5bd9bf9494420f1c395e))

### Features › identity

- Connect your Linear account from the user menu ([26b560c](https://github.com/Mnigos/soonlane/commit/26b560c2d349639f45f55d8e02e49527e65d280c))
- Connect more than one Linear workspace from the user menu ([7a0ce0f](https://github.com/Mnigos/soonlane/commit/7a0ce0f74c7302dc898115af2aefe3a838f9a06a))
- Sign in to a self-hosted copy with an email code, Google or both ([f4f4581](https://github.com/Mnigos/soonlane/commit/f4f4581cd147d95a0f76c6c16b9176151979ba7d))
- Sign in with Apple on the iPhone ([0ef022b](https://github.com/Mnigos/soonlane/commit/0ef022b58121bcc4f5b8c123d2f25e07273ac6e0))

### Features › mcp

- See which agents can reach your tasks and disconnect them ([f76b848](https://github.com/Mnigos/soonlane/commit/f76b848cf21d3ba9a700f44ad458b5d7fbaea97b))
- Ask before an agent gets access to your tasks ([78f673e](https://github.com/Mnigos/soonlane/commit/78f673ec7922f55e3f3bfac7d4a46ffd12eeafdb))
- Check the agent's connection on every MCP request ([eb49d67](https://github.com/Mnigos/soonlane/commit/eb49d671e21f1f2ad796a5fd57223fa189a23689))
- Serve the MCP endpoint with tools that read tasks ([bee964f](https://github.com/Mnigos/soonlane/commit/bee964fbb6fcdeda0de60ab52fe00860d90f2609))
- Show the server address to connect an AI app with ([55d99e6](https://github.com/Mnigos/soonlane/commit/55d99e694f41173d9d4d807386d67ec906d36100))
- Let agents add, edit and complete tasks ([e5e3957](https://github.com/Mnigos/soonlane/commit/e5e395753ef08e2852e956173ec3b3abec916d6f))
- Let MCP clients without a metadata document connect through dynamic registration ([#277](https://github.com/Mnigos/soonlane/pull/277)) ([a8470d7](https://github.com/Mnigos/soonlane/commit/a8470d7d85da43c01bff2d687f037050e7020665))
- Let connected agents create and edit projects and labels ([fdf44c4](https://github.com/Mnigos/soonlane/commit/fdf44c46189a6f01b192159d801a18d891e701e7))
- Let AI agents connect to self-hosted instances ([382053c](https://github.com/Mnigos/soonlane/commit/382053c2b5429042abf777aeae2f13d7bc606813))
- Let connected agents search Linear issues and pin them to tasks ([1736ac0](https://github.com/Mnigos/soonlane/commit/1736ac09896aaf94d158218064a27b5e165bd4c4))

### Features › mobile

- Ask users to update when the API no longer supports their version ([2e75950](https://github.com/Mnigos/soonlane/commit/2e7595000bec7e8e0fccc7396396d7c924c25c7c))
- Say on the iPhone why Google refused a sign-in for an email-code account ([d1e0b81](https://github.com/Mnigos/soonlane/commit/d1e0b81f5035623dbdd5699a6d9d3852fab9a58a))
- List a task's pinned Linear issues and open them in Linear ([c44bd3c](https://github.com/Mnigos/soonlane/commit/c44bd3cc8d152a23fd8e6ae7ec152e5d54b4b3f3))
- List tasks without a date in the Inbox, Today and Upcoming ([b6493b2](https://github.com/Mnigos/soonlane/commit/b6493b2539344de8d91b15550daaa60d12520840))
- Link to the privacy policy, terms and support from Settings ([44ba381](https://github.com/Mnigos/soonlane/commit/44ba381833e693835704614552ff6026d3031fc1))

### Features › site

- Add a support page with contact details and how to delete your account ([4421d5e](https://github.com/Mnigos/soonlane/commit/4421d5e27676259290662cfb025ffa6142d588cd))
- Follow the blog and new releases in a feed reader ([4ccce81](https://github.com/Mnigos/soonlane/commit/4ccce81c9c10dde0b18cfb0783c6ef4b9c632703))
- Show Linear pins and AI agents on the home page ([47d1ed0](https://github.com/Mnigos/soonlane/commit/47d1ed07806614addea6561ffbd78008d61162f0))

### Features › tasks

- Open a task's menu with a right-click on its row ([7860007](https://github.com/Mnigos/soonlane/commit/7860007657f992af1c2b7d2121eaccad9f77575e))
- Open a task from its row to read its whole description, with links you can click ([7a9e1bf](https://github.com/Mnigos/soonlane/commit/7a9e1bf4c54492751b9615985f3a489bd5230371))
- Edit a task's title and description in place from its details ([ce731ae](https://github.com/Mnigos/soonlane/commit/ce731aefe3c06796bde63ce4a163d7181896d323))
- Show today's completed tasks behind a count in today's heading ([0606f1a](https://github.com/Mnigos/soonlane/commit/0606f1a5efad8bca6e54dfedfa73396155773f84))
- Pin Linear issues to a task from its edit card ([e022a1b](https://github.com/Mnigos/soonlane/commit/e022a1b8562c22315182502ef7d90bdc1b096fe1))
- Pin a Linear issue by typing its identifier in a task ([9626de5](https://github.com/Mnigos/soonlane/commit/9626de52274c3586b84fce6b467835225bfbd03e))
- Add a task under the Inbox in Today and Upcoming ([54a56b2](https://github.com/Mnigos/soonlane/commit/54a56b20e60d1827243214e69f0acc25deb71f59))
- Show planned duration total in day headings ([767269d](https://github.com/Mnigos/soonlane/commit/767269d58c4355e91a79dd25424f4d001e3f692d))

### Bug fixes › blog

- Say the Mac app downloads for Macs with Apple silicon instead of building it from source ([2b75e4d](https://github.com/Mnigos/soonlane/commit/2b75e4d880eee7ce9e54bc94f4f19581fb1a95d9))
- Say a self-hosted Soonlane signs in with email codes, Google or both ([ec10436](https://github.com/Mnigos/soonlane/commit/ec1043691a027a8ffeb1373e10e299bbe838de1f))

### Bug fixes › desktop

- Connect Linear and Todoist only to the account the Mac app uses ([6fa3bcd](https://github.com/Mnigos/soonlane/commit/6fa3bcd7fa12f6a8b5983c1212c388f648f347af))
- Suggest the account you are deleting when the Mac app asks you to sign in again ([b14c435](https://github.com/Mnigos/soonlane/commit/b14c435e839dc83567ae19340e0d122d8217f399))

### Bug fixes › identity

- Keep the Linear submenu on screen on a phone ([638c66c](https://github.com/Mnigos/soonlane/commit/638c66c01a7f3a1fe914d20494a2b237cb3dc295))
- Say "Linear connected" after reconnecting a workspace already there ([65bb417](https://github.com/Mnigos/soonlane/commit/65bb417e9b26fe81938989969cb9dfde91d515a9))
- Reconnect a Linear workspace only when it lapsed ([93b37c2](https://github.com/Mnigos/soonlane/commit/93b37c2884f7e669072cf24aed1c6907200469f8))
- Keep the Linear item's workspace count on one line ([ee5a29b](https://github.com/Mnigos/soonlane/commit/ee5a29b2fae14b7f85c2950f6da6038117fcda09))

### Bug fixes › mcp

- Keep an agent's request after a failed sign-in, and explain refused requests ([5febeb6](https://github.com/Mnigos/soonlane/commit/5febeb6499d8c9cf8fb2aaaaad78da83f411b713))
- Return a failed agent sign-in to the login page with only the signed request ([91786d5](https://github.com/Mnigos/soonlane/commit/91786d56eb73b179f1eaf4f5966baa796837e8df))

### Bug fixes › mobile

- Stop a stalled connection from leaving the phone app loading forever ([99b092a](https://github.com/Mnigos/soonlane/commit/99b092a8bd4372e7e129d241dcd29759f6fb6acd))
- Keep the look of the search field and the project and label rows on Browse ([9c92b10](https://github.com/Mnigos/soonlane/commit/9c92b10322fda1dd1f18c178e7b8932e7cf345aa))
- Open the App Store from the update screen ([75efe0c](https://github.com/Mnigos/soonlane/commit/75efe0c65aae466d7100c229a7041cc69a6e6ecc))

### Bug fixes › site

- Serve full-bleed square favicons and MCP server icons ([e241547](https://github.com/Mnigos/soonlane/commit/e241547a0150d28fbaccb6583d9da6cc44090e6e))
- Say in the privacy policy what error reports Rethrows receives and keeps ([215fc0d](https://github.com/Mnigos/soonlane/commit/215fc0df512a75d855777f62271a1cf922bb6e82))

### Bug fixes › tasks

- Keep the date and priority choices in a task's menu square on hover ([0d6d78d](https://github.com/Mnigos/soonlane/commit/0d6d78d9787f7f17a0ad5b139efd7f773e36b146))
- Keep a description's line breaks when you edit the task ([23bdb80](https://github.com/Mnigos/soonlane/commit/23bdb803105ff1e43085557f56b554b68f6b2437))
- Keep a task's edit card in view, focus its title and keep a link's closing parenthesis ([9d37706](https://github.com/Mnigos/soonlane/commit/9d3770699a030578cc4f0f68cd85b097f558e3e0))
- Keep a refreshed description and the complete button's name while editing a task's text ([403f648](https://github.com/Mnigos/soonlane/commit/403f648d8ec774e26b960b85071a3917142bc4c7))
- Explain a pinned issue's grey status when Linear cannot be read ([d5732f0](https://github.com/Mnigos/soonlane/commit/d5732f01b8764f754ecff937c0b9de472e3c886c))
- Show pin changes at once in edit dialogs opened from search or a parent ([a2b6209](https://github.com/Mnigos/soonlane/commit/a2b62093bd26aaeeb5b83c66b4d3977b507e216d))
- Say when unpinning a Linear issue fails ([9b550c0](https://github.com/Mnigos/soonlane/commit/9b550c019197979cadabb15cda9ee56c22023598))
- Keep pinning typed Linear issues past an unknown identifier ([0835b47](https://github.com/Mnigos/soonlane/commit/0835b477e6243eb7c340aad1c6a9d57c4f14d16f))
- Keep the description's issue tint aligned beside a scrollbar ([f36900f](https://github.com/Mnigos/soonlane/commit/f36900f9f8bc0785a92eea7a010a01858d8e442e))
- Let Quick Add finish pinning typed Linear issues before it closes ([efc7707](https://github.com/Mnigos/soonlane/commit/efc7707d606c2da45076cdb6bfe89d736f9a57c3))
- Read a Linear issue identifier inside brackets or quotes ([3262f4e](https://github.com/Mnigos/soonlane/commit/3262f4e5b64062cdb9763dc4c9fdd927df704c18))
- Never let a pending Quick Add close hide a later session ([c07e0a2](https://github.com/Mnigos/soonlane/commit/c07e0a28b84604b77c45ee8334ed4836a9303174))
- Keep the other Linear workspaces working when one cannot be read ([18a4903](https://github.com/Mnigos/soonlane/commit/18a490395de512cc0cf66162d448d4eed4ddf592))
- Read a Linear outage as failed and show each pin's workspace ([9747fba](https://github.com/Mnigos/soonlane/commit/9747fbaf5315363b88594b45e09f31be6725faf5))
- Offer Reconnect on every pin while all Linear workspaces lapsed ([d437adc](https://github.com/Mnigos/soonlane/commit/d437adcf8445e38ce8ea068a5834bd0aa3b8553b))
- Stop a repeated progress log from filling the next occurrence of a repeating task ([f283695](https://github.com/Mnigos/soonlane/commit/f283695a52bac42ed80ec2ad66df0157c7269dde))

## [0.3.0](https://github.com/Mnigos/soonlane/releases/tag/v0.3.0) - 2026-11-18

Soonlane 0.3.0 lets you sign in with a code sent to your email, gives the apps and website a teal accent of their own, and puts the Mac app download on the homepage. You can also run your own copy of Soonlane with one Docker Compose command.

### Sign-in

- Sign in or create an account with a six-digit code sent to your email on the web and through the Mac app's sign-in page, or keep using Google.
- Confirm deleting your account with an email code when a fresh sign-in is needed, and see your email address on the web, in the Mac app and in phone Settings when your account has no name.

### Mac app

- Download the Mac app from the homepage, which no longer says the app is coming.
- See the Soonlane icon in the Dock, Finder, the app switcher and the disk image instead of a blank placeholder.

### iPhone and Android app

- In testing on iPhone and Android: sign in by typing a six-digit email code directly in the app without opening a browser, and confirm deleting your account with an email code.

### Look

- A teal accent replaces Todoist's red across the web, Mac and phone apps and on the website, while overdue dates and errors keep coral and delete confirmation buttons stay red.

### Self-hosting

- Run your own copy of Soonlane with one Docker Compose command that starts Postgres, the API and the web app from published images, with sign-in by Google, email codes over SMTP or both, and every setting documented in the README.

### Account and website

- Deleting your account with Google requires a Google sign-in from the last five minutes, and the web app asks you to sign out of Google if Google skipped its check. Your PostHog analytics record is also deleted 15 minutes after your account.
- Read updated privacy details covering what a Todoist import reads, saves and leaves out, and how email sign-in codes work and are sent through Resend. Both the footer and privacy policy note that Soonlane is not affiliated with Doist.
- Browse an updated homepage, README and blog that cover projects and subtasks, with checked, dated facts in comparison posts and a new post comparing Soonlane with Things.

### Features › identity

- Ask you to sign out of Google when it skips its check before deleting an account ([7459b58](https://github.com/Mnigos/soonlane/commit/7459b5877ec74d745f11c50dddce0e0c48168db9))
- Sign in with a code sent to your email on the web and in the Mac app ([bf63b33](https://github.com/Mnigos/soonlane/commit/bf63b338d99cd03316396db44f0fe2b789a9e329))

### Features › mobile

- Sign in with a code sent to your email on the iPhone and Android ([9190ce0](https://github.com/Mnigos/soonlane/commit/9190ce0606e0b063bfe08f823606a735ef0f4940))

### Features › shell

- Give Soonlane a teal accent of its own instead of Todoist's red ([eefbc5d](https://github.com/Mnigos/soonlane/commit/eefbc5dfa30a3f2cab5758aa93185bcf1ae06cc4))

### Features › site

- Add a Mac download button to the home page and answer whether there is a Mac app ([a26890e](https://github.com/Mnigos/soonlane/commit/a26890e049ac63037c722e2d851cf5f5a3f6fa43))

### Bug fixes › blog

- Say Soonlane has projects and subtasks in every post ([6ee8c1a](https://github.com/Mnigos/soonlane/commit/6ee8c1af705b41d43796f6ba4c92e2d7410b3000))
- Say Today and Upcoming show the Inbox and the calendar link leaves out undated tasks ([6bc77b5](https://github.com/Mnigos/soonlane/commit/6bc77b501b957d979ca51d3bcfb273088cd97b6d))

### Bug fixes › desktop

- Show the Soonlane icon in the Dock, Finder and the disk image ([5fc1af5](https://github.com/Mnigos/soonlane/commit/5fc1af563ecfbfb8f0e737d01f52ac03d814ccf1))

### Bug fixes › site

- Privacy policy says deleting an account needs a Google sign-in from the last five minutes ([6de0f71](https://github.com/Mnigos/soonlane/commit/6de0f7103df687fc3f7ff668ea49606d3ae73c21))
- Say in the privacy policy that deleting an account deletes its PostHog data ([5ed521e](https://github.com/Mnigos/soonlane/commit/5ed521ed0e23c893a050f1a51a9c99d84162145e))
- Say in the privacy policy what a Todoist import reads, saves and leaves out ([67c6f6a](https://github.com/Mnigos/soonlane/commit/67c6f6ad3bd6a0bc63ca80c4d53d545fd4095b42))
- Say in the privacy policy that PostHog data is deleted 15 minutes after the account ([b61efd8](https://github.com/Mnigos/soonlane/commit/b61efd8630bdae5941d61ac602aaab80ae8edf80))
- Say on the home page and in the README that Soonlane has projects and subtasks ([2856925](https://github.com/Mnigos/soonlane/commit/2856925de7f2a4e8ca7ae63224fffde1f9fa0685))
- Say in the footer and the privacy policy that Soonlane is not affiliated with Doist ([b36e1eb](https://github.com/Mnigos/soonlane/commit/b36e1eb711928f6437767d6fc997025468f77ecf))
- Say in the privacy policy how email codes work and that Resend sends them ([016b57b](https://github.com/Mnigos/soonlane/commit/016b57b9fe4a9cecc9b5e3a33f2037b1d386519e))

## [0.2.0](https://github.com/Mnigos/soonlane/releases/tag/v0.2.0) - 2026-11-16

Soonlane 0.2.0 adds an Inbox, subtasks and projects, lets you type dates, repeats and labels in a task name, and imports your tasks from Todoist. The Mac app now updates itself, and the iPhone and Android app is in testing.

### Tasks

- Keep tasks without a date in the Inbox above Overdue, break a task into subtasks, and give a timed task a duration so it shows as a time range.
- Type a due date, a repeat schedule (counted from the due date or from when you finish) and @label directly in the task name.
- Search tasks and recent views with ⌘K, look back at what you finished on earlier days in Completed, and save a task with ⌘Enter.
- Move through the list from your keyboard, and press ? to see the shortcuts.
- Edits from an older open tab no longer overwrite changes you made elsewhere.

### Projects

- Group tasks into projects in the sidebar, pick a task's project when you add or edit it to show it on the row, and jump to projects with ⌘K.

### Calendar

- See a timed task's duration as the event length in your calendar feed.

### Todoist import

- Connect Todoist, preview what will come over, and import your tasks, projects and labels in one step, keeping nested subtasks, tasks without a date and supported repeat rules.

### Mac app

- Run the Mac app on its own bundled interface with your sign-in kept in the Keychain, and get signed updates that install themselves.
- Open Quick Add without granting Accessibility permission, reconnect automatically when your connection comes back, and see a prompt to update when your version is too old.

### iPhone and Android app

- In testing on iPhone and Android: sign in with Google, work from Today and Upcoming, add tasks with dates, priorities and labels typed in the title, edit, move, complete or delete tasks, browse projects and labels, search, and sign out or delete your account.

### Account and website

- Open the web app at app.soonlane.com, with a homepage that no longer jumps on load when you are signed in, written summaries on the changelog, and new blog posts on overdue and repeating tasks.
- Sign in to the desktop app without the browser page handing your code to another app on a phone, and read updated terms and privacy details covering Soonlane Pro and database hosting in Amsterdam.

### Features › changelog

- Open each release with a short summary ([c7d7ddc](https://github.com/Mnigos/soonlane/commit/c7d7ddcaafb25eaff2af049823ea065ac2a87248))

### Features › desktop

- Grow the Quick Add window while the label suggestions are open ([7f2a951](https://github.com/Mnigos/soonlane/commit/7f2a951656eb020668d5ed776d5f3e7686f89412))
- Open Import from Todoist in the system browser ([6622c3e](https://github.com/Mnigos/soonlane/commit/6622c3e241a8bff4598e642443264bdc35c3e242))
- Run the app on its bundled UI and sign it in through a loopback redirect ([c9f102c](https://github.com/Mnigos/soonlane/commit/c9f102cd39e4c1e36601a69b59c96caf4b3ed0d3))
- Send Quick Add and Dock badge messages over the app's typed RPC ([5f7b55a](https://github.com/Mnigos/soonlane/commit/5f7b55a97510ce06c153ac732fbf09110769b76d))
- Show a no-connection screen that reconnects on its own ([402f309](https://github.com/Mnigos/soonlane/commit/402f3097f5fafdfd21f964b5dd123f87fe40de4c))
- Ask users to update when the API no longer supports their version ([9b98e0f](https://github.com/Mnigos/soonlane/commit/9b98e0fb6bdc48ac01dd1e3443365f0bc134fff7))
- Open Quick Add with a hot key macOS hands only to Soonlane ([86c8bfe](https://github.com/Mnigos/soonlane/commit/86c8bfe049841934364875f4eaa3d45c4a2dd89e))
- Sign and notarize releases and let the app update itself ([edcbfa7](https://github.com/Mnigos/soonlane/commit/edcbfa70b760076143b85b2f22839563695dc283))

### Features › identity

- Stay signed in across every Soonlane host ([e0ec1ec](https://github.com/Mnigos/soonlane/commit/e0ec1ecc17fb8e14de175e38c3c8fa8e84994490))

### Features › mobile

- Sign in with Google on the iPhone and keep the session in the Keychain ([2cb1759](https://github.com/Mnigos/soonlane/commit/2cb1759b1dfde0691f33b0e063db1e78fccc5eb6))
- Show Today and Upcoming on the iPhone, with completing and moving tasks ([617b827](https://github.com/Mnigos/soonlane/commit/617b82738e82de9b32e70427797c41a5156b701d))
- Add tasks on the iPhone with the date, labels and priority typed in the title ([f079749](https://github.com/Mnigos/soonlane/commit/f0797491ade33d54b479355cfd0f9452138a7a60))
- Edit a task on the iPhone, from its date and repeat to its goal, and delete it ([f045bf2](https://github.com/Mnigos/soonlane/commit/f045bf2a00775ed39165d0ad92566de2e73ffe78))
- Browse projects and labels and search tasks on the iPhone ([9ffa543](https://github.com/Mnigos/soonlane/commit/9ffa54395a03a19f2ca34833fce6b665e5a33cb5))
- Sign out and delete the account from the iPhone app ([e064c06](https://github.com/Mnigos/soonlane/commit/e064c067b3c50c73bd2e4b653d24a48e23b71a99))
- Send product events from the iPhone app after the user agrees ([9f5ad24](https://github.com/Mnigos/soonlane/commit/9f5ad2424afc31725b7af34a00905259afe9ee9a))
- Build the app for Android and sign in with Google there ([10c714e](https://github.com/Mnigos/soonlane/commit/10c714e5ee972f6efcf40f494d11eb0490b911d7))

### Features › projects

- List projects in the sidebar, each with a view of its tasks ([4769b66](https://github.com/Mnigos/soonlane/commit/4769b6642348f29477dc8be32746c12e489379c4))
- Choose a task's project and see it on the task's row ([0d06edc](https://github.com/Mnigos/soonlane/commit/0d06edc9aa8c10318856d27b5fd26cb8f4ef9be5))

### Features › shell

- Show one notice instead of errors while changes are paused ([d123862](https://github.com/Mnigos/soonlane/commit/d1238622ede6d486966977e9ef405cc232804119))
- Find projects in the search palette and list recently opened projects under Recent ([fe9a22e](https://github.com/Mnigos/soonlane/commit/fe9a22e36103999c5d33330566878b40edbc1b87))
- Open the app at app.soonlane.com ([6e45550](https://github.com/Mnigos/soonlane/commit/6e4555021961d20783ce2c7b38a0516eed9f06da))

### Features › site

- Tell visitors on the landing page they can bring their tasks from Todoist ([45cd312](https://github.com/Mnigos/soonlane/commit/45cd31291ba834c0ce90d8397791d30c10d8ea44))

### Features › tasks

- Pick labels by typing @name in the task name ([79ae97a](https://github.com/Mnigos/soonlane/commit/79ae97a47f3c717e0559ef815ef1c69b0fcdcc64))
- Save a task with Cmd+Enter or Ctrl+Enter from anywhere in the task form ([3b68549](https://github.com/Mnigos/soonlane/commit/3b6854922c0feb29c69be840c1feaeeb454337f6))
- Set the due date by typing it in the task name ([6874034](https://github.com/Mnigos/soonlane/commit/6874034cabbadccf5f588abb7bb0feeab3cbf33b))
- Work through the task list from the keyboard ([ff13997](https://github.com/Mnigos/soonlane/commit/ff13997076f3c89ff6a10f81a6fbd4ac6815333a))
- Connect Todoist and preview what an import would bring in ([c4c106a](https://github.com/Mnigos/soonlane/commit/c4c106a34f151d6da633ccfe6a19273eb96217a3))
- Find tasks by words in their name or description ([b2de237](https://github.com/Mnigos/soonlane/commit/b2de2377706e94396b451585c93789b1b84a809f))
- Import tasks, projects and labels from Todoist ([0cd71af](https://github.com/Mnigos/soonlane/commit/0cd71af5b942a1e798abea6774f0b90af0a37e70))
- Repeat a task from the day it was completed with every! ([ff9b079](https://github.com/Mnigos/soonlane/commit/ff9b0796888dfa7d7814ff3bed84953e535e7c01))
- Read repeat rules typed in the task name ([3989ebd](https://github.com/Mnigos/soonlane/commit/3989ebd29e5c4539a10f75763888da397534b0a2))
- Open search as a palette with recent views and quick navigation ([73efb7e](https://github.com/Mnigos/soonlane/commit/73efb7e00d929b8f7a143adb0d4ce90ddd2535dd))
- Add tasks without a date and show them above Overdue ([b9de176](https://github.com/Mnigos/soonlane/commit/b9de176f45d7c6c4d0eb2313be59d581e7263de8))
- Show tasks without a date or project in an Inbox view ([d9318c9](https://github.com/Mnigos/soonlane/commit/d9318c933e6116cde6eb311d72ce8609088370b6))
- Import Todoist tasks without a date into the No date section ([d4d7e11](https://github.com/Mnigos/soonlane/commit/d4d7e11fa07eef556d82393df8e3b524839e9226))
- Keep the repeat rule of Todoist tasks the import can read ([a3ab399](https://github.com/Mnigos/soonlane/commit/a3ab3993495afe365d2343de1f89d10f6cb7bf08))
- Browse tasks completed on earlier days ([57b1d49](https://github.com/Mnigos/soonlane/commit/57b1d49f37e40fea2129e408f823f8fd4302bee0))
- Give a timed task a duration, shown as its time range and calendar event length ([d9c098f](https://github.com/Mnigos/soonlane/commit/d9c098ff7315b00a66ed6d8154de0febff81389d))
- Offer the Todoist import in a new account's empty Upcoming ([f0329f7](https://github.com/Mnigos/soonlane/commit/f0329f76680f39e29885512741a12749f0a05899))
- Break a task into subtasks and see them under it and on their days ([0cea6fa](https://github.com/Mnigos/soonlane/commit/0cea6fa049b2219697d25e48734e06b66b999802))
- Keep Todoist subtasks under their tasks when importing ([3d890ca](https://github.com/Mnigos/soonlane/commit/3d890cad7a547fa34916cb7b3d3950c460ed2711))

### Bug fixes › desktop

- Provide the host ports before the Dock badge sync reads them ([ae1618d](https://github.com/Mnigos/soonlane/commit/ae1618d7bfc145afcaf07223d0e205e60e1877eb))
- Count a proxy's 502 to 504 as no connection and bound each reconnect ping ([3a910d1](https://github.com/Mnigos/soonlane/commit/3a910d10e6a689c8cdaa4fc1b0e4f8b2719b71d3))
- Validate versions as SemVer, keep the minimum on deploy and check support offline too ([962614c](https://github.com/Mnigos/soonlane/commit/962614c976f64f059e091f291c73f90afb461668))
- Ship releases at their own version and report updates that fail to install ([7ff4985](https://github.com/Mnigos/soonlane/commit/7ff4985fce4fd27c23e00b3160ddd2eae6ad0eef))
- Hold the Quick Add hot key exclusively and register it on the main thread ([daa2207](https://github.com/Mnigos/soonlane/commit/daa2207ef17cd20755b3bfd7a98c21a14f7a8909))
- Wait for the update download however long it takes before restarting ([0c838b6](https://github.com/Mnigos/soonlane/commit/0c838b6159a489e8513bb6619ca4db0332daa36a))

### Bug fixes › identity

- Stop the desktop sign-in page from handing a code to another app on a phone ([25c521b](https://github.com/Mnigos/soonlane/commit/25c521b0086c5b983b0696ceb8008c42d867f07e))

### Bug fixes › site

- Stop the landing page from jumping on load when signed in ([3fb96dc](https://github.com/Mnigos/soonlane/commit/3fb96dc5fab0f480f6a8a03a5e3b94e45fb59989))
- Say that tasks are stored on Railway Postgres in Amsterdam ([30f654b](https://github.com/Mnigos/soonlane/commit/30f654b2770a1b49ad3a40afe5860bb8e9926e8c))

### Bug fixes › tasks

- Show today's day in the date picker in a brighter red that is easier to read ([1791a51](https://github.com/Mnigos/soonlane/commit/1791a519a829d804eb12ecf55a0d3fff10ce1b4c))
- Keep Import from Todoist in the user menu after cancelling an import ([3cc2811](https://github.com/Mnigos/soonlane/commit/3cc28111e520e8fe607efe9bae54c0ae5618114d))
- Start a repeat typed on a task without a date today instead of failing to save ([a83f4d4](https://github.com/Mnigos/soonlane/commit/a83f4d4f3ef0aa4bb7667ad3305462e8a7a262ae))
- Keep changes made in another tab when editing a task ([bd1ea99](https://github.com/Mnigos/soonlane/commit/bd1ea99a3f16a72919f179828183a100b0b5f2bd))
- Close the Add task form after a task is added ([e9149d1](https://github.com/Mnigos/soonlane/commit/e9149d16b20e4a6be8de41854b7e480c690c628b))
- Keep the Task completed toast and its Undo after a goal edit completes a task ([fefcc1a](https://github.com/Mnigos/soonlane/commit/fefcc1ad24ccbb0a59c38d34cdfbdad5127748eb))
- Hide the section chevrons under the Upcoming header while scrolling ([0c825b5](https://github.com/Mnigos/soonlane/commit/0c825b55585b71a4ccceee1a6515e44016529e84))

## [0.1.0](https://github.com/Mnigos/soonlane/releases/tag/v0.1.0) - 2026-11-11

The first release of Soonlane, a personal task list built around the days ahead. It runs on the web and as a Mac app.

### Tasks

- Plan your days in Upcoming: a week strip, an Overdue section and one section per day that keeps loading as you scroll. Today shows only what is overdue and due today.
- Add a task from the sidebar or from the Add task row under any day. Type a date like "fri" or "14 Nov" in the date picker, and type p1 to p4 in the task name to set its priority.
- Repeat a task on a schedule, or give it a goal like 50 push-ups and log progress from its row.
- Edit, reschedule or delete a task from its "…" menu, move every overdue task to one day at once, and undo a completion.
- See what you finished today in a collapsed section above Overdue.

### Labels

- Tag tasks with labels while you add or edit them, and open a label from the sidebar to see its open tasks by day.
- Rename, recolor and delete labels from their menu in the sidebar.

### Calendar

- See your open tasks in Apple Calendar or another calendar app through a private link, which you can replace or revoke at any time.

### Mac app

- The Mac app shows your list in its own window and signs you in through your browser.
- Open Quick Add with ⌥Space from any app, and see on the Dock how many tasks are overdue or due today.

### Account and website

- Sign in with Google, and delete your account with all its tasks.
- A homepage, privacy policy and terms, a blog with an RSS feed, this changelog, and Privacy choices in the footer.

### Features › blog

- Add the blog with post pages, RSS feed and sitemap entries ([ecd46bc](https://github.com/Mnigos/soonlane/commit/ecd46bcc3439cdf579ef2ebe84ef16fe14a66096))
- Draw a share image for every post at build time ([f8d8162](https://github.com/Mnigos/soonlane/commit/f8d816232ae38cbef68e39b6a2c66db83238dcfd))
- Publish the Why Soonlane post ([9de2f84](https://github.com/Mnigos/soonlane/commit/9de2f84b8dade120d6df7b6f3bc11b647cd44d4f))

### Features › changelog

- List stable releases on a prerendered /changelog page ([7799b44](https://github.com/Mnigos/soonlane/commit/7799b44db1c91e98ebf7d15230dbad9497f0c0c5))

### Features › consent

- Offer Privacy choices in the site footer and link the policy ([611205a](https://github.com/Mnigos/soonlane/commit/611205a32e579a5753d06eeefb418bf2d793e721))

### Features › desktop

- Add the Electrobun macOS shell that loads the web app ([8e449ca](https://github.com/Mnigos/soonlane/commit/8e449cae3d35769cf508940c6d5ae709d0bb636f))
- Sign in through the system browser and a soonlane:// link ([38bb5d0](https://github.com/Mnigos/soonlane/commit/38bb5d040436bf2f6f27d42f71674e6c89fc23c8))
- Open Quick Add with a global shortcut and show today's count on the Dock ([2c73847](https://github.com/Mnigos/soonlane/commit/2c73847154875c3b3d8e82d18fa138b2ba556358))
- Open Quick Add from the File menu while Soonlane is in front ([a77bcc0](https://github.com/Mnigos/soonlane/commit/a77bcc046199f2c7de12b4f976bd4eda40276681))

### Features › identity

- Tell desktop users that sign-in arrives in the next update ([9f76983](https://github.com/Mnigos/soonlane/commit/9f769838af2d37a9f65c7fbc335fd9c24ce01728))
- Delete an account and all its tasks ([70c6041](https://github.com/Mnigos/soonlane/commit/70c6041d184ab58298c3ba869cdda81836ae70e8))
- Link the terms and privacy policy from the sign-in screen ([7731cb9](https://github.com/Mnigos/soonlane/commit/7731cb9985e4a8a14b5959bd8a8e9047c248da71))

### Features › labels

- Add per-user labels and assign them to tasks ([5d890f7](https://github.com/Mnigos/soonlane/commit/5d890f792fccb0bd86740bd00c818da84fb35bfb))
- Count open tasks per label ([f9ff66b](https://github.com/Mnigos/soonlane/commit/f9ff66b6106b30333525e35001ab4896aad26b69))
- Add the label route and the rename and delete mutations ([d7edaef](https://github.com/Mnigos/soonlane/commit/d7edaefa5c10fb947817447ca7f0252cd3f591fe))
- Show a label's open tasks at /labels/$name ([3c936a1](https://github.com/Mnigos/soonlane/commit/3c936a1e5140c6e757b4360e38ab2aa542906cfa))
- Change a label's color from its menu in the sidebar ([75383af](https://github.com/Mnigos/soonlane/commit/75383afa11d17f81cf81c1d40a47dbe7ac9b2af6))

### Features › shell

- Leave room for the traffic lights inside the desktop app ([94e4997](https://github.com/Mnigos/soonlane/commit/94e4997db749496d7d9e181cb2385695010a043d))
- Serve Upcoming at /app and Today at /app/today ([18c1a30](https://github.com/Mnigos/soonlane/commit/18c1a3071c09ae3b435b282663d215f3b436bf44))
- List labels in the sidebar ([a9d291a](https://github.com/Mnigos/soonlane/commit/a9d291accc14f94f715f006204bf1cf9a60192e9))

### Features › site

- Split public routes from session routes and prerender the homepage ([b433841](https://github.com/Mnigos/soonlane/commit/b4338412a3f5e145ac7dcb752b89b38d9b30db0e))
- Publish the privacy policy and terms ([ef9b068](https://github.com/Mnigos/soonlane/commit/ef9b0687c82bf255b20f3a03560026670f0b7deb))
- Add the site header, footer and Get started button ([efe0d74](https://github.com/Mnigos/soonlane/commit/efe0d743fb14aaace5375a660d6cc2680c0349c5))
- Build the full landing page with app screenshots ([bcbca3b](https://github.com/Mnigos/soonlane/commit/bcbca3bfa708af66c1aa9bcef5d61c92be11251a))
- Link the changelog from the site header and footer ([d637f9a](https://github.com/Mnigos/soonlane/commit/d637f9a08ad307d8f543c4faf5a0cf4e1289eeee))

### Features › tasks

- Navigate Upcoming by day and sync the week strip with the scroll ([5c370b8](https://github.com/Mnigos/soonlane/commit/5c370b809866df0edffe2f2f1652e1a74ba749f0))
- Add list, create, complete and uncomplete procedures ([fb37bb5](https://github.com/Mnigos/soonlane/commit/fb37bb5b22671825ce0bafd3e34dae785969ec85))
- Add tasks with quick add and complete them with undo ([6d17bb9](https://github.com/Mnigos/soonlane/commit/6d17bb9ab155f6cda17a5855b1ce547dafbb861e))
- Show the due date line like Todoist, colored by when it is due ([c1cb982](https://github.com/Mnigos/soonlane/commit/c1cb982f384875fe944b4dd153ad1835b72d110b))
- Replace quick add with Todoist's task composer card ([285be66](https://github.com/Mnigos/soonlane/commit/285be664ca8874839f07f3332fb22fcfb5690901))
- Add month grid, quick date and typed date helpers ([7f45023](https://github.com/Mnigos/soonlane/commit/7f45023e641643c26f1419718f1af90c68d75632))
- Open a Todoist date picker from the composer's date chip ([01870b3](https://github.com/Mnigos/soonlane/commit/01870b30e248e3deefe6b76a9058dde25c975283))
- Match Todoist's composer card, chips and priority menu ([103ace0](https://github.com/Mnigos/soonlane/commit/103ace0990cd9eceed30f5a33a6ddc503fdb3e2a))
- Match Todoist's date picker with scrolling months ([e5268d9](https://github.com/Mnigos/soonlane/commit/e5268d9048cea0dab08ffa98a435be0342798911))
- Dim the headings of days after today like Todoist ([587d1f0](https://github.com/Mnigos/soonlane/commit/587d1f0c528ffaf258167ccb4cb8bba19d228f6e))
- Keep loading upcoming days as the list scrolls ([d94b881](https://github.com/Mnigos/soonlane/commit/d94b88157252da007abc519c9547f9b76ba4100c))
- Edit a task in place from its row ([2e68daf](https://github.com/Mnigos/soonlane/commit/2e68daf2c0c0c0f876b09b8d1ccb81bc94a5ffdd))
- Reschedule every overdue task to a day in one action ([20eca31](https://github.com/Mnigos/soonlane/commit/20eca316479f6e28fa6828ac983eee812d50748e))
- Repeat tasks on a schedule like Todoist ([f5df382](https://github.com/Mnigos/soonlane/commit/f5df382dd51f1117c92fadd4390f3eca071cee8e))
- Save labels with a new task ([0eab801](https://github.com/Mnigos/soonlane/commit/0eab8019f73418c22bfa3f798b9778898a25a47f))
- Pick labels in the task composer ([34ec199](https://github.com/Mnigos/soonlane/commit/34ec19968a543a8ba7de29d64cb826f68d2440c6))
- Show labels on task rows ([ad25ca0](https://github.com/Mnigos/soonlane/commit/ad25ca04aff7be0eb6ac431659c29601f5127722))
- Drop the Reminders placeholder from the composer ([91c8969](https://github.com/Mnigos/soonlane/commit/91c896942bf62a319ca0470c68f7272c9b2566c2))
- Give a task a quantity goal and log progress from its row ([7b1bba6](https://github.com/Mnigos/soonlane/commit/7b1bba6388d1e2927e4383121455e130ff26a688))
- Move a repeating goal task to its next occurrence when the goal is reached ([54fac83](https://github.com/Mnigos/soonlane/commit/54fac83fc3ac81d492ac82e8f3d617dd0ef3f859))
- Show the tasks completed today in a collapsed section above Overdue ([a51edda](https://github.com/Mnigos/soonlane/commit/a51edda0e32e0ad41a3d9660784b0b7bd8775ff8))
- Delete a task from its row or the edit card after a confirmation ([9914f2f](https://github.com/Mnigos/soonlane/commit/9914f2f616fc281dbaa1dae95da82eddac5deb92))
- Change a task's labels when you edit it ([fa45455](https://github.com/Mnigos/soonlane/commit/fa4545527ee5f991540a5d8c1598598c9b0666f2))
- Show the chosen labels on the Labels chip in the task editor ([1a380ab](https://github.com/Mnigos/soonlane/commit/1a380ab47488fceebeb6fd2443211fc935e3545d))
- Set a task's priority by typing p1 to p4 in its name ([d954ff3](https://github.com/Mnigos/soonlane/commit/d954ff37f7f4575a1709ffad37a789e27489b513))
- Highlight the typed priority word in the task name ([8709b60](https://github.com/Mnigos/soonlane/commit/8709b60f00403876227638ef0413dd373a1df005))
- Change or remove a task's goal when you edit it ([941ca7f](https://github.com/Mnigos/soonlane/commit/941ca7f2d8df6aea408f677d93ed1ac864080dbc))
- Edit a task and set its date or priority from its "…" menu ([ba478d5](https://github.com/Mnigos/soonlane/commit/ba478d5b4c986f5758a2dca44036311e8966857b))
- Open a task's edit card from its "…" menu instead of a pencil button ([09a8b51](https://github.com/Mnigos/soonlane/commit/09a8b51b0083df4142430621a71e5061490a166c))
- Show your open tasks in Apple Calendar through a private link ([793171d](https://github.com/Mnigos/soonlane/commit/793171d987f28a5dbdf99cfa55cd36f8341c1887))

### Bug fixes › blog

- Line the share image logo up with the title ([915cb4e](https://github.com/Mnigos/soonlane/commit/915cb4e1bc710c91086fb473f43d2c78e0094787))

### Bug fixes › changelog

- Leave internal work out of the changelog ([2b6032c](https://github.com/Mnigos/soonlane/commit/2b6032c1c5d0fd83d4c3bcab94ee4e3209a5e277))

### Bug fixes › consent

- Stop the consent banner from showing again after a choice and shifting the page ([2701601](https://github.com/Mnigos/soonlane/commit/270160107983a591cdbde198a73fd8b4a90303b1))

### Bug fixes › desktop

- Track the window frame in event order inside the callbacks ([fbcaf17](https://github.com/Mnigos/soonlane/commit/fbcaf1774063f3fb973c488cced74e707a04ee48))
- Set the Dock badge entirely on the AppKit main thread ([8500aaa](https://github.com/Mnigos/soonlane/commit/8500aaa81c54abf11d485841c5352767b3d0cde1))

### Bug fixes › identity

- Sign in with Google again before deleting from the desktop app ([e85ba55](https://github.com/Mnigos/soonlane/commit/e85ba5515fc2b9d6f5ec4fa996c32c4600a37ca8))

### Bug fixes › labels

- Return a task's labels after an edit ([e3aff18](https://github.com/Mnigos/soonlane/commit/e3aff18e14d15d76d1c16041e153fc9521914085))
- Keep sidebar counts visible on touch and match the open view by name case ([b13f1e2](https://github.com/Mnigos/soonlane/commit/b13f1e24ab729e6b96ecd650714b583633818061))
- Ignore a second save while the label is saving ([6bb754a](https://github.com/Mnigos/soonlane/commit/6bb754a0b3f1f9b68263d0cba6f58155db3525bf))
- Ignore a second save before the first one starts ([3d428e7](https://github.com/Mnigos/soonlane/commit/3d428e740a87cd8aa4ac894f609d600732f21e66))
- Serve the label route under /app with the other views ([90a8ab9](https://github.com/Mnigos/soonlane/commit/90a8ab922cd27fa3955b761dabcedb0a0f829902))
- Show not-found when an open label was deleted elsewhere ([90a7a2a](https://github.com/Mnigos/soonlane/commit/90a7a2a5a7efb61c39ce7204618cbcc786ed94b2))
- Return focus to Add task after closing the composer in a label view ([32d104e](https://github.com/Mnigos/soonlane/commit/32d104e127ac0a1fecfd6f3df4844635624956b6))
- Refresh label views with explicit query keys ([42c354c](https://github.com/Mnigos/soonlane/commit/42c354c3425d0477b87df20dc6f1a280a1ab1f73))

### Bug fixes › shell

- Collapse the sidebar to an icon rail without moving the column ([81ee52b](https://github.com/Mnigos/soonlane/commit/81ee52b79a61a5a5b3f2c73bb665127dd4deaa3d))
- Keep the navigation visible when a page fails to load ([105cf67](https://github.com/Mnigos/soonlane/commit/105cf67178a79e7ecc8208d4f5f49628096444a3))

### Bug fixes › site

- Prerender from the build's own preview server ([f302e6a](https://github.com/Mnigos/soonlane/commit/f302e6aa67b2450bd908108b9b3556fee65fb6bf))
- Escape < in JSON-LD scripts ([a999675](https://github.com/Mnigos/soonlane/commit/a99967539662d977719484905d9bdaf3dc56b26b))
- Reset Get started after returning from the back/forward cache ([bbf07b1](https://github.com/Mnigos/soonlane/commit/bbf07b15e07148ec53a473e06955aa70945045e3))
- Keep the bfcache reset until the page is restored ([2761b78](https://github.com/Mnigos/soonlane/commit/2761b78b047c48ce302e8cf6316529d5ea01dff6))
- Refresh the header hint when the tab becomes visible ([6aea42e](https://github.com/Mnigos/soonlane/commit/6aea42ee382bc493cfa72f995ee2c908ff1aa931))
- Keep the page links out of the header on phones ([522e721](https://github.com/Mnigos/soonlane/commit/522e7217bffea3ffe1e130df85719465356aaf75))
- Serve robots.txt, sign-in and the app again on production ([824024c](https://github.com/Mnigos/soonlane/commit/824024c46633f47584b64ad121ad64297823101c))
- Stop the site from staying broken after an update ([890b501](https://github.com/Mnigos/soonlane/commit/890b501a7d0866ee30f2663b4040a92c7f5708df))

### Bug fixes › tasks

- Keep the Overdue chevron off the screen edge on phones ([6b62776](https://github.com/Mnigos/soonlane/commit/6b627768e9008db707825b644d2e0bd4c03475ff))
- Keep a bottom-clamped selected day active across resizes ([ce25fc8](https://github.com/Mnigos/soonlane/commit/ce25fc8d7e4f51561a5c64c38f072782bd3cc0e4))
- Reset the cancelled frame when the active day tracker unsubscribes ([401fe76](https://github.com/Mnigos/soonlane/commit/401fe7603744c8e3e55e81abf68e744350624c3c))
- Name the active day on the Upcoming today button ([8a38f50](https://github.com/Mnigos/soonlane/commit/8a38f50101cddb50f0129c6dcab9044bf6881df7))
- Cancel the composer with Escape from its Cancel and Send buttons ([5b978e3](https://github.com/Mnigos/soonlane/commit/5b978e382a034a4ae4b4182b9c770d9558037a47))
- Return focus to the opener when the add task dialog closes ([11f4f5b](https://github.com/Mnigos/soonlane/commit/11f4f5bacb15bf77772a4cae104b69df0b0c86b9))
- Send one create request per composer submit ([5bf403d](https://github.com/Mnigos/soonlane/commit/5bf403db1bb929203755b2c184c980f9bdd145f1))
- Show no date found for a typed date with an invalid month ([cf11259](https://github.com/Mnigos/soonlane/commit/cf112592f8c30b47d38bf0ba10336fae74694c40))
- Let the last upcoming days scroll up under the header ([2acbed1](https://github.com/Mnigos/soonlane/commit/2acbed1c4f6cf1610ab9c1b28856304fd9feced0))
- Put back only the failed task when completing fails ([22b103b](https://github.com/Mnigos/soonlane/commit/22b103b6b7c7ca323f819e55101b0fd7bcf3eea3))
- Keep the requested day until a slow smooth scroll ends ([37048ad](https://github.com/Mnigos/soonlane/commit/37048ad8be8a229d8e93a90d7b95fbe488b7bcf3))
- Open the date picker above its chip ([c400bc9](https://github.com/Mnigos/soonlane/commit/c400bc98c2106c1ba85cbf9d0341a4bcdbf289c8))
- Grow the date picker's months up to ten years ahead ([5bebeec](https://github.com/Mnigos/soonlane/commit/5bebeecd837141aa3841e30c67c48a5366572596))
- Keep the calendar's tab stop through fast scrolls and far dates ([bc2187f](https://github.com/Mnigos/soonlane/commit/bc2187f3dc1aabb2dd501b9c2c1fa0924a239811))
- Return focus after closing the task composer ([6c31dbf](https://github.com/Mnigos/soonlane/commit/6c31dbf713a6406c005dfbea0f13e5c7c4775b83))
- Keep label picks while a label is being created ([af5ae0c](https://github.com/Mnigos/soonlane/commit/af5ae0cf3113f4be6c78fd126b7e47879245482e))
- Clear a failed label create when the picker opens ([b48f3a7](https://github.com/Mnigos/soonlane/commit/b48f3a7d86d1d5b7a9ff177d703f1a409c6cc563))
- Follow label renames and deletes in an open composer ([744385c](https://github.com/Mnigos/soonlane/commit/744385c73f1aa550f5929c6139778b5357aa2fe5))
- Refresh the lists when two goal logs settle in the same tick ([1b133e1](https://github.com/Mnigos/soonlane/commit/1b133e18e3f9213ff570e343e33ab5729aee6631))
- Keep task titles and goal text out of replay-visible attributes ([4978e49](https://github.com/Mnigos/soonlane/commit/4978e494ee70d3dfb608e2a51b9bdd1067007d9c))
- Keep long goal labels inside the composer on narrow screens ([ee3c7b0](https://github.com/Mnigos/soonlane/commit/ee3c7b02e6c069f0ce9e3389977028bfa49e2793))
- Save edits to a task in the web app ([c3504e1](https://github.com/Mnigos/soonlane/commit/c3504e1e7fb75a6da448dff678068911ec8669e6))
- Close the open task editor when you start adding or editing another task ([f3537cd](https://github.com/Mnigos/soonlane/commit/f3537cd2894da531b349947cc77ba66d63cb2b46))


