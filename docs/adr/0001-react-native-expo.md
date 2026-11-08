# React Native (Expo) over native Kotlin

Strongify targets one Android phone today, but is built with React Native on Expo (TypeScript) rather than native Kotlin + Jetpack Compose, so that an iOS build stays possible without a rewrite. We accept weaker native ergonomics for background work as the price; the rest timer is designed around this (it stores an end time and schedules a local notification rather than running a background countdown).
