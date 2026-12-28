## [1.9.0](https://github.com/AnanthanJS/my-expense-tracker/compare/v1.8.0...v1.9.0) (2026-12-28)

### Features

* **widgets:** replace previewImage PNGs with real Android emulator captures ([81655d7](https://github.com/AnanthanJS/my-expense-tracker/commit/81655d7ce32ddfd5d70861b7724d122667382901))

### Bug Fixes

* **ci:** run emulator capture commands via bash script [skip ci] ([b4d57ab](https://github.com/AnanthanJS/my-expense-tracker/commit/b4d57aba958ac2e604c6dc0cd8440880b7b805e6))
* **widgets:** eliminate vertical clipping on Android RemoteViews [skip ci] ([b16c65e](https://github.com/AnanthanJS/my-expense-tracker/commit/b16c65ef2f024e415fa12178265b562696720ba4))

## [1.8.0](https://github.com/AnanthanJS/my-expense-tracker/compare/v1.7.0...v1.8.0) (2026-12-28)

### Features

* **widgets:** add widget picker previewImage PNGs with demo data ([49b3fa7](https://github.com/AnanthanJS/my-expense-tracker/commit/49b3fa7f2206dd3d9b0e46dab14ddcaef7d320a1))

## [1.7.0](https://github.com/AnanthanJS/my-expense-tracker/compare/v1.6.0...v1.7.0) (2026-12-28)

### Features

* **widgets:** match PDF widget layouts and restrict resize bounds ([25830ed](https://github.com/AnanthanJS/my-expense-tracker/commit/25830ed336d18c172b849c85bdf3bdc28d21b15e))

## [1.6.0](https://github.com/AnanthanJS/my-expense-tracker/compare/v1.5.1...v1.6.0) (2026-12-28)

### Features

* **widgets:** add responsive layouts, background actions, and 3 new widgets ([2b7c737](https://github.com/AnanthanJS/my-expense-tracker/commit/2b7c737a44bcfd02ad32db695079e589f91e1965))

## [1.5.1](https://github.com/AnanthanJS/my-expense-tracker/compare/v1.5.0...v1.5.1) (2026-12-28)

### Bug Fixes

* **widgets:** fade quick-add backdrop in place instead of sliding window ([5a81fc8](https://github.com/AnanthanJS/my-expense-tracker/commit/5a81fc892ac188d55257129599d0201490b56683))

## [1.5.0](https://github.com/AnanthanJS/my-expense-tracker/compare/v1.4.1...v1.5.0) (2026-12-28)

### Features

* **widgets:** add native floating quick-add expense overlay dialog ([515f278](https://github.com/AnanthanJS/my-expense-tracker/commit/515f278533f0b4522e9607dcb2a56054bf6ae35a))

## [1.4.1](https://github.com/AnanthanJS/my-expense-tracker/compare/v1.4.0...v1.4.1) (2026-12-23)

### Bug Fixes

* **build:** remove duplicate babel.config.cjs, drop bun.lock, declare worklets, fix CI version check ([9d0f5b1](https://github.com/AnanthanJS/my-expense-tracker/commit/9d0f5b1a39c1626945ce16b23d4197baf308a33d))

## [1.4.0](https://github.com/AnanthanJS/my-expense-tracker/compare/v1.3.0...v1.4.0) (2026-12-18)

### Features

* **widgets:** add Android home screen widgets and deep linking support ([be90cbb](https://github.com/AnanthanJS/my-expense-tracker/commit/be90cbb85fedde67c0f28ef73d72bf3884d8fd69))

## [1.3.0](https://github.com/AnanthanJS/my-expense-tracker/compare/v1.2.0...v1.3.0) (2026-09-18)

### Features

* **analytics:** open a category to see the expenses behind it ([2a1b5a8](https://github.com/AnanthanJS/my-expense-tracker/commit/2a1b5a8c64874988200f3dbf88841d463c627cd8))
* **recurring:** repeat toggle on the expense form ([f61fcf6](https://github.com/AnanthanJS/my-expense-tracker/commit/f61fcf63be5e90ce352fd89b48adf1f79a167e02))
* **recurring:** start a bill from an expense already logged ([dada8f4](https://github.com/AnanthanJS/my-expense-tracker/commit/dada8f4a011ea7068d7005dfd5a4878a523e7ce3))
* **ui:** top-anchored toasts and a motion system ([d2b6e6b](https://github.com/AnanthanJS/my-expense-tracker/commit/d2b6e6b7d689a953c7c8dde2b0ce2626d287e9bf))

### Bug Fixes

* **about:** privacy callout rendered as a grey slab on Android ([b02d18d](https://github.com/AnanthanJS/my-expense-tracker/commit/b02d18d511190e27c89d823ecc152f53cff50948))
* **backup:** carry categories and settings through export and import ([4cec6b1](https://github.com/AnanthanJS/my-expense-tracker/commit/4cec6b1e2bcd329c06f9b86634f40905b0753520))

## [1.2.0](https://github.com/AnanthanJS/my-expense-tracker/compare/v1.1.0...v1.2.0) (2026-09-17)

### Features

* **about:** rebuild About to the new design ([f847a84](https://github.com/AnanthanJS/my-expense-tracker/commit/f847a844166fee8306cc2077f88a9032bbaab6c7))
* **analytics:** rebuild Analytics to the new design ([ff4b887](https://github.com/AnanthanJS/my-expense-tracker/commit/ff4b887bf1c5afdbad1fd7a324d39a409a9e8908))
* **assets:** new app icon and splash, generated from a vector source ([84a5019](https://github.com/AnanthanJS/my-expense-tracker/commit/84a50195b3a06f4f95bbcd984421a900ae9a09e8)), closes [#000000](https://github.com/AnanthanJS/my-expense-tracker/issues/000000) [#f8fafc](https://github.com/AnanthanJS/my-expense-tracker/issues/f8fafc)
* **home:** rebuild Home to the new design ([c6d975c](https://github.com/AnanthanJS/my-expense-tracker/commit/c6d975cc97f506f79b000549d19d813380ed8515))
* **ui:** design-system overhaul, Sora+Inter typography, Settings redesign ([d062e5a](https://github.com/AnanthanJS/my-expense-tracker/commit/d062e5a36b6c34728f6eb9bf0ff5a4269c697728))
* **ui:** phase 0 foundations for the Home/Analytics/About redesign ([99ee892](https://github.com/AnanthanJS/my-expense-tracker/commit/99ee892d491ac6738d2f8ac502c9d15bcee8ba24))

### Bug Fixes

* **about:** strengthen the privacy card icon tile ([9f83eaf](https://github.com/AnanthanJS/my-expense-tracker/commit/9f83eaffae33c1fb2354add6e4ac617dcd9de7e8))
* **analytics:** rendering issues found verifying phase 2 ([c19aa27](https://github.com/AnanthanJS/my-expense-tracker/commit/c19aa27d2537c6919549186b351f8f9d4ce30e0d)), closes [#141414](https://github.com/AnanthanJS/my-expense-tracker/issues/141414) [#0e0e0e](https://github.com/AnanthanJS/my-expense-tracker/issues/0e0e0e)
* **home:** alignment and spacing corrections from a layout audit ([7a641d5](https://github.com/AnanthanJS/my-expense-tracker/commit/7a641d550443cca78731b88cb673404cc5b8f664))
* **nav:** centre the active tab highlight ([4129201](https://github.com/AnanthanJS/my-expense-tracker/commit/4129201d09c5ca9dbe7753e96504d02a6ff7d1e5))
* **theme:** callout cards inverted in dark mode ([7b1ea17](https://github.com/AnanthanJS/my-expense-tracker/commit/7b1ea17a066900dacf0bdc1d2929761a8408f805)), closes [#060a0f](https://github.com/AnanthanJS/my-expense-tracker/issues/060a0f) [#0e0e0e](https://github.com/AnanthanJS/my-expense-tracker/issues/0e0e0e)

## [1.1.0](https://github.com/AnanthanJS/my-expense-tracker/compare/v1.0.0...v1.1.0) (2026-09-17)

### Features

* **ui:** comprehensive UI improvements — 26 items from backlog ([81dba8e](https://github.com/AnanthanJS/my-expense-tracker/commit/81dba8ef2dd3207e2a4f88584c23ec6259dea1ed)), closes [#6-13](https://github.com/AnanthanJS/my-expense-tracker/issues/6-13) [#1-5](https://github.com/AnanthanJS/my-expense-tracker/issues/1-5) [#0f172a](https://github.com/AnanthanJS/my-expense-tracker/issues/0f172a) [#000000](https://github.com/AnanthanJS/my-expense-tracker/issues/000000) [#14-17](https://github.com/AnanthanJS/my-expense-tracker/issues/14-17) [#19-22](https://github.com/AnanthanJS/my-expense-tracker/issues/19-22) [#24-26](https://github.com/AnanthanJS/my-expense-tracker/issues/24-26) [#28](https://github.com/AnanthanJS/my-expense-tracker/issues/28) [#30-32](https://github.com/AnanthanJS/my-expense-tracker/issues/30-32)
* **ui:** convert ExpenseForm to bottom sheet with FAB on HomeScreen ([#27](https://github.com/AnanthanJS/my-expense-tracker/issues/27)) ([ddc8474](https://github.com/AnanthanJS/my-expense-tracker/commit/ddc847439a798f68b8d3043d1f02aa8af0c08a19))
* **ui:** date masking, reanimated transitions, and destructive delete confirmation ([612908d](https://github.com/AnanthanJS/my-expense-tracker/commit/612908d875b1b6da15d49ddb60db5ba537cb4527))

## 1.0.0 (2026-05-04)

### Features

* automate versioning, builds, and store deployment using EAS ([03762b0](https://github.com/AnanthanJS/my-expense-tracker/commit/03762b02f7168d11ecfaecb943f83cbbddcdcbfb))

### Bug Fixes

* **ui:** sync about page version with app config ([a89542f](https://github.com/AnanthanJS/my-expense-tracker/commit/a89542fc92c41721e0d683aaa1aec6097f83a3e3))

# Changelog

All notable changes to this project will be documented in this file.
