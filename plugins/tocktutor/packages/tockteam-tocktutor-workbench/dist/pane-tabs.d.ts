import type { RoutePaneSummary, RouteTabSummary, TockTutorRouteViewProps } from './route.tsx';
export declare function adjacentTab(pane: RoutePaneSummary, tab: RouteTabSummary, offset: -1 | 1): RouteTabSummary | undefined;
export declare function adjacentTabPath(pane: RoutePaneSummary, path: string, offset: -1 | 1): string | undefined;
export declare function tabArguments(tab: RouteTabSummary): [path: string, tabId?: string];
export declare function PaneTabs({ pane, onActivateTab, onCloseTab, onMoveTab, paneController }: Pick<TockTutorRouteViewProps, 'onActivateTab' | 'onCloseTab' | 'onMoveTab' | 'paneController'> & {
    pane: RoutePaneSummary;
}): import("react").JSX.Element;
//# sourceMappingURL=pane-tabs.d.ts.map