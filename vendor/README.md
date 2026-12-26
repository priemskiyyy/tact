# Packed siblings

[Chime](https://github.com/priemskiyyy/chime), [Iris](https://github.com/priemskiyyy/iris) and [Perk](https://github.com/priemskiyyy/perk) are not on npm yet, and `tests/siblings` runs Tact beside them. Until they are released, this folder holds them as `pnpm pack` writes them. Only that test uses these files: no package ships them.

```sh
node scripts/refresh-siblings.mjs ..
```

packs them again from clean clones that lie in one folder, and writes below where they came from. Once all of them are on npm, replace the `file:` entries in `tests/siblings/package.json`, and delete this folder.

## Packed

| Package              | File                    | From                          |
| -------------------- | ----------------------- | ----------------------------- |
| `@priemskiyyy/chime` | `priemskiyyy-chime.tgz` | Chime as it was on 2026-10-02 |
| `@priemskiyyy/iris`  | `priemskiyyy-iris.tgz`  | Iris as it was on 2026-12-25  |
| `@priemskiyyy/perk`  | `priemskiyyy-perk.tgz`  | Perk as it was on 2026-12-25  |
