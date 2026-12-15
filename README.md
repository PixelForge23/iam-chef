# I AM CHEF – Premium Recipes

A lightweight multi-page recipe website built with HTML, CSS and vanilla JavaScript.

## Pages
- `index.html` – homepage highlights only
- `pages/recipes.html` – all recipes
- `pages/vegetarian.html` – vegetarian recipes
- `pages/non-vegetarian.html` – non-vegetarian recipes
- `pages/popular.html` – popular recipes
- `pages/latest.html` – latest recipes
- `pages/recipe-details.html?id=<recipe-id>` – dynamic recipe detail
- `pages/about.html`, `pages/contact.html`

## Recipe data
The original uploaded `data/recipes.json` records have been preserved. Add future recipes to this JSON array using the same fields (`id`, `name`, `category`, `diet`, `description`, `img`, `prep`, `cook`, `time`, `serves`, `ingredients`, `steps`, `tips`, `popular`). IDs should be unique.

**Uploaded source archive contained 10 recipe records**, so this build preserves those 10. It is structured to support a larger collection, but does not invent or fabricate the missing 3,990+ recipes.

## Run locally
Because the website uses `fetch()` to load JSON, run it through a local web server rather than opening the HTML file directly.

For example, from this folder:
```bash
python -m http.server 8000
```
Then open `http://localhost:8000`.

## Performance notes
- Recipe cards are rendered in pages of 12 on listing pages.
- Images are lazy-loaded in recipe lists.
- The browser fetches the recipe JSON once per page load.
- Actual load time depends on hosting, network, device, image host and cache; a 0.2-second full page load cannot be guaranteed.

## Contact form
The contact form opens the visitor's default email application using a `mailto:` link. It does not store or transmit messages to a server. Connect a backend or form service to receive messages online.

## Deployment
Upload the complete folder structure to a static host such as GitHub Pages. Keep the `pages`, `css`, `js`, `data`, and `assets` directories in their existing relative locations.
