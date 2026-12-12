# Public UI translation packs — R5 candidate

**Status:** infrastructure candidate only. No reviewed language pack is published by this change. The existing live translator remains the fallback for missing entries and any invalid/unavailable pack.

## Evidence
Live run #243: 12 of 32 completed groups, 460 missing segments, every completed request HTTP 200. The earlier #240 retry completed 17 groups. Increasing browser concurrency did not resolve the cold-cache page latency. Cloudflare M2M100 offers an asynchronous batch API, not a synchronous full-page translation guarantee: https://developers.cloudflare.com/workers-ai/models/m2m100-1.2b/.

## Operator workflow
1. Download the `public-ui-translation-inventory-sq` artifact from the exact candidate PR browser check. The clean local fixture uses no actual user messages, cases, or uploaded documents. The file contains exact requested public UI strings, source revision, target language and inventory fingerprint. It is not a claim of exhaustive live DOM coverage.
2. Translate the inventory into the target language outside the live page-switch path. Use only public strings. No provider or paid processing is invoked by the compiler. Independently review the translations and protected legal identifiers. Set review metadata only after real review. Preserve exact source strings.
3. Prepare a reviewed JSON object with language, sourceRevision, inventorySha256, review {status: "approved", reviewedBy, reviewedAt: "YYYY-MM-DD"}, and entries [{source,text}]. The reviewer label is public metadata; do not use private data.
4. Run `node scripts/build-ui-translation-pack.mjs inventory.json reviewed.json candidate.json`. It rejects incomplete, mismatched, duplicate or identifier-altering rows; produces a new file only; does not deploy.
5. Review the exact candidate and request a separate Human Gate before adding it at `data/ui-translations/sq.json`. Other supported languages can use the same schema. The browser reads only same-origin packs, exact source matches; missing/changed strings still use the existing live provider. A missing or invalid pack cannot declare READY.
6. Verify exact full DOM completion and the unchanged live 120-second requirement. Existing live acceptance still requires a real successful translation response; before a future complete pack eliminates all live requests, add a separately reviewed verification of pack provenance and all DOM units rather than merely removing the existing criterion.

No changes to the AI quotas, provider models, live acceptance, or corpus. No automatic source/legal approval. No shared cache of user queries, conversations or attachments is introduced.
