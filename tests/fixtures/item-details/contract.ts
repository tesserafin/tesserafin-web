import contract from './legacy-contract.json';

/** What the page shows and requests for one class of items. */
export interface ContractClass {
    id: string;
    description: string;
    itemTypes: string[];
    routeParams: Partial<Record<string, string>>;
    sections: string[];
    headings: string[];
    actions: string[];
    trackSelectors: string[];
    userDataControls: string[];
    reads: { legacy: string[]; sdk: string[] };
    nestedReactRoots: number;
    nestedReactRootsUnmounted: number;
    platformDefaultComparison: string;
}

export const CONTRACT_CLASSES: ContractClass[] = contract.classes;
