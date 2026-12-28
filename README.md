# Brigade

## NativeWind setup

Run `npx expo start -c` and open the app in Expo Go. Log in and check that the
existing shift and application flow works as before. Restart Metro with the cache
cleared after changing NativeWind's configuration.

## Project structure

Expo Router routes live in `src/app`. Screens, reusable components, navigation,
hooks, Firebase services, styles, and shared types live in the corresponding
directories under `src`.

## Appearance

The appearance selector follows the device by default. Choose Light or Dark
in Settings to override it, or System to follow the device again; the choice
is stored on the device. Restart the app to check that the choice persists.
Cards use blur on iOS and a translucent fallback on Android.
Primary actions and today's ring use the `brand` colour in
`tailwind.config.js`; change that token and restart Metro to update them.
Check the contrast tests after changing it. Secondary actions are neutral,
while accepted/accept and cancelled/rejected states use green and red. Company
cards retain green Accept and red Reject buttons. Action buttons share a
14-point corner radius, including the applicant-list control.

## Navigation

After signing in, Calendar opens to today's day view. Use Today to return to
the current day after browsing. Worker markers show available, applied
(including rejected), and accepted shifts. Company markers show
their shifts and the number of pending applications for each day. My shifts
shows a worker's ongoing and upcoming applications; Shifts shows a company's
ongoing and upcoming shifts. Use Settings for your profile, appearance, app
information, and logout.
The bottom tabs use filled icons for the selected page and respect the
device's reduced-motion setting when the app starts.
Open means the worker has not applied and the shift has a verified future
start and free capacity. In-app notifications are not available yet.

As a company, tap a calendar day and select Add shift with that date selected.
Change the date with the picker if needed, select Morning, Afternoon, or Night,
and adjust the suggested times and capacity. Night ends on the following day
and can last at most 24 wall-clock hours. Select **View shifts for this day** to review
applicants. As a worker, open a day and apply; check My shifts and the calendar
marker. Open shift details to withdraw a pending application; this deletes it
and allows applying again while the shift is active. As the company, check the
day's pending count, expand its applicants, then accept or reject.
Verify that both views update and that the day is sorted by start time. Switch
months and test empty days, both roles, Settings, and a restart. All schedule
dates and times use Europe/Bratislava, even when the device is elsewhere.
Past days are visible as read-only history. The app rejects non-existent and
repeated local times during daylight-saving transitions; choose another time.

Companies can edit or cancel their shifts. Cancellation leaves the shift,
accepted count, and applications visible but prevents new applications and
decisions; workers can still withdraw pending applications. Cancellation cannot
be reversed in the app. A cancelled acceptance does not block the worker in
the app's same-company overlap check. Once a worker is accepted, date, shift
type and times are locked; capacity may still change but cannot fall below the
accepted count. Rules enforce these restrictions, including during concurrent
acceptance. The app blocks past dates and started shifts when creating or
changing a schedule. Rules require timestamps for both ends, ensure that they
match the displayed Bratislava date and times, and require a future start.
The rules use the current EU last-Sunday March/October daylight-saving schedule;
they must be revised if that legislation changes.
Existing shifts without a `cancelled` field are treated as active; no data
migration is needed to introduce cancellation.

On company cards, tap the card or pencil to edit, or use the red X to confirm
cancellation. Select Show applicants to review applications; multiple cards can
remain expanded. Full shifts cannot accept another worker. Past and cancelled
cards keep their applicant lists but do not offer edit, cancel, or decision
actions. Cancellation does not send notifications yet.

Existing shifts with invalid dates remain accessible through **View all
shifts** on Calendar; a worker's applied shifts or company's own shifts with
invalid dates also appear under **Dates need updating** in their upcoming
list. Invalid times remain visible after valid times and are flagged. An
administrator must correct invalid legacy dates in Firestore to `YYYY-MM-DD`.
Companies can select a shift type and update an invalid time through Edit when
no worker is accepted. Do not silently substitute dates or times. Legacy shifts
retain their existing title; new shifts store `shiftType` instead. The calendar
marks the start date of an overnight shift.

### Overlap checks

Before accepting, the app checks the worker's accepted shifts at the same
company, including overnight intervals. Adjacent shifts are allowed. The check
requires an online server read and refuses to proceed if the dates or times of
the target or relevant accepted shifts cannot be interpreted. Comparisons use
actual instants in Europe/Bratislava, including overnight daylight-saving changes.

This is best-effort client behavior, not a Firestore rules guarantee. A company
cannot read another company's private applications, so cross-company overlaps
are not detected. Concurrent acceptances and modified clients can bypass the
check; rules still enforce capacity. Overlap checks do not block applications.

## Set up and test applications

1. Enable email/password authentication and Cloud Firestore in the Firebase project configured in `src/services/firebase.ts`.
2. Review `firestore.rules` against the project's existing rules before deploying: deployment replaces the active rules. Deploy with `npx firebase-tools deploy --only firestore:rules --project brigade-b0f22`. The app's security and capacity guarantees require these rules to be deployed. Older clients without timestamp writes cannot create or reschedule shifts after publication; coordinate the app and rules rollout.
3. Register two accounts in the app. In the Firebase console, change one account's `users/{uid}.role` from `worker` to `company`; log that account out and back in. New accounts are always workers.
4. As the company, create a shift. As the worker, apply. The worker sees `pending`; the company sees the application and can accept or reject it. Check the worker's updated status. To test both decisions with the same worker, create a second shift.

An application can be decided once. Workers cannot change its status or apply twice to the same shift. Rules reject new applications for full, cancelled, started, or timestamp-less shifts, and enforce capacity when accepting. Pending applications can still be withdrawn, including after cancellation. The app also makes past days read-only; rules do not otherwise prohibit all edits or decisions on past shifts.

### Existing data

New shifts store `acceptedCount` and `lastAcceptedApplicationId` to enforce capacity. Before enabling this flow on an existing database, stop application writes and use a trusted administrator to reconcile every existing shift's `acceptedCount` against its accepted application documents, and add `lastAcceptedApplicationId` (an empty string is sufficient initially). Resolve any existing over-capacity shifts before resuming writes. Do not initialize a count to zero unless there are no accepted applications. Existing shifts without a valid count cannot accept applications.

Existing shifts without `startAt` and `endAt` remain visible, including their
legacy titles, but cannot receive new applications. No automatic migration is
performed. A trusted administrator must verify each schedule and backfill both
Firestore Timestamp fields in Europe/Bratislava before applications are
allowed; resolve ambiguous or nonexistent daylight-saving times manually.
Existing pending applications can still be withdrawn, and accepted schedules
stay locked. Timestamp fields are checked on new or changed schedules, but
administrative writes bypass rules and must be audited separately.

### Automated checks

Run `npx expo lint`, `npx tsc --noEmit`, and
`node --test tests\appearance.test.mjs tests\calendar.test.mjs tests\shift-card.test.mjs`.
With Node.js 24 and Java installed, run the isolated Firestore emulator integration test:

```
npx firebase-tools@13.35.1 emulators:exec --project demo-brigade --only firestore "node --test tests\firestore-flow.test.mjs"
```

The test uses the local emulator on port 18080 and does not connect to the production project.
