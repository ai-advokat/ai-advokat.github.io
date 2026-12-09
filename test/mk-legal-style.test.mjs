import test from "node:test";
import assert from "node:assert/strict";
import {MK_LEGAL_STYLE_SOURCE,MK_LEGAL_STYLE_RULES,MK_LEGAL_STYLE_SYSTEM_RULES,reviewGeneratedLegalStyle} from "../src/mk-legal-style.js";
import {MACEDONIAN_2017_SYSTEM_RULES,assessMacedonianOutput,buildMacedonianRepairMessages} from "../src/macedonian-language-guard.js";

test("supplement is attributable, bounded and present in shared generation and repair",()=>{
  assert.equal(MK_LEGAL_STYLE_SOURCE.legalAuthority,false);
  assert.equal(MK_LEGAL_STYLE_SOURCE.coverYear,2020);
  assert.equal(MK_LEGAL_STYLE_SOURCE.cipYear,2021);
  assert.equal(MK_LEGAL_STYLE_RULES.length,12);
  assert.match(MACEDONIAN_2017_SYSTEM_RULES,/SUPPLEMENTARY PROFESSIONAL MACEDONIAN LEGAL STYLE/);
  assert.ok(MACEDONIAN_2017_SYSTEM_RULES.includes(MK_LEGAL_STYLE_SYSTEM_RULES));
  assert.ok(buildMacedonianRepairMessages({text:"Работен нацрт."})[0].content.includes(MK_LEGAL_STYLE_SYSTEM_RULES));
});
test("detects mandatory spelling separately from advisory preposition",()=>{
  const text="Согласно член 9, странката неможе да превземе дејствие. Сеуште се чека одговор.";
  const result=reviewGeneratedLegalStyle(text);
  assert.deepEqual(result.ruleIds,["LS04_PREZEMA","LS04_ACCENT","LS08_PREPOSITION","LS08_NEGATION"]);
  assert.equal(result.advisoryOnly,false);
  assert.deepEqual(result.requiredRepairIds,["LS04_PREZEMA","LS04_ACCENT","LS08_NEGATION"]);
  assert.deepEqual(result.advisoryRuleIds,["LS08_PREPOSITION"]);
  assert.equal(result.humanReviewRequired,true);
  assert.equal(JSON.stringify(result).includes(text),false);
  const report=assessMacedonianOutput(text,{userText:"Напиши нацрт"});
  assert.deepEqual(report.legalStyle.ruleIds,result.ruleIds);
  assert.equal(report.ok,false);
  assert.ok(report.reasons.includes("unrepaired_orthography"));
});
test("does not flag normal prose or quoted source forms",()=>{
  const text="Согласно со член 9, странката не може да преземе дејствие. Сѐ уште се чека. „Согласно член 9 и неможе“ [превземе] https://example.org/неможе";
  assert.deepEqual(reviewGeneratedLegalStyle(text).ruleIds,[]);
});
test("prescribed case labels, legal terms and names are never rewritten",()=>{
  const text="ПЛ1-П 34/2025; МАЛВП бр. 12/2024; трошоци на постапката; живеалиште; престојувалиште; 10.000,00 денари; делува; истиот.";
  assert.deepEqual(reviewGeneratedLegalStyle(text).ruleIds,[]);
  assert.deepEqual(reviewGeneratedLegalStyle("По однос на барањето, со оглед дека рокот истекува.").ruleIds,["LS08_CONJUNCTION","LS09_PREPOSITION"]);
});

import {buildAIAdvokatCentralPrompt,buildAIAdvokatFreeFastPrompt} from "../src/ai-advokat-central-prompt.js";
import {macedonianDeliveryVerdict,macedonianReleaseVerdict,normaliseMacedonianGeneratedText} from "../src/macedonian-language-guard.js";

test("central general and private prompts inherit the supplement once; FREE fast keeps a bounded profile",()=>{
  for (const args of [{mode:"general_assistant"},{mode:"private_case_analysis",privateCase:true}]) {
    const prompt=buildAIAdvokatCentralPrompt(args);
    assert.equal(prompt.split("SUPPLEMENTARY PROFESSIONAL MACEDONIAN LEGAL STYLE").length-1,1);
    assert.ok(prompt.includes(MK_LEGAL_STYLE_SYSTEM_RULES));
  }
  const fast=buildAIAdvokatFreeFastPrompt();
  assert.match(fast,/PROFESSIONAL MACEDONIAN LEGAL STYLE — SAZDOVA R02/);
  assert.ok(fast.length<buildAIAdvokatCentralPrompt().length*0.45);
});

test("mandatory spelling is repaired before delivery without weakening the existing gate",()=>{
  const draft="Согласно член 9, странката неможе да превземе дејствие.";
  assert.equal(normaliseMacedonianGeneratedText(draft),"Согласно член 9, странката не може да преземе дејствие.");
  assert.notEqual(macedonianReleaseVerdict(draft,{userText:"Подготви нацрт на македонски"}).verdict,"RELEASE");
  const verdict=macedonianDeliveryVerdict(draft,{userText:"Подготви нацрт на македонски"});
  assert.equal(verdict.deliver,true);
  assert.deepEqual(verdict.quality.legalStyle.ruleIds,["LS08_PREPOSITION"]);
  assert.deepEqual(verdict.quality.legalStyle.requiredRepairIds,[]);
  const rejected=macedonianDeliveryVerdict("Системот измерата низна.",{userText:"Напиши нацрт"});
  assert.equal(rejected.deliver,false);
  const english=macedonianDeliveryVerdict("A draft.",{userText:"please answer in English"});
  assert.equal(english.languageRequired,false);
});

test("advisory scan preserves quoted, linked and code fragments",()=>{
  const source="МАЛВП бр. 17/2025, 10.000,00 денари, 12.10.2025. „неможе“ [превземе] https://example.org/сеуште";
  const before=String(source);
  assert.deepEqual(reviewGeneratedLegalStyle(source).ruleIds,[]);
  assert.equal(source,before);
  assert.deepEqual(reviewGeneratedLegalStyle(String.fromCharCode(96)+"неможе"+String.fromCharCode(96)).ruleIds,[]);
});


test("R02 spelling matrix: no mandatory finding can pass raw release, every narrow repair is idempotent",()=>{
  const examples=[
    ["Странката неможе да постапи.","Странката не може да постапи."],
    ["Незнам дали е проверено.","Не знам дали е проверено."],
    ["Несум присутен.","Не сум присутен."],
    ["Тој неби поднел барање.","Тој не би поднел барање."],
    ["Сеуште се чека.","Сѐ уште се чека."],
    ["Сè уште се чека.","Сѐ уште се чека."],
    ["СЕУШТЕ СЕ ЧЕКА.","СЀ УШТЕ СЕ ЧЕКА."],
    ["Мерките се превземени.","Мерките се преземени."],
    ["Таа превзела дејствие.","Таа презела дејствие."],
    ["Тие ќе превземат дејствие.","Тие ќе преземат дејствие."],
    ["Противредноста е 5.000,00 денари.","Противвредноста е 5.000,00 денари."],
    ["Тоа е, например, одлука.","Тоа е, на пример, одлука."],
    ["Ова е така затоашто рокот истекол.","Ова е така затоа што рокот истекол."],
    ["Сегазасега нема промена.","Сега засега нема промена."]
  ];
  for(const [bad,good] of examples){
    const q={userText:"Одговори на македонски."};
    assert.ok(reviewGeneratedLegalStyle(bad).requiredRepairIds.length,bad);
    assert.notEqual(macedonianReleaseVerdict(bad,q).verdict,"RELEASE",bad);
    assert.equal(normaliseMacedonianGeneratedText(bad),good,bad);
    assert.equal(normaliseMacedonianGeneratedText(good),good,bad);
    assert.deepEqual(reviewGeneratedLegalStyle(good).requiredRepairIds,[],good);
    assert.equal(macedonianReleaseVerdict(good,q).verdict,"RELEASE",good);
  }
});

test("R02 distinguishes ambiguous grammar from mandatory spelling; no semantic guessing",()=>{
  const phrase="Тие се уште млади. Во која што е наведено барањето; било какви услови. По однос на барањето, согласно член 9.";
  const report=reviewGeneratedLegalStyle(phrase);
  assert.deepEqual(report.requiredRepairIds,[]);
  assert.ok(report.advisoryRuleIds.includes("LS04_AMBIGUOUS_ACCENT"));
  assert.ok(report.advisoryRuleIds.includes("LS08_RELATIVE_PRONOUN"));
  assert.ok(report.advisoryRuleIds.includes("LS08_PARTICLE_BILO"));
  assert.equal(normaliseMacedonianGeneratedText(phrase),phrase);
});

test("R02 preserves explicit sources, case IDs, quantities, negation and modality",()=>{
  const quote='„Странката неможе да превземе дејствие.“';
  const code=String.fromCharCode(96)+"неможе"+String.fromCharCode(96);
  const fenced=String.fromCharCode(96).repeat(3)+"\nпревземе\n"+String.fromCharCode(96).repeat(3);
  const protectedText=[quote,'«сеуште»','[неможе](https://example.org/превземе)','https://example.org/сеуште','неможе@example.org','П-12/2026',code,fenced,'> неможе да превземе'].join("\n");
  const input=protectedText+"\nСтранката неможе да плати 5.000,00 денари на 20.12.2026; може да поднесе барање.";
  const good=protectedText+"\nСтранката не може да плати 5.000,00 денари на 20.12.2026; може да поднесе барање.";
  assert.deepEqual(reviewGeneratedLegalStyle(protectedText).requiredRepairIds,[]);
  assert.equal(normaliseMacedonianGeneratedText(input),good);
  assert.equal(normaliseMacedonianGeneratedText(good),good);
  assert.deepEqual(reviewGeneratedLegalStyle(good).requiredRepairIds,[]);
});

test("R02 does not silently truncate late spelling diagnostics",()=>{
  const text="Текст. ".repeat(7000)+"Странката неможе да постапи.";
  assert.deepEqual(reviewGeneratedLegalStyle(text).requiredRepairIds,["LS08_NEGATION"]);
  assert.notEqual(macedonianReleaseVerdict(text,{userText:"Одговори на македонски."}).verdict,"RELEASE");
});

test("R02 allows valid words and leaves non-Macedonian delivery unchanged",()=>{
  const good="Нели има право? Нема доказ. Невозможно е да се потврди. Неправосилната одлука не е конечна.";
  assert.deepEqual(reviewGeneratedLegalStyle(good).requiredRepairIds,[]);
  assert.equal(normaliseMacedonianGeneratedText(good),good);
  assert.equal(macedonianDeliveryVerdict("неби",{userText:"Please answer in English."}).text,"неби");
});


test("R02 fence protection uses end of input, not end of line",()=>{
  const q={userText:"Одговори на македонски."};
  for(const fence of [String.fromCharCode(96).repeat(3),"~~~"]){
    const inside=fence+"\nпревземе\nнеможе\n"+fence;
    assert.deepEqual(reviewGeneratedLegalStyle(inside).requiredRepairIds,[]);
    assert.equal(normaliseMacedonianGeneratedText(inside),inside);
    const text=inside+"\nСтранката неможе да постапи.";
    const corrected=inside+"\nСтранката не може да постапи.";
    assert.deepEqual(reviewGeneratedLegalStyle(text).requiredRepairIds,["LS08_NEGATION"]);
    assert.notEqual(macedonianReleaseVerdict(text,q).verdict,"RELEASE");
    assert.equal(normaliseMacedonianGeneratedText(text),corrected);
    const open=fence+"\nпревземе\nнеможе";
    assert.equal(normaliseMacedonianGeneratedText(open),open);
    assert.deepEqual(reviewGeneratedLegalStyle(open).requiredRepairIds,[]);
  }
});
