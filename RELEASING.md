# Releasing

Both packages have the same version. Each one has its own tag, such as `tact-v0.1.0` or `tact-react-v0.1.0`. A GitHub release with that tag starts `publish.yml`: it checks the version, runs every check, waits for you, and publishes the file that was checked. Nothing else publishes.

`tact` comes first, because `tact-react` needs it.

## Before a release

1. Go through [the list for real phones](docs/verification.md#the-list-for-real-phones), and write down what you saw.
2. Raise the version in both `package.json`, in the peer range and in the skill, and write the changelog. `pnpm verify:release` finds what does not fit.
3. Put the date in the headings of `CHANGELOG.md`. A release with `Unreleased` stops.
4. Run `pnpm check`, `pnpm test:lives` and `pnpm test:browser`, and merge.
5. Create the GitHub release with the tag, and approve the job. A version such as `0.2.0-beta.1` needs the prerelease box, and gets the tag `next` on npm.

A version is never used twice. A mistake gets the next patch.

## The first release

npm can trust a workflow only for a package that exists, so you publish the first version by hand.

1. Do everything in [REPOSITORY_SETUP.md](.github/REPOSITORY_SETUP.md).
2. Take out the lines that say "Not published yet": in `README.md`, `docs/index.md`, `docs/getting-started.md` and the README of both packages. Leave what they say about real phones, as long as it is true.
3. Run `pnpm check`. It leaves both packages in `.artifacts/release`, next to their checksums.
4. Publish in this order:

   ```sh
   npm login
   for package in tact tact-react; do
     (cd ".artifacts/release/@priemskiyyy/$package" \
       && shasum -a 256 -c SHA256SUMS \
       && npm publish ./*.tgz --access public) || break
   done
   ```

5. Let npm trust the workflow, and nothing else. This needs npm 11.15 and two-factor authentication on your account:

   ```sh
   for package in tact tact-react; do
     npm trust github "@priemskiyyy/$package" --file publish.yml --repository priemskiyyy/tact --environment npm --allow-publish
     npm access set mfa=publish "@priemskiyyy/$package"
   done
   ```

6. Push the tags without a GitHub release, because a release would publish the same version again.

Nobody has run `publish.yml` yet. Make the second release a small one, and look for the provenance on npm.
