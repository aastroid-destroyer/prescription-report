import assert from "node:assert/strict";
import test from "node:test";
import { applyPrescriptionGuardrails } from "./guardrails.service.js";
import { HistoryStore } from "./history.service.js";

test("HistoryStore saves, lists, retrieves, and deletes decoded records in SQLite", () => {
  const store = new HistoryStore(":memory:");

  try {
    const sample = applyPrescriptionGuardrails({
      medicines: [
        {
          name: "Tab. Seclo 20mg",
          genericName: "Omeprazole",
          strength: "20mg",
          rawDosage: "1+0+1",
          schedule: { morning: 1, noon: 0, night: 1 },
          mealTiming: "before_meal",
          durationText: "14 days",
          durationBn: "১৪ দিন",
          purposeSimpleBn: "গ্যাস্ট্রিকের সমস্যা কমানোর জন্য",
          confidence: "high",
          confidenceScore: 0.92,
        },
      ],
      generalAdviceBn: [],
      voiceSummaryBn: "",
    });

    const saved = store.save(sample);
    assert.equal(saved.id, sample.id);
    assert.equal(saved.documentType, "prescription");

    const all = store.list();
    assert.equal(all.length, 1);
    assert.equal(all[0].id, sample.id);

    const fetched = store.getById(sample.id);
    assert.ok(fetched);
    assert.equal(fetched.record.documentType, "prescription");
    if (fetched.record.documentType === "prescription") {
      assert.equal(fetched.record.medicines[0].name, "Tab. Seclo 20mg");
    }

    const deleted = store.deleteById(sample.id);
    assert.equal(deleted, true);
    assert.equal(store.getById(sample.id), null);
    assert.equal(store.list().length, 0);
  } finally {
    store.close();
  }
});
