# Putting Mitti on Google Play

The first release is best made without the online village: it needs no server, no moderation and a much shorter declaration. `android/build.sh` makes exactly that build when `VITE_API_URL` is not set. Talking works through the phone's own speech service, after a grown-up allows it.

Rules change. Check each step against the links at the end on the day you publish.

## What only you can do

1. Open a [Play Console](https://play.google.com/console) developer account and pass its identity check.
2. Keep a private backup of `android/mitti.keystore` and `android/keystore.pass`. They are not in this repository.
3. Find testers. A new personal account needs at least 12 people who stay in a closed test for 14 days without a break.
4. Ask native speakers to read the eight languages, and try the game on several real phones.

## Steps

1. **Create the app:** name *Mitti*, language English (India), type *Game*, free.
2. **App signing:** accept Play App Signing. To let people who installed the APK update from the shop, upload the existing key instead of letting Google create one.
3. **Upload** `Mitti.aab` to *Testing → Closed testing*, and add the testers' Google addresses or a Google Group.
4. **Fill in** the declarations below.
5. **Send testers the link.** Ask each to open the game on several days and to write what confused them. Keep their answers: the application for production asks what you learnt.
6. **After 14 days** apply for production access, answer the questions and publish.

## Declarations

| Form | Answer for the build without the online village |
|---|---|
| Privacy policy | `https://github.com/EBHAVANI17/Kitapati-/blob/main/docs/PRIVACY.md` |
| Ads | No |
| App access | Everything is available without signing in |
| Target age | Choose the groups you want, for example 5 and under, 6–8 and 9–12. Choosing any of them puts the app under the Families policy |
| Content rating | Game; no violence, fear, gambling, bad language or sharing of location. Children cannot meet other people in this build |
| Data safety | No data collected and none shared by the app. Saved games stay on the phone. Speech goes to the phone's own speech service, only after a grown-up allows it and the child taps Talk |
| Microphone | Used to understand what the child says to the character in the game. It is optional, off at first and behind a parents' lock |
| Generative AI | Not in this build |
| Government, health, finance, news | No |

If you later publish with the online village, answer again: the app then handles a random guest number, saved games, in-game pictures, voice between friends and, if switched on, text sent to an AI service. Children meet other people, so the rating form changes too, and someone must read the [reports](ONLINE.md#reports) every day.

## Listing

**Short description** (80 characters at most)

> One golden day in an Indian village: play, ride, explore every country and talk.

**Full description**

> Wake up in the courtyard, draw water at the well, feed the cow and run out to play. Mitti is a gentle 3D game about one day of childhood in an Indian village.
>
> • A whole day's story, from the morning well to grandmother's tale under the banyan
> • Village games: marbles, gilli danda, seven stones, hide and seek, kites and more
> • Ride a cycle, a motorbike, a car or an auto-rickshaw, helmets and seat belts first
> • Visit a village, town or city in every country, in step with today's date and its festivals
> • Meet eighteen real people whose work helps others, and try that work yourself
> • Dress up, decorate your yard and open a small gift each day
> • Speak to your friend in the game: a grown-up switches this on
>
> Seven Indian regions. Eight languages: English, हिन्दी, తెలుగు, தமிழ், ಕನ್ನಡ, മലയാളം, বাংলা, मराठी.
>
> For parents: no advertisements, no purchases, no tracking. Plays without the internet. A daily time limit, if you want one.

**Pictures** are in [`docs/store`](store): the icon, the wide banner and the phone pictures.

## Before every new version

Raise `versionCode` and `versionName` in `android/app/AndroidManifest.xml`, build, and install the APK on a real phone over the old one.

## Rules this guide follows

[Target API level](https://developer.android.com/google/play/requirements/target-sdk) · [Families policy](https://support.google.com/googleplay/android-developer/answer/9893335) · [AI-generated content](https://support.google.com/googleplay/android-developer/answer/14094294) · [Testing for new personal accounts](https://support.google.com/googleplay/android-developer/answer/14151465)
