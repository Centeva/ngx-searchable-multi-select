# ngx-searchable-multi-select

Source for the [`ngx-searchable-multi-select`](projects/ngx-searchable-multi-select/README.md) Angular library.

## Demo

[![Open in StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/Centeva/ngx-searchable-multi-select?file=projects/demo/src/app/app.html)

Or run it locally:

```bash
npm install
npx ng serve demo
```

Open http://localhost:4200. The demo app (`projects/demo`) shows:

1. A reactive form with numeric IDs, required validation and `mat-error`
2. Column filters in a scrolling table inside a scrolling card
3. Long labels in ellipsis mode, with `blockScroll` off
4. Select all with search
5. A live `searchChange` log

## Develop

```bash
npm install
npx ng serve demo          # demo app on http://localhost:4200 (or --port 4300)
npx ng test ngx-searchable-multi-select --watch=false
npx ng build ngx-searchable-multi-select
```

## Publish

```bash
npx ng build ngx-searchable-multi-select
cd dist/ngx-searchable-multi-select
npm publish --access public
```

Bump `version` in `projects/ngx-searchable-multi-select/package.json` before each publish.
