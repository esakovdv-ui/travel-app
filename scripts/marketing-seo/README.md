# Marketing cabinet SEO
Build only on the private host. Never commit the cabinet, contacts, responses or credentials.
Run from this directory, kept alongside the parent motrip_search.py. Generate the template
with python3 build.py /private/path/to/original.html > /private/path/to/staged.html
then python3 -I -B update.py /private/path/to/staged.html. Test with python3 -I -B test_dashboard.py.
Keep the original password-protected deployment and a private copy for rollback.
Replace /var/www/marketing.motrip.ru/index.html atomically. Install motrip-marketing-seo.cron
in /etc/cron.d/motrip-marketing-seo, mode 0644. The updater replaces only the marked JSON.
Reapply build.py to the new unpublished base when the communications UI changes.
The weekly report and this job share report.lock. Check /var/lib/motrip-seo/marketing.log.
Local screenshots and seeded metrics for test cases do not belong in the repository.

Only enable paid calls after separate approval and billing setup. Root-only /opt/motrip-seo/search-cloud.json
contains enabled (boolean), folder and key. Each Friday the first run reserves at most 10 GetTop
and 3 GenSearch attempts, in kopecks, with no retries. Monthly guard 100 RUB for these
requests at https://yandex.cloud/ru/docs/search-api/pricing as of 18 Dec 2026.
Recheck rates before enabling. This is not a billing-account cap.
Failure retains the previous dated sample. Wordstat baseline transcribed from Russian
all-device export 14 Nov to 13 Dec. GEO baseline sampled in Moscow 18 Dec 2026 in
Yandex Search. Do not equate API answers with the interactive Alice UI.
AI suggestions are curated copy, filtered by current checks, not automatic changes.

# Second property
Use the current three-tab communications HTML (local30), not the legacy five-tab prototype.
Set online-baseline.json with a public scan of https://online.mosgortur.ru before the first
run, or use an existing dual-domain feed. The VPS refreshes both sitemap audits independently.
On a timeout the prior result and its original date stay visible with a warning.
Only motrip.ru is currently connected to the private API collectors and weekly cloud budget.
The second site's demand is dated 15 Nov to 14 Dec 2026. A question link is not a measured answer.

## Split metrics
Run node scores.test.cjs. HTTP, canonical, noindex and incoming links are technical
checks. Content covers H1 and unique metadata only. Length is advisory.
Top-10 coverage is separate for each source. Unknown values never count as zero.
Use upgrade.py with the current integrated private HTML and a separate staging
path to preserve the communications UI. Compare the resulting data block with the
original before replacing. The next daily refresh stores one prior search/GEO snapshot.
