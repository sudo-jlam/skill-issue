# Ship: merge, tag, release, publish

A ship prompt carries:

- What ships: the version number, and the branch or PR to merge.
- The house template: the profile's release rules, else the project's earlier tags, releases and changelog, which the AI reads and copies ("as usual" means this).
- The steps in order: bump the version, update the changelog or release notes, commit, tag, push, create the release; the README hero (screenshot or demo at the top) when the release changes what it shows.
- The account: the GitHub account the profile maps to this project, checked (`gh api user --jq .login`) before any push or release.
- Actions that need the user's OK: merging, force pushes, deleting branches or tags.
- The check: the tag and release exist on the remote (`git ls-remote --tags`, `gh release view <tag>`), and CI is green.

Questions worth asking: which version; draft or published release.

Likely extras: `/code-review` before the merge; `/ship` (typed by the user) to open the PR and watch it.

## Grill

- Which version, and what changed since the last one?
- Draft release or published at once?
- Does the README or its screenshot need an update?
- Who must approve the merge?
