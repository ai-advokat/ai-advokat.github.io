import test from "node:test";
import assert from "node:assert/strict";
import {requestsPropertyComparativeAnalysis,requestsPropertyPleading,propertyAdversarialAnalysis,detentionAdversarialAnalysis} from "../src/source-first-adversarial-analysis.js";

test("comparative argument requests are not mistaken for a pleading",()=>{
  for(const q of ["Состави две конкурентни правни аргументации за одржувачка", "Двострана анализа на владението", "Процени ги ризиците и можните исходи", "Двете страни во спорот"]){
    assert.equal(requestsPropertyComparativeAnalysis(q),true);
    assert.equal(requestsPropertyPleading(q),false);
  }
  assert.equal(requestsPropertyComparativeAnalysis("Објасни одржувачка"),false);
  assert.equal(requestsPropertyPleading("Состави тужба за одржувачка"),true);
  assert.equal(requestsPropertyPleading("Подготви ми работен нацрт на тужба за одржувачка"),true);
});

test("property map supplies opposing arguments, evidence, conditional outcomes",()=>{
  const a=propertyAdversarialAnalysis().join("\n");
  for(const re of [/Позиција на лицето/,/Позиција на запишаниот сопственик/,/совесност/,/Сведоци/iu,/вештачење/,/ризици/,/Можни исходи/,/не може да се предвиди исходот/])assert.match(a,re);
  assert.doesNotMatch(a,/сигурно ќе|гарантиран исход|член\s+\d+/iu);
});

test("detention map separates opposing arguments and preserves authority checks",()=>{
  const a=detentionAdversarialAnalysis().join("\n");
  for(const re of [/бегство/,/одбраната/iu,/обвинителството/iu,/влијание врз сведоците/iu,/Пропорционалност/,/траење/,/алтернативни мерки/,/ЕСЧП/,/HUDOC/,/Не наведувај непроверен предмет/])assert.match(a,re);
  assert.doesNotMatch(a,/пресуда за определување притвор|утврдена повреда на ЕСЧП|гарантирано укинување/iu);
});
