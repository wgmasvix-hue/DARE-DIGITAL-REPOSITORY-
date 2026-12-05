import unittest
from scripts.ingest_openalex_africa import abstract_from_index, normalize, norm_doi

class OpenAlexAfricaIngestTests(unittest.TestCase):
    def test_doi_normalization(self):
        self.assertEqual(norm_doi("https://doi.org/10.1234/ABC"), "10.1234/abc")
        self.assertIsNone(norm_doi(None))

    def test_abstract_reconstruction(self):
        self.assertEqual(abstract_from_index({"Africa":[1],"Research":[0]}), "Research Africa")

    def test_record_preserves_african_affiliation_and_provenance(self):
        work = {
            "id":"https://openalex.org/W123",
            "doi":"https://doi.org/10.1234/example",
            "title":"Food systems in Zimbabwe",
            "publication_year":2024,
            "type":"article",
            "authorships":[{
                "author":{"display_name":"A Researcher","orcid":"https://orcid.org/0000-0000-0000-0001"},
                "institutions":[{"id":"https://openalex.org/I1","display_name":"University of Zimbabwe","ror":"https://ror.org/05ezb4y18","country_code":"ZA"}],
                "countries":["ZW"]
            }],
            "primary_location":{"landing_page_url":"https://example.org/item","source":{"display_name":"Example Journal"},"license":"cc-by"},
            "open_access":{"is_oa":True,"oa_status":"gold"},
            "cited_by_count":3,
            "abstract_inverted_index":{"Zimbabwe":[0],"research":[1]},
            "language":"en",
            "primary_topic":{"display_name":"Food Science"},
            "topics":[{"id":"T1","display_name":"Food Science"}],
            "updated_date":"2026-01-01T00:00:00Z"
        }
        record=normalize(work,"ZW")
        self.assertEqual(record["record_key"],"openalex:W123")
        self.assertEqual(record["doi_normalized"],"10.1234/example")
        self.assertIn("zw",record["countries"])
        self.assertIn("za",record["countries"])
        self.assertEqual(record["source_url"],"https://example.org/item")
        self.assertTrue(record["open_access"])
        self.assertEqual(record["licence"],"cc-by")
        self.assertEqual(record["abstract"],"Zimbabwe research")

if __name__ == "__main__":
    unittest.main()
