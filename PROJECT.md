# CollabMusic

## Goal

CollabMusic is an online community and studio for musicians.

A musician who has an unfinished song can find a singer or a player for it, and they record it together from home, in the browser. The finished song is published with every musician's name on it.

In one line: **Find musicians. Finish your song together.**

Who it is for: singers, players, songwriters and producers who do not have a band near them.

## How it works for a musician

1. **Post your song.** Upload what you have and say which part is missing.
2. **Choose a musician.** Musicians answer. Listen to them and pick one.
3. **Record together.** Everyone records from home, in the browser. Nothing to install.
4. **Share the song.** Publish it for everyone to hear. Every musician gets credit.

## Features

### Community
- **Profiles:** name, about text, instruments, genres, and up to 3 short audio samples so others can hear you play.
- **Find people:** search musicians by name, skill and genre; filter to people you follow.
- **Follow:** follow other musicians and see who follows you.
- **Collaboration posts:** post what your song needs (for example "need a singer"), filter posts by role and genre.
- **Requests:** ask to join someone's song with a short message; the owner accepts or declines. Accepting adds the person to the project.
- **Song feed:** published songs with play, likes and comments; filter to people you follow.
- **Home feed:** your current song and its next step, your recent projects, posts that match your skills, and new songs from the community.
- **Messages:** private one-to-one conversations.
- **Notifications:** requests, likes, comments and new followers.

### Studio (in the browser)
The studio is half of the product. Finding the musician is one half; the tools to record, edit and mix the song are the other.

- **Projects:** create a song project, rename and delete it. Change its tempo (by number or by tapping) and time signature at any time.
- **Record:** from the microphone, starting at the playhead while the song plays along. A click on every beat, a one-bar count-in, and a tuner. Recordings skip the browser's call filters. Or upload audio.
- **Edit:** move, trim, split, duplicate and reverse clips. Snap to the bar, the beat or a quarter beat. A bar ruler, five zoom levels, a loop, and undo and redo.
- **Mix:** a channel for every track with volume, pan, mute, solo, a level meter, three-band tone, compressor, drive, reverb, an echo in time with the song, and fade in and out. Normalise sets a clip's volume from its loudest note. A limiter sits on the whole mix.
- **Clean up:** reduce steady noise, and remove vocals with a trained model (Demucs) that separates the voice from the instruments, on mono and stereo recordings. The result is a new track; the original stays.
- **Working together:** members see each other's changes live. Chat is saved with the song. Comments are placed at a moment in the song.
- **Finish:** download the mix as it sounds in the mixer, and publish the song to the community.
- **Added in the studio:** built-in instruments (electric piano, organ, bass, strings pad, drum kit) played from the screen, the computer's keys or a MIDI keyboard, with takes saved as audio; several clips on one line (`Track.lane`); a volume line drawn along a clip (`Track.envelope`); speed and pitch changes and mains hum removal in the audio service.
- **Not in the studio yet:** editing single notes after an instrument take, loading your own instruments or plug-ins, recording several inputs at once, changing the tempo part-way through a song.

### Accounts and plans
- **Sign up and sign in** with email and password. Only signed-in members can use the community and studio.
- **Access rules:** only members of a project can open it, change it or hear its audio.
- **Plans:** Free (start songs, join songs, publish, 3 audio samples) and Pro (everything in Free, plus priority in people search, full-quality downloads, email support). The prices used so far, ₹0 and ₹399 a month, were placeholders.

## Plan

### Build order
1. Accounts, profiles and people search.
2. Collaboration posts and requests.
3. The shared studio: tracks, recording, editing, live sync.
4. Publishing, the song feed, likes and comments.
5. Messages and notifications.
6. Plans and payments.

### Still to do
- **Audition on the real song:** let a musician record a short try over the actual song before the owner chooses.
- **Matching:** suggest musicians for a post from their skills and genres.
- **Splits:** agree shares of a song. (Credits are built: the publisher names each member and what they did.)
- **Invite links:** invite someone to a song by link.
- **Versions:** keep earlier versions of a song.
- **Public pages:** song and profile pages that can be opened without an account.
- **Email notifications.**
- **Reporting and blocking** for bad behaviour.
- **Real payments** for the Pro plan, and final prices.
- **Password reset.**

### Safety work before real users
Done:
- **Logins expire.** A login lasts two weeks. The site swaps a login in use for a fresh one once a day, so only someone who stays away for two weeks signs in again.
- **Repeated login attempts are limited.** Eight wrong passwords for one account, or thirty tries from one address, in fifteen minutes; new accounts are limited to twenty an hour from one address. Counted in memory, so a restart clears it.
- **Audio files are not open to anyone who has the link.** A track of a song in progress is sent only to the owner and members of that song, and new files get random names. A published song and a profile sample stay open, because they are there to be heard.
- **Members do not see each other's email addresses.** The server no longer sends them; members are shown by profile name.

Still to do:
- Deleting a project should also delete its audio.
- Remove the demo login.
