/**
 * Desktop unit tests for tenantLeaseList.
 * Covers initialization, wire responses, data mapping, and datatable configuration.
 */
import { createElement } from '@lwc/engine-dom';
import getLeasesByTenantId from '@salesforce/apex/TenantLeaseListController.getLeasesByTenantId';
import { generateUrlMock } from 'lightning/navigation';
import TenantLeaseList from 'c/tenantLeaseList';
import MOCK_LEASES from './data/getLeasesByTenantId.json';

const RECORD_ID = 'a00000000000001AAA';
const NEW_RECORD_ID = 'a00000000000002AAA';
const EMPTY_MESSAGE = 'No leases found for this tenant.';
const ERROR_MESSAGE = 'Unable to load lease information.';

jest.mock('@salesforce/client/formFactor', () => ({
    __esModule: true,
    default: 'Large'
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

// Mounts the component as if it were on a Tenant record page.
function createComponent(recordId = RECORD_ID) {
    const element = createElement('c-tenant-lease-list', {
        is: TenantLeaseList
    });
    element.recordId = recordId;
    document.body.appendChild(element);
    return element;
}

// Allows reactive wire configuration and DOM updates to settle.
function flushPromises() {
    return new Promise(resolve => setTimeout(resolve, 0));
}

// Reads rendered UI states without accessing private component properties.
function getUI(element) {
    const root = element.shadowRoot;
    return {
        datatable: root.querySelector('lightning-datatable'),
        spinner: root.querySelector('lightning-spinner'),
        emptyState: root.querySelector('[data-testid="empty-state"]'),
        error: root.querySelector('[role="alert"]')
    };
}

// Makes an independent copy so individual tests cannot mutate the shared fixture.
function cloneLease() {
    return JSON.parse(JSON.stringify(MOCK_LEASES[0]));
}

// Emits a response and waits for the component to render it.
async function emitLeases(element, leases = MOCK_LEASES) {
    getLeasesByTenantId.emit(leases);
    await flushPromises();
    return getUI(element);
}

// Emits a simulated Apex failure and waits for the error state.
async function emitError(element) {
    getLeasesByTenantId.error({ message: 'Unable to retrieve lease associations.' });
    await flushPromises();
    return getUI(element);
}

describe('c-tenant-lease-list desktop', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    // INITIALIZATION

    /** Verifies the card displays the expected Lease Summary title. */
    it('displaysCardTitle', () => {
        const element = createComponent();
        const title = element.shadowRoot.querySelector('[slot="title"] span');

        expect(title).not.toBeNull();
        expect(title.textContent).toBe('Lease Summary');
    });

    /** Verifies the icon name and size in the card title. */
    it('displaysCardIcon', () => {
        const element = createComponent();
        const icon = element.shadowRoot.querySelector('[slot="title"] lightning-icon');

        expect(icon).not.toBeNull();
        expect(icon.iconName).toBe('action:new_note');
        expect(icon.size).toBe('small');
    });

    /** Verifies the accessible loading spinner appears before Apex responds. */
    it('displaysSpinnerOnInitialization', () => {
        const element = createComponent();
        const { spinner } = getUI(element);

        expect(spinner).not.toBeNull();
        expect(spinner.alternativeText).toBe('Loading leases');
        expect(spinner.size).toBe('medium');
    });

    /** Ensures loading is not incorrectly presented as an empty result. */
    it('doesNotDisplayEmptyStateWhileLoading', () => {
        const element = createComponent();
        const { spinner, emptyState, error } = getUI(element);

        expect(spinner).not.toBeNull();
        expect(emptyState).toBeNull();
        expect(element.shadowRoot.textContent).not.toContain(EMPTY_MESSAGE);
        expect(error).toBeNull();
    });

    /** Ensures the datatable is hidden before the initial response. */
    it('doesNotDisplayDatatableWhileLoading', () => {
        const { spinner, datatable } = getUI(createComponent());

        expect(spinner).not.toBeNull();
        expect(datatable).toBeNull();
    });

    // WIRE CONFIGURATION AND RESPONSES

    /** Verifies the current Tenant ID is supplied to the Apex wire adapter. */
    it('passesRecordIdToApex', async () => {
        createComponent();
        await flushPromises();

        expect(getLeasesByTenantId.getLastConfig()).toEqual({ tenantId: RECORD_ID });
    });

    /** Verifies a changed record ID updates the reactive wire configuration. */
    it('retrievesDataWhenRecordIdChanges', async () => {
        const element = createComponent();
        await flushPromises();
        expect(getLeasesByTenantId.getLastConfig().tenantId).toBe(RECORD_ID);

        element.recordId = NEW_RECORD_ID;
        await flushPromises();

        expect(getLeasesByTenantId.getLastConfig().tenantId).toBe(NEW_RECORD_ID);
    });

    /** Verifies successful data mapping, navigation URLs and completion of loading. */
    it('handlesSuccessfulApexResponse', async () => {
        const element = createComponent();
        const { datatable, spinner, emptyState, error } = await emitLeases(element);

        expect(datatable).not.toBeNull();
        expect(datatable.data).toHaveLength(MOCK_LEASES.length);
        expect(spinner).toBeNull();
        expect(emptyState).toBeNull();
        expect(error).toBeNull();
        expect(generateUrlMock).toHaveBeenCalledTimes(2);
        expect(generateUrlMock).toHaveBeenCalledWith({
            type: 'standard__recordPage',
            attributes: { recordId: MOCK_LEASES[0].Lease__c, objectApiName: 'Lease__c', actionName: 'view' }
        });
        expect(generateUrlMock).toHaveBeenCalledWith({
            type: 'standard__recordPage',
            attributes: { recordId: MOCK_LEASES[0].Lease__r.Property__c, objectApiName: 'Property__c', actionName: 'view' }
        });
        expect(datatable.data[0]).toMatchObject({
            Id: MOCK_LEASES[0].Id,
            Name: 'L-0001',
            leaseUrl: '/mock/Lease__c/a02000000000001AAA/view',
            PropertyName: 'Sunset Apartments',
            propertyUrl: '/mock/Property__c/a03000000000001AAA/view',
            Status__c: 'Active',
            Start_Date__c: '2026-01-01',
            End_Date__c: '2027-01-01',
            Monthly_Rent__c: 1500,
            Is_Primary_Tenant__c: 'Yes',
            Occupant_Type__c: 'Tenant'
        });
    });

    /** Verifies a subsequent wire emission replaces the previous rows. */
    it('handlesMultipleWireEmissions', async () => {
        const element = createComponent();
        const initial = await emitLeases(element);
        expect(initial.datatable.data).toHaveLength(1);
        expect(initial.datatable.data[0]).toMatchObject({
            Id: MOCK_LEASES[0].Id, Status__c: 'Active', Monthly_Rent__c: 1500
        });

        const updated = cloneLease();
        updated.Id = 'a01200000000001AAA';
        updated.Lease__r.Status__c = 'Expired';
        updated.Lease__r.Monthly_Rent__c = 2000;
        const { datatable } = await emitLeases(element, [updated]);

        expect(datatable.data).toHaveLength(1);
        expect(datatable.data[0]).toMatchObject({
            Id: updated.Id, Status__c: 'Expired', Monthly_Rent__c: 2000
        });
    });

    /** Verifies an empty Apex response displays only the empty state. */
    it('handlesEmptyApexResponse', async () => {
        const { emptyState, spinner, datatable, error } = await emitLeases(createComponent(), []);

        expect(emptyState).not.toBeNull();
        expect(emptyState.textContent.trim()).toBe(EMPTY_MESSAGE);
        expect(spinner).toBeNull();
        expect(datatable).toBeNull();
        expect(error).toBeNull();
    });

    /** Verifies an Apex failure displays an accessible error instead of other states. */
    it('handlesApexError', async () => {
        const { error, spinner, datatable, emptyState } = await emitError(createComponent());

        expect(error).not.toBeNull();
        expect(error.textContent.trim()).toBe(ERROR_MESSAGE);
        expect(spinner).toBeNull();
        expect(datatable).toBeNull();
        expect(emptyState).toBeNull();
    });

    /** Verifies a successful response clears a previously displayed error. */
    it('recoversFromPreviousApexError', async () => {
        const element = createComponent();
        expect((await emitError(element)).error).not.toBeNull();
        const { datatable, error, spinner, emptyState } = await emitLeases(element);

        expect(datatable).not.toBeNull();
        expect(datatable.data).toHaveLength(MOCK_LEASES.length);
        expect(error).toBeNull();
        expect(spinner).toBeNull();
        expect(emptyState).toBeNull();
    });

    /** Verifies a later failure removes previously visible data from the UI. */
    it('clearsPreviousDataOnApexError', async () => {
        const element = createComponent();
        const initial = await emitLeases(element);
        expect(initial.datatable.data).toHaveLength(MOCK_LEASES.length);
        const { datatable, error, spinner, emptyState } = await emitError(element);

        expect(datatable).toBeNull();
        expect(error).not.toBeNull();
        expect(error.textContent.trim()).toBe(ERROR_MESSAGE);
        expect(spinner).toBeNull();
        expect(emptyState).toBeNull();
    });

    /** Verifies an empty response replaces previously displayed records. */
    it('handlesEmptyResponseAfterSuccessfulResponse', async () => {
        const element = createComponent();
        expect((await emitLeases(element)).datatable).not.toBeNull();
        const { emptyState, datatable, spinner, error } = await emitLeases(element, []);

        expect(emptyState).not.toBeNull();
        expect(emptyState.textContent.trim()).toBe(EMPTY_MESSAGE);
        expect(datatable).toBeNull();
        expect(spinner).toBeNull();
        expect(error).toBeNull();
    });

    // DATA TRANSFORMATION

    /** Verifies multiple associations retain their own IDs and related lease details. */
    it('displaysMultipleLeaseRecords', async () => {
        const second = {
            Id: 'a01000000000002AAA',
            Lease__c: 'a02000000000002AAA',
            Lease__r: {
                Id: 'a02000000000002AAA',
                Name: 'L-0002',
                Status__c: 'Expired',
                Start_Date__c: '2025-01-01',
                End_Date__c: '2026-01-01',
                Monthly_Rent__c: 2000,
                Property__c: 'a03000000000002AAA',
                Property__r: {
                    Id: 'a03000000000002AAA',
                    Name: 'Palm Residence'
                }
            },
            Is_Primary_Tenant__c: false,
            Occupant_Type__c: 'Tenant'
        };
        const { datatable } = await emitLeases(createComponent(), [...MOCK_LEASES, second]);

        expect(datatable).not.toBeNull();
        expect(datatable.data).toHaveLength(2);
        expect(datatable.data[0]).toMatchObject({
            Id: MOCK_LEASES[0].Id, Name: 'L-0001', PropertyName: 'Sunset Apartments',
            Status__c: 'Active', Monthly_Rent__c: 1500, Is_Primary_Tenant__c: 'Yes'
        });
        expect(datatable.data[1]).toMatchObject({
            Id: second.Id, Name: 'L-0002',
            leaseUrl: '/mock/Lease__c/a02000000000002AAA/view',
            PropertyName: 'Palm Residence',
            propertyUrl: '/mock/Property__c/a03000000000002AAA/view',
            Status__c: 'Expired', Start_Date__c: '2025-01-01', End_Date__c: '2026-01-01',
            Monthly_Rent__c: 2000, Is_Primary_Tenant__c: 'No', Occupant_Type__c: 'Tenant'
        });
    });

    /** Verifies a legitimate false primary flag is displayed as No. */
    it('mapsPrimaryTenantFalseToNo', async () => {
        const lease = cloneLease();
        lease.Is_Primary_Tenant__c = false;
        const { datatable } = await emitLeases(createComponent(), [lease]);

        expect(datatable.data[0].Is_Primary_Tenant__c).toBe('No');
    });

    /** Verifies an omitted primary flag is displayed as N/A, not No. */
    it('mapsUndefinedPrimaryTenantToNA', async () => {
        const lease = cloneLease();
        delete lease.Is_Primary_Tenant__c;
        const { datatable } = await emitLeases(createComponent(), [lease]);

        expect(datatable.data[0].Is_Primary_Tenant__c).toBe('N/A');
    });

    /** Verifies a null primary flag is displayed as N/A. */
    it('mapsNullPrimaryTenantToNA', async () => {
        const lease = cloneLease();
        lease.Is_Primary_Tenant__c = null;
        const { datatable } = await emitLeases(createComponent(), [lease]);

        expect(datatable.data[0].Is_Primary_Tenant__c).toBe('N/A');
    });

    /** Verifies zero rent is preserved as a number rather than treated as missing. */
    it('preservesZeroMonthlyRent', async () => {
        const lease = cloneLease();
        lease.Lease__r.Monthly_Rent__c = 0;
        const { datatable } = await emitLeases(createComponent(), [lease]);

        expect(datatable.data[0].Monthly_Rent__c).toBe(0);
    });

    // MISSING FIELDS AND RELATIONSHIPS

    /** Verifies a missing lease relationship does not break mapping or rendering. */
    it('handlesMissingLeaseRelationship', async () => {
        const lease = cloneLease();
        delete lease.Lease__r;
        const { datatable, error } = await emitLeases(createComponent(), [lease]);

        expect(datatable).not.toBeNull();
        expect(datatable.data).toHaveLength(1);
        expect(datatable.data[0]).toMatchObject({
            Id: lease.Id, Name: undefined,
            leaseUrl: `/mock/Lease__c/${lease.Lease__c}/view`,
            PropertyName: '', propertyUrl: null, Status__c: undefined,
            Start_Date__c: undefined, End_Date__c: undefined, Monthly_Rent__c: undefined,
            Is_Primary_Tenant__c: 'Yes', Occupant_Type__c: 'Tenant'
        });
        expect(error).toBeNull();
    });

    /** Verifies an explicitly null lease relationship is handled safely. */
    it('handlesNullLeaseRelationship', async () => {
        const lease = cloneLease();
        lease.Lease__r = null;
        const { datatable, error } = await emitLeases(createComponent(), [lease]);

        expect(datatable).not.toBeNull();
        expect(datatable.data).toHaveLength(1);
        expect(datatable.data[0]).toMatchObject({
            Name: undefined, PropertyName: '', propertyUrl: null,
            Monthly_Rent__c: undefined, Is_Primary_Tenant__c: 'Yes', Occupant_Type__c: 'Tenant'
        });
        expect(error).toBeNull();
    });

    /** Verifies a missing property relationship preserves available lease details. */
    it('handlesMissingPropertyRelationship', async () => {
        const lease = cloneLease();
        delete lease.Lease__r.Property__r;
        const { datatable, error } = await emitLeases(createComponent(), [lease]);

        expect(datatable).not.toBeNull();
        expect(datatable.data[0]).toMatchObject({
            Name: 'L-0001', PropertyName: '',
            propertyUrl: `/mock/Property__c/${lease.Lease__r.Property__c}/view`,
            Status__c: 'Active', Monthly_Rent__c: 1500, Is_Primary_Tenant__c: 'Yes'
        });
        expect(error).toBeNull();
    });

    /** Verifies missing lookup IDs do not generate malformed record URLs. */
    it('handlesMissingRecordIds', async () => {
        const lease = cloneLease();
        delete lease.Lease__c;
        delete lease.Lease__r.Property__c;
        const { datatable } = await emitLeases(createComponent(), [lease]);

        expect(generateUrlMock).not.toHaveBeenCalled();
        expect(datatable.data[0]).toMatchObject({
            leaseUrl: null, propertyUrl: null,
            Name: 'L-0001', PropertyName: 'Sunset Apartments'
        });
    });

    /** Verifies accessible fields remain usable when Apex omits other fields. */
    it('displaysAccessibleFieldsWhenOtherFieldsAreMissing', async () => {
        const lease = cloneLease();
        delete lease.Lease__r.Monthly_Rent__c;
        delete lease.Lease__r.Status__c;
        delete lease.Lease__r.Start_Date__c;
        delete lease.Lease__r.End_Date__c;
        delete lease.Is_Primary_Tenant__c;
        delete lease.Occupant_Type__c;
        const { datatable, spinner, error } = await emitLeases(createComponent(), [lease]);

        expect(datatable).not.toBeNull();
        expect(datatable.data).toHaveLength(1);
        expect(datatable.data[0]).toMatchObject({
            Id: lease.Id, Name: 'L-0001',
            leaseUrl: '/mock/Lease__c/a02000000000001AAA/view',
            PropertyName: 'Sunset Apartments',
            propertyUrl: '/mock/Property__c/a03000000000001AAA/view',
            Status__c: undefined, Start_Date__c: undefined, End_Date__c: undefined,
            Monthly_Rent__c: undefined, Is_Primary_Tenant__c: 'N/A', Occupant_Type__c: undefined
        });
        expect(spinner).toBeNull();
        expect(error).toBeNull();
    });

    // DATATABLE CONFIGURATION

    /** Verifies row identity, selection settings, and all eight column definitions. */
    it('configuresDatatableCorrectly', async () => {
        const { datatable } = await emitLeases(createComponent());

        expect(datatable).not.toBeNull();
        expect(datatable.keyField).toBe('Id');
        expect(datatable.hideCheckboxColumn).toBe(true);
        expect(datatable.showRowNumberColumn).toBe(true);
        expect(datatable.columnWidthsMode).toBe('auto');
        expect(Number(datatable.minColumnWidth)).toBe(100);
        expect(Number(datatable.maxColumnWidth)).toBe(300);
        expect(datatable.columns).toHaveLength(8);
        expect(datatable.columns).toMatchObject([
            { label: 'Lease', fieldName: 'leaseUrl', type: 'url',
                typeAttributes: { label: { fieldName: 'Name' }, target: '_self' } },
            { label: 'Property', fieldName: 'propertyUrl', type: 'url',
                typeAttributes: { label: { fieldName: 'PropertyName' }, target: '_self' } },
            { label: 'Status', fieldName: 'Status__c' },
            { label: 'Start Date', fieldName: 'Start_Date__c', type: 'date-local' },
            { label: 'End Date', fieldName: 'End_Date__c', type: 'date-local' },
            { label: 'Rent', fieldName: 'Monthly_Rent__c', type: 'currency' },
            { label: 'Is Primary', fieldName: 'Is_Primary_Tenant__c' },
            { label: 'Occupant Type', fieldName: 'Occupant_Type__c' }
        ]);
        // The primary status is text (Yes/No/N/A), not a boolean column.
        expect([undefined, 'text']).toContain(datatable.columns[6].type);
    });

    // RECORD NAVIGATION AND ASYNCHRONOUS URL GENERATION

    /** Verifies changing tenant clears the old table and restores loading. */
    it('resetsLoadingStateWhenRecordIdChanges', async () => {
        const element = createComponent();
        const initial = await emitLeases(element);
        expect(initial.datatable).not.toBeNull();
        expect(initial.spinner).toBeNull();

        element.recordId = NEW_RECORD_ID;
        await flushPromises();
        const { spinner, datatable, emptyState, error } = getUI(element);
        expect(spinner).not.toBeNull();
        expect(datatable).toBeNull();
        expect(emptyState).toBeNull();
        expect(error).toBeNull();
    });

    /** Verifies the new tenant's data and generated links replace the old rows. */
    it('displaysNewLeasesAfterRecordIdChanges', async () => {
        const element = createComponent();
        const initial = await emitLeases(element);
        expect(initial.datatable.data[0].Id).toBe(MOCK_LEASES[0].Id);
        element.recordId = NEW_RECORD_ID;
        await flushPromises();
        expect(getUI(element).spinner).not.toBeNull();
        expect(getUI(element).datatable).toBeNull();

        const lease = cloneLease();
        lease.Id = 'a01000000000002AAA';
        lease.Lease__c = 'a02000000000002AAA';
        lease.Lease__r.Id = lease.Lease__c;
        lease.Lease__r.Name = 'L-0002';
        lease.Lease__r.Monthly_Rent__c = 2000;
        const { datatable, spinner } = await emitLeases(element, [lease]);
        expect(spinner).toBeNull();
        expect(datatable.data).toHaveLength(1);
        expect(datatable.data[0]).toMatchObject({
            Id: lease.Id, Name: 'L-0002',
            leaseUrl: `/mock/Lease__c/${lease.Lease__c}/view`,
            Monthly_Rent__c: 2000
        });
    });

    /** Verifies assigning the same record ID does not reset the current rows. */
    it('preservesStateWhenSameRecordIdIsAssigned', async () => {
        const element = createComponent();
        const initial = await emitLeases(element);
        const originalRows = initial.datatable.data;
        element.recordId = RECORD_ID;
        await flushPromises();
        const { datatable, spinner } = getUI(element);
        expect(spinner).toBeNull();
        expect(datatable.data).toEqual(originalRows);
        expect(generateUrlMock).toHaveBeenCalledTimes(2);
    });

    /** Verifies changing tenant clears a previous error while the new data loads. */
    it('clearsPreviousErrorWhenRecordIdChanges', async () => {
        const element = createComponent();
        expect((await emitError(element)).error).not.toBeNull();
        element.recordId = NEW_RECORD_ID;
        await flushPromises();
        const { error, spinner, datatable } = getUI(element);
        expect(error).toBeNull();
        expect(spinner).not.toBeNull();
        expect(datatable).toBeNull();
    });

    /** Verifies loading stays active until pending navigation URLs resolve. */
    it('waitsForNavigationUrlsBeforeDisplayingRows', async () => {
        let resolveUrl;
        generateUrlMock.mockImplementationOnce(() => new Promise(resolve => {
            resolveUrl = resolve;
        }));
        const element = createComponent();
        getLeasesByTenantId.emit(MOCK_LEASES);
        await flushPromises();
        expect(getUI(element).spinner).not.toBeNull();
        expect(getUI(element).datatable).toBeNull();
        resolveUrl('/mock/deferred-lease');
        await flushPromises();
        expect(getUI(element).spinner).toBeNull();
        expect(getUI(element).datatable.data[0].leaseUrl).toBe('/mock/deferred-lease');
    });

    /** Verifies a rejected GenerateUrl promise displays the existing error state. */
    it('handlesNavigationUrlGenerationFailure', async () => {
        generateUrlMock.mockRejectedValueOnce(new Error('Navigation unavailable'));
        const { error, spinner, datatable, emptyState } = await emitLeases(createComponent());
        expect(error).not.toBeNull();
        expect(error.textContent.trim()).toBe(ERROR_MESSAGE);
        expect(spinner).toBeNull();
        expect(datatable).toBeNull();
        expect(emptyState).toBeNull();
    });

    /** Verifies delayed URL generation for an old tenant cannot overwrite new rows. */
    it('ignoresOutdatedNavigationResults', async () => {
        let resolveOldUrl;
        generateUrlMock.mockImplementationOnce(() => new Promise(resolve => {
            resolveOldUrl = resolve;
        }));
        const element = createComponent();
        getLeasesByTenantId.emit(MOCK_LEASES);
        await flushPromises();
        expect(getUI(element).spinner).not.toBeNull();

        element.recordId = NEW_RECORD_ID;
        await flushPromises();
        const lease = cloneLease();
        lease.Id = 'a01000000000002AAA';
        lease.Lease__r.Name = 'L-0002';
        await emitLeases(element, [lease]);
        expect(getUI(element).datatable.data[0].Id).toBe(lease.Id);

        resolveOldUrl('/mock/old-lease');
        await flushPromises();
        const { datatable, spinner, error } = getUI(element);
        expect(datatable.data).toHaveLength(1);
        expect(datatable.data[0].Id).toBe(lease.Id);
        expect(datatable.data[0].leaseUrl).not.toBe('/mock/old-lease');
        expect(spinner).toBeNull();
        expect(error).toBeNull();
    });

    /** Verifies an older rejected URL operation cannot replace a newer success with an error. */
    it('ignoresOutdatedNavigationFailures', async () => {
        let rejectOldUrl;
        generateUrlMock.mockImplementationOnce(() => new Promise((resolve, reject) => {
            rejectOldUrl = reject;
        }));
        const element = createComponent();
        getLeasesByTenantId.emit(MOCK_LEASES);
        await flushPromises();
        const lease = cloneLease();
        lease.Id = 'a01000000000002AAA';
        await emitLeases(element, [lease]);
        rejectOldUrl(new Error('Old navigation failed'));
        await flushPromises();
        const { datatable, error, spinner } = getUI(element);
        expect(datatable.data[0].Id).toBe(lease.Id);
        expect(error).toBeNull();
        expect(spinner).toBeNull();
    });
});