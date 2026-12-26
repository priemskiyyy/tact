# Repository setup

What the files in this repository cannot switch on. Somebody with the rights has to do it once.

## Before the first release

- [ ] **The repository is public.** The packages link to it, GitHub Pages needs it, and so does provenance on npm.
- [ ] **Pages:** choose GitHub Actions as the source. The `docs` workflow then deploys `main`.
- [ ] **The environment `npm`**, with you as the reviewer. `publish.yml` waits there.
- [ ] **Private vulnerability reporting**, in the security settings. [SECURITY.md](../SECURITY.md) sends people there.

## Later

- [ ] A rule for `main` that wants the jobs of `check.yml`. GitHub offers them once they have run.
- [ ] Chime, Iris and Perk from npm in place of [vendor](../vendor/README.md), once they are there.
- [ ] Topics: `react`, `react-native`, `expo`, `typescript`, `popup`, `in-app-review`, `paywall`.
