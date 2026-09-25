# Stage 11 release rollback and recovery plan

Recovery rehearsal: PASS

## Boundaries

- Stage 11 uses only a disposable local acceptance database. It never targets production data.
- Before a production migration in Stage 12, operations must identify the exact database, take an encrypted logical backup, record its checksum, and prove restoration into an isolated database.
- Application rollback means returning to the previously approved immutable commit/tag and rebuilding dependencies/assets from lockfiles. It does not mean rewriting Git history.
- Database rollback is allowed only when the migration `down()` path is compatible with retained data. Otherwise restore the verified backup and keep the application in maintenance mode.
- Redis cache may be rebuilt. Queue and session data require an explicit Stage 12 operational decision; they are not silently copied into a public cache.

## Release sequence

1. Record the approved commit and annotated release tag.
2. Verify `composer.lock`, `package-lock.json`, calculator manifest digest, migration list, and release validators.
3. Put the target into maintenance mode only during the authorized Stage 12 window.
4. Take and checksum the database backup before migrations.
5. Run migrations, validators, health checks, and representative calculator/Project smoke tests.
6. Keep the previous application artifact available until the release decision is final.

## Rollback decision

Rollback for any failed migration, critical/high security or formula defect, data-integrity mismatch, broken health dependency, unintended indexing change, or inaccessible primary workflow. Do not work around a failed gate by disabling the check.

## Application rollback

1. Keep maintenance mode active.
2. Select the exact previous approved tag without force-pushing or moving a tag.
3. Install from the previous lockfiles and build its production assets.
4. If no irreversible database change occurred, start the previous application artifact and run `/up`, `/health`, catalog, SEO, security, and representative journey checks.
5. If the schema is incompatible, use the database recovery path below before serving traffic.

## Database recovery

1. Stop writes and workers for the exact target.
2. Preserve the failed database separately for incident analysis.
3. Restore the pre-migration backup into an isolated database first.
4. Verify checksum, migration table, record counts, published catalog integrity, Project snapshot hashes, and share-token hashes.
5. Point the previous application artifact to the verified restored database only under the separately authorized Stage 12 procedure.
6. Run health and private/public isolation checks before leaving maintenance mode.

## Disposable rehearsal record

- Target: disposable SQLite acceptance database created solely for Stage 11.
- Fresh migration/seed: all eight migrations passed. Seed counts were 8 categories, 20 calculators, 5 guides, and 4 rule sets; users, Projects, Project items, shares, and calculation events were all zero.
- Backup: copied before rollback with SHA-256 `050AD1B0EAF34CCE52A68A0A11807B42BA17DB9E240CF62E7097FD64404D6E5E`.
- Migration rollback: `2026_09_24_000001_create_calculation_events_table` rolled back; the table was absent; `migrate` recreated it successfully.
- Restore test: one guide was deliberately deleted in the disposable source (5 → 4), then the backup was restored. Source and backup checksums matched and the guide count returned to 5.
- Post-restore validation: calculator catalog 21/5/8/79, CMS 20 published, SEO 31/187/31, monetization 13/3/0 with all modes disabled and kill switch on, security, and accessibility all passed.
- Cleanup: the disposable source database, backup, temporary administrator, Project/share records, local session, and temporary PHP configuration were removed. No generated database or backup is tracked.
