# CollabMusic website: plan, copy and design

Source: `PROJECT.md`. Nothing here goes beyond it. Where the note is silent, the item is listed under "Open questions" and left off the site.

---

## Phase 1: Discovery and plan

### Purpose
Let a musician with an unfinished song find the person it is missing, and finish it with them online.

### Audience
Singers, players, songwriters and producers who do not have a band near them.

### The feeling
Calm and sure. "This is a serious place to finish a song, and I can see exactly how it works."

### The one action
Create a free account and start a first song.

### Assumptions I made (you were not asked)
1. The first step is a free account. It is real, it works today, and it costs nothing.
2. The Pro price is not shown. The note says ₹0 and ₹399 were placeholders, so Pro reads "price not set yet".
3. The demo login is not on the site. The note lists it for removal.
4. People and songs in pictures are not invented. Product pictures use parts ("Guitar", "Voice"), not made-up musicians.
5. Unfinished things are named on the site. The note's "still to do" list becomes a "not here yet" block.
6. No credit promise is made. The note says every musician gets credit, but the product publishes a song under one name, and the note itself lists "credits and splits" as still to do. So credits are listed as "not here yet".
7. No privacy promise is made beyond the note. It says only members can open a project, and also says audio links are not yet protected. So the site promises the first and not the second.

### Open questions (left off the site until answered)
- Who is behind CollabMusic? There is no founder name or story in the note, so there is no "who we are" section.
- Is there a contact email? None is given, so the footer has none.
- Final Pro price and what is charged for.
- A real domain. The server address is still `localhost`.

### Sitemap
| Page | Path | Job |
|---|---|---|
| Home | `/` | Explain the offer and lead to a free account |
| Plans | `/plans` | Show what Free includes and what Pro will add |
| Join | `/join` | Create an account |
| Sign in | `/login` | Return to your work |
| Home feed | `/community` | Your song's next step, and what is new |
| People | `/community/people`, `/community/people/[id]` | Find and hear musicians |
| Collaborations | `/community/collabs` | Posts that need a part; requests to join |
| Songs | `/community/songs` | Published songs: play, like, comment |
| Messages | `/community/messages`, `/community/messages/[id]` | Private conversations |
| Notifications | `/community/notifications` | Requests, likes, comments, followers |
| My profile | `/community/profile` | Name, skills, genres, audio samples |
| Projects | `/dashboard` | Your songs |
| Studio | `/studio/[id]` | Record, edit, publish |

Cut: a separate About page. Its content (why, who for, promises) does its job better on the home page, and there is no founder story to fill it.

### Journeys
1. **Has a song:** Home → Join → set up profile → new project → studio → post what is missing → accept a request → record → publish.
2. **Has a skill:** Home → Join → profile with samples → Collaborations → ask to join → studio.
3. **Returning:** Sign in → Home feed → open the song.

### Home page sections, in order
| # | Section | Job | Why here |
|---|---|---|---|
| 1 | Hero with track sheet | Say what this is in one sentence and show it | First screen must explain the product without a click |
| 2 | The problem | Name the moment a song gets stuck | A visitor who recognises it keeps reading |
| 3 | How it works | Four steps, each shown on the sheet | Answers "what would I actually do?" |
| 4 | What is included | Community and studio features, in plain lists | Proof by substance, since there are no clients to quote |
| 5 | What we promise | Three commitments we can keep today | Trust without testimonials |
| 6 | New, and what is not here yet | Say it is new; list what is missing | Honesty is the strongest signal a new product has |
| 7 | Questions | Remove likely doubts | Last thing before deciding |
| 8 | First step | Free account, on the sheet's open line | The page ends where the product begins |

Not included, by rule: testimonials, logos, numbers, ratings, case studies. A reserved slot sits between 5 and 6 for testimonials later; it needs no redesign.

---

## Phase 2: Copy

### Navigation
How it works · What is included · Plans · Sign in · **Start a song**

### Hero headline: three options
1. **Find the musician your song is missing.** (recommended)
2. Your song is one part short. Find who plays it.
3. Find musicians. Finish your song together.

Recommended: option 1. It names the visitor's exact problem and the outcome in seven words, and no other kind of company could use it.

### Home
**1. Hero**
- Headline: Find the musician your song is missing.
- Body: CollabMusic is an online community and studio for musicians. Post your unfinished song, choose who plays the missing part, and record it together from home.
- Button: Start a song, free
- Link: See how it works
- Sheet caption: Example of a song in progress.

**2. The problem**
- Label: Why this exists
- Statement: Most songs stop in the same place. The guitar is recorded. The words are written. The singer, or the drummer, does not exist yet.
- Body: CollabMusic is for singers, players, songwriters and producers who do not have a band near them.

**3. How it works**
- Heading: From an unfinished song to a published one
- 01 Post your song. Upload what you have and say which part is missing.
- 02 Choose a musician. Musicians answer. Listen to them and pick one.
- 03 Record together. Everyone records from home, in the browser. Nothing to install.
- 04 Share the song. Publish it for the community to hear.

**4. What is included**
- Heading: A community to find people. A studio to finish with them.
- Community: Profiles with up to three audio samples · Search by name, skill and genre · Posts that say what a song needs · Requests you accept or decline · A feed of published songs · Private messages · Notifications
- Studio: One track for each part · Upload audio or record from your microphone · Move, trim and split clips · Remove vocals and reduce noise · Live changes, chat and timed comments · Download the mix · Publish to the community

**5. What we promise**
- Heading: Three things we can promise today
- Your project is members only. Only people you accept can open or change it.
- Free to start. Start songs, join songs and publish on the Free plan.
- Nothing to install. The studio runs in your browser.

**6. New**
- Heading: CollabMusic is new
- Body: You would be among its first musicians. That means a small community for now, and a product that is still being built. This is what is not here yet.
- List: Credits for every musician on a published song · Email notifications · Password reset · Song and profile pages you can open without an account · Invite links · Earlier versions of a song · Paid plans
- Note: We will add to this page as each one arrives.

**7. Questions**
- Do I need a finished song? No. Upload what you have, even one part.
- Do I need to install anything? No. Recording and editing happen in your browser.
- What does it cost? The Free plan lets you start songs, join songs and publish. A Pro plan is planned; its price is not set.
- Who can hear my unfinished song? The members of the project. You choose them.
- I do not write songs. Can I join? Yes. Add your skills and samples to your profile, then ask to join a song that needs you.
- What can I record with? Your microphone, or upload audio you recorded elsewhere.

**8. First step**
- Heading: Your part is open.
- Body: Create a free account and start your first song.
- Button: Start a song, free

**Footer**
CollabMusic. An online community and studio for musicians. · How it works · Plans · Sign in · Start a song

### Plans
- Title: Plans
- Intro: Start on Free. Pro comes later.
- Free: Start a song and find people for it. · Start songs and record in the browser · Join songs that accept you · Publish to the community · Three audio samples on your profile · Button: Start a song, free
- Pro: For musicians who want more from the studio. · Everything in Free · Vocal removal and noise reduction on every track · Priority in people search · Full-quality downloads · Support by email · Status: Price not set yet. Not on sale.

### Join
- Title: Start a song
- Body: Create a free account. It takes a minute.
- Labels: Email · Password (hint: At least 6 characters)
- Button: Create account · Busy: Creating your account…
- Link: Already have an account? Sign in
- Errors: Enter your email. · Enter a password of at least 6 characters. · That email already has an account. Sign in instead.

### Sign in
- Title: Welcome back
- Labels: Email · Password · Button: Sign in · Busy: Signing in…
- Error: That email and password do not match.
- Link: New here? Start a song

### App: headings and empty states
| Page | Heading | Empty state |
|---|---|---|
| Home feed | Welcome, {name} | You have no songs yet. Start your first one. |
| People | Find a musician | No musicians match. Try fewer filters. |
| Collaborations | Songs that need a part | No open posts yet. Post what your song needs. |
| Requests | Asking to join your songs | No requests yet. |
| Songs | Published songs | Nothing published yet. Yours could be first. |
| Messages | Messages | No conversations yet. Message a musician from their profile. |
| Notifications | Notifications | Nothing new. |
| Profile | Your profile | Add a sample so people can hear you. |
| Projects | Your songs | No songs yet. Start one. |

Shared states: Loading… · Something went wrong. Try again. · Saved. · Deleted.

### Page titles and descriptions
- Home: "CollabMusic: find the musician your song is missing" / "An online community and studio for musicians. Post your unfinished song, choose who plays the missing part, and record it together from home."
- Plans: "Plans · CollabMusic" / "Start on the Free plan. A Pro plan is planned; its price is not set."
- Join: "Start a song · CollabMusic" · Sign in: "Sign in · CollabMusic"

---

## Phase 3: Design direction

### Three directions

**A. Track sheet (chosen)**
- Mood: the paper sheet a studio keeps for each song: ruled lines, part names, take marks. Quiet, exact, made by people who record.
- Type: Source Serif 4 for headlines, IBM Plex Sans for text, IBM Plex Mono for sheet labels and times.
- Colour: paper `#F7F5F0`, sheet `#FFFDF9`, ink `#17171A`, muted `#6B6862`, rule `rgba(23,23,26,0.14)`, record red `#C2371F`.
- Grid: 12 columns, hairline rules, left-aligned, uneven splits (5/7, 4/8).
- Imagery: the product drawn as a track sheet. No photographs, because there are none that are ours.
- Signature idea: every song is a ruled sheet, and the missing part is an empty line marked "open" in red. The red is used for nothing else except recording and errors.

**B. Liner notes**
- Mood: the credits inside a record sleeve. Large serif, long credit lists, lots of paper.
- Type: Source Serif 4 throughout with small caps.
- Colour: off-white, ink, one ochre.
- Signature idea: every page ends in credits.
- Not chosen: beautiful for the published song, but it does not show the work of finding someone.

**C. Control room**
- Mood: a mixing desk at night. Deep neutrals, meters.
- Colour: near-black `#121214`, bone `#EDE9E1`, signal green.
- Not chosen: you have said more than once that you do not want dark pages.

A is chosen because it is drawn from the subject itself, it shows the product on the first screen, and it fails the logo-swap test for any other company.

### Design system

**Type scale** (ratio 1.25, base 16px)
| Token | Size | Use |
|---|---|---|
| `--t-1` | 12.8px | Mono labels, captions |
| `--t0` | 16px | Body |
| `--t1` | 20px | Lead text |
| `--t2` | 25px | Small headings |
| `--t3` | 31px | Section headings (phone) |
| `--t4` | 39px | Section headings |
| `--t5` | 49px | Hero (phone and tablet) |
| `--t6` | 61px | Hero (desktop) |

Headlines: Source Serif 4, weight 400, tight leading. Text: IBM Plex Sans 400/500. Labels: IBM Plex Mono, uppercase, wide spacing. Line length is held near 60 characters.

**Colour tokens**
| Token | Value | Use |
|---|---|---|
| `--paper` | `#F7F5F0` | Page |
| `--sheet` | `#FFFDF9` | Sheets, inputs, cards |
| `--ink` | `#17171A` | Text, primary button |
| `--muted` | `#6B6862` | Secondary text |
| `--rule` | ink at 14% | Hairlines |
| `--rule-strong` | ink at 32% | Input borders, heavy rules |
| `--record` | `#C2371F` | Open part, recording, errors |
| `--record-soft` | `#F8E9E4` | Background behind an open part |

Contrast: ink on paper 16:1; muted on paper 5.1:1; record on paper 5.0:1; paper on ink 16:1. All pass AA.

**Spacing:** 4px base: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128. Sections use 96 to 160.

**Grid:** 4 columns under 768px (16px gap), 12 columns above (24px gap), page width 1200px, side margin 20px to 4vw.

**Borders, radius, elevation:** 1px hairlines. Radius 3px on controls, 0 on sheets and tables. No shadows on cards; one soft shadow on dialogs and menus only.

**Buttons** (44px high, 48px large)
- Primary: ink background, paper text. Hover: 85% ink. Active: moves 1px. Disabled: 40%.
- Secondary: sheet background, strong rule. Hover: paper.
- Text link: underlined, offset 4px. Hover: record red.
- Focus on everything: 2px ink outline, 2px offset.

**Inputs:** sheet background, strong rule, 3px radius, label above in text weight 500. Focus: ink border and outline. Error: record border and a message below.

**Cards:** a card is a sheet: sheet background, hairline, no shadow, no radius.

**Navigation:** public pages use a top bar with a hairline; the app uses a left rail on desktop and a bottom bar on phones.

**Motion:** 200 to 500ms, ease-out. Sheet rows rise in once. A recording dot pulses. Nothing moves for people who ask for reduced motion.

---

## Phase 4 and 5: what was built

**Public pages:** Home, Plans, Join, Sign in.
**Signed-in pages:** Home feed, People, a musician's page, Collaborations (posts and requests), Published songs, Messages, Notifications, Your profile, Your songs, Studio.

Every page has its own phone layout, plus tablet and desktop. Lists have loading, empty and error states. Forms have labels, messages for mistakes, and a busy state.

### Where the product does less than PROJECT.md says
These were found while building. The site copy was changed to match the product, not the note.
- **Credits:** a published song carries one name, the person who published it. The home page no longer promises credit for every musician.
- **Clean-up:** removing vocals or noise adds a new track; it does not replace the original. It is not limited to Pro.
- **Lines:** a line (a row of the sheet and a mixer channel) can hold several clips. A split and a duplicate stay on the line; a clip can move to another line or get its own. Volume, pan, mute, solo and the sound controls belong to the line; position, trim, fades and the volume line belong to the clip.
- **Volume line:** points drawn along a clip, from silent to twice as loud. It is heard in playback and in the downloaded mix.
- **Speed, pitch and hum:** done by the audio service; each adds a new track. Hum removal says so when it finds no hum.
- **Instruments:** five built-in instruments made with Web Audio, played from the screen, the computer's keys or a MIDI keyboard. A take is saved as audio on a new track; single notes cannot be edited afterwards.
- **Chat in the studio is not saved.** (Fixed in round 2: chat is saved.)
- **Tempo cannot be changed** after a song is created. (Fixed in round 2.)
- **Home feed:** it shows your most recent song, not "its next step"; the server does not say what the next step is.
- **Comments in the studio cannot be deleted.**

## Phase 6: checks and self-critique

### Checks run
- 42 browser checks pass: the whole journey from the home page through join, profile, people, asking to join, accepting, messages, songs, the studio (play, pause, clean-up options, members) and sign in, plus ten pages measured at phone width.
- 50 server checks pass.
- Type check and lint: clean.
- Photographed at 390, 820 and 1440 to 1470 pixels wide: no sideways scrolling, no page errors.
- Contrast (AA): ink on paper 16:1, muted on paper 5.1:1, red on paper 5.0:1.
- Keyboard: skip link, visible focus on every control, native buttons, links, dialogs and disclosure.
- Motion: one short rise on first load; everything stops for reduced-motion settings.

### Not checked
- Recording from a real microphone, and listening by ear.
- Vocal removal and noise reduction end to end (the options open; the processing was not run).
- Two people in the same studio at once.
- A screen reader.
- Real load speed on a slow connection; only local timings were taken.

### The five weakest points, and what was done
1. **Dimmed steps failed contrast.** In "How it works" the steps not in view were faded to 40%. Now all steps stay at full contrast and the current one gets a dark rule.
2. **The red lost its words on phones.** The open line showed only a dashed rule. The words ("Needs a singer", "Recording") now show at every size.
3. **No navigation on phones.** The public top bar had only a logo and a button. It now has a menu with every link.
4. **Red was used for three things.** Empty lists and unread counts were red, which weakened "red means an open part". Both are now neutral.
5. **An untrue promise.** "Every musician is credited" was on the home page, but the product credits one person. The promise was removed and credits were added to "Not here yet".

Also fixed: a skip-to-content link, and the questions list no longer uses the word "Open" as its toggle.

### Still weak (honest list)
- The public site has four pages and no imagery beyond the track sheet. It is deliberate, but it is plain.
- There is no "who is behind this" section, because that information was not given.
- The studio on a phone works but is cramped; dragging a clip and scrolling the timeline compete for the same gesture.
- The server address is fixed to `localhost`, so this cannot be put online as it is.


## Round 2: the studio tools (31 December 2026)

The product is two halves: finding the musician, and the tools to record, edit and mix the song. This round built the second half and closed the gaps listed above.

### Built
- **Mixer:** a channel for every track (volume, pan, mute, solo, meter, three-band tone, compressor, drive, reverb, tempo-timed echo, fades), a limiter and a meter on the whole mix. Playback and the downloaded mix use the same audio code, so the file sounds like the studio.
- **Editing:** duplicate, reverse, normalise, snap to bar, beat or quarter beat, a bar ruler, five zoom levels, loop, undo and redo (100 steps), keyboard shortcuts.
- **Recording:** a click, a one-bar count-in, a tuner, call filters switched off, 256 kbit/s, and the start-up delay trimmed off each take.
- **Song settings:** tempo (by number or tap) and time signature can change after the song is created.
- **Clean-up service rewritten.** The old one was a blur filter. Noise reduction now learns the steady noise and turns it down; vocal removal takes the middle out of a stereo recording between 120 Hz and 9 kHz and refuses mono recordings with a plain reason.
- **Chat is saved** with the song.
- **Public page "The studio"** (`/tools`): a working mixer channel and the tuner, with no account, then every tool in plain words, the keyboard shortcuts, and what the studio does not do yet.
- **Phone studio:** one header row with Mix and Menu, a scrolling tool row, mute and solo on each line, the mixer as a full-screen sheet. A finger scrolls the sheet; a clip moves only after it is selected.
- **Going online:** every address comes from the environment (`.env.example` in the root, `server/` and `ai-service/`). The README lists the steps and three things to settle first.

### Checks run (222 pass, 0 fail)
- Server: 50. Site journey: 42.
- Tools: 40. The downloaded mix was measured: pan left silences the right speaker, a fade in is quieter at the start, half the fader is half as loud, low boost raises a 220 Hz note, reverb and echo ring on after the last note, drive does not clip the file.
- Recording, tuner, clean-up: 17. A simulated microphone played a 440 Hz note; the saved take held 3 s of 440 Hz, the count-in was trimmed, the tuner read A4, 440.0 Hz, 0 cents. Noise reduction made hiss 14 dB quieter and kept the note within 1 dB. Vocal removal made the middle voice over 30 dB quieter and kept bass and both sides within 1 dB.
- Five members: 24. Four windows open at once and a fifth later: mute, volume, mixer settings, duplicate, delete, tempo, chat with unread counts and timed comments all reached everyone; two members changing different controls at the same moment both kept their change; the late member got the same song and the saved chat; a non-member got nothing.
- Accessibility and phone: 49. Automated WCAG 2.1 A and AA rules on 14 pages and 4 windows, every control named, Tab order with a visible focus ring, every phone control at least 40 px.

### Still not checked
- A person listening by ear, and a real microphone in a real room. The numbers show the sound is right; they do not show it is pleasant.
- A real screen reader (VoiceOver, NVDA). The automated audit is not the same thing.
- Timing between a take and the backing track on real hardware. The delay is estimated from what the browser reports.
- Real singers and real noise in the clean-up. It was tested on made signals.

### Still weak
- Vocal removal now uses the Demucs model (added after round 2). Measured on a real voice over a made backing: the voice came out 30 dB quieter in mono and in stereo. It has not been tried on real songs, and a quiet trace of the voice can remain.
- Two members moving the same control at the same moment: the last one wins.
- Deleting a track cannot be undone.
- The clean-up service has no login.
- Uploaded audio is kept on the server's own disk.

## Round 3

- **Credits are built.** The publisher names each member of the song and what they did. Only members can be credited. Each is told, the song shows under "Played on" on their page, and they can remove their own credit. The home page says so; "credits" left the not-built list.
- **Sign-in and join pages:** the form on a sheet on the left, and on the right the track sheet it fills in. Line 01 is the person: open, then recording, then ready.
- **Why this exists:** three ruled lines (recorded, written, open) in place of one large paragraph.
- **What is included:** both sheets share one set of rows, so the lines sit level. Heading, then lead, like every other section.
- **Three things you can count on:** Free first, then privacy, then nothing to install.
- **"CollabMusic is new":** the long not-built list left the page. It is now two answers in Questions.
- **Demo accounts:** `scripts/demo-accounts.mjs` and `NEXT_PUBLIC_DEMO=1`, for local checking only.

## Round 4

- **Password reset:** `/forgot` asks for the email, `/reset` sets the new password. Same frame as sign-in. The answer never says whether an account exists. Needs SMTP on a live site.
- **Public song page:** `/songs/[id]`, open to anyone with the link. Title, player, credits, description, and one action: start a song. The publish window and the songs page now say a published song can be opened by anyone with the link.
