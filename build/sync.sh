#!/bin/bash
# Copies each site's docs/ into this portfolio as sites/<id>/ and retakes its picture for the page.
# With no arguments it does every site; or name the ones to refresh:  build/sync.sh hotel atelier
cd "$(dirname "$0")/.."
declare -A SRC=([hotel]=/home/user/phoebes-hotel/docs [antique]=/home/user/sites/antique/docs [burgers]=/home/user/sites/phoebes-burgers/docs [dental]=/home/user/sites/phoebe-dental/docs [atelier]=/home/user/sites/phoebe-atelier/docs [serpentarium]=/home/user/sites/phoebe-serpentarium/docs [plumbing]=/home/user/sites/phoebe-plumbing/docs [ging]=/home/user/sites/ging-massage/docs)
IDS=("$@"); [ ${#IDS[@]} -eq 0 ] && IDS=(hotel antique burgers dental atelier serpentarium plumbing ging)
for id in "${IDS[@]}"; do rm -rf "docs/sites/$id"; mkdir -p "docs/sites/$id"; cp -r "${SRC[$id]}/." "docs/sites/$id/"; rm -f "docs/sites/$id/.nojekyll" "docs/sites/$id/img/CREDITS.md"; done
node build/shots.cjs "${IDS[@]}"
