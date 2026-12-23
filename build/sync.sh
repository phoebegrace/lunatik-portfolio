#!/bin/bash
# Copies each site's docs/ into this portfolio as sites/<id>/ and takes a fresh picture of each for the page.
cd "$(dirname "$0")/.."
declare -A SRC=([hotel]=/home/user/phoebes-hotel/docs [antique]=/home/user/sites/antique/docs [burgers]=/home/user/sites/phoebes-burgers/docs [dental]=/home/user/sites/phoebe-dental/docs [atelier]=/home/user/sites/phoebe-atelier/docs)
for id in "${!SRC[@]}"; do rm -rf "docs/sites/$id"; mkdir -p "docs/sites/$id"; cp -r "${SRC[$id]}/." "docs/sites/$id/"; rm -f "docs/sites/$id/.nojekyll"; done
node build/shots.cjs
