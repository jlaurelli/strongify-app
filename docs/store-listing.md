# Google Play store listing

Copy and prepared answers for the Play Console, so publishing is a matter of pasting. Nothing here has been submitted: there is no Play Console account yet. Keep it in step with the app: when a feature, permission or data flow changes, update this file and `docs/privacy-policy.md` together.

## Main store listing

**App name** (30 characters max): Strongify

**Short description** (80 characters max):

> Offline strength-training log: plan Routines, log Sets, see Personal Records.

**Full description** (4000 characters max):

> Strongify is a simple strength-training log for one lifter. Plan your Workouts as Routines, log each one Set by Set in the gym, and watch your Personal Records grow. It works fully offline, with no account and no ads.
>
> PLAN
> • Start with 74 built-in Exercises and 4 starter Routines: Push, Pull, Legs and Full Body.
> • Add your own Exercises and Routines, or edit the built-in ones.
> • Give each Exercise in a Routine its Target Sets, with weight and reps.
>
> LOG
> • Start a Workout from a Routine or from scratch.
> • Each Set is pre-filled from your Target Sets or from Previous, the matching Set from your previous Workout with that Exercise, so a tap is often all it takes.
> • Log weight × reps, bodyweight × reps, weighted bodyweight (Added Load × reps) or a timed hold.
> • Flag Warm-up Sets so they don't count towards your Personal Records.
> • A Rest Timer starts when you complete a Set: 3:00 by default, adjustable for each Exercise.
>
> PROGRESS
> • Personal Records for every Exercise: heaviest weight, best Estimated 1RM, most reps at a weight, longest hold and more.
> • Browse your Workout history and edit past Workouts.
>
> YOUR DATA STAYS YOURS
> • Everything is stored on your phone. No account, no server, no analytics, no tracking.
> • Switch between kg and lb at any time; every Set keeps the unit you entered it in.
> • Export a Backup to keep your data safe or move it to a new phone, and export your Sets as CSV for a spreadsheet.
>
> Dark theme by default, with light and system options.

**App category:** Health & Fitness

**Tags:** choose from Play's list when the listing is created (for example workout tracker, strength training).

**Contact details:** email `<contact email>` (the same placeholder as in the privacy policy). Website and phone are optional.

**Privacy policy URL:** needed, and it must be a public web page. The repository is private, so `docs/privacy-policy.md` has to be published somewhere public first (the app itself shows the same text under Settings > About).

## App content

### Privacy policy

The text is `docs/privacy-policy.md`; see the URL note above.

### Ads

**Does your app contain ads?** No.

### App access

**All functionality is available without special access.** There is no login.

### Content rating (IARC questionnaire)

- **Category:** All other app types (not a game, not social or communication).
- **Violence, sexuality, language, controlled substances, crude humour, gambling:** No to every question.
- **Users can interact or exchange content with each other:** No.
- **Shares the user's location with other users:** No.
- **Allows users to buy digital goods:** No.
- **Unrestricted internet access (web browser, search engine):** No.

Expected rating: Everyone / PEGI 3 / USK 0.

### Target audience and content

- **Target age groups:** 18 and over.
- **Appeals to children:** No. It is a training log for adults, with no child-oriented content, so it falls outside the Families policy.

### Data safety

Strongify collects no data and shares no data (ADR 0003: single user, on-device only).

- **Does your app collect or share any of the required user data types?** No.

With that answer the form skips the per-data-type questions. Why it is accurate:

- The app has no server, no analytics, no crash reporting, no ads SDK and no account. Data that never leaves the phone is not "collected" in Play's definition.
- Backups and CSV exports leave the app only when the lifter exports them and picks where to share the file. User-initiated transfers like this are not "sharing" in Play's definition.
- Android Auto Backup to the lifter's own Google account is run by Android, not by the app, and the app cannot read it.

Because nothing is collected, the questions about encryption in transit and data deletion requests do not apply.

### Health apps declaration

Strongify is a fitness app: if Play asks, declare activity and fitness tracking (strength training). It does not use Health Connect, sensors or any health data from other apps.

### Other declarations

- **News app:** No.
- **Government app:** No.
- **Financial features:** None.
- **COVID-19 contact tracing or status:** No.
- **Exact alarm permission:** `app.json` declares only `SCHEDULE_EXACT_ALARM`, which needs no declaration; `USE_EXACT_ALARM` (restricted by Play to alarm and calendar apps) was deliberately removed. The Rest Timer still works without On-time Alerts (this permission, denied by default on Android 14+), telling the lifter rest is over possibly late. Library permissions are merged in at build time, such as `POST_NOTIFICATIONS` from expo-notifications for the Rest Timer alert.

## Graphics

None of these exist yet. The app icon, adaptive icon and splash screen in `assets/images/` are still the Expo template placeholders and must be replaced before publishing (out of scope for the Play-ready spec, needs a design decision).

| Asset | Requirement |
| --- | --- |
| App icon | 512 × 512 PNG, 32-bit with alpha, up to 1 MB |
| Feature graphic | 1024 × 500 JPEG or 24-bit PNG (no alpha) |
| Phone screenshots | 2 to 8, JPEG or 24-bit PNG, 16:9 or 9:16, each side 320 to 3840 px |
| Launcher icon in the app | `android.adaptiveIcon` images in `app.json` (foreground, background, monochrome) |
| Splash screen | `expo-splash-screen` plugin image in `app.json` |

Tablet screenshots are optional; the app is phone-first and portrait only.
