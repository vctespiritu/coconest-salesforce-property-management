/**
 * Description: TestUtils for Property Management app
 * @author Victor Espiritu 
 */
@IsTest
public class TestUtils {

    public static List<Account> createAccounts(Integer accountsToCreate, String recordType){

        List<Account> accts = new List<Account>();
        Id accountPropertyOwnerRecordTypeId = Schema.SObjectType.Account.getRecordTypeInfosByName()
                                                            .get(recordType).getRecordTypeId();

        for (Integer i = 0; i < accountsToCreate; i++) {
            accts.add(new Account(RecordTypeId = accountPropertyOwnerRecordTypeId,
                                    Name = 'Test Account ' + i));
        }

        return accts;

    }

    public static List<Property__c> createProperties(Integer propertiesToCreate, Account propertyOwner){

        List<Property__c> properties = new List<Property__c>();

        for (Integer i = 0; i < propertiesToCreate; i++) {
            properties.add(new Property__c(Property_Owner__c = propertyOwner.Id,
                                                Property_Status__c = 'Active',
                                                Street_Address__c = '123 Test St',
                                                City__c = 'Test',
                                                State__c = 'AL'));
        }

        return properties;

    }

    public static List<Lease__c> createLeases(Integer leasesToCreate, Property__c property){
        List<Lease__c> leases = new List<Lease__c>();

        for (Integer i = 0; i < leasesToCreate; i++) {
            leases.add(new Lease__c(Property__c = property.Id));
        }

        return leases;
    }

    public static List<Tenant__c> createTenants(Integer tenantsToCreate){
        List<Tenant__c> tenants = new List<Tenant__c>();

        for (Integer i = 0; i < tenantsToCreate; i++) {
            tenants.add(new Tenant__c(Last_Name__c = 'Test Tenant ' + i));
        }

        return tenants;
    }

    /**
     * Description: Creates and inserts the foundational
     * records required for tenant lease association testing.
     *
     * @param numberOfLeases Number of leases to create.
     * @param numberOfTenants Number of tenants to create.
     */
    public static void setupTenantLeaseTestData(Integer numberOfLeases, Integer numberOfTenants) {

        List<Account> accounts = CreateAccounts(1, 'Property Owner');
        insert accounts;

        List<Property__c> properties = CreateProperties(1, accounts[0]);
        insert properties;

        List<Lease__c> leases = CreateLeases(numberOfLeases, properties[0]);
        insert leases;

        List<Tenant__c> tenants = CreateTenants(numberOfTenants);
        insert tenants;
    }

    /**
     * Creates and inserts an active test user with the specified profile and
     * optionally assigns a permission set.
     * @param profileName Name of the profile to assign to the user.
     * @param permissionSetName API name of the permission set to assign.
     *        Pass null or blank to skip the assignment.
     * @return The inserted user, ready to use with System.runAs().
     */
    public static User createUser(String profileName, String permissionSetName) {
        Profile userProfile = [
            SELECT Id
            FROM Profile
            WHERE Name = :profileName
            LIMIT 1
        ];

        String uniqueId = EncodingUtil.convertToHex(Crypto.generateAesKey(128));
        String email = 'coconest.' + uniqueId + '@example.com';

        User testUser = new User(
            FirstName = 'CocoNest',
            LastName = 'Test User',
            Alias = 'cocotest',
            Email = email,
            Username = email,
            ProfileId = userProfile.Id,
            TimeZoneSidKey = 'America/New_York',
            LocaleSidKey = 'en_US',
            EmailEncodingKey = 'UTF-8',
            LanguageLocaleKey = 'en_US',
            IsActive = true
        );
        insert testUser;

        if (String.isNotBlank(permissionSetName)) {
            PermissionSet permissionSet = [
                SELECT Id
                FROM PermissionSet
                WHERE Name = :permissionSetName
                LIMIT 1
            ];

            insert new PermissionSetAssignment(
                AssigneeId = testUser.Id,
                PermissionSetId = permissionSet.Id
            );
        }

        return testUser;
    }

}