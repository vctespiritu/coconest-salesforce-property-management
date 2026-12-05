
/**
 * Description: Tests TenantLeaseListController functionality,
 * data accuracy, security enforcement, and query efficiency.
 */
@IsTest
private class TenantLeaseListControllerTest {

    @TestSetup
    static void makeData() {

        TestUtils.setupTenantLeaseTestData(1, 1);
    }

    // =========================================================
    // FUNCTIONAL TESTS
    // =========================================================

    @IsTest
    static void testGetLeasesByTenantIdSucceeds() {

        Lease__c lease = [
            SELECT Id FROM Lease__c LIMIT 1
        ];

        Tenant__c tenant = [
            SELECT Id FROM Tenant__c LIMIT 1
        ];

        Tenant_Lease_Association__c tla =
            insertAssociation(lease.Id, tenant.Id, true);

        Test.startTest();

        List<Tenant_Lease_Association__c> results =
            TenantLeaseListController.getLeasesByTenantId(tenant.Id);

        Test.stopTest();

        Assert.isNotNull(
            results,
            'The returned list should not be null.'
        );

        Assert.areEqual(
            1,
            results.size(),
            'Exactly one Tenant Lease Association should be returned.'
        );

        Assert.areEqual(
            tla.Id,
            results[0].Id,
            'The returned association ID should match the inserted association ID.'
        );
    }

    @IsTest
    static void testGetLeasesWithNullTenantId() {

        Test.startTest();

        List<Tenant_Lease_Association__c> results =
            TenantLeaseListController.getLeasesByTenantId(null);

        Test.stopTest();

        Assert.isNotNull(
            results,
            'The returned list should not be null.'
        );

        Assert.areEqual(
            0,
            results.size(),
            'A null tenant ID should return an empty list.'
        );
    }

    @IsTest
    static void testGetLeasesWithNoAssociations() {

        Tenant__c tenant = [
            SELECT Id FROM Tenant__c LIMIT 1
        ];

        Test.startTest();

        List<Tenant_Lease_Association__c> results =
            TenantLeaseListController.getLeasesByTenantId(tenant.Id);

        Test.stopTest();

        Assert.isNotNull(
            results,
            'The returned list should not be null.'
        );

        Assert.areEqual(
            0,
            results.size(),
            'A tenant without lease associations should return an empty list.'
        );
    }

    @IsTest
    static void testGetMultipleLeasesByTenantIdSucceeds() {

        Property__c property = [
            SELECT Id FROM Property__c LIMIT 1
        ];

        Tenant__c tenant = [
            SELECT Id FROM Tenant__c LIMIT 1
        ];

        List<Lease__c> leases =
            TestUtils.createLeases(5, property);

        insert leases;

        List<Tenant_Lease_Association__c> associations =
            new List<Tenant_Lease_Association__c>();

        for (Lease__c lease : leases) {

            associations.add(
                new Tenant_Lease_Association__c(
                    Lease__c = lease.Id,
                    Tenant__c = tenant.Id,
                    Occupant_Type__c = 'Tenant',
                    Is_Primary_Tenant__c = true
                )
            );
        }

        insert associations;

        Test.startTest();

        List<Tenant_Lease_Association__c> results =
            TenantLeaseListController.getLeasesByTenantId(tenant.Id);

        Test.stopTest();

        Assert.areEqual(
            5,
            results.size(),
            'All five tenant lease associations should be returned.'
        );

        Set<Id> expectedIds =
            new Map<Id, Tenant_Lease_Association__c>(
                associations
            ).keySet();

        Set<Id> actualIds =
            new Map<Id, Tenant_Lease_Association__c>(
                results
            ).keySet();

        Assert.areEqual(
            expectedIds,
            actualIds,
            'The returned association IDs should match the inserted IDs.'
        );
    }

    @IsTest
    static void testGetLeasesWithUnrelatedTenant() {

        Lease__c lease = [
            SELECT Id FROM Lease__c LIMIT 1
        ];

        Tenant__c tenant = [
            SELECT Id FROM Tenant__c LIMIT 1
        ];

        List<Tenant__c> otherTenants =
            TestUtils.createTenants(1);

        otherTenants[0].Last_Name__c = 'Unrelated Tenant';

        insert otherTenants;

        Tenant_Lease_Association__c expectedAssociation =
            insertAssociation(lease.Id, tenant.Id, true);

        Tenant_Lease_Association__c unrelatedAssociation =
            insertAssociation(
                lease.Id,
                otherTenants[0].Id,
                true
            );

        Test.startTest();

        List<Tenant_Lease_Association__c> results =
            TenantLeaseListController.getLeasesByTenantId(tenant.Id);

        Test.stopTest();

        Assert.areEqual(
            1,
            results.size(),
            'Only associations belonging to the requested tenant should be returned.'
        );

        Assert.areEqual(
            expectedAssociation.Id,
            results[0].Id,
            'The returned association should belong to the requested tenant.'
        );

        Assert.areNotEqual(
            unrelatedAssociation.Id,
            results[0].Id,
            'Associations belonging to unrelated tenants should not be returned.'
        );
    }

    @IsTest
    static void testGetLeasesWithNonPrimaryTenant() {

        Lease__c lease = [
            SELECT Id FROM Lease__c LIMIT 1
        ];

        Tenant__c primaryTenant = [
            SELECT Id FROM Tenant__c LIMIT 1
        ];

        List<Tenant__c> secondaryTenants =
            TestUtils.createTenants(1);

        secondaryTenants[0].Last_Name__c = 'Secondary Tenant';

        insert secondaryTenants;

        // Establish a primary tenant before inserting
        // the non-primary tenant association.
        insertAssociation(
            lease.Id,
            primaryTenant.Id,
            true
        );

        Tenant_Lease_Association__c secondaryAssociation =
            insertAssociation(
                lease.Id,
                secondaryTenants[0].Id,
                false
            );

        Test.startTest();

        List<Tenant_Lease_Association__c> results =
            TenantLeaseListController.getLeasesByTenantId(
                secondaryTenants[0].Id
            );

        Test.stopTest();

        Assert.areEqual(
            1,
            results.size(),
            'Exactly one association should be returned.'
        );

        Assert.areEqual(
            secondaryAssociation.Id,
            results[0].Id,
            'The non-primary association should be returned.'
        );

        Assert.areEqual(
            false,
            results[0].Is_Primary_Tenant__c,
            'The primary tenant flag should be false.'
        );
    }

    @IsTest
    static void testGetLeasesWithDeletedTenantId() {

        Tenant__c tenant = [
            SELECT Id FROM Tenant__c LIMIT 1
        ];

        Id deletedTenantId = tenant.Id;

        delete tenant;

        Test.startTest();

        List<Tenant_Lease_Association__c> results =
            TenantLeaseListController.getLeasesByTenantId(
                deletedTenantId
            );

        Test.stopTest();

        Assert.isNotNull(
            results,
            'The returned list should not be null.'
        );

        Assert.areEqual(
            0,
            results.size(),
            'A deleted tenant ID should return an empty list.'
        );
    }

    // =========================================================
    // DATA ACCURACY TESTS
    // =========================================================

    @IsTest
    static void testReturnedLeaseDetailsAreAccurate() {

        Lease__c lease = prepareLeaseDetails();

        Tenant__c tenant = [
            SELECT Id FROM Tenant__c LIMIT 1
        ];

        Tenant_Lease_Association__c tla =
            insertAssociation(lease.Id, tenant.Id, true);

        Test.startTest();

        List<Tenant_Lease_Association__c> results =
            TenantLeaseListController.getLeasesByTenantId(tenant.Id);

        Test.stopTest();

        Assert.areEqual(
            1,
            results.size(),
            'Exactly one Tenant Lease Association should be returned.'
        );

        assertLeaseDetails(lease, tla, results[0]);
    }

    // =========================================================
    // SECURITY TESTS
    // =========================================================

    @IsTest
    static void testGetLeasesWithFullAccess() {

        Lease__c lease = prepareLeaseDetails();

        Tenant__c tenant = [
            SELECT Id FROM Tenant__c LIMIT 1
        ];

        User authorizedUser;

        System.runAs(new User(Id = UserInfo.getUserId())) {

            authorizedUser = TestUtils.createUser(
                'Minimum Access - Salesforce',
                'CocoNest_Admin_User_Access'
            );
        }

        Tenant_Lease_Association__c tla =
            insertAssociation(lease.Id, tenant.Id, true);

        List<Tenant_Lease_Association__c> results;

        Test.startTest();

        System.runAs(authorizedUser) {

            Assert.isTrue(
                Tenant_Lease_Association__c.SObjectType
                    .getDescribe().isAccessible(),
                'The authorized user should have object read access.'
            );

            Assert.isTrue(
                Tenant_Lease_Association__c.Tenant__c
                    .getDescribe().isAccessible(),
                'The authorized user should have access to the tenant lookup.'
            );

            Assert.isTrue(
                Lease__c.Monthly_Rent__c
                    .getDescribe().isAccessible(),
                'The authorized user should have access to monthly rent.'
            );

            Assert.isTrue(
                Tenant_Lease_Association__c.Is_Primary_Tenant__c
                    .getDescribe().isAccessible(),
                'The authorized user should have access to the primary tenant field.'
            );

            results =
                TenantLeaseListController.getLeasesByTenantId(
                    tenant.Id
                );
        }

        Test.stopTest();

        Assert.isNotNull(
            results,
            'The returned list should not be null.'
        );

        Assert.areEqual(
            1,
            results.size(),
            'The authorized user should receive exactly one association.'
        );

        assertLeaseDetails(lease, tla, results[0]);
    }

    @IsTest
    static void testGetLeasesWithSystemAdminAccess() {

        Lease__c lease = prepareLeaseDetails();

        Tenant__c tenant = [
            SELECT Id FROM Tenant__c LIMIT 1
        ];

        User sysAdminUser;

        System.runAs(new User(Id = UserInfo.getUserId())) {

            sysAdminUser = TestUtils.createUser(
                'System Administrator',
                'CocoNest_Admin_User_Access'
            );
        }

        Tenant_Lease_Association__c tla =
            insertAssociation(lease.Id, tenant.Id, true);

        List<Tenant_Lease_Association__c> results;

        Test.startTest();

        System.runAs(sysAdminUser) {

            results =
                TenantLeaseListController.getLeasesByTenantId(
                    tenant.Id
                );
        }

        Test.stopTest();

        Assert.areEqual(
            1,
            results.size(),
            'The authorized administrator should receive exactly one association.'
        );

        assertLeaseDetails(lease, tla, results[0]);
    }

    @IsTest
    static void testGetLeasesWithoutObjectReadAccess() {

        Lease__c lease = [
            SELECT Id FROM Lease__c LIMIT 1
        ];

        Tenant__c tenant = [
            SELECT Id FROM Tenant__c LIMIT 1
        ];

        User unauthorizedUser;

        System.runAs(new User(Id = UserInfo.getUserId())) {

            unauthorizedUser = TestUtils.createUser(
                'Minimum Access - Salesforce',
                null
            );
        }

        // Ensure actual lease data exists.
        insertAssociation(lease.Id, tenant.Id, true);

        Test.startTest();

        System.runAs(unauthorizedUser) {

            Assert.isFalse(
                Tenant_Lease_Association__c.SObjectType
                    .getDescribe().isAccessible(),
                'The unauthorized user should not have object read access.'
            );

            try {

                TenantLeaseListController.getLeasesByTenantId(
                    tenant.Id
                );

                Assert.fail(
                    'Expected an AuraHandledException due to insufficient permissions.'
                );

            } catch (AuraHandledException e) {

                Assert.isNotNull(
                    e,
                    'The controller should translate the access exception into an AuraHandledException.'
                );
            }
        }

        Test.stopTest();
    }

    // =========================================================
    // VOLUME AND GOVERNOR LIMIT TESTS
    // =========================================================

    @IsTest
    static void testGetLeasesWith200Associations() {

        Property__c property = [
            SELECT Id FROM Property__c LIMIT 1
        ];

        Tenant__c tenant = [
            SELECT Id FROM Tenant__c LIMIT 1
        ];

        List<Lease__c> leases =
            TestUtils.createLeases(200, property);

        insert leases;

        List<Tenant_Lease_Association__c> associations =
            new List<Tenant_Lease_Association__c>();

        for (Lease__c lease : leases) {

            associations.add(
                new Tenant_Lease_Association__c(
                    Lease__c = lease.Id,
                    Tenant__c = tenant.Id,
                    Occupant_Type__c = 'Tenant',
                    Is_Primary_Tenant__c = true
                )
            );
        }

        insert associations;

        Test.startTest();

        List<Tenant_Lease_Association__c> results =
            TenantLeaseListController.getLeasesByTenantId(
                tenant.Id
            );

        Test.stopTest();

        Assert.areEqual(
            200,
            results.size(),
            'All 200 tenant lease associations should be returned.'
        );

        Set<Id> expectedIds =
            new Map<Id, Tenant_Lease_Association__c>(
                associations
            ).keySet();

        Set<Id> actualIds =
            new Map<Id, Tenant_Lease_Association__c>(
                results
            ).keySet();

        Assert.areEqual(
            expectedIds,
            actualIds,
            'All inserted association IDs should be returned.'
        );
    }

    @IsTest
    static void testGetLeasesUsesSingleSOQLQuery() {

        Lease__c lease = [
            SELECT Id FROM Lease__c LIMIT 1
        ];

        Tenant__c tenant = [
            SELECT Id FROM Tenant__c LIMIT 1
        ];

        insertAssociation(lease.Id, tenant.Id, true);

        Test.startTest();

        Integer queriesBefore = Limits.getQueries();

        List<Tenant_Lease_Association__c> results =
            TenantLeaseListController.getLeasesByTenantId(
                tenant.Id
            );

        Integer queriesUsed =
            Limits.getQueries() - queriesBefore;

        Test.stopTest();

        Assert.areEqual(
            1,
            results.size(),
            'Exactly one association should be returned.'
        );

        Assert.areEqual(
            1,
            queriesUsed,
            'Retrieving tenant lease associations should require one SOQL query.'
        );
    }

    // =========================================================
    // PRIVATE TEST HELPER METHODS
    // =========================================================

    /**
     * Creates and inserts a tenant lease association.
     *
     * @param leaseId Associated lease ID.
     * @param tenantId Associated tenant ID.
     * @param isPrimary Whether the tenant is primary.
     * @return The inserted tenant lease association.
     */
    private static Tenant_Lease_Association__c insertAssociation(
        Id leaseId,
        Id tenantId,
        Boolean isPrimary
    ) {

        Tenant_Lease_Association__c tla =
            new Tenant_Lease_Association__c(
                Lease__c = leaseId,
                Tenant__c = tenantId,
                Occupant_Type__c = 'Tenant',
                Is_Primary_Tenant__c = isPrimary
            );

        insert tla;

        return tla;
    }

    /**
     * Populates meaningful lease field values for data accuracy
     * and security testing.
     *
     * @return The updated lease with all required fields.
     */
    private static Lease__c prepareLeaseDetails() {

        Lease__c lease = [
            SELECT Id
            FROM Lease__c
            LIMIT 1
        ];

        lease.Start_Date__c = Date.today();
        lease.End_Date__c = Date.today().addYears(1);
        lease.Monthly_Rent__c = 1500;

        update lease;

        return [
            SELECT
                Id,
                Name,
                Property__c,
                Property__r.Name,
                Status__c,
                Start_Date__c,
                End_Date__c,
                Monthly_Rent__c
            FROM Lease__c
            WHERE Id = :lease.Id
        ];
    }

    /**
     * Validates all lease association fields required by the LWC.
     *
     * @param lease Expected lease record.
     * @param tla Expected tenant lease association.
     * @param actual Association returned by the controller.
     */
    private static void assertLeaseDetails(
        Lease__c lease,
        Tenant_Lease_Association__c tla,
        Tenant_Lease_Association__c actual
    ) {

        Assert.areEqual(
            tla.Id,
            actual.Id,
            'The returned association ID should match.'
        );

        Assert.areEqual(
            lease.Id,
            actual.Lease__c,
            'The returned lease ID should match.'
        );

        Assert.isNotNull(
            actual.Lease__r,
            'The related lease should be returned.'
        );

        Assert.areEqual(
            lease.Name,
            actual.Lease__r.Name,
            'The returned lease name should match.'
        );

        Assert.areEqual(
            lease.Property__c,
            actual.Lease__r.Property__c,
            'The returned property ID should match.'
        );

        Assert.isNotNull(
            actual.Lease__r.Property__r,
            'The related property should be returned.'
        );

        Assert.areEqual(
            lease.Property__r.Name,
            actual.Lease__r.Property__r.Name,
            'The returned property name should match.'
        );

        Assert.areEqual(
            lease.Status__c,
            actual.Lease__r.Status__c,
            'The returned lease status should match.'
        );

        Assert.areEqual(
            lease.Start_Date__c,
            actual.Lease__r.Start_Date__c,
            'The returned lease start date should match.'
        );

        Assert.areEqual(
            lease.End_Date__c,
            actual.Lease__r.End_Date__c,
            'The returned lease end date should match.'
        );

        Assert.areEqual(
            lease.Monthly_Rent__c,
            actual.Lease__r.Monthly_Rent__c,
            'The returned monthly rent should match.'
        );

        Assert.areEqual(
            tla.Occupant_Type__c,
            actual.Occupant_Type__c,
            'The returned occupant type should match.'
        );

        Assert.areEqual(
            tla.Is_Primary_Tenant__c,
            actual.Is_Primary_Tenant__c,
            'The returned primary tenant flag should match.'
        );
    }

    /**
     * Verifies that users with partial field-level access
     * can retrieve lease associations without receiving
     * inaccessible field values.
     *
     * Validates that Security.stripInaccessible() removes
     * Monthly_Rent__c and Is_Primary_Tenant__c while
     * preserving accessible lease and association details.
     */
    @IsTest
    static void testGetLeasesWithPartialFieldAccess() {

        // Arrange
        Lease__c lease = [
            SELECT Id, Name, Monthly_Rent__c
            FROM Lease__c
            LIMIT 1
        ];

        Tenant__c tenant = [
            SELECT Id
            FROM Tenant__c
            LIMIT 1
        ];

        lease.Monthly_Rent__c = 1500;
        update lease;

        Tenant_Lease_Association__c tla =
            new Tenant_Lease_Association__c(
                Lease__c = lease.Id,
                Tenant__c = tenant.Id,
                Occupant_Type__c = 'Tenant',
                Is_Primary_Tenant__c = true
            );

        insert tla;

        User restrictedUser;

        System.runAs(new User(Id = UserInfo.getUserId())) {

            restrictedUser = TestUtils.createUser(
                'Minimum Access - Salesforce',
                null
            );

            PermissionSet restrictedPS =
                createPartialAccessPermissionSet();

            insert new PermissionSetAssignment(
                AssigneeId = restrictedUser.Id,
                PermissionSetId = restrictedPS.Id
            );
        }

        List<Tenant_Lease_Association__c> results;

        // Act
        Test.startTest();

        System.runAs(restrictedUser) {

            // Validate effective permissions before
            // executing the controller.
            Assert.isTrue(
                Tenant_Lease_Association__c.SObjectType
                    .getDescribe().isAccessible(),
                'The user should have association object read access.'
            );

            Assert.isTrue(
                Tenant_Lease_Association__c.Tenant__c
                    .getDescribe().isAccessible(),
                'The user should have access to the tenant lookup.'
            );

            Assert.isTrue(
                Lease__c.SObjectType
                    .getDescribe().isAccessible(),
                'The user should have Lease object read access.'
            );

            Assert.isTrue(
                Tenant_Lease_Association__c.Occupant_Type__c
                    .getDescribe().isAccessible(),
                'The user should have access to occupant type.'
            );

            Assert.isFalse(
                Lease__c.Monthly_Rent__c
                    .getDescribe().isAccessible(),
                'The user should not have access to monthly rent.'
            );

            Assert.isFalse(
                Tenant_Lease_Association__c.Is_Primary_Tenant__c
                    .getDescribe().isAccessible(),
                'The user should not have access to the primary tenant flag.'
            );

            results = TenantLeaseListController.getLeasesByTenantId(tenant.Id);
        }

        Test.stopTest();

        // Assert
        Assert.isNotNull(
            results,
            'The controller should return a non-null list.'
        );

        Assert.areEqual(
            1,
            results.size(),
            'Partial FLS restrictions should not prevent record retrieval.'
        );

        Tenant_Lease_Association__c actual = results[0];

        // Validate accessible information.
        Assert.areEqual(
            tla.Id,
            actual.Id,
            'The association ID should remain accessible.'
        );

        Assert.areEqual(
            tla.Occupant_Type__c,
            actual.Occupant_Type__c,
            'The occupant type should remain accessible.'
        );

        Assert.isNotNull(
            actual.Lease__r,
            'The related lease should remain accessible.'
        );

        Assert.areEqual(
            lease.Name,
            actual.Lease__r.Name,
            'The lease name should remain accessible.'
        );

        // Validate inaccessible information.
        Assert.isFalse(
            actual.getPopulatedFieldsAsMap()
                .containsKey('Is_Primary_Tenant__c'),
            'The inaccessible primary tenant field should be stripped.'
        );

        Assert.isFalse(
            actual.Lease__r.getPopulatedFieldsAsMap()
                .containsKey('Monthly_Rent__c'),
            'The inaccessible monthly rent field should be stripped.'
        );
    }

    /**
     * Creates a temporary read-only permission set for
     * testing partial field-level access.
     *
     * Intentionally excludes Monthly_Rent__c and
     * Is_Primary_Tenant__c.
     *
     * @return The inserted temporary permission set.
     */
    private static PermissionSet createPartialAccessPermissionSet() {

        PermissionSet restrictedPS = new PermissionSet(
            Name = 'CocoNest_Test_Partial_Access',
            Label = 'CocoNest Test Partial Access'
        );

        insert restrictedPS;

        // Grant object-level read access.
        List<ObjectPermissions> objectPermissions =
            new List<ObjectPermissions>();

        for (String objectName : new List<String>{
            'Property__c',
            'Lease__c',
            'Tenant__c',
            'Tenant_Lease_Association__c'
        }) {

            objectPermissions.add(
                new ObjectPermissions(
                    ParentId = restrictedPS.Id,
                    SObjectType = objectName,
                    PermissionsRead = true
                )
            );
        }

        insert objectPermissions;

        // Grant access only to selected optional fields.
        List<FieldPermissions> fieldPermissions =
            new List<FieldPermissions>();

        for (String fieldName : new List<String>{
            'Lease__c.Status__c',
            'Lease__c.Start_Date__c',
            'Lease__c.End_Date__c',
            'Tenant_Lease_Association__c.Occupant_Type__c'
        }) {

            fieldPermissions.add(
                new FieldPermissions(
                    ParentId = restrictedPS.Id,
                    SObjectType = fieldName.substringBefore('.'),
                    Field = fieldName,
                    PermissionsRead = true,
                    PermissionsEdit = false
                )
            );
        }

        insert fieldPermissions;

        return restrictedPS;
    }
}