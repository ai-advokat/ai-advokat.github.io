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
test("detects narrow errors without rewriting content or blocking delivery",()=>{
  const text="Согласно член 9, странката неможе да превземе дејствие. Сеуште се чека одговор.";
  const result=reviewGeneratedLegalStyle(text);
  assert.deepEqual(result.ruleIds,["LS04_PREZEMA","LS04_ACCENT","LS08_PREPOSITION","LS08_NEGATION"]);
  assert.equal(result.advisoryOnly,true);
  assert.equal(result.humanReviewRequired,true);
  assert.equal(JSON.stringify(result).includes(text),false);
  const report=assessMacedonianOutput(text,{userText:"Напиши нацрт"});
  assert.deepEqual(report.legalStyle.ruleIds,result.ruleIds);
  assert.equal(report.ok,true);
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
import {macedonianDeliveryVerdict,normaliseMacedonianGeneratedText} from "../src/macedonian-language-guard.js";

test("central general and private prompts inherit the supplement once; FREE fast keeps a bounded profile",()=>{
  for (const args of [{mode:"general_assistant"},{mode:"private_case_analysis",privateCase:true}]) {
    const prompt=buildAIAdvokatCentralPrompt(args);
    assert.equal(prompt.split("SUPPLEMENTARY PROFESSIONAL MACEDONIAN LEGAL STYLE").length-1,1);
    assert.ok(prompt.includes(MK_LEGAL_STYLE_SYSTEM_RULES));
  }
  const fast=buildAIAdvokatFreeFastPrompt();
  assert.match(fast,/PROFESSIONAL MACEDONIAN LEGAL STYLE — SAZDOVA R01/);
  assert.ok(fast.length<buildAIAdvokatCentralPrompt().length*0.45);
});

test("the supplement remains non-mutating and non-blocking, without weakening the existing gate",()=>{
  const draft="Согласно член 9, странката неможе да превземе дејствие.";
  assert.equal(normaliseMacedonianGeneratedText(draft),draft);
  const verdict=macedonianDeliveryVerdict(draft,{userText:"Подготви нацрт на македонски"});
  assert.equal(verdict.deliver,true);
  assert.deepEqual(verdict.quality.legalStyle.ruleIds,["LS04_PREZEMA","LS08_PREPOSITION","LS08_NEGATION"]);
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
