# Coveo Headless — Tab Counts via `groupBy`

A minimal React + TypeScript demo showing how to drive **tab result counts** using the Coveo Search API `groupBy` aggregation with `@coveo/headless`.

## Quick start

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

---

## Architecture

Three tabs — **Docs**, **Videos**, **Community** — each backed by a Headless [`Tab`](https://docs.coveo.com/en/headless/latest/reference/search/controllers/tab/) controller. Each tab's result count badge is populated from a `groupBy` aggregation injected into every search request via [`preprocessRequest`](https://docs.coveo.com/en/headless/latest/reference/search/engine/).

```
src/
├── search-engine.ts   # Engine factory: tab config, groupBy injection
└── Tabs.tsx           # Renders tab buttons; reads counts from groupByResults
```

---

## Tab configuration

Each tab is defined once in `TABS` in `search-engine.ts`:

```ts
{
  key: 'docs',
  label: 'Docs',
  cqExpression: '@source=="Coveo Sample - Coveo Docs"',  // applied when tab is active
  countField: 'source',                                  // index field to aggregate on
  countValue: 'Coveo Sample - Coveo Docs',               // bucket value to read the count from
}
```

Everything downstream — Tab controllers, the `groupBy` injection, and count extraction — is driven from this array.

---

## How `groupBy` works

### Injecting the aggregation

[`preprocessRequest`](https://docs.coveo.com/en/headless/latest/reference/search/engine/) runs before every outgoing Search API call. This demo appends a [`groupBy`](https://docs.coveo.com/en/1461/index-content/group-by-operations) entry to the request body:

```ts
{
  field: '@source',
  maximumNumberOfValues: 3,
  sortCriteria: 'occurrences',
  allowedValues: [
    'Coveo Sample - Coveo Docs',
    'Coveo Samples - Youtube BBC News',
    'Coveo Sample - Lithium Community',
  ],
  queryOverride: body.q ?? '',
  constantQueryOverride: '(@source=="Coveo Sample - Coveo Docs") OR ...',
}
```

| Property | Purpose |
|---|---|
| `field` | Index field to aggregate on |
| `allowedValues` | Restricts returned buckets to only the values you need |
| `sortCriteria` | How to order returned buckets (`occurrences`, `score`, `alphaAscending`, …) |
| `queryOverride` | Counts reflect the current query text |
| `constantQueryOverride` | Replaces the active constant query for this aggregation only — so all tab counts are computed simultaneously regardless of which tab is selected |

`constantQueryOverride` is built as an OR of all tab `cqExpression` values:

```
(@source=="Coveo Sample - Coveo Docs") OR
(@source=="Coveo Samples - Youtube BBC News") OR
(@source=="Coveo Sample - Lithium Community")
```

### Reading counts from the response

The Search API returns a [`groupByResults`](https://docs.coveo.com/en/13/cloud-v2-api-reference/search-api#tag/Search-V2/operation/searchUsingGet) array in the response. Counts are read directly from `engine.state.search.response` after each search:

```ts
const response = engine.state.search.response;
const groupByResult = response.groupByResults?.find(
  ({field}) => field.replace(/^@/, '') === 'source'
);
const count = groupByResult?.values.find(
  ({value}) => value === tab.countValue
)?.numberOfResults ?? 0;
```

A single `engine.subscribe()` re-renders the component on every state change, keeping badge counts live.

---

## StrictMode note

The engine is created once at **module scope**, and `executeFirstSearch()` is called immediately at that point — not inside a `useEffect`. This prevents React StrictMode's double-invocation of effects from aborting the in-flight request.

```ts
// Tabs.tsx — outside the component function
const {engine, tabControllers} = createEngine();
engine.executeFirstSearch();
```

---

## Relevant Coveo documentation

- [Headless search engine — `preprocessRequest`](https://docs.coveo.com/en/headless/latest/reference/search/engine/)
- [`buildTab` controller](https://docs.coveo.com/en/headless/latest/reference/search/controllers/tab/)
- [Search API — `groupBy` request parameter](https://docs.coveo.com/en/1461/index-content/group-by-operations)
- [Search API — `groupByResults` response](https://docs.coveo.com/en/13/cloud-v2-api-reference/search-api#tag/Search-V2/operation/searchUsingGet)


