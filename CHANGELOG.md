## [0.8.5](https://github.com/sonalip9/fullstack-monorepo-template/compare/v0.8.4...v0.8.5) (2026-12-24)

### Bug Fixes

- **cli:** ask for the Render app and offer a manual secret copy ([d78baf8](https://github.com/sonalip9/fullstack-monorepo-template/commit/d78baf83ed9b333bd5b449b66f4de82610ab8f3b))
- **cli:** skip the Blueprint step when the services exist ([47ccffa](https://github.com/sonalip9/fullstack-monorepo-template/commit/47ccffa85d47c1c54e0e18cc9e561ec048226354))
- **cli:** stop doppler printing the secrets it saves ([3ee35d9](https://github.com/sonalip9/fullstack-monorepo-template/commit/3ee35d9c8d4f9c16e059e7ca588bfa1abe1c7993))
- **web:** run the typecheck after the build ([e0d91ba](https://github.com/sonalip9/fullstack-monorepo-template/commit/e0d91ba781f1c085845d9f80506de6b11990e086))

## [0.8.4](https://github.com/sonalip9/fullstack-monorepo-template/compare/v0.8.3...v0.8.4) (2026-12-23)

### Bug Fixes

- **cli:** add a migration for the Blueprint ID fix ([6ead756](https://github.com/sonalip9/fullstack-monorepo-template/commit/6ead756757360c4b8f49d8dc3c95bb0cc6be8768))

## [0.8.3](https://github.com/sonalip9/fullstack-monorepo-template/compare/v0.8.2...v0.8.3) (2026-12-23)

### Bug Fixes

- **cli:** read the Blueprint ID where the Render CLI puts it ([cac1c33](https://github.com/sonalip9/fullstack-monorepo-template/commit/cac1c33b3f2ab63522f0d592c5f71b58ea2c8fb1))

## [0.8.2](https://github.com/sonalip9/fullstack-monorepo-template/compare/v0.8.1...v0.8.2) (2026-12-23)

### Bug Fixes

- **cli:** keep the release tooling by origin's name ([647b256](https://github.com/sonalip9/fullstack-monorepo-template/commit/647b25652e9a0d99e3935b6f4b4157bcc183aa9b))

## [0.8.1](https://github.com/sonalip9/fullstack-monorepo-template/compare/v0.8.0...v0.8.1) (2026-12-23)

### Bug Fixes

- **cli:** remove the release tooling a template copy inherits ([0d93ace](https://github.com/sonalip9/fullstack-monorepo-template/commit/0d93aced10d9dafe716ed4cff15037a23068b126))

# [0.8.0](https://github.com/sonalip9/fullstack-monorepo-template/compare/v0.7.1...v0.8.0) (2026-12-23)

### Bug Fixes

- **cli:** ask for the repository when git has no origin remote ([bc43c74](https://github.com/sonalip9/fullstack-monorepo-template/commit/bc43c74c0f02098650ad1e3bb81a91ea31d2e042))
- **cli:** include new unignored files when listing text files ([c918026](https://github.com/sonalip9/fullstack-monorepo-template/commit/c9180269f3e483df6f86f5479f3fad4acc795d92))
- **cli:** print nothing when a secret does not match, type shell cwd ([2ee5e25](https://github.com/sonalip9/fullstack-monorepo-template/commit/2ee5e2550412fdc080f1a89a64c6507c59da0aa5))
- **cli:** restore .gitignore when copying a bundled template ([a97d53b](https://github.com/sonalip9/fullstack-monorepo-template/commit/a97d53beffa3fb2dc2c467622c63b27ac02daae0))
- **release:** run the release workflows on Node 26 ([1a80bf8](https://github.com/sonalip9/fullstack-monorepo-template/commit/1a80bf8b3415c863a2385cf5ec7066dc48c05729))
- **release:** ship .gitignore as _gitignore in the bundled template ([0303c77](https://github.com/sonalip9/fullstack-monorepo-template/commit/0303c7706c118ce3945efc3d73e3d5d0abf3d2c9))

### Features

- **cli:** add init to create a repository from the template ([497fb37](https://github.com/sonalip9/fullstack-monorepo-template/commit/497fb37db56fec2f38407efb25735699908a8f0a))
- **cli:** add node adapters and the pnpm template entry point ([e41beb0](https://github.com/sonalip9/fullstack-monorepo-template/commit/e41beb0597df5b6f41c80598b715bd8c8fe3f45e))
- **cli:** add pure rules for the infrastructure walkthrough ([aa0e30e](https://github.com/sonalip9/fullstack-monorepo-template/commit/aa0e30e773c5cde9d830cb96ff7337f822ea7147))
- **cli:** add setup, upgrade and status commands ([7cc88cb](https://github.com/sonalip9/fullstack-monorepo-template/commit/7cc88cb015df47dbe6346062f770d88f29483a91))
- **cli:** add the cli package with its pure domain layer ([7a73bf7](https://github.com/sonalip9/fullstack-monorepo-template/commit/7a73bf73b40fbe41846a08ae08d7579bcd61ac02))
- **cli:** add the infra command and offer it after setup ([73ce7aa](https://github.com/sonalip9/fullstack-monorepo-template/commit/73ce7aaa3f48e5d7621db3db64cdd946508e040c))
- **cli:** add the infrastructure step runner ([5919f37](https://github.com/sonalip9/fullstack-monorepo-template/commit/5919f3744423e457f86b868de923f579cd8510d3))
- **cli:** add the init command and offer infra after it ([718316e](https://github.com/sonalip9/fullstack-monorepo-template/commit/718316e3c0a350f1fab507b91297df5448d663db))
- **cli:** let a migration wait for the release that ships it ([f4fd5ac](https://github.com/sonalip9/fullstack-monorepo-template/commit/f4fd5acf01c50dfd6a948acda25f0bd7f7c13d8b))
- **cli:** let commands run in a folder and ask yes/no questions ([247c188](https://github.com/sonalip9/fullstack-monorepo-template/commit/247c18884377b4958098179f2cbf190a4df96c0e))
- **cli:** run as a published package and copy a bundled template ([a5f9531](https://github.com/sonalip9/fullstack-monorepo-template/commit/a5f9531658d22137e718f9392a4d536c9162c913))
