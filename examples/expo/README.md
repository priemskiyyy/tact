# The app for a real phone

An app for quotes with three asks: notifications, premium and a rating. It runs over AsyncStorage and over MMKV, and it writes down everything that Tact did. Real apps wait for days. This one waits for seconds, so that you can watch.

It ran on Android 12 and 16 in an emulator, on a Samsung Galaxy A14 (Android 15) and on an iPhone 12 Pro (iOS 18.3), and [this is what was seen](../../docs/verification.md#which-phones). **Nobody has done steps 3 and 7 below on a real phone yet.** Its test on React Native in Jest, Metro and Hermes are in `pnpm check`.

```sh
pnpm install
pnpm build
pnpm --filter example-expo ios
pnpm --filter example-expo android
```

An ask that is ready also comes about a second after the app opens, because opening it is a good moment, too.

Expo makes the `ios/` and `android/` projects by itself, and Git ignores them. MMKV is a native module, so Expo Go is not enough.

## What it does

| Button                 | What happens                                                                                          |
| ---------------------- | ----------------------------------------------------------------------------------------------------- |
| `Save a quote`         | A good moment. After the very first start nothing comes for 10 seconds, and between two asks it is 20 |
| `Go premium`           | Opens premium at once, whatever the rules say                                                         |
| `Go premium in 5s`     | The same a little later, on top of whatever is open then                                              |
| `Quiet for 30s`        | As after an error                                                                                     |
| `Call`                 | Nothing comes while it is on                                                                          |
| `Why?`                 | What `explain` says about each ask                                                                    |
| `Share the record`     | Every event with its time, as text                                                                    |
| `AsyncStorage`, `MMKV` | The same app over the other storage. Each one counts for itself                                       |

## What only a phone shows

Do each of these on an iPhone and on an Android phone, and share the record afterwards.

1. **One popup right after another.** Tap `Go premium in 5s` when notifications are ready, and `Save a quote` right after it. The sheet for notifications comes, then it goes and premium has to come. iOS sometimes refuses to open a sheet while another one closes. If it does, the record says `shown` and the screen shows nothing.
2. **A swipe.** Pull the sheet down on an iPhone, and go back on Android. The record has to say `later`, and never `no`.
3. **A phone that is locked in the pause.** Tap `Save a quote` when an ask is ready, and lock the phone within a second. Unlock it after a minute. Nothing may open, and the record may not say `shown`. The next `Save a quote` opens it. Then do it once more and unlock it after three seconds: now it has to come.
4. **An app that is swiped away while a sheet is open.** Open it again and save quotes. The same ask may not come before its minute is over.
5. **The card of the store.** Answer `Never` twice and save quotes until the rating comes. An iPhone shows the card in a build from Xcode, never in TestFlight, and three times a year in an app from the store. Google Play shows it only in an app that came from there, also from its internal test. In any other the record says `shown`, and there is no card. No other popup may lie on top of it.
6. **Both storages.** Close the app completely, open it, and tap `Why?`. The counts are the same as before, on both.
7. **A wrong clock.** Set the phone to next year, save a quote, and set it back. `Why?` may not wait until next year.
