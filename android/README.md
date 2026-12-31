# Fixfolio for Android

This folder builds the APK that people install without Google Play. The app is
small because it opens the live site full screen in the phone's own browser
engine (a [Trusted Web Activity](https://developer.chrome.com/docs/android/trusted-web-activity)).
Accounts, data and features are the site's, so a change to the site reaches the
app without a new APK.

It needs Android 8 or later, and Chrome or another browser that supports Trusted
Web Activities. With any other browser, the site opens in a tab with an address bar.

## The link between the app and the site

Android hides the address bar only when both sides name each other:

- the app names the site in `app/build.gradle` (`siteHost`);
- the site names the app in `public/.well-known/assetlinks.json`, with the
  fingerprint of the signing key.

If either is wrong or missing, the app still works, but shows an address bar.

## Alerts

`DelegationService` in the manifest lets the browser hand the site's alerts to this
app, so they carry Fixfolio's name and icon, and Android asks for permission in its
name. It came with version 1.1. In version 1.0, the browser shows them itself.

## The signing key

Android installs an update only if it is signed with the same key as the app
already on the phone. The key is not in this repository, which is public. Soham
keeps `fixfolio-release.jks` and `keystore.properties`. If they are lost, everyone
has to uninstall the app before they can install a new version.

## Build an APK

You need JDK 21 and the Android SDK (Android Studio installs both).

1. Put `fixfolio-release.jks` in `android/app/` and `keystore.properties` in `android/`. Git ignores both.
2. For an update, raise `versionCode` and `versionName` in `app/build.gradle`.
3. In this folder, run `./gradlew assembleRelease`, or `gradlew assembleRelease` on Windows.

The APK is `app/build/outputs/apk/release/app-release.apk`. Without the key, the
build makes an unsigned APK, which phones refuse to install.

A new APK is needed only when the site's address, the icon, the name or this
folder changes.
