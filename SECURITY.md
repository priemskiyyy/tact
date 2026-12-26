# Security

Report a vulnerability privately through [GitHub's private vulnerability reporting](https://github.com/priemskiyyy/tact/security/advisories/new), not in a public issue. Include the version and the smallest example that shows the problem, with personal data removed.

Tact sends nothing anywhere. It keeps one small text for each account in the storage that you give it: how often each moment happened, on how many days, when each popup was shown last, and the answer. The id that you pass to `start` is part of the name of that text, so pass an id and no email address.

It is no protection. Whoever can write to the storage of a phone or a browser decides what Tact believes.
