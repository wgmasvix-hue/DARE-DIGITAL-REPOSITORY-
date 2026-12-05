# Zimbabwe institution directory

This directory seeds DARE with Zimbabwean higher-education and research organisations for discovery and institutional onboarding.

## Coverage in this first seed
- 21 institutions appearing on the Ministry of Higher and Tertiary Education universities page.
- 15 teachers' colleges appearing on the Ministry's teachers' colleges page.
- A starter set of 8 polytechnic/specialist tertiary providers, explicitly marked for further Ministry-register verification.
- National research organisations and named research institutes from the Research Council of Zimbabwe, SIRDC and the Department of Research and Specialist Services.

This is a curated initial directory, **not yet a certified exhaustive national register**. The Ministry website exposes separate categories for universities, polytechnics, teachers' colleges and industrial training centres; the latter two registers need to be fully transcribed and reconciled before DARE claims national completeness. The National Research Database of Zimbabwe reports 55 research institutions, and its complete institution list should be reconciled in a subsequent import.

## Data model
Migration: `database/migrations/005_zimbabwe_institution_directory.sql`

The directory is deliberately separate from `dare_institutions`, which represents institutions that have actually onboarded/activated a DARE tenant portal. Directory presence does not create a tenant, membership, verified repository connection, accreditation claim or endorsement.

Each record carries a source URL and verification status. Entries marked `needs_review` must not be represented as verified registration/accreditation. SIRDC specialist institutes are marked as research units within SIRDC, not separate legal entities.

## Sources
- Ministry of Higher and Tertiary Education — universities: https://mhtestd.gov.zw/?p=5768
- Ministry of Higher and Tertiary Education — teachers' colleges: https://mhtestd.gov.zw/?p=5772
- Ministry institutions index (universities, polytechnics, teachers' colleges, industrial training centres and agencies): https://mhtestd.gov.zw/?cat=92
- Research Council of Zimbabwe — National Research Database of Zimbabwe institutions: https://grants.rczgrants.org/Dashboard/institutions.php
- SIRDC — research facilities: https://sirdc.ac.zw/research-facilities/
- Department of Research and Specialist Services: https://www.drss.gov.zw/

Checked 5 December 2026. Names, type, operating status, location and registration must be checked with the relevant regulator/institution before operational use.
