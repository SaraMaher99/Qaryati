# Database Design (ERD)

PostgreSQL 15, modelled in `prisma/schema.prisma`. Decision record: [ADR-0002](../adr/0002-postgresql-prisma-orm.md).

## 1. Entity-relationship diagram

```mermaid
erDiagram
    User |o--o{ Village : "created (createdById)"
    User |o--o{ Village : "verified (verifiedById)"
    User |o--o{ PopulationRecord : "created (createdById)"
    User |o--o{ AuditLog : "performed (userId)"
    Village ||--o{ VillageName : "alternative names"
    Village ||--o{ PopulationRecord : "population history"
    Village ||--o{ HistoricalEvent : "events"
    Village ||--o{ Landmark : "landmarks"
    Village ||--o{ CulturalCharacteristic : "culture"
    Village ||--o{ AgriculturalProduct : "agriculture"
    Village ||--o{ PublicFacility : "facilities"
    Village ||--o| VillageGeography : "geography"

    User {
        string id PK
        string email UK
        string passwordHash
        string name
        UserRole role
        datetime createdAt
        datetime updatedAt
    }

    Village {
        string id PK
        string slug UK
        string currentNameAr
        string currentNameEn
        string meaningOrigin
        string historicalOverview
        string historicalOverviewSource
        Governorate governorate
        string municipalRelation
        string locationDescription
        float latitude
        float longitude
        int elevation
        float landArea
        VillageStatus status
        string createdById FK
        string verifiedById FK
        datetime createdAt
        datetime updatedAt
    }

    VillageName {
        string id PK
        string villageId FK
        string nameAr
        string nameEn
        NameType type
        datetime createdAt
    }

    PopulationRecord {
        string id PK
        string villageId FK
        int population
        int year "unique with villageId and source"
        date referenceDate
        string source "required"
        string notes
        string createdById FK
        datetime createdAt
    }

    HistoricalEvent {
        string id PK
        string villageId FK
        string titleAr
        string titleEn
        string description
        datetime eventDate
        int eventYear
        string source
        datetime createdAt
    }

    Landmark {
        string id PK
        string villageId FK
        string nameAr
        string nameEn
        LandmarkType type
        string description
        float latitude
        float longitude
        string source
        datetime createdAt
    }

    CulturalCharacteristic {
        string id PK
        string villageId FK
        string category
        string nameAr
        string nameEn
        string description
        datetime createdAt
    }

    AgriculturalProduct {
        string id PK
        string villageId FK
        string nameAr
        string nameEn
        string category
        boolean isMajor
        string season
        string description
        datetime createdAt
    }

    PublicFacility {
        string id PK
        string villageId FK
        string nameAr
        string nameEn
        FacilityType type
        string description
        datetime createdAt
    }

    VillageGeography {
        string id PK
        string villageId FK "unique"
        float latitude
        float longitude
        string locationDescriptionAr
        string locationDescriptionEn
        int elevation
        float landArea
        string[] nearbyVillages
        string[] nearbyCities
        datetime createdAt
        datetime updatedAt
    }

    AuditLog {
        string id PK
        string entityType
        string entityId
        string action
        string userId FK
        json oldData
        json newData
        datetime timestamp
    }
```

`AuditLog` is polymorphic: `entityType` and `entityId` point at the audited row (a village, a population record and so on), so no foreign key links it to those tables.

## 2. Relationships

| From | To | Cardinality | On delete |
|---|---|---|---|
| Village | VillageName, PopulationRecord, HistoricalEvent, Landmark, CulturalCharacteristic, AgriculturalProduct, PublicFacility | one to many | Cascade |
| Village | VillageGeography | one to zero-or-one | Cascade |
| User | Village (`createdBy`, `verifiedBy`) | zero-or-one to many | Prisma default for optional relations (set null) |
| User | PopulationRecord (`createdBy`) | zero-or-one to many | Prisma default (set null) |
| User | AuditLog | zero-or-one to many | Prisma default (set null) |

## 3. Enumerations

| Enum | Values |
|---|---|
| UserRole | ADMIN, EDITOR, VERIFIER, VIEWER |
| VillageStatus | DRAFT, PUBLISHED, VERIFIED, ARCHIVED |
| NameType | ALTERNATIVE, TRANSLITERATION, FORMER, HISTORICAL |
| Governorate | JENIN, TUBAS, TULKARM, NABLUS, QALQILYA, SALFIT, RAMALLAH, JERICHO, JERUSALEM, BETHLEHEM, HEBRON, GAZA_NORTH, GAZA, DEIR_AL_BALAH, KHAN_YOUNIS, RAFAH |
| LandmarkType | ARCHAEOLOGICAL, SPRING, RELIGIOUS_MOSQUE, RELIGIOUS_CHURCH, VIEWPOINT, TRADITIONAL_BUILDING, NATURAL, SHRINE, OTHER |
| FacilityType | SCHOOL, CLINIC, HOSPITAL, LIBRARY, COMMUNITY_CENTER, PARK, SPORTS, MOSQUE, CHURCH, MUNICIPALITY, OTHER |

## 4. Constraints and indexes

| Table | Constraint / index | Purpose |
|---|---|---|
| User | unique `email` | One account per email |
| Village | unique `slug` | Stable URL identifier (for example `nablus-as-asker`) |
| Village | indexes on `governorate`, `status`, `currentNameAr`, `currentNameEn`, `slug` | Filtering and name lookup |
| PopulationRecord | unique `(villageId, year, source)` | Reject duplicates, allow different sources for the same year |
| PopulationRecord | indexes on `villageId`, `year` | Per-village history and year statistics |
| HistoricalEvent | indexes on `villageId`, `eventYear` | Timeline queries |
| VillageName, Landmark, PublicFacility | indexes on `villageId`, `type` | Per-village lists, filter by type |
| CulturalCharacteristic | indexes on `villageId`, `category` | Per-village lists, filter by category |
| AgriculturalProduct | indexes on `villageId`, `isMajor` | Per-village lists, major products |
| VillageGeography | unique `villageId`, composite index `(latitude, longitude)` | One geography row per village, coordinate lookup |
| AuditLog | indexes on `(entityType, entityId)`, `userId`, `timestamp` | History of one entity, activity of one user, time range |

## 5. Business rules enforced in the data layer

- A population record cannot exist without `source`.
- The same village, year and source cannot be recorded twice (HTTP 409 at the API).
- Deleting a village removes all of its child rows (cascade). In practice villages are archived instead of deleted.
- Archived villages cannot be modified (enforced in the service layer).

## Design notes and open issues

1. **Duplicated geography fields.** `Village` and `VillageGeography` both define `latitude`, `longitude`, `elevation`, `landArea` and a location description. Choose one source of truth, otherwise the two copies can disagree.
2. **Redundant indexes.** `@@index([slug])` on `Village` and `@@index([villageId])` on `VillageGeography` duplicate the index that the `@unique` constraint already creates.
3. **Free-text categories.** `CulturalCharacteristic.category` and `AgriculturalProduct.category` are plain strings (comments list the intended values). Enums would enforce them.
4. **Denormalised neighbours.** `nearbyVillages` and `nearbyCities` store names as text arrays, not relations.
5. **Substring search.** B-tree indexes on name columns do not accelerate `contains` searches. Check with `EXPLAIN ANALYZE` and consider `pg_trgm` if it matters.
6. **No migration history.** The repository has no `prisma/migrations` folder (see ADR-0002).
7. **`AuditLog.action` values.** The code writes `CREATE`, `UPDATE`, `PUBLISH`, `ARCHIVE` and `VERIFY`. The schema comment also lists `DELETE`, which is never used. Entity types: `Village`, `PopulationRecord`, `Landmark`, `HistoricalEvent`, `VillageGeography`, `PublicFacility`, `CulturalCharacteristic`, `AgriculturalProduct`.
8. **Status lifecycle.** Villages are created as `DRAFT`. Publish sets `PUBLISHED`, verify sets `VERIFIED` (from DRAFT or PUBLISHED) and archive sets `ARCHIVED`. A VERIFIED village cannot be published again.
9. **No index on the sort columns.** `GET /villages` sorts by `createdAt` (the default) or `elevation`, and neither column is indexed.