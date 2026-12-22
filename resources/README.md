# Bundled place data

`places.tsv.br` is derived from the [GeoNames](https://www.geonames.org/) `cities1000`, `admin1CodesASCII` and `countryInfo` files (22 December 2026), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). It was changed: abandoned places and unused columns were removed, coordinates were rounded to four decimals and alternative names were filtered.

To refresh it, download those files from <https://download.geonames.org/export/dump/>, unpack them into one folder and run `node scripts/build-places.mjs <folder>`.
