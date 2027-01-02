export const productDossiersR101 = {
  "schema": "aiadvokat-four-motor-products-r101/v1",
  "review_status": "PRIVATE_HOLD",
  "release_status": "RESEARCH_DOSSIERS_ONLY",
  "paid_cost_mkd": 0,
  "source_registry_inputs": {
    "open": {
      "file": "open-legal-sources-registry-2026.json",
      "sha256": "5dace2c484e5344ebf8a9441e3c1d02eb37f5d9592dd67626d9da327217f024e"
    },
    "international": {
      "file": "international-legal-source-registry-2026.json",
      "sha256": "832d693536192f9dfc82e9e9f2d4ba3d26460120580a8b4701c18dd37bfdcdb5"
    },
    "cases": {
      "file": "case-law-source-registry-2026.json",
      "sha256": "5fe606ab444a13de365257cfe7cca9c42bb7f51db04e74aebe35c97300e51314"
    },
    "navigation": {
      "file": "independent-legal-portals-r100.json",
      "sha256": "6222217f66d0baa65918a90ea7ea0188c906966700770950fee18262fa330894"
    },
    "eu_evidence": {
      "file": "eu-association-source-observations-r101.json",
      "sha256": "cd93e818b70f52aa0575128f8fe49d3d50c91d6939c90a9313ca67656d5779cd"
    }
  },
  "source_count": 51,
  "source_records": [
    {
      "id": "mk-official-gazette",
      "jurisdiction": "MK",
      "scope": "mk",
      "title_mk": "Службен весник на Република Северна Македонија",
      "title_en": "Службен весник на Република Северна Македонија",
      "source_type": "institutional_navigation",
      "url": "https://slvesnik.com.mk/",
      "alternates": [
        "https://slvesnik.com.mk/besplaten-pristap-do-izdanija.nspx"
      ],
      "memberships": [
        {
          "registry": "open",
          "source_id": "mk-official-gazette"
        },
        {
          "registry": "navigation",
          "source_id": "mk-gazette"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "mk-official-gazette-data-gov-2017",
      "jurisdiction": "MK",
      "scope": "mk",
      "title_mk": "data.gov.mk · ЈП Службен весник на РСМ — Изданија на Службен весник до 2017",
      "title_en": "data.gov.mk · ЈП Службен весник на РСМ — Изданија на Службен весник до 2017",
      "source_type": "institutional_navigation",
      "url": "https://data.gov.mk/dataset/n3dahnja-ha-cjiyx6eh-bechnk-do-2017",
      "alternates": [],
      "memberships": [
        {
          "registry": "open",
          "source_id": "mk-official-gazette-data-gov-2017"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "mk-ldbis",
      "jurisdiction": "MK",
      "scope": "mk",
      "title_mk": "ЛДБИС — База на закони, други прописи и акти",
      "title_en": "ЛДБИС — База на закони, други прописи и акти",
      "source_type": "institutional_navigation",
      "url": "https://ldbis.pravda.gov.mk/",
      "alternates": [
        "https://ldbis.pravda.gov.mk/Revidirani.aspx"
      ],
      "memberships": [
        {
          "registry": "open",
          "source_id": "mk-ldbis"
        },
        {
          "registry": "navigation",
          "source_id": "mk-ldbis"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "mk-ener",
      "jurisdiction": "MK",
      "scope": "mk",
      "title_mk": "ЕНЕР — Единствен национален електронски регистар на прописи",
      "title_en": "ЕНЕР — Единствен национален електронски регистар на прописи",
      "source_type": "institutional_navigation",
      "url": "https://ener.gov.mk/",
      "alternates": [
        "https://ener.gov.mk/Default.aspx"
      ],
      "memberships": [
        {
          "registry": "open",
          "source_id": "mk-ener"
        },
        {
          "registry": "navigation",
          "source_id": "mk-ener"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "mk-sobranie",
      "jurisdiction": "MK",
      "scope": "mk",
      "title_mk": "Собрание на Република Северна Македонија",
      "title_en": "Собрание на Република Северна Македонија",
      "source_type": "institutional_navigation",
      "url": "https://www.sobranie.mk/",
      "alternates": [],
      "memberships": [
        {
          "registry": "open",
          "source_id": "mk-sobranie"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "mk-constitutional-court",
      "jurisdiction": "MK",
      "scope": "mk",
      "title_mk": "Уставен суд на Република Северна Македонија",
      "title_en": "Уставен суд на Република Северна Македонија",
      "source_type": "institutional_navigation",
      "url": "https://ustavensud.mk/",
      "alternates": [
        "https://ustavensud.mk/%D0%BC%D0%BA/%D0%BE%D0%B4%D0%BB%D1%83%D0%BA%D0%B8-%D0%B8-%D1%80%D0%B5%D1%88%D0%B5%D0%BD%D0%B8%D1%98%D0%B0/"
      ],
      "memberships": [
        {
          "registry": "open",
          "source_id": "mk-constitutional-court"
        },
        {
          "registry": "navigation",
          "source_id": "mk-court"
        },
        {
          "registry": "cases",
          "source_id": "mk-constitutional-court"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "mk-supreme-court",
      "jurisdiction": "MK",
      "scope": "mk",
      "title_mk": "Врховен суд на Република Северна Македонија",
      "title_en": "Врховен суд на Република Северна Македонија",
      "source_type": "institutional_navigation",
      "url": "https://www.vrhoven.sud.mk/",
      "alternates": [],
      "memberships": [
        {
          "registry": "open",
          "source_id": "mk-supreme-court"
        },
        {
          "registry": "cases",
          "source_id": "mk-supreme-court"
        },
        {
          "registry": "cases",
          "source_id": "mk-supreme-court-publication-archive"
        },
        {
          "registry": "cases",
          "source_id": "mk-supreme-collection-v-1990-1996"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "mk-judicial-portal",
      "jurisdiction": "MK",
      "scope": "mk",
      "title_mk": "Судски портал на Република Северна Македонија",
      "title_en": "Судски портал на Република Северна Македонија",
      "source_type": "institutional_navigation",
      "url": "https://www.sud.mk/",
      "alternates": [],
      "memberships": [
        {
          "registry": "open",
          "source_id": "mk-judicial-portal"
        },
        {
          "registry": "cases",
          "source_id": "mk-judicial-portal"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "mk-ministry-justice",
      "jurisdiction": "MK",
      "scope": "mk",
      "title_mk": "Министерство за правда — регулатива и правосудни ресурси",
      "title_en": "Министерство за правда — регулатива и правосудни ресурси",
      "source_type": "institutional_navigation",
      "url": "https://www.pravda.gov.mk/mk-MK/regulativa",
      "alternates": [],
      "memberships": [
        {
          "registry": "open",
          "source_id": "mk-ministry-justice"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "echr-hudoc",
      "jurisdiction": "ECHR",
      "scope": "region",
      "title_mk": "European Court of Human Rights — HUDOC",
      "title_en": "European Court of Human Rights — HUDOC",
      "source_type": "institutional_navigation",
      "url": "https://hudoc.echr.coe.int/",
      "alternates": [],
      "memberships": [
        {
          "registry": "open",
          "source_id": "echr-hudoc"
        },
        {
          "registry": "navigation",
          "source_id": "echr-hudoc"
        },
        {
          "registry": "international",
          "source_id": "echr-hudoc"
        },
        {
          "registry": "cases",
          "source_id": "echr-hudoc"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "eu-eurlex",
      "jurisdiction": "EU",
      "scope": "region",
      "title_mk": "EUR-Lex",
      "title_en": "EUR-Lex",
      "source_type": "institutional_navigation",
      "url": "https://eur-lex.europa.eu/",
      "alternates": [
        "https://eur-lex.europa.eu/oj/direct-access.html"
      ],
      "memberships": [
        {
          "registry": "open",
          "source_id": "eu-eurlex"
        },
        {
          "registry": "navigation",
          "source_id": "eu-oj"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "eu-curia",
      "jurisdiction": "EU",
      "scope": "region",
      "title_mk": "Court of Justice of the European Union — CURIA / InfoCuria",
      "title_en": "Court of Justice of the European Union — CURIA / InfoCuria",
      "source_type": "institutional_navigation",
      "url": "https://curia.europa.eu/",
      "alternates": [],
      "memberships": [
        {
          "registry": "open",
          "source_id": "eu-curia"
        },
        {
          "registry": "cases",
          "source_id": "cjeu-infocuria"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "crossref",
      "jurisdiction": "GLOBAL",
      "scope": "world",
      "title_mk": "Crossref — научни метаподатоци",
      "title_en": "Crossref — scholarly metadata",
      "source_type": "scholarly_metadata_or_repository",
      "url": "https://www.crossref.org/",
      "alternates": [],
      "memberships": [
        {
          "registry": "open",
          "source_id": "crossref"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "zenodo",
      "jurisdiction": "GLOBAL",
      "scope": "world",
      "title_mk": "Zenodo — научен репозиториум",
      "title_en": "Zenodo — research repository",
      "source_type": "scholarly_metadata_or_repository",
      "url": "https://zenodo.org/",
      "alternates": [],
      "memberships": [
        {
          "registry": "open",
          "source_id": "zenodo"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "rs-pravno-informacioni-sistem",
      "jurisdiction": "RS",
      "scope": "balkan",
      "title_mk": "Правно-информациони систем Републике Србије",
      "title_en": "Правно-информациони систем Републике Србије",
      "source_type": "institutional_navigation",
      "url": "https://pravno-informacioni-sistem.rs/",
      "alternates": [],
      "memberships": [
        {
          "registry": "open",
          "source_id": "rs-pravno-informacioni-sistem"
        },
        {
          "registry": "navigation",
          "source_id": "rs-pis"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "si-pisrs",
      "jurisdiction": "SI",
      "scope": "balkan",
      "title_mk": "Pravni informacijski sistem Republike Slovenije — PISRS",
      "title_en": "Pravni informacijski sistem Republike Slovenije — PISRS",
      "source_type": "institutional_navigation",
      "url": "https://pisrs.si/",
      "alternates": [],
      "memberships": [
        {
          "registry": "open",
          "source_id": "si-pisrs"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "mk-echr-representation-bureau",
      "jurisdiction": "MK",
      "scope": "mk",
      "title_mk": "Биро за застапување пред ЕСЧП",
      "title_en": "ECHR representation bureau",
      "source_type": "institutional_navigation",
      "url": "https://biroescp.gov.mk/%D0%BF%D1%80%D0%B5%D1%81%D1%83%D0%B4%D0%B8-%D0%B8-%D0%BE%D0%B4%D0%BB%D1%83%D0%BA%D0%B8-%D0%BD%D0%B0-%D1%80%D0%BC/",
      "alternates": [
        "https://biroescp.gov.mk/"
      ],
      "memberships": [
        {
          "registry": "navigation",
          "source_id": "mk-echr"
        },
        {
          "registry": "international",
          "source_id": "mk-echr-representation-bureau"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "coe-treaties",
      "jurisdiction": "COE",
      "scope": "region",
      "title_mk": "Совет на Европа — договори",
      "title_en": "Council of Europe — treaty database",
      "source_type": "institutional_navigation",
      "url": "https://www.coe.int/en/web/conventions/search-on-treaties",
      "alternates": [],
      "memberships": [
        {
          "registry": "navigation",
          "source_id": "coe-treaties"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "un-treaties",
      "jurisdiction": "UN",
      "scope": "world",
      "title_mk": "ОН — договори",
      "title_en": "UN Treaty Collection",
      "source_type": "institutional_navigation",
      "url": "https://treaties.un.org/",
      "alternates": [],
      "memberships": [
        {
          "registry": "navigation",
          "source_id": "un-treaties"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "osce-legislation",
      "jurisdiction": "OSCE",
      "scope": "region",
      "title_mk": "ОБСЕ/ОДИХР — законодавна поддршка",
      "title_en": "OSCE/ODIHR — legislative resources",
      "source_type": "institutional_navigation",
      "url": "https://odihr.osce.org/odihr/legislationline",
      "alternates": [],
      "memberships": [
        {
          "registry": "navigation",
          "source_id": "osce-legislation"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "al-qbz",
      "jurisdiction": "AL",
      "scope": "balkan",
      "title_mk": "Албанија — Qendra e Botimeve Zyrtare",
      "title_en": "Albania — official publications",
      "source_type": "institutional_navigation",
      "url": "https://qbz.gov.al/",
      "alternates": [],
      "memberships": [
        {
          "registry": "navigation",
          "source_id": "al-qbz"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "xk-gzk",
      "jurisdiction": "XK",
      "scope": "balkan",
      "title_mk": "Косово — Gazeta Zyrtare",
      "title_en": "Kosovo — Official Gazette",
      "source_type": "institutional_navigation",
      "url": "https://gzk.rks-gov.net/",
      "alternates": [],
      "memberships": [
        {
          "registry": "navigation",
          "source_id": "xk-gzk"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "hr-nn",
      "jurisdiction": "HR",
      "scope": "balkan",
      "title_mk": "Хрватска — Narodne novine",
      "title_en": "Croatia — Narodne novine",
      "source_type": "institutional_navigation",
      "url": "https://narodne-novine.nn.hr/search.aspx",
      "alternates": [],
      "memberships": [
        {
          "registry": "navigation",
          "source_id": "hr-nn"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "me-sl",
      "jurisdiction": "ME",
      "scope": "balkan",
      "title_mk": "Црна Гора — Službeni list",
      "title_en": "Montenegro — Official Gazette",
      "source_type": "institutional_navigation",
      "url": "https://www.sluzbenilist.me/register",
      "alternates": [],
      "memberships": [
        {
          "registry": "navigation",
          "source_id": "me-sl"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "ba-sl",
      "jurisdiction": "BA",
      "scope": "balkan",
      "title_mk": "Босна и Херцеговина — Službeni list",
      "title_en": "Bosnia and Herzegovina — Official Gazette",
      "source_type": "institutional_navigation",
      "url": "https://sluzbenilist.ba/",
      "alternates": [],
      "memberships": [
        {
          "registry": "navigation",
          "source_id": "ba-sl"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "bg-dv",
      "jurisdiction": "BG",
      "scope": "balkan",
      "title_mk": "Бугарија — Държавен вестник",
      "title_en": "Bulgaria — State Gazette",
      "source_type": "institutional_navigation",
      "url": "https://dv.parliament.bg/DVWeb/searchDV.faces",
      "alternates": [],
      "memberships": [
        {
          "registry": "navigation",
          "source_id": "bg-dv"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "uk-law",
      "jurisdiction": "GB",
      "scope": "world",
      "title_mk": "Велика Британија — legislation.gov.uk",
      "title_en": "United Kingdom — legislation.gov.uk",
      "source_type": "institutional_navigation",
      "url": "https://www.legislation.gov.uk/",
      "alternates": [],
      "memberships": [
        {
          "registry": "navigation",
          "source_id": "uk-law"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "fr-law",
      "jurisdiction": "FR",
      "scope": "world",
      "title_mk": "Франција — Légifrance",
      "title_en": "France — Légifrance",
      "source_type": "institutional_navigation",
      "url": "https://www.legifrance.gouv.fr/",
      "alternates": [],
      "memberships": [
        {
          "registry": "navigation",
          "source_id": "fr-law"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "de-law",
      "jurisdiction": "DE",
      "scope": "world",
      "title_mk": "Германија — Gesetze im Internet",
      "title_en": "Germany — federal legislation",
      "source_type": "institutional_navigation",
      "url": "https://www.gesetze-im-internet.de/",
      "alternates": [],
      "memberships": [
        {
          "registry": "navigation",
          "source_id": "de-law"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "it-law",
      "jurisdiction": "IT",
      "scope": "world",
      "title_mk": "Италија — Normattiva",
      "title_en": "Italy — Normattiva",
      "source_type": "institutional_navigation",
      "url": "https://www.normattiva.it/",
      "alternates": [],
      "memberships": [
        {
          "registry": "navigation",
          "source_id": "it-law"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "es-boe",
      "jurisdiction": "ES",
      "scope": "world",
      "title_mk": "Шпанија — BOE отворени податоци",
      "title_en": "Spain — BOE open data",
      "source_type": "institutional_navigation",
      "url": "https://www.boe.es/datosabiertos/api/api.php?lang=es",
      "alternates": [],
      "memberships": [
        {
          "registry": "navigation",
          "source_id": "es-boe"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "ca-law",
      "jurisdiction": "CA",
      "scope": "world",
      "title_mk": "Канада — Justice Laws",
      "title_en": "Canada — Justice Laws",
      "source_type": "institutional_navigation",
      "url": "https://laws-lois.justice.gc.ca/eng/",
      "alternates": [],
      "memberships": [
        {
          "registry": "navigation",
          "source_id": "ca-law"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "us-govinfo",
      "jurisdiction": "US",
      "scope": "world",
      "title_mk": "САД — GovInfo US Code",
      "title_en": "USA — GovInfo US Code",
      "source_type": "institutional_navigation",
      "url": "https://www.govinfo.gov/app/collection/uscode",
      "alternates": [],
      "memberships": [
        {
          "registry": "navigation",
          "source_id": "us-govinfo"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "icsid-cases",
      "jurisdiction": "ICSID",
      "scope": "world",
      "title_mk": "ICSID — регистар на предмети",
      "title_en": "ICSID — case registry",
      "source_type": "institutional_navigation",
      "url": "https://icsid.worldbank.org/cases",
      "alternates": [],
      "memberships": [
        {
          "registry": "international",
          "source_id": "icsid-cases"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "icsid-convention-rules-2022",
      "jurisdiction": "ICSID",
      "scope": "world",
      "title_mk": "ICSID — конвенциски правила",
      "title_en": "ICSID — Convention rules",
      "source_type": "institutional_navigation",
      "url": "https://icsid.worldbank.org/rules-regulations/convention",
      "alternates": [],
      "memberships": [
        {
          "registry": "international",
          "source_id": "icsid-convention-rules-2022"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "icsid-additional-facility-rules-2022",
      "jurisdiction": "ICSID",
      "scope": "world",
      "title_mk": "ICSID — дополнителни правила",
      "title_en": "ICSID — Additional Facility rules",
      "source_type": "institutional_navigation",
      "url": "https://icsid.worldbank.org/rules-regulations/additional-facility",
      "alternates": [],
      "memberships": [
        {
          "registry": "international",
          "source_id": "icsid-additional-facility-rules-2022"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "icsid-mediation-rules-2022",
      "jurisdiction": "ICSID",
      "scope": "world",
      "title_mk": "ICSID — медијација",
      "title_en": "ICSID — mediation rules",
      "source_type": "institutional_navigation",
      "url": "https://icsid.worldbank.org/rules-regulations/mediation",
      "alternates": [],
      "memberships": [
        {
          "registry": "international",
          "source_id": "icsid-mediation-rules-2022"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "icsid-fact-finding-rules-2022",
      "jurisdiction": "ICSID",
      "scope": "world",
      "title_mk": "ICSID — утврдување факти",
      "title_en": "ICSID — fact-finding rules",
      "source_type": "institutional_navigation",
      "url": "https://icsid.worldbank.org/rules-regulations/fact-finding",
      "alternates": [],
      "memberships": [
        {
          "registry": "international",
          "source_id": "icsid-fact-finding-rules-2022"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "ohchr-uhri",
      "jurisdiction": "UN_HUMAN_RIGHTS",
      "scope": "world",
      "title_mk": "ОН — универзален индекс за човекови права",
      "title_en": "UN — Universal Human Rights Index",
      "source_type": "institutional_navigation",
      "url": "https://uhri.ohchr.org/",
      "alternates": [],
      "memberships": [
        {
          "registry": "international",
          "source_id": "ohchr-uhri"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "ohchr-treaty-body-database",
      "jurisdiction": "UN_HUMAN_RIGHTS",
      "scope": "world",
      "title_mk": "ОН — договорни тела",
      "title_en": "UN — treaty body database",
      "source_type": "institutional_navigation",
      "url": "https://tbinternet.ohchr.org/",
      "alternates": [],
      "memberships": [
        {
          "registry": "international",
          "source_id": "ohchr-treaty-body-database"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "mk-appellate-stip-bulletins",
      "jurisdiction": "MK",
      "scope": "mk",
      "title_mk": "Апелационен суд Штип — публикации",
      "title_en": "Štip Court of Appeal — publications",
      "source_type": "institutional_navigation",
      "url": "https://www.asstip.mk/",
      "alternates": [],
      "memberships": [
        {
          "registry": "cases",
          "source_id": "mk-appellate-stip-bulletins"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "mk-ministry-court-directory",
      "jurisdiction": "MK",
      "scope": "mk",
      "title_mk": "Министерство за правда — судски именик",
      "title_en": "Ministry of Justice — court directory",
      "source_type": "institutional_navigation",
      "url": "https://www.pravda.gov.mk/mk-MK/resursi/sudovi",
      "alternates": [],
      "memberships": [
        {
          "registry": "cases",
          "source_id": "mk-ministry-court-directory"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "eu-eurlex-case-law",
      "jurisdiction": "EU",
      "scope": "region",
      "title_mk": "EUR-Lex — судска практика",
      "title_en": "EUR-Lex — case law",
      "source_type": "institutional_navigation",
      "url": "https://eur-lex.europa.eu/collection/eu-law/eu-case-law.html",
      "alternates": [],
      "memberships": [
        {
          "registry": "cases",
          "source_id": "eu-eurlex-case-law"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "icj-official",
      "jurisdiction": "ICJ",
      "scope": "world",
      "title_mk": "Меѓународен суд на правдата — одлуки",
      "title_en": "ICJ — decisions",
      "source_type": "institutional_navigation",
      "url": "https://www.icj-cij.org/decisions",
      "alternates": [],
      "memberships": [
        {
          "registry": "cases",
          "source_id": "icj-official"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "itlos-official",
      "jurisdiction": "ITLOS",
      "scope": "world",
      "title_mk": "Меѓународен трибунал за морско право — предмети",
      "title_en": "ITLOS — cases",
      "source_type": "institutional_navigation",
      "url": "https://www.itlos.org/en/main/cases/list-of-cases/",
      "alternates": [],
      "memberships": [
        {
          "registry": "cases",
          "source_id": "itlos-official"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "iacthr-official",
      "jurisdiction": "INTER_AMERICAN",
      "scope": "world",
      "title_mk": "Интерамерикански суд за човекови права",
      "title_en": "Inter-American Court of Human Rights",
      "source_type": "institutional_navigation",
      "url": "https://www.corteidh.or.cr/",
      "alternates": [],
      "memberships": [
        {
          "registry": "cases",
          "source_id": "iacthr-official"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "icc-official",
      "jurisdiction": "ICC",
      "scope": "world",
      "title_mk": "Меѓународен кривичен суд — предмети",
      "title_en": "ICC — cases",
      "source_type": "institutional_navigation",
      "url": "https://www.icc-cpi.int/cases",
      "alternates": [],
      "memberships": [
        {
          "registry": "cases",
          "source_id": "icc-official"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "un-dag-legal-research",
      "jurisdiction": "GLOBAL",
      "scope": "world",
      "title_mk": "ОН — правноистражувачки именик",
      "title_en": "UN — legal research directory",
      "source_type": "institutional_navigation",
      "url": "https://research.un.org/en/legal/websites",
      "alternates": [],
      "memberships": [
        {
          "registry": "cases",
          "source_id": "un-dag-legal-research"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "mk-appellate-skopje-bulletins",
      "jurisdiction": "MK",
      "scope": "mk",
      "title_mk": "Апелационен суд Скопје — публикации",
      "title_en": "Skopje Court of Appeal — publications",
      "source_type": "institutional_navigation",
      "url": "https://www.asskopje.mk/",
      "alternates": [],
      "memberships": [
        {
          "registry": "cases",
          "source_id": "mk-appellate-skopje-bulletins"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "mk-appellate-bitola-bulletins",
      "jurisdiction": "MK",
      "scope": "mk",
      "title_mk": "Апелационен суд Битола — публикации",
      "title_en": "Bitola Court of Appeal — publications",
      "source_type": "institutional_navigation",
      "url": "https://www.asbitola.mk/",
      "alternates": [],
      "memberships": [
        {
          "registry": "cases",
          "source_id": "mk-appellate-bitola-bulletins"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    },
    {
      "id": "mk-appellate-gostivar-bulletins",
      "jurisdiction": "MK",
      "scope": "mk",
      "title_mk": "Апелационен суд Гостивар — публикации",
      "title_en": "Gostivar Court of Appeal — publications",
      "source_type": "institutional_navigation",
      "url": "https://www.asgostivar.mk/",
      "alternates": [],
      "memberships": [
        {
          "registry": "cases",
          "source_id": "mk-appellate-gostivar-bulletins"
        }
      ],
      "access": "navigation_only",
      "bulk_reuse_authorized": false,
      "current_law_authority": false,
      "original_bytes_verified": false
    }
  ],
  "excluded_reference_count": 15,
  "excluded_references": [
    {
      "registry": "cases",
      "id": "paragraf-mk",
      "reason": "non_https_or_secondary_or_unbound"
    },
    {
      "registry": "cases",
      "id": "mk-echr-representation-bureau",
      "reason": "non_https_or_secondary_or_unbound"
    },
    {
      "registry": "cases",
      "id": "mk-judicial-portal-echr-legacy",
      "reason": "non_https_or_secondary_or_unbound"
    },
    {
      "registry": "cases",
      "id": "worldcourts",
      "reason": "non_https_or_secondary_or_unbound"
    },
    {
      "registry": "cases",
      "id": "worldlii",
      "reason": "non_https_or_secondary_or_unbound"
    },
    {
      "registry": "cases",
      "id": "bailii",
      "reason": "non_https_or_secondary_or_unbound"
    },
    {
      "registry": "cases",
      "id": "mk-professional-vitlarov-chavdar-case-collection",
      "reason": "non_https_or_secondary_or_unbound"
    },
    {
      "registry": "cases",
      "id": "echr-aire-macedonia-2015-review",
      "reason": "non_https_or_secondary_or_unbound"
    },
    {
      "registry": "cases",
      "id": "mk-court-rules-training-questions",
      "reason": "non_https_or_secondary_or_unbound"
    },
    {
      "registry": "cases",
      "id": "mk-joint-appellate-meeting-materials",
      "reason": "non_https_or_secondary_or_unbound"
    },
    {
      "registry": "cases",
      "id": "mk-notary-chamber-publications",
      "reason": "non_https_or_secondary_or_unbound"
    },
    {
      "registry": "cases",
      "id": "mk-civil-commercial-case-register-2018-2019",
      "reason": "non_https_or_secondary_or_unbound"
    },
    {
      "registry": "cases",
      "id": "mk-simulated-contracts-secondary-compilation",
      "reason": "non_https_or_secondary_or_unbound"
    },
    {
      "registry": "cases",
      "id": "rs-inheritance-secondary-extract",
      "reason": "non_https_or_secondary_or_unbound"
    },
    {
      "registry": "cases",
      "id": "mk-historical-commercial-court-extracts",
      "reason": "non_https_or_secondary_or_unbound"
    }
  ],
  "product_count": 4,
  "products": [
    {
      "scope": "mk",
      "title_mk": "Македонска правна карта",
      "source_count": 15,
      "source_ids": [
        "mk-official-gazette",
        "mk-official-gazette-data-gov-2017",
        "mk-ldbis",
        "mk-ener",
        "mk-sobranie",
        "mk-constitutional-court",
        "mk-supreme-court",
        "mk-judicial-portal",
        "mk-ministry-justice",
        "mk-echr-representation-bureau",
        "mk-appellate-stip-bulletins",
        "mk-ministry-court-directory",
        "mk-appellate-skopje-bulletins",
        "mk-appellate-bitola-bulletins",
        "mk-appellate-gostivar-bulletins"
      ],
      "status": "RESEARCH_DOSSIER_ONLY",
      "current_law_authority": false,
      "document_level_review_required": true
    },
    {
      "scope": "balkan",
      "title_mk": "Балканска споредбена карта",
      "source_count": 8,
      "source_ids": [
        "rs-pravno-informacioni-sistem",
        "si-pisrs",
        "al-qbz",
        "xk-gzk",
        "hr-nn",
        "me-sl",
        "ba-sl",
        "bg-dv"
      ],
      "status": "RESEARCH_DOSSIER_ONLY",
      "current_law_authority": false,
      "document_level_review_required": true
    },
    {
      "scope": "region",
      "title_mk": "Европска и регионална правна карта",
      "source_count": 6,
      "source_ids": [
        "echr-hudoc",
        "eu-eurlex",
        "eu-curia",
        "coe-treaties",
        "osce-legislation",
        "eu-eurlex-case-law"
      ],
      "status": "RESEARCH_DOSSIER_ONLY",
      "current_law_authority": false,
      "document_level_review_required": true
    },
    {
      "scope": "world",
      "title_mk": "Светска правна карта",
      "source_count": 22,
      "source_ids": [
        "crossref",
        "zenodo",
        "un-treaties",
        "uk-law",
        "fr-law",
        "de-law",
        "it-law",
        "es-boe",
        "ca-law",
        "us-govinfo",
        "icsid-cases",
        "icsid-convention-rules-2022",
        "icsid-additional-facility-rules-2022",
        "icsid-mediation-rules-2022",
        "icsid-fact-finding-rules-2022",
        "ohchr-uhri",
        "ohchr-treaty-body-database",
        "icj-official",
        "itlos-official",
        "iacthr-official",
        "icc-official",
        "un-dag-legal-research"
      ],
      "status": "RESEARCH_DOSSIER_ONLY",
      "current_law_authority": false,
      "document_level_review_required": true
    }
  ],
  "archive_cycle": {
    "sequence": 7,
    "event_sha256": "4d810704b6a6330fcac88575b860c8626df3c0e8d465de19c9d9bb776f7302f6",
    "completed_at": "2027-01-02T15:06:34.202605+00:00",
    "motors": [
      {
        "motor": "M1_DISCOVERY",
        "status": "PASS_LOCAL"
      },
      {
        "motor": "M2_INTAKE",
        "status": "ACCESS_HOLD"
      },
      {
        "motor": "M3_EVIDENCE",
        "status": "REVIEW_HOLD"
      },
      {
        "motor": "M4_AUDIT",
        "status": "PASS_LOCAL"
      }
    ],
    "catalogue_records": 8957,
    "pdf_candidates": 4,
    "verified_complete_issues": 0,
    "heading_locators": 972,
    "nonheld_heading_locators": 972,
    "objects_checked": 4,
    "held_document_candidates": 0
  },
  "eu_source_observations": [
    {
      "celex": "22004A0320(03)",
      "role": "original_agreement",
      "url": "https://eur-lex.europa.eu/legal-content/EN/ALL/?uri=CELEX%3A22004A0320%2803%29",
      "publication_date": "2004-03-20",
      "title_mk": "Спогодба за стабилизација и асоцијација — изворно објавен текст",
      "title_en": "Stabilisation and Association Agreement — originally published text",
      "direct_cellar_http_status": 404
    },
    {
      "celex": "02004A0320(03)-20150501",
      "role": "dated_informational_consolidation",
      "url": "https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX%3A02004A0320%2803%29-20150501",
      "consolidation_as_of": "2015-05-01",
      "title_mk": "Датиран информативен пречистен текст — 1 мај 2015",
      "title_en": "Dated informational consolidation — 1 May 2015",
      "direct_cellar_http_status": 404
    },
    {
      "celex": "22004X0323(01)",
      "role": "entry_into_force_notice",
      "url": "https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX%3A22004X0323%2801%29",
      "entry_into_force_reported": "2004-04-01",
      "title_mk": "Посебно известување за влегување во сила — 1 април 2004",
      "title_en": "Separate entry-into-force notice — 1 April 2004",
      "direct_cellar_http_status": 404
    }
  ],
  "eu_direct_originals_obtained": 0,
  "legal_products_current_authority": false,
  "new_network_requests": 0,
  "no_duplicate_motor_execution": true,
  "synthetic_algorithm": {
    "mode": "REUSE_EXISTING_FOUR_MOTOR_OUTPUTS",
    "prioritized_actions": [
      {
        "priority": 0,
        "action": "resolve_gazette_integrity",
        "when": "M4 not PASS_LOCAL"
      },
      {
        "priority": 1,
        "action": "continue_existing_R93_bounded_discovery",
        "when": "missing_originals_or_access_hold"
      },
      {
        "priority": 2,
        "action": "validate_eu_document_identity_and_conditions",
        "when": "CELLAR_404; no automatic retry"
      },
      {
        "priority": 3,
        "action": "verify_jurisdiction_version_and_review",
        "when": "before any case-specific output"
      },
      {
        "priority": 4,
        "action": "verify_real_free_AI_and_Zoki_consolidator",
        "when": "before operational delivery"
      }
    ]
  },
  "human_gate_required": true,
  "legal_authority_approved": 0,
  "current_law_eligible": false,
  "production_changed": false,
  "publishable": false
};
