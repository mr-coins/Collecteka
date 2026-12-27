# Collecteka release policy

- Ship on GitHub Pages only. Do not publish user photographs, credentials, personal records, private fixtures or local builds. Keep the service free.
- Develop and test on `dev`, https://mr-coins.github.io/Collecteka/dev/ . Production follows `main`, https://mr-coins.github.io/Collecteka/ . Only trusted contributors may update these branches. Treat both paths as one security origin.
- Use SemVer. Update package.json and package-lock.json together. Development builds use X.Y.Z-dev.N. Increment N for each test build. Keep version.json and settings tied to the channel commit. Never move an existing release tag.
- “Переходим к следующей” or explicit release approval means promote the reviewed dev commit, verify production, then start the next iteration on dev. Never promote on a timer or on a dev push.
- Verify the deployed dev SHA, check the diff against main and run npm ci, npm test and both Pages builds. Create a release branch from the approved dev SHA. Remove the prerelease suffix via npm version X.Y.Z --no-git-tag-version, document changes and merge to main after checks. Apply compatible API changes separately to the production service before releasing a dependent client. Never copy test data or credentials. Confirm the deployed production version and smoke-test both URLs. Bring main back to dev before new changes.
- Run COLLECTEKA_CHANNEL=dev npm run build:pages for dev. Test camera denial, file selection, unknown objects, privacy, saving, discussion and offline reload. On failure stop the release and revert via a new commit if necessary.
