/**
 * Mobile form-factor tests for tenantLeaseList.
 * Validates that the desktop datatable is not rendered on this device.
 */
import { createElement } from '@lwc/engine-dom';
import getLeasesByTenantId from '@salesforce/apex/TenantLeaseListController.getLeasesByTenantId';
import { generateUrlMock } from 'lightning/navigation';
import TenantLeaseList from 'c/tenantLeaseList';
import MOCK_LEASES from './data/getLeasesByTenantId.json';

const RECORD_ID = 'a00000000000001AAA';

jest.mock('@salesforce/client/formFactor', () => ({
    __esModule: true,
    default: 'Small'
}), { virtual: true });

jest.mock(
    '@salesforce/apex/TenantLeaseListController.getLeasesByTenantId',
    () => {
        const { createApexTestWireAdapter } = require('@salesforce/sfdx-lwc-jest');
        return { default: createApexTestWireAdapter(jest.fn()) };
    },
    { virtual: true }
);

// Mock the platform navigation service with deterministic URLs.
jest.mock('lightning/navigation', () => {
    const Navigate = Symbol('Navigate');
    const GenerateUrl = Symbol('GenerateUrl');
    const mockGenerateUrl = jest.fn();

    const NavigationMixin = Base => class extends Base {
        [GenerateUrl](pageReference) {
            return mockGenerateUrl(pageReference);
        }
    };

    NavigationMixin.Navigate = Navigate;
    NavigationMixin.GenerateUrl = GenerateUrl;

    return {
        NavigationMixin,
        generateUrlMock: mockGenerateUrl
    };
}, { virtual: true });

// Restores the default navigation implementation before each test.
beforeEach(() => {
    generateUrlMock.mockReset();
    generateUrlMock.mockImplementation(({ attributes }) => Promise.resolve(
        `/mock/${attributes.objectApiName}/${attributes.recordId}/${attributes.actionName}`
    ));
});

// Mounts the component with a simulated Tenant record ID.
function createComponent() {
    const element = createElement('c-tenant-lease-list', {
        is: TenantLeaseList
    });
    element.recordId = RECORD_ID;
    document.body.appendChild(element);
    return element;
}

// Waits for asynchronous wire and rendering updates.
function flushPromises() {
    // eslint-disable-next-line @lwc/lwc/no-async-operation -- Flush pending promises and DOM updates in Jest.
    return new Promise(resolve => setTimeout(resolve, 0));
}

describe('c-tenant-lease-list mobile', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    /** Verifies successful data does not render the desktop-only datatable on mobile. */
    it('doesNotDisplayDatatableOnMobile', async () => {
        const element = createComponent();
        const root = element.shadowRoot;

        expect(root.querySelector('lightning-spinner')).not.toBeNull();

        getLeasesByTenantId.emit(MOCK_LEASES);
        await flushPromises();

        const title = root.querySelector('[slot="title"] span');
        expect(title).not.toBeNull();
        expect(title.textContent).toBe('Lease Summary');
        expect(root.querySelector('lightning-datatable')).toBeNull();
        expect(root.querySelector('lightning-spinner')).toBeNull();
        expect(root.querySelector('[role="alert"]')).toBeNull();
        expect(root.querySelector('[data-testid="empty-state"]')).toBeNull();
        expect(root.textContent).not.toContain('No leases found for this tenant.');
    });
});