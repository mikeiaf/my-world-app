# Family app source
One page for two children, a parent panel, and optional sync through the family's own Firebase project.

- `npm install`, then `sh make.sh` builds `site/index.html`. Names and photos are never in this repo: the installed app adds `private/family.js`.
- `python3 publish.py .. <key folder>` puts the page into `../family/`, signed. Installed tablets download it, check the signature and use it from their next opening (`android/.../Updater.java`). Without the key nobody can change what the tablets show.
- `../play/` is the computer version: same page, acts like a tablet; photos and recordings are loaded there once from a private file (`make-pack.py`).
- `src/firebase-config.js`: the Firebase web config (not a secret). `firestore.rules`: paste into the Firebase console with the parent's address in place of `PARENT_EMAIL`. Do not commit the address.
- `../family/` is both the parent's page and the source of updates.
