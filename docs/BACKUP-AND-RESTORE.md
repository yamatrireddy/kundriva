# Backup and restore

## Manual backup

**Settings > Back up now.** Choose a passphrase to encrypt the file, or leave it empty. Save the file on another drive: a copy on the same disk does not survive a disk failure.

A `.kundriva` backup contains everything: profiles, charts, matches, reports, rules and settings.

### Encrypted backups

- AES-256-GCM, with the key derived from your passphrase by scrypt (N=131072, r=8, p=1) and a new random salt for each file.
- The passphrase is never stored. **If you lose it, the backup cannot be opened by anyone.** Keep it in a password manager.
- A changed or damaged file is detected and refused.

Only manual backups can be encrypted. The live database and automatic backups are not.

## Automatic backup

On by default. When the app starts and the newest automatic copy is over a day old, a new one is made in the `backups` folder beside the database. The newest 7 are kept; change this in Settings. These protect against mistakes, not disk failure.

## Restore

**Settings > Restore from backup.** Choose the file and enter its passphrase if it has one. The app then:

1. checks that the file is a genuine, undamaged Kundriva database;
2. saves your current data as `before-restore-<time>.kundriva` in the `backups` folder;
3. replaces the database, or puts the previous one back if anything fails.

To undo a restore, restore that `before-restore` file. These safety copies are not removed automatically.

Backups from older versions are upgraded when restored. A backup from a newer version is refused until you update the app.

## Export and import

Exports are readable, unencrypted JSON.

- **Export all data:** profiles, settings and imported rule sets. Charts are recalculated after import. PDF reports are not included, so use a backup to keep them.
- **Export** on the Vedic Astrology screen: one person and their planetary positions.
- **Import data:** adds people who are not already present. Existing people and your settings are left unchanged.
