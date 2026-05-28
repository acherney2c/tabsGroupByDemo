import {useEffect, useState} from 'react';
import {createEngine, TABS, type TabKey} from './search-engine';

// Singleton — created once at module level so StrictMode double-invocation
// of effects doesn't abort the in-flight search request.
const {engine, tabControllers} = createEngine();
engine.executeFirstSearch();

interface GroupByValue {
  value: string;
  numberOfResults: number;
}

interface SearchResponseWithGroupBy {
  groupByResults?: Array<{field: string; values: GroupByValue[]}>;
}

const tabStyle = (active: boolean) =>
  ({
    padding: '8px 16px',
    fontWeight: active ? 'bold' : 'normal',
    background: 'none',
    border: 'none',
    borderBottom: active ? '2px solid #0070f3' : '2px solid transparent',
    cursor: 'pointer',
  }) as const;

export default function Tabs() {
  const [, forceRender] = useState(0);

  useEffect(() => {
    const unsub = engine.subscribe(() => forceRender((n) => n + 1));
    return unsub;
  }, []);

  const getCount = (tab: (typeof TABS)[number]): number => {
    const response = engine.state.search.response as SearchResponseWithGroupBy;
    const countFieldName = tab.countField.replace(/^@/, '');
    const groupByResult = response.groupByResults?.find(
      ({field}) => field.replace(/^@/, '') === countFieldName
    );
    return groupByResult?.values.find(({value}) => value === tab.countValue)?.numberOfResults ?? 0;
  };

  return (
    <div role="tablist" style={{display: 'flex', gap: '8px'}}>
      {TABS.map((tab) => {
        const ctrl = tabControllers[tab.key as TabKey];
        const active = ctrl.state.isActive;
        return (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => ctrl.select()}
            style={tabStyle(active)}
          >
            {tab.label} ({getCount(tab)})
          </button>
        );
      })}
    </div>
  );
}
