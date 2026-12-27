# Ronin field observations

The homepage loads a built-in snapshot first, then requests a newer validated snapshot of this repository's data/observatory.json from GitHub. Browser storage retains the last accepted snapshot. GitHub Pages and the copy in the deployment are fallback paths. GitHub Actions uses UTC at 02:17, 08:17, 14:17 and 20:17. See the Observatory workflow for manual runs. Scheduling and upstream data releases may be delayed. The data can refresh without a Vercel redeployment.

Each feed lists its last successful UTC check, source URLs and SHA-256 hashes of the original responses. The attempt field covers the whole run. Git history preserves the normalized snapshots, including revisions. Raw upstream archives are not mirrored. Failed checks preserve the old series and set ok to false. No interpolation across absent observations. Observations are contextual and excluded from Dignity scoring. See source sites for data terms and attribution.

- co2. NOAA Global Monitoring Laboratory, Xin Lan and colleagues, daily Mauna Loa mean CO2 in ppm. Negative missing markers are omitted. Recent data are preliminary.
- reef. NOAA Coral Reef Watch 5 km, v3.1 single-day Alert Level 1 or higher. The global fraction is checked against the global count and converted to percent. Changes to the 54,594 cell mask require review.
- eu. European Commission DSA Transparency Database, simple daily aggregates across platforms by submission date. Rows contain date, percentage, fully automated count and total count. Reports are provisional and may be revised. Use the official Parquet archives for platform-level analysis.
- ioda. Derived daily distinct country-code counts from IODA, Georgia Tech Research Corporation. The UTC date is the start of a country-level event. Duplicate signals are collapsed. Empty days are left unassessed. This measure does not attribute cause.
- metr. METR-Horizon-v1.1 benchmark release data. Rows contain model release date, p50 horizon in minutes, model identifier and reported confidence bounds in minutes. The site converts to hours. All models are retained, including shared release dates. The last release shown is specific to this series.

Run python collect.py from the repository root using the packages in the workflow. Run python -m unittest test_feeds.py for validation and outage handling. To recover, inspect the diff in GitHub history and restore only the last trusted JSON if needed. To promote an updated offline snapshot, regenerate the seed in index.html when deploying the static files.

## Participation

The local guide searches 12 protocols, 12 paired participation tasks, research briefs and supporting excerpts. Ranking uses weighted lexical retrieval with term frequency, document length and inverse document frequency. Curated Russian and English keywords improve retrieval. The optional Qwen2.5-0.5B-Instruct Q4_K_M model uses wllama 2.3.7 in a single browser worker. It receives the best excerpts and the current and preceding notes. The project pages remain authoritative. The local model can make errors. The application only caches the model and public measurements, not the conversation. Download hosts receive normal network requests. Public GitHub issues require separate manual submission. Keep personal or sensitive information out of public issues.

Deploy only HTML, CSS, JS, PNG and data/observatory.json. No private spreadsheet, credentials or server-side inference are required. MIT covers original code only. External data, models and third-party software retain their own terms.
