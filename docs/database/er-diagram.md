# Entity-Relationship Diagram

The following Mermaid ER diagram covers all tables currently in production.
Render it with any Mermaid-capable viewer (GitHub, VS Code Mermaid extension,
mermaid.live).

```mermaid
erDiagram
    ORGANIZATION {
        uuid id PK
        string name
        string slug UK
        string registration_number
        string email
        string phone
        string address
        enum status "ACTIVE|SUSPENDED|DELETED"
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }

    ORGANIZATION_SETTINGS {
        uuid organization_id PK,FK
        string timezone
        string currency
        int week_start
        bool shift_approval_required
        jsonb notification_defaults
        timestamptz created_at
        timestamptz updated_at
    }

    USER {
        uuid id PK
        string auth0_user_id UK
        string email UK
        string first_name
        string last_name
        string phone
        string avatar_url
        enum status "ACTIVE|INACTIVE|SUSPENDED"
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }

    MEMBERSHIP {
        uuid id PK
        uuid user_id FK
        uuid organization_id FK
        enum status "INVITED|ACTIVE|SUSPENDED"
        timestamptz joined_at
        uuid invited_by
        string invitation_token_hash UK
        timestamptz invitation_expires_at
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }

    MEMBERSHIP_ROLE {
        uuid membership_id PK,FK
        uuid role_id PK,FK
    }

    ROLE {
        uuid id PK
        string key UK
        string name
        enum scope "SYSTEM|ORGANIZATION"
        timestamptz created_at
        timestamptz updated_at
    }

    PERMISSION {
        uuid id PK
        string key UK
        string description
        timestamptz created_at
    }

    ROLE_PERMISSION {
        uuid role_id PK,FK
        uuid permission_id PK,FK
    }

    AUDIT_EVENT {
        uuid id PK
        timestamptz occurred_at
        uuid actor_id
        uuid organization_id
        string action
        string target_type
        string target_id
        jsonb metadata
        timestamptz created_at
    }

    PROFESSION {
        uuid id PK
        string key UK
        string name
        string description
        bool is_active
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }

    PROFESSION_CONFIGURATION {
        uuid profession_id PK,FK
        bool requires_registration
        bool requires_verification
        int default_shift_duration
        timestamptz created_at
        timestamptz updated_at
    }

    SPECIALTY {
        uuid id PK
        string key UK
        string name
        string description
        bool is_active
        timestamptz created_at
        timestamptz updated_at
    }

    REGISTRATION_AUTHORITY {
        uuid id PK
        string key UK
        string name
        char country_code
        string description
        bool is_active
        timestamptz created_at
        timestamptz updated_at
    }

    CREDENTIAL {
        uuid id PK
        string key UK
        string name
        string description
        string category
        bool is_active
        timestamptz created_at
        timestamptz updated_at
    }

    SKILL {
        uuid id PK
        string key UK
        string name
        string description
        string category
        bool is_active
        timestamptz created_at
        timestamptz updated_at
    }

    PROFESSION_DEFAULT_CREDENTIAL {
        uuid profession_id PK,FK
        uuid credential_id PK,FK
    }

    PROFESSION_DEFAULT_SKILL {
        uuid profession_id PK,FK
        uuid skill_id PK,FK
    }

    HEALTHCARE_PROFESSIONAL {
        uuid id PK
        uuid user_id FK
        uuid organization_id FK
        uuid profession_id FK
        uuid specialty_id FK
        enum employment_type
        int experience_years
        string bio
        string profile_photo
        enum verification_status
        enum status
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
        uuid created_by
        uuid updated_by
    }

    PROFESSIONAL_REGISTRATION {
        uuid id PK
        uuid professional_id FK
        uuid authority_id FK
        string registration_number
        date issue_date
        date expiry_date
        enum verification_status
        timestamptz verified_at
        uuid verified_by
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }

    PROFESSIONAL_CREDENTIAL {
        uuid id PK
        uuid professional_id FK
        uuid credential_id FK
        timestamptz issued_at
        timestamptz expires_at
        enum verification_status
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }

    PROFESSIONAL_SKILL {
        uuid id PK
        uuid professional_id FK
        uuid skill_id FK
        uuid created_by
        timestamptz created_at
        timestamptz deleted_at
    }

    DOCUMENT {
        uuid id PK
        uuid professional_id FK
        uuid organization_id FK
        string document_type
        string name
        string storage_key
        string mime_type
        int size_bytes
        enum verification_status
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }

    AVAILABILITY {
        uuid id PK
        uuid professional_id UK,FK
        enum status
        string preferred_shift
        jsonb preferred_days
        int maximum_weekly_hours
        int minimum_notice_hours
        string notes
        timestamptz updated_at
        uuid updated_by
    }

    %% Identity & Org relationships
    ORGANIZATION ||--|| ORGANIZATION_SETTINGS : "1:1 cascade"
    ORGANIZATION ||--o{ MEMBERSHIP : "has many"
    USER ||--o{ MEMBERSHIP : "belongs to many orgs"
    MEMBERSHIP ||--o{ MEMBERSHIP_ROLE : "has roles"
    ROLE ||--o{ MEMBERSHIP_ROLE : "held by"
    ROLE ||--o{ ROLE_PERMISSION : "grants"
    PERMISSION ||--o{ ROLE_PERMISSION : "granted via"

    %% Workforce relationships
    ORGANIZATION ||--o{ HEALTHCARE_PROFESSIONAL : "employs"
    USER ||--o{ HEALTHCARE_PROFESSIONAL : "has profiles"
    PROFESSION ||--o{ HEALTHCARE_PROFESSIONAL : "typed by"
    PROFESSION ||--|| PROFESSION_CONFIGURATION : "1:1"
    PROFESSION ||--o{ PROFESSION_DEFAULT_CREDENTIAL : "defaults"
    PROFESSION ||--o{ PROFESSION_DEFAULT_SKILL : "defaults"
    CREDENTIAL ||--o{ PROFESSION_DEFAULT_CREDENTIAL : "default for"
    SKILL ||--o{ PROFESSION_DEFAULT_SKILL : "default for"
    SPECIALTY ||--o{ HEALTHCARE_PROFESSIONAL : "optional specialty"
    HEALTHCARE_PROFESSIONAL ||--o{ PROFESSIONAL_REGISTRATION : "has"
    HEALTHCARE_PROFESSIONAL ||--o{ PROFESSIONAL_CREDENTIAL : "holds"
    HEALTHCARE_PROFESSIONAL ||--o{ PROFESSIONAL_SKILL : "has"
    HEALTHCARE_PROFESSIONAL ||--o{ DOCUMENT : "uploads"
    HEALTHCARE_PROFESSIONAL ||--|| AVAILABILITY : "1:1"
    REGISTRATION_AUTHORITY ||--o{ PROFESSIONAL_REGISTRATION : "issues"
    CREDENTIAL ||--o{ PROFESSIONAL_CREDENTIAL : "attached via"
    SKILL ||--o{ PROFESSIONAL_SKILL : "attached via"
    DOCUMENT }o--|| ORGANIZATION : "scoped to"
```

---

## Notes

- `AUDIT_EVENT` has **no foreign keys** by design (ADR-0007) — the audit trail
  must survive deletion of any entity.
- `AVAILABILITY` has a unique constraint on `professional_id` (1:1).
- `MEMBERSHIP` has a unique constraint on `(user_id, organization_id)`.
- `HEALTHCARE_PROFESSIONAL` has a unique constraint on `(user_id, organization_id)`.
- `PROFESSIONAL_REGISTRATION` has a unique constraint on
  `(authority_id, registration_number)`.
