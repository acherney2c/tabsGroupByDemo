import {
  buildSearchEngine,
  buildSearchBox,
  buildResultList,
  buildTabManager,
  buildTab,
  getSampleSearchEngineConfiguration,
} from '@coveo/headless';

const normalizeFieldName = (field: string) => field.replace(/^@/, '');

const TABS = [
  {
    key: 'docs',
    label: 'Docs',
    cqExpression: '@source=="Coveo Sample - Coveo Docs"',
    countField: 'source',
    countValue: 'Coveo Sample - Coveo Docs',
  },
  {
    key: 'videos',
    label: 'Videos',
    cqExpression: '@source=="Coveo Samples - Youtube BBC News"',
    countField: 'source',
    countValue: 'Coveo Samples - Youtube BBC News',
  },
  {
    key: 'community',
    label: 'Community',
    cqExpression: '@source=="Coveo Sample - Lithium Community"',
    countField: 'source',
    countValue: 'Coveo Sample - Lithium Community',
  },
] as const;

export type TabKey = typeof TABS[number]['key'];
export { TABS };

// OR of all tab expressions — used as constantQueryOverride so groupBy counts
// are always computed across all sources, regardless of which tab is active.
const CONTENT_SOURCE_FILTER = TABS.map(({cqExpression}) => `(${cqExpression})`).join(' OR ');
const COUNT_FIELD = '@source';
const COUNT_ALLOWED_VALUES = TABS.map(({countValue}) => countValue);

export function createEngine() {
  const engine = buildSearchEngine({
    configuration: {
      ...getSampleSearchEngineConfiguration(),
      analytics: {trackingId: 'demo-tabs-csr'},
      preprocessRequest: (request, clientOrigin, metadata) => {
        if (clientOrigin !== 'searchApiFetch') return request;
        if ((metadata as {method?: string} | undefined)?.method !== 'search') return request;
        if (!request.body) return request;

        let body: {q?: string; groupBy?: Array<Record<string, unknown>>};
        try {
          body = (
            typeof request.body === 'string' ? JSON.parse(request.body) : request.body
          ) as typeof body;
        } catch {
          return request;
        }

        const existingGroupBy = Array.isArray(body.groupBy) ? body.groupBy : [];
        request.body = JSON.stringify({
          ...body,
          groupBy: [
            ...existingGroupBy.filter(
              (entry) => normalizeFieldName(String(entry.field ?? '')) !== normalizeFieldName(COUNT_FIELD)
            ),
            {
              field: COUNT_FIELD,
              maximumNumberOfValues: COUNT_ALLOWED_VALUES.length,
              sortCriteria: 'occurrences',
              allowedValues: COUNT_ALLOWED_VALUES,
              queryOverride: body.q ?? '',
              constantQueryOverride: CONTENT_SOURCE_FILTER,
            },
          ],
        });

        return request;
      },
    },
  });

  const searchBox = buildSearchBox(engine);
  const resultList = buildResultList(engine);
  const tabManager = buildTabManager(engine);

  const tabControllers = Object.fromEntries(
    TABS.map((tab) => [
      tab.key,
      buildTab(engine, {options: {id: tab.key, expression: tab.cqExpression}}),
    ])
  ) as Record<TabKey, ReturnType<typeof buildTab>>;

  return {engine, searchBox, resultList, tabManager, tabControllers};
}
