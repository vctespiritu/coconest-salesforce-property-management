import { createElement } from '@lwc/engine-dom';
import getLeasesByTenantId from '@salesforce/apex/TenantLeaseListController.getLeasesByTenantId';
import TenantLeaseList from 'c/tenantLeaseList';
import MOCK_LEASES from './data/getLeasesByTenantId.json';

const RECORD_ID = 'a00000000000001AAA';

jest.mock(
    '@salesforce/apex/TenantLeaseListController.getLeasesByTenantId',
    () => {
        const { createApexTestWireAdapter } = require(
            '@salesforce/sfdx-lwc-jest'
        );

        return {
            default: createApexTestWireAdapter(jest.fn())
        };
    },
    { virtual: true }
);

describe('c-tenant-lease-list', () => {

    afterEach(() => {
        // The jsdom instance is shared across test cases in a single file so reset the DOM
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }

        jest.clearAllMocks();
    });

    it('displaysCardTitle', () => {

        const element = createElement('c-tenant-lease-list', {
            is: TenantLeaseList
        });

        document.body.appendChild(element);

        const title = element.shadowRoot.querySelector(
            '[slot="title"] span'
        );

        expect(title).not.toBeNull();
        expect(title.textContent).toBe('Lease Summary');
    });

    it('displaysCardIcon', () => {

        const element = createElement('c-tenant-lease-list', {
            is: TenantLeaseList
        });

        document.body.appendChild(element);

        const icon = element.shadowRoot.querySelector(
            '[slot="title"] lightning-icon'
        );

        expect(icon).not.toBeNull();
        expect(icon.iconName).toBe('action:new_note');
        expect(icon.size).toBe('small');
    });

    it('displaysSpinnerOnInitialization', () => {

        const element = createElement('c-tenant-lease-list', {
            is: TenantLeaseList
        });

        element.recordId = RECORD_ID;

        document.body.appendChild(element);

        const spinner = element.shadowRoot.querySelector(
            'lightning-spinner'
        );

        expect(spinner).not.toBeNull();
        expect(spinner.alternativeText).toBe('Loading leases');
        expect(spinner.size).toBe('medium');
    });

    it('doesNotDisplayEmptyStateWhileLoading', () => {

        const element = createElement('c-tenant-lease-list', {
            is: TenantLeaseList
        });

        element.recordId = RECORD_ID;

        document.body.appendChild(element);

        const emptyStateMessage = element.shadowRoot.querySelector(
            '[data-testid="empty-state"]'
        );

        const spinner = element.shadowRoot.querySelector(
            'lightning-spinner'
        );

        expect(spinner).not.toBeNull();
        expect(emptyStateMessage).toBeNull();
    });

    it('doesNotDisplayDatatableWhileLoading', () => {
        const element = createElement('c-tenant-lease-list', {
            is: TenantLeaseList
        });

        element.recordId = RECORD_ID;

        document.body.appendChild(element);

        const datatable = element.shadowRoot.querySelector(
            'lightning-datatable'
        );

        const spinner = element.shadowRoot.querySelector(
            'lightning-spinner'
        );

        expect(spinner).not.toBeNull();
        expect(datatable).toBeNull();
    });

    it('passesRecordIdToApex', async () => {
        const element = createElement('c-tenant-lease-list', {
            is: TenantLeaseList
        });

        element.recordId = RECORD_ID;

        document.body.appendChild(element);

        await Promise.resolve();

        expect(getLeasesByTenantId.getLastConfig()).toEqual({
            tenantId: RECORD_ID
        });
    });

    it('retrievesDataWhenRecordIdChanges', async () => {

        const element = createElement('c-tenant-lease-list', {
            is: TenantLeaseList
        });

        element.recordId = RECORD_ID;

        document.body.appendChild(element);

        await Promise.resolve();

        expect(getLeasesByTenantId.getLastConfig().tenantId)
            .toBe(RECORD_ID);

        const NEW_RECORD_ID = 'a00000000000002AAA';

        element.recordId = NEW_RECORD_ID;

        await Promise.resolve();

        expect(getLeasesByTenantId.getLastConfig().tenantId)
            .toBe(NEW_RECORD_ID);

    });


    it('handlesSuccessfulApexResponse', async () => {
        const element = createElement('c-tenant-lease-list', {
            is: TenantLeaseList
        });

        element.recordId = RECORD_ID;

        document.body.appendChild(element);

        getLeasesByTenantId.emit(MOCK_LEASES);

        await Promise.resolve();

        const datatable = element.shadowRoot.querySelector('lightning-datatable');
        const spinner = element.shadowRoot.querySelector('lightning-spinner');

        expect(datatable).not.toBeNull();
        expect(datatable.data).toHaveLength(MOCK_LEASES.length);
        expect(spinner).toBeNull();

        const row = datatable.data[0];

        expect(row).toMatchObject({
            Name: 'L-0001',
            leaseUrl: '/lightning/r/Lease__c/a02000000000001AAA/view',
            PropertyName: 'Sunset Apartments',
            propertyUrl: '/lightning/r/Property__c/a03000000000001AAA/view',
            Status__c: 'Active',
            Start_Date__c: '2026-01-01',
            End_Date__c: '2027-01-01',
            Monthly_Rent__c: 1500,
            Is_Primary_Tenant__c: 'Yes',
            Occupant_Type__c: 'Tenant'
        });
    });

    it('handlesMultipleWireEmissions', async () => {
        const element = createElement('c-tenant-lease-list', {
            is: TenantLeaseList
        });

        element.recordId = RECORD_ID;

        document.body.appendChild(element);

        getLeasesByTenantId.emit(MOCK_LEASES);

        await Promise.resolve();

        const datatable = element.shadowRoot.querySelector(
            'lightning-datatable'
        );

        expect(datatable.data).toHaveLength(1);

        expect(datatable.data[0]).toMatchObject({
            Id: MOCK_LEASES[0].Id,
            Status__c: 'Active',
            Monthly_Rent__c: 1500
        });

        const updatedMockLeases = [
            {
                ...MOCK_LEASES[0],
                Id: 'a01200000000001AAA',
                Lease__r: {
                    ...MOCK_LEASES[0].Lease__r,
                    Status__c: 'Expired',
                    Monthly_Rent__c: 2000
                }
            }
        ];

        getLeasesByTenantId.emit(updatedMockLeases);

        await Promise.resolve();

        const updatedDatatable = element.shadowRoot.querySelector(
            'lightning-datatable'
        );

        expect(updatedDatatable.data).toHaveLength(1);

        expect(updatedDatatable.data[0]).toMatchObject({
            Id: 'a01200000000001AAA',
            Status__c: 'Expired',
            Monthly_Rent__c: 2000
        });
    });

});