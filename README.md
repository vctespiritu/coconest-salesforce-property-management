# CocoNest — Salesforce Property Management App

CocoNest is a Salesforce-based property management application for managing properties, leases, tenants, and the business rules that connect them.

The project is being built as a realistic Salesforce application to demonstrate solution design, Apex development, Lightning Web Components (LWC), Flow automation, data modeling, automated testing, security, deployment, and source-control practices.

> **Status:** Active development

---

## Overview

CocoNest is designed around the lifecycle of managing rental properties in Salesforce.

Current functionality focuses on:

- Property management
- Lease management
- Tenant management
- Tenant-to-lease relationships
- Primary tenant business rules
- Salesforce Flow automation
- Apex trigger architecture
- Tenant Lease Summary Lightning Web Component
- Persona-based application access and financial field restrictions
- Apex and LWC Jest automated testing
- Salesforce DX deployment

Future development will expand the application into maintenance management, lease automation, reporting, integrations, and additional Lightning Web Components.

## Screenshots

### Property Record Page

![Property Record Page](docs/images/screenshots/coconest-property-record-page.png)

### Lease Record Page

![Lease Record Page](docs/images/screenshots/coconest-lease-record-page.png)

### Primary Tenant Validation

Demonstrates the Apex business rule that prevents a Tenant Lease Association from being saved when the lease would be left without a primary tenant.

![Primary Tenant Validation](docs/images/screenshots/coconest-primary-tenant-validation.png)

### Tenant Record Page

![Tenant Record Page](docs/images/screenshots/coconest-tenant-record-page.png)

### Tenant Lease Association

![Tenant Lease Association Record Page](docs/images/screenshots/coconest-tenant-lease-association-record-page.png)

---

## Data Model

The core application uses the following model:

```text
Property
   │
   └── Lease
         │
         └── Tenant Lease Association
                    │
                    └── Tenant
```

### Property

Represents a rental property and stores information such as:

- Property owner
- Property manager
- Address
- Property type
- Property status
- Number of units
- Bedrooms and bathrooms
- Square footage
- Rental income

### Lease

Represents a rental agreement associated with a property.

Lease information includes:

- Start and end dates
- Lease status
- Monthly rent
- Security deposit
- Rent due day
- Renewal information
- Primary tenant

### Tenant

Represents an individual tenant and stores:

- Name
- Contact information
- Status
- Date of birth
- Emergency contact information
- Notes

### Tenant Lease Association

`Tenant_Lease_Association__c` connects tenants to leases.

This allows a tenant to retain lease history across multiple rental agreements while also storing lease-specific information such as:

- Primary tenant status
- Occupant type
- Move-in date
- Move-out date
- Notes

---

## Current Business Logic

### Primary Tenant Requirement

A lease with tenant associations must maintain a primary tenant.

Apex validates Tenant Lease Association inserts, updates, and deletes to prevent a lease with associations from losing its primary tenant. Multiple primary tenants are supported, and a primary-tenant handoff within the same DML operation is allowed.

---

## Apex Architecture

The project uses separation of concerns rather than placing business logic directly inside triggers.

```text
Trigger
   ↓
Trigger Dispatcher
   ↓
Trigger Handler
   ↓
Service Layer
   ↓
Selector Layer
   ↓
Salesforce Database
```

Current Apex components include:

- `TriggerHandler`
- `TriggerDispatcher`
- `TenantLeaseAssociationTriggerHandler`
- `TenantLeaseAssociationService`
- `TenantLeaseAssociationSelector`
- `TenantLeaseAssociationServiceTest`
- `TenantLeaseListController`
- `TenantLeaseListControllerTest`
- `CocoNestExceptions`
- `TestUtils`

The goal of this structure is to keep trigger logic lightweight, centralize business rules, and separate SOQL access from application logic.

---

## Bulkification

Apex logic is designed with Salesforce governor limits in mind.

Development principles include:

- No SOQL inside loops
- No unnecessary DML inside loops
- Using Sets and Maps for efficient record processing
- Querying related records in bulk
- Supporting multiple records and leases within the same transaction

Integration tests exercise the full DML → Trigger → Dispatcher → Handler → Service → Selector execution path and include 200-record bulk insert and update scenarios across multiple leases.

---

## Salesforce Flow

CocoNest currently uses Flow for automation that does not require complex Apex transaction logic.

Implemented flows include:

### Populate Tenant Full Name

Automatically builds the tenant record name from tenant information.

### Update Primary Tenant on Lease

Updates the Lease's `Primary_Tenant__c` field based on the Tenant Lease Association marked as primary.

The project intentionally uses both Flow and Apex depending on the complexity of each requirement.

---

## Lightning Web Components

### Tenant Lease Summary

The `tenantLeaseList` component displays a tenant's lease history directly on the Tenant record page using a desktop Lightning datatable. It includes links to leases and properties, lease status, dates, monthly rent (when accessible), primary tenant status, and occupant type.

- Reactive Apex wire integration and loading, empty, and error states.
- Record navigation via `NavigationMixin.GenerateUrl()`.
- Protection against stale asynchronous responses when the record changes.
- Apex field-level security enforcement using `Security.stripInaccessible()`; inaccessible rent values are omitted. The Rent column currently remains visible.
- Desktop support; mobile and tablet rendering are not implemented.
- Jest coverage for wire responses, navigation, loading/error states, and form-factor behavior.

---

## Security and Access

CocoNest uses permission sets to define three application personas, with a Minimum Access - Salesforce profile recommended as the baseline for business users.

| Permission | Administrator | Property Manager | Property Assistant |
| --- | --- | --- | --- |
| Create, read, edit business records | Yes | Yes | Yes |
| Delete business records | Yes | No | No |
| View All / Modify All Records | Yes | No | No |
| Access configured financial fields | Yes | Yes | No |
| Lightning application and controller access | Yes | Yes | Yes |

Permission sets:

- `CocoNest_Admin_User_Access`
- `CocoNest_Manager_User_Access`
- `CocoNest_Assistant_User_Access`

All three configure access to Account, Property, Tenant, Lease, and Tenant Lease Association, applicable fields, tabs, Account record types, and the Tenant Lease Summary controller. The assistant permission set does not grant access to monthly rent, security deposit, rental income, special terms, or Account Annual Revenue.

Permissions are additive: effective access depends on the user's profile and other assignments. Existing public and parent-controlled sharing is retained; private ownership-based access is planned, not implemented.

The Apex selector uses inherited sharing and an explicit system-mode query followed by `Security.stripInaccessible(AccessType.READABLE, records)` to sanitize returned fields. The controller uses sharing enforcement; the selector also checks access to its root object and filter field.

---

## Development Workflow

Development is managed using Git and GitHub.

The project uses:

```text
Issue / Requirement
       ↓
Feature Branch
       ↓
Development
       ↓
Pull Request
       ↓
Review
       ↓
Squash Merge
       ↓
main
```

GitHub Issues are used to document requirements and acceptance criteria, while Pull Requests preserve the development history for each feature.

---

## Development Tooling

The project currently uses:

- Salesforce CLI
- Salesforce DX
- Apex
- Salesforce Flow
- Git
- GitHub
- Visual Studio Code
- Prettier
- ESLint
- Husky
- lint-staged
- LWC Jest (`@salesforce/sfdx-lwc-jest`)

---

## Deployment

Full deployment instructions are available in:

[`DEPLOYMENT.md`](DEPLOYMENT.md)

Basic deployment flow:

```bash
# Authenticate
sf org login web --alias coconest-dev

# Deploy metadata
sf project deploy start --target-org coconest-dev

# Assign CocoNest administrator access
sf org assign permset \
    --name CocoNest_Admin_User_Access \
    --target-org coconest-dev
```

The command assigns administrator access to the authenticated Salesforce user. For business users, assign the appropriate administrator, manager, or assistant permission set to a minimum-access user; avoid combining personas when testing restrictions.

---

## Running Apex Tests

Run Salesforce Apex tests with:

```bash
sf apex run test \
    --test-level RunLocalTests \
    --wait 20
```

The Tenant Lease Association test suite uses real DML to validate trigger execution, primary-tenant protection, bulk operations, and primary-tenant handoffs. Controller tests cover lease retrieval and access restrictions.

## Running LWC Jest Tests

```bash
npm ci
npm run test:unit
# Optional coverage report
npm run test:unit:coverage
```

Jest tests exercise rendering, wire emissions, navigation, asynchronous state handling, and desktop/mobile/tablet behavior.

---

## Roadmap

Planned functionality includes:

- Prevention of overlapping active leases
- Automated lease-status processing
- Maintenance Request management
- Property and lease dashboards
- Ownership-based record sharing
- Custom Labels for user-facing messages
- Property Lease Summary LWC
- Maintenance Request Quick Create LWC
- Additional LWC functionality and Jest coverage
- Asynchronous Apex (Queueable, Batch, Scheduled)
- REST integrations, Named Credentials, and Platform Events
- GitHub Actions CI
- Automated deployment validation

---

## Project Goals

CocoNest is intended to demonstrate how I approach real Salesforce application development, including:

- Translating business requirements into technical solutions
- Designing Salesforce data models
- Choosing between Flow and Apex
- Building bulk-safe Apex
- Separating trigger, service, and data-access responsibilities
- Building LWCs with secure Apex integrations
- Writing automated Apex and Jest tests
- Managing permissions through metadata
- Using Git feature branches and Pull Requests
- Building reproducible Salesforce deployments

The application will continue evolving as additional property-management workflows are implemented.

---

## Author

**Victor Espiritu**

Salesforce Developer focused on Apex, LWC, automation, Salesforce data architecture, security, testing, and scalable application design.

GitHub: [@vctespiritu](https://github.com/vctespiritu)
