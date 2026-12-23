# Lunatik Marketing portfolio

The studio's portfolio. Every site on the page is a real, working copy that runs inside the page.

- `docs/` is the website (GitHub Pages serves it). To run it locally: `python3 -m http.server -d docs`.
- `docs/sites/<id>/` holds a copy of each site. Each site also has its own repository: `phoebes-hotel`, `antique-tourism`, `phoebes-burgers`, `phoebe-dental` and `phoebe-atelier`.
- `build/sync.sh` copies the latest version of each site in and retakes the pictures used on the page.
- `docs/sites.js` lists the sites and what is said about them.

## Live preview

Once GitHub Pages is turned on for this repository (Settings, Pages, deploy from the `main` branch and the `/docs` folder), the site is served at https://phoebegrace.github.io/lunatik-portfolio/
