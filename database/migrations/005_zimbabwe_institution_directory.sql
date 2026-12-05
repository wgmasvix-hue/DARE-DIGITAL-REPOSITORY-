-- Zimbabwe institution directory seed.
-- Directory records are discoverability metadata, not accreditation claims.
-- Ministry-listed institutions retain source provenance; verify status before admissions use.
BEGIN;

CREATE TABLE IF NOT EXISTS dare_institution_directory (
  id TEXT PRIMARY KEY,
  country_code CHAR(2) NOT NULL DEFAULT 'ZW' CHECK (country_code = 'ZW'),
  name TEXT NOT NULL,
  acronym TEXT,
  institution_type TEXT NOT NULL CHECK (institution_type IN (
    'university','polytechnic','teachers_college','research_institute',
    'research_organisation','industrial_training_centre'
  )),
  ownership TEXT CHECK (ownership IN ('public','private','mixed','unknown')),
  city TEXT,
  province TEXT,
  website TEXT CHECK (website IS NULL OR website ~ '^https?://'),
  source_name TEXT NOT NULL,
  source_url TEXT NOT NULL CHECK (source_url ~ '^https?://'),
  source_checked_on DATE NOT NULL DEFAULT DATE '2026-12-05',
  verification_status TEXT NOT NULL DEFAULT 'source_listed'
    CHECK (verification_status IN ('source_listed','cross_checked','needs_review','inactive')),
  notes TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS dare_institution_directory_country_type_idx
  ON dare_institution_directory(country_code, institution_type, name);
CREATE INDEX IF NOT EXISTS dare_institution_directory_name_idx
  ON dare_institution_directory USING gin (to_tsvector('simple', name));

INSERT INTO dare_institution_directory
(id,name,acronym,institution_type,ownership,city,province,website,source_name,source_url,verification_status,notes)
VALUES
-- Universities: Ministry of Higher and Tertiary Education list.
('zw-university-africa-university','Africa University','AU','university','private','Mutare','Manicaland','https://www.africau.edu/','Ministry of Higher and Tertiary Education','https://mhtestd.gov.zw/?p=5768','source_listed',NULL),
('zw-university-arrupe-jesuit-university','Arrupe Jesuit University','AJU','university','private','Harare','Harare','https://www.aju.ac.zw/','Ministry of Higher and Tertiary Education','https://mhtestd.gov.zw/?p=5768','source_listed',NULL),
('zw-university-bindura-university','Bindura University of Science Education','BUSE','university','public','Bindura','Mashonaland Central','https://www.buse.ac.zw/','Ministry of Higher and Tertiary Education','https://mhtestd.gov.zw/?p=5768','source_listed',NULL),
('zw-university-chinhoyi-university','Chinhoyi University of Technology','CUT','university','public','Chinhoyi','Mashonaland West','https://www.cut.ac.zw/','Ministry of Higher and Tertiary Education','https://mhtestd.gov.zw/?p=5768','source_listed',NULL),
('zw-university-catholic-university','Catholic University in Zimbabwe','CUZ','university','private','Harare','Harare','https://www.cuz.ac.zw/','Ministry of Higher and Tertiary Education','https://mhtestd.gov.zw/?p=5768','source_listed','Confirm current official institutional website.'),
('zw-university-harare-institute-technology','Harare Institute of Technology','HIT','university','public','Harare','Harare','https://www.hit.ac.zw/','Ministry of Higher and Tertiary Education','https://mhtestd.gov.zw/?p=5768','source_listed',NULL),
('zw-university-great-zimbabwe','Great Zimbabwe University','GZU','university','public','Masvingo','Masvingo','https://www.gzu.ac.zw/','Ministry of Higher and Tertiary Education','https://mhtestd.gov.zw/?p=5768','source_listed',NULL),
('zw-university-gwanda-state','Gwanda State University','GSU','university','public','Gwanda','Matabeleland South','https://www.gsu.ac.zw/','Ministry of Higher and Tertiary Education','https://mhtestd.gov.zw/?p=5768','source_listed',NULL),
('zw-university-manicaland-state','Manicaland State University of Applied Sciences','MSUAS','university','public','Mutare','Manicaland','https://www.msuas.ac.zw/','Ministry of Higher and Tertiary Education','https://mhtestd.gov.zw/?p=5768','source_listed',NULL),
('zw-university-midlands-state','Midlands State University','MSU','university','public','Gweru','Midlands','https://www.msu.ac.zw/','Ministry of Higher and Tertiary Education','https://mhtestd.gov.zw/?p=5768','source_listed',NULL),
('zw-university-marondera-agricultural','Marondera University of Agricultural Sciences and Technology','MUAST','university','public','Marondera','Mashonaland East','https://www.muast.ac.zw/','Ministry of Higher and Tertiary Education','https://mhtestd.gov.zw/?p=5768','source_listed',NULL),
('zw-university-nust','National University of Science and Technology','NUST','university','public','Bulawayo','Bulawayo','https://www.nust.ac.zw/','Ministry of Higher and Tertiary Education','https://mhtestd.gov.zw/?p=5768','source_listed',NULL),
('zw-university-reformed-church','Reformed Church University','RCU','university','private',NULL,NULL,'https://www.rcu.ac.zw/','Ministry of Higher and Tertiary Education','https://mhtestd.gov.zw/?p=5768','source_listed',NULL),
('zw-university-solusi','Solusi University','SU','university','private','Bulawayo','Bulawayo','https://www.solusi.ac.zw/','Ministry of Higher and Tertiary Education','https://mhtestd.gov.zw/?p=5768','source_listed',NULL),
('zw-university-womens-university-africa','Women’s University in Africa','WUA','university','private','Harare','Harare','https://www.wua.ac.zw/','Ministry of Higher and Tertiary Education','https://mhtestd.gov.zw/?p=5768','source_listed',NULL),
('zw-university-zimbabwe','University of Zimbabwe','UZ','university','public','Harare','Harare','https://www.uz.ac.zw/','Ministry of Higher and Tertiary Education','https://mhtestd.gov.zw/?p=5768','source_listed',NULL),
('zw-university-lupane-state','Lupane State University','LSU','university','public','Lupane','Matabeleland North','https://www.lsu.ac.zw/','Ministry of Higher and Tertiary Education','https://mhtestd.gov.zw/?p=5768','source_listed',NULL),
('zw-university-pamust','Pan African Minerals University of Science and Technology','PAMUST','university','public','Bindura','Mashonaland Central',NULL,'Ministry of Higher and Tertiary Education','https://mhtestd.gov.zw/?p=5768','needs_review','Confirm current operating and registration status.'),
('zw-university-defence','Zimbabwe National Defence University','ZNDU','university','public','Harare','Harare',NULL,'Ministry of Higher and Tertiary Education','https://mhtestd.gov.zw/?p=5768','source_listed',NULL),
('zw-university-open','Zimbabwe Open University','ZOU','university','public','Harare','Harare','https://www.zou.ac.zw/','Ministry of Higher and Tertiary Education','https://mhtestd.gov.zw/?p=5768','source_listed',NULL),
('zw-university-zegu','Zimbabwe Ezekiel Guti University','ZEGU','university','private','Bindura','Mashonaland Central','https://www.zegu.ac.zw/','Ministry of Higher and Tertiary Education','https://mhtestd.gov.zw/?p=5768','source_listed',NULL),

-- Teachers' colleges: Ministry list.
('zw-teachers-bondolfi','Bondolfi Teachers’ College',NULL,'teachers_college','unknown','Masvingo','Masvingo',NULL,'Ministry of Higher and Tertiary Education','https://mhtestd.gov.zw/?p=5772','source_listed',NULL),
('zw-teachers-belvedere','Belvedere Technical Teachers’ College',NULL,'teachers_college','public','Harare','Harare',NULL,'Ministry of Higher and Tertiary Education','https://mhtestd.gov.zw/?p=5772','source_listed',NULL),
('zw-teachers-becsa','Blended Education College of Southern Africa','BECSA','teachers_college','unknown',NULL,NULL,NULL,'Ministry of Higher and Tertiary Education','https://mhtestd.gov.zw/?p=5772','needs_review','Confirm institution classification and current campus details.'),
('zw-teachers-morgenster','Morgenster Teachers’ College',NULL,'teachers_college','unknown','Masvingo','Masvingo',NULL,'Ministry of Higher and Tertiary Education','https://mhtestd.gov.zw/?p=5772','source_listed',NULL),
('zw-teachers-marymount','Marymount Teachers’ College',NULL,'teachers_college','unknown','Mutare','Manicaland',NULL,'Ministry of Higher and Tertiary Education','https://mhtestd.gov.zw/?p=5772','source_listed',NULL),
('zw-teachers-mkoba','Mkoba Teachers’ College',NULL,'teachers_college','public','Gweru','Midlands',NULL,'Ministry of Higher and Tertiary Education','https://mhtestd.gov.zw/?p=5772','source_listed',NULL),
('zw-teachers-hillside','Hillside Teachers’ College',NULL,'teachers_college','public','Bulawayo','Bulawayo',NULL,'Ministry of Higher and Tertiary Education','https://mhtestd.gov.zw/?p=5772','source_listed',NULL),
('zw-teachers-madziwa','Madziwa Teachers’ College',NULL,'teachers_college','public','Madziwa','Mashonaland Central',NULL,'Ministry of Higher and Tertiary Education','https://mhtestd.gov.zw/?p=5772','source_listed',NULL),
('zw-teachers-masvingo','Masvingo Teachers’ College',NULL,'teachers_college','public','Masvingo','Masvingo',NULL,'Ministry of Higher and Tertiary Education','https://mhtestd.gov.zw/?p=5772','source_listed',NULL),
('zw-teachers-morgan-zintec','Morgan Zintec Teachers’ College',NULL,'teachers_college','public','Harare','Harare',NULL,'Ministry of Higher and Tertiary Education','https://mhtestd.gov.zw/?p=5772','source_listed',NULL),
('zw-teachers-mutare','Mutare Teachers’ College',NULL,'teachers_college','public','Mutare','Manicaland',NULL,'Ministry of Higher and Tertiary Education','https://mhtestd.gov.zw/?p=5772','source_listed',NULL),
('zw-teachers-nyadire','Nyadire Teachers’ College',NULL,'teachers_college','unknown','Mutoko','Mashonaland East',NULL,'Ministry of Higher and Tertiary Education','https://mhtestd.gov.zw/?p=5772','source_listed',NULL),
('zw-teachers-seke','Seke Teachers’ College',NULL,'teachers_college','public','Chitungwiza','Harare',NULL,'Ministry of Higher and Tertiary Education','https://mhtestd.gov.zw/?p=5772','source_listed',NULL),
('zw-teachers-hwange','Hwange Teachers’ College',NULL,'teachers_college','unknown','Hwange','Matabeleland North',NULL,'Ministry of Higher and Tertiary Education','https://mhtestd.gov.zw/?p=5772','source_listed',NULL),
('zw-teachers-united-college-education','United College of Education','UCE','teachers_college','public','Bulawayo','Bulawayo',NULL,'Ministry of Higher and Tertiary Education','https://mhtestd.gov.zw/?p=5772','source_listed',NULL),

-- Polytechnics and specialist tertiary institutions; directory entries are labelled for verification.
('zw-polytechnic-harare','Harare Polytechnic',NULL,'polytechnic','public','Harare','Harare',NULL,'Zimbabwe tertiary institutions directory','https://schoolseeker.co.zw/factsheet','needs_review','Confirm against Ministry polytechnic register.'),
('zw-polytechnic-bulawayo','Bulawayo Polytechnic',NULL,'polytechnic','public','Bulawayo','Bulawayo',NULL,'Zimbabwe tertiary institutions directory','https://schoolseeker.co.zw/factsheet','needs_review','Confirm against Ministry polytechnic register.'),
('zw-polytechnic-mutare','Mutare Polytechnic',NULL,'polytechnic','public','Mutare','Manicaland',NULL,'Zimbabwe tertiary institutions directory','https://schoolseeker.co.zw/factsheet','needs_review','Confirm against Ministry polytechnic register.'),
('zw-polytechnic-gweru','Gweru Polytechnic',NULL,'polytechnic','public','Gweru','Midlands',NULL,'Zimbabwe tertiary institutions directory','https://schoolseeker.co.zw/factsheet','needs_review','Confirm against Ministry polytechnic register.'),
('zw-polytechnic-kwekwe','Kwekwe Polytechnic',NULL,'polytechnic','public','Kwekwe','Midlands',NULL,'Zimbabwe tertiary institutions directory','https://schoolseeker.co.zw/factsheet','needs_review','Confirm against Ministry polytechnic register.'),
('zw-polytechnic-masvingo','Masvingo Polytechnic',NULL,'polytechnic','public','Masvingo','Masvingo',NULL,'Zimbabwe tertiary institutions directory','https://schoolseeker.co.zw/factsheet','needs_review','Confirm against Ministry polytechnic register.'),
('zw-polytechnic-joshua-mqabuko-nkomo','Joshua Mqabuko Nkomo Polytechnic','JMNP','polytechnic','public','Gwanda','Matabeleland South',NULL,'Zimbabwe tertiary institutions directory','https://schoolseeker.co.zw/factsheet','needs_review','Confirm current name and status with Ministry.'),
('zw-polytechnic-zimbabwe-school-mines','Zimbabwe School of Mines','ZSM','polytechnic','unknown','Bulawayo','Bulawayo','https://www.zsm.ac.zw/','Research and tertiary institution directory','https://grants.rczgrants.org/Dashboard/institutions.php','needs_review','Specialist tertiary provider; not classified as a Ministry polytechnic.'),

-- Research organisations and institutes: Research Council of Zimbabwe / SIRDC / DRSS.
('zw-research-sirdc','Scientific and Industrial Research and Development Centre','SIRDC','research_organisation','public','Harare','Harare','https://sirdc.ac.zw/','SIRDC official website','https://sirdc.ac.zw/research-facilities/','cross_checked','Parent research organisation; specialist institutes are represented as research units below.'),
('zw-research-brti','Biomedical Research and Training Institute','BRTI','research_organisation','unknown','Harare','Harare','https://brti.co.zw/','Research Council of Zimbabwe','https://grants.rczgrants.org/Dashboard/institutions.php','source_listed',NULL),
('zw-research-ceshhar','Centre for Sexual Health and HIV/AIDS Research Zimbabwe','CeSHHAR','research_organisation','unknown','Harare','Harare','https://ceshhar.org/','Research Council of Zimbabwe','https://grants.rczgrants.org/Dashboard/institutions.php','source_listed',NULL),
('zw-research-drss','Department of Research and Specialist Services','DRSS','research_organisation','public','Harare','Harare','https://www.drss.gov.zw/','Department of Research and Specialist Services','https://www.drss.gov.zw/','cross_checked',NULL),
('zw-research-grasslands','Grasslands Research Institute',NULL,'research_institute','public','Marondera','Mashonaland East',NULL,'Department of Research and Specialist Services','https://www.drss.gov.zw/index.php/99-livestock-and-pasture-research-division','source_listed',NULL),
('zw-research-henderson','Henderson Research Institute',NULL,'research_institute','public','Mazowe','Mashonaland Central',NULL,'Department of Research and Specialist Services','https://www.drss.gov.zw/index.php/99-livestock-and-pasture-research-division','source_listed',NULL),
('zw-research-makoholi','Makoholi Research Institute',NULL,'research_institute','public','Masvingo','Masvingo',NULL,'Department of Research and Specialist Services','https://www.drss.gov.zw/index.php/99-livestock-and-pasture-research-division','source_listed',NULL),
('zw-research-sirdc-bri','Biotechnology Research Institute (SIRDC)','BRI','research_institute','public','Harare','Harare','https://sirdc.ac.zw/research-facilities/','SIRDC official website','https://sirdc.ac.zw/research-facilities/','cross_checked','A research unit within SIRDC, not a separate legal institution.'),
('zw-research-sirdc-bti','Building Technology Institute (SIRDC)','BTI','research_institute','public','Harare','Harare','https://sirdc.ac.zw/research-facilities/','SIRDC official website','https://sirdc.ac.zw/research-facilities/','cross_checked','A research unit within SIRDC, not a separate legal institution.'),
('zw-research-sirdc-eci','Electronics and Communications Institute (SIRDC)','ECI','research_institute','public','Harare','Harare','https://sirdc.ac.zw/research-facilities/','SIRDC official website','https://sirdc.ac.zw/research-facilities/','cross_checked','A research unit within SIRDC, not a separate legal institution.'),
('zw-research-sirdc-eti','Energy Technology Institute (SIRDC)','ETI','research_institute','public','Harare','Harare','https://sirdc.ac.zw/research-facilities/','SIRDC official website','https://sirdc.ac.zw/research-facilities/','cross_checked','A research unit within SIRDC, not a separate legal institution.'),
('zw-research-sirdc-esi','Environmental Science Institute (SIRDC)','ESI','research_institute','public','Harare','Harare','https://sirdc.ac.zw/research-facilities/','SIRDC official website','https://sirdc.ac.zw/research-facilities/','cross_checked','A research unit within SIRDC, not a separate legal institution.'),
('zw-research-sirdc-fbti','Food and Biomedical Technology Institute (SIRDC)','FBTI','research_institute','public','Harare','Harare','https://sirdc.ac.zw/research-facilities/','SIRDC official website','https://sirdc.ac.zw/research-facilities/','cross_checked','A research unit within SIRDC, not a separate legal institution.'),
('zw-research-sirdc-grsi','Geo-Info and Remote Sensing Institute (SIRDC)','GRSI','research_institute','public','Harare','Harare','https://sirdc.ac.zw/research-facilities/','SIRDC official website','https://sirdc.ac.zw/research-facilities/','cross_checked','A research unit within SIRDC, not a separate legal institution.'),
('zw-research-sirdc-iaii','Informatics and Artificial Intelligence Institute (SIRDC)','IAII','research_institute','public','Harare','Harare','https://sirdc.ac.zw/research-facilities/','SIRDC official website','https://sirdc.ac.zw/research-facilities/','cross_checked','A research unit within SIRDC, not a separate legal institution.')
ON CONFLICT (id) DO UPDATE SET
  name=EXCLUDED.name, acronym=EXCLUDED.acronym, institution_type=EXCLUDED.institution_type,
  ownership=EXCLUDED.ownership, city=EXCLUDED.city, province=EXCLUDED.province,
  website=EXCLUDED.website, source_name=EXCLUDED.source_name, source_url=EXCLUDED.source_url,
  verification_status=EXCLUDED.verification_status, notes=EXCLUDED.notes, updated_at=now();

COMMIT;
