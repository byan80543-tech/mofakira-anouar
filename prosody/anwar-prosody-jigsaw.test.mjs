import test from "node:test";
import assert from "node:assert/strict";
import {buildJigsawLevels,calculateJigsawRank,createJigsawPuzzle,JIGSAW_LEVEL_KEYS,JIGSAW_RANKS} from "./anwar-prosody-jigsaw.js";
import {METER_CATALOG,FOOT_CATALOG} from "./anwar-prosody-scanner.js";

test("the first six cards follow the supplied reference order",()=>{
 assert.deepEqual(buildJigsawLevels().slice(0,6).map(level=>level.key),["kamil","tawil","basit","rajaz","ramal","wafir"]);
});
test("all sixteen cards use each meter's canonical form and remain unique",()=>{
 const levels=buildJigsawLevels();assert.equal(levels.length,16);assert.deepEqual(levels.map(level=>level.key),JIGSAW_LEVEL_KEYS);
 assert.equal(new Set(levels.map(level=>level.name)).size,16);
 for(const level of levels){const canonical=METER_CATALOG.find(item=>item.key===level.key);assert.deepEqual(level.feet.map(foot=>foot.footKey),canonical.feet);assert.equal(level.pieceCount,canonical.feet.length*2);}
});
test("every board has two hemistich rows, two correct replacement pieces and two decoys",()=>{
 for(const level of buildJigsawLevels()){
  const puzzle=createJigsawPuzzle(level,FOOT_CATALOG,()=>.37),count=level.feet.length*2,used=new Set(level.feet.map(foot=>foot.footKey));
  assert.equal(puzzle.slots.length,count);assert.equal(puzzle.tray.length,2);assert.equal(new Set([...puzzle.slots,...puzzle.tray]).size,count+2);
  assert.equal(puzzle.slots.filter(id=>puzzle.pieces[id].isDistractor).length,2);
  assert.equal(puzzle.tray.filter(id=>!puzzle.pieces[id].isDistractor).length,2);
  for(const id of puzzle.slots.filter(pieceId=>puzzle.pieces[pieceId].isDistractor))assert.equal(used.has(puzzle.pieces[id].footKey),false);
  for(const id of puzzle.tray)assert.equal(puzzle.pieces[id].isDistractor,false);
 }
});
test("every binary symbol comes from the canonical foot catalogue",()=>{
 for(const level of buildJigsawLevels())for(const foot of level.feet){assert.equal(foot.name,FOOT_CATALOG[foot.footKey].name);assert.equal(foot.pattern,FOOT_CATALOG[foot.footKey].pattern);assert.match(foot.pattern,/^[01]+$/u);}
});
test("rank thresholds are monotonic and bounded",()=>{
 assert.equal(calculateJigsawRank(0).name,"طالب مجتهد");assert.equal(calculateJigsawRank(300).name,"متقن التقطيع");
 assert.equal(calculateJigsawRank(700).name,"فارس البحور");assert.equal(calculateJigsawRank(1200).name,"خبير البحور");
 assert.equal(calculateJigsawRank(1850).name,"ملك العروض");assert.equal(calculateJigsawRank(-10).name,JIGSAW_RANKS[0].name);
});
