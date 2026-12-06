import { LightningElement, wire, api } from 'lwc';
import { NavigationMixin } from 'lightning/navigation';
import FORM_FACTOR from '@salesforce/client/formFactor';
import getLeasesByTenantId from '@salesforce/apex/TenantLeaseListController.getLeasesByTenantId';

const COLUMNS = [
    { label: 'Lease', fieldName: 'leaseUrl', type: 'url', typeAttributes: { label: { fieldName: 'Name' }, target: '_self' } },
    { label: 'Property', fieldName: 'propertyUrl', type: 'url', typeAttributes: { label: { fieldName: 'PropertyName' }, target: '_self' } },
    { label: 'Status', fieldName: 'Status__c' },
    { label: 'Start Date', fieldName: 'Start_Date__c', type: 'date-local' },
    { label: 'End Date', fieldName: 'End_Date__c', type: 'date-local' },
    { label: 'Rent', fieldName: 'Monthly_Rent__c', type: 'currency' },
    { label: 'Is Primary', fieldName: 'Is_Primary_Tenant__c' },
    { label: 'Occupant Type', fieldName: 'Occupant_Type__c' }
];

export default class TenantLeaseList extends NavigationMixin(LightningElement) {
    _recordId;
    _requestVersion = 0;
    leases = [];
    columns = COLUMNS;
    error;
    isLoading = true;

    /** Returns the current Tenant record ID. */
    @api
    get recordId() {
        return this._recordId;
    }

    /** Clears stale data and invalidates pending mapping when the tenant changes. */
    set recordId(value) {
        if (this._recordId === value) {
            return;
        }
        this._recordId = value;
        this._requestVersion++;
        this.isLoading = true;
        this.leases = [];
        this.error = undefined;
    }

    get isDesktop() {
        return FORM_FACTOR === 'Large';
    }

    /** Generates a record page URL; missing lookup IDs produce no link. */
    async generateRecordUrl(recordId, objectApiName) {
        if (!recordId) {
            return null;
        }
        return this[NavigationMixin.GenerateUrl]({
            type: 'standard__recordPage',
            attributes: { recordId, objectApiName, actionName: 'view' }
        });
    }

    /** Maps associations to rows and resolves both links concurrently. */
    async mapLeaseRecords(records) {
        return Promise.all(records.map(async record => {
            const [leaseUrl, propertyUrl] = await Promise.all([
                this.generateRecordUrl(record.Lease__c, 'Lease__c'),
                this.generateRecordUrl(record.Lease__r?.Property__c, 'Property__c')
            ]);
            return {
                Id: record.Id,
                Name: record.Lease__r?.Name,
                leaseUrl,
                PropertyName: record.Lease__r?.Property__r?.Name ?? '',
                propertyUrl,
                Status__c: record.Lease__r?.Status__c,
                Start_Date__c: record.Lease__r?.Start_Date__c,
                End_Date__c: record.Lease__r?.End_Date__c,
                Monthly_Rent__c: record.Lease__r?.Monthly_Rent__c,
                Is_Primary_Tenant__c: record.Is_Primary_Tenant__c == null
                    ? 'N/A' : record.Is_Primary_Tenant__c ? 'Yes' : 'No',
                Occupant_Type__c: record.Occupant_Type__c
            };
        }));
    }

    /** Processes wire emissions without allowing older URL operations to overwrite newer state. */
    @wire(getLeasesByTenantId, { tenantId: '$recordId' })
    async wiredLeases({ data, error }) {
        if (data === undefined && error === undefined) {
            return;
        }
        const requestVersion = ++this._requestVersion;
        try {
            if (data) {
                const mappedLeases = await this.mapLeaseRecords(data);
                if (requestVersion !== this._requestVersion) {
                    return;
                }
                this.leases = mappedLeases;
                this.error = undefined;
            } else if (error) {
                this.leases = [];
                this.error = error;
            }
        } catch (err) {
            if (requestVersion !== this._requestVersion) {
                return;
            }
            this.leases = [];
            this.error = err;
        } finally {
            if (requestVersion === this._requestVersion) {
                this.isLoading = false;
            }
        }
    }

    get hasLeases() {
        return this.leases.length > 0;
    }

    get errorMessage() {
        return this.error ? 'Unable to load lease information.' : null;
    }
}