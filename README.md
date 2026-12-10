# ngx-searchable-multi-select

Source for the [`ngx-searchable-multi-select`](projects/ngx-searchable-multi-select/README.md) Angular library.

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
