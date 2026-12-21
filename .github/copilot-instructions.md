# Project
Shift sign-up app. Companies post shifts, workers apply, companies accept or reject.

# Stack
Expo (React Native), TypeScript, Firebase Auth and Firestore (JS SDK).

# Data
users/{uid}: email, role ('worker' | 'company')
shifts/{id}: title, date, start, end, capacity, companyId

# Rules for you
- UI text in English.
- Do one task at a time. Do not refactor unrelated code.
- Keep Firestore security rules in firestore.rules and update them with every data change.
- Explain what you changed and how to test it.