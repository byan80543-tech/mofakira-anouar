import test from "node:test";
import assert from "node:assert/strict";
import {buildJigsawLevels,calculateJigsawRank,JIGSAW_LEVEL_KEYS,JIGSAW_RANKS} from "./anwar-prosody-jigsaw.js";
test("there are exactly sixteen ordered learning levels",()=>{
 const levels=buildJigsawLevels();assert.equal(levels.length,16);assert.deepEqual(levels.map(level=>level.key),JIGSAW_LEVEL_KEYS);
 assert.deepEqual(levels.map(level=>level.level),Array.from({length:16},(_,i)=>i+1));assert.equal(new Set(levels.map(level=>level.name)).size,16);
});
test("every level uses canonical tafa'il and binary patterns",()=>{
 for(const level of buildJigsawLevels()){assert.equal(level.pieceCount,level.feet.length*2);assert.ok(level.feet.length>=1&&level.feet.length<=4);for(const foot of level.feet){assert.ok(foot.name);assert.match(foot.pattern,/^[01]+$/u);}}
});
test("rank thresholds are fixed and monotonic",()=>{
 assert.equal(calculateJigsawRank(0).name,"طالب مجتهد");assert.equal(calculateJigsawRank(300).name,"متقن التقطيع");assert.equal(calculateJigsawRank(700).name,"فارس البحور");assert.equal(calculateJigsawRank(1200).name,"خبير البحور");assert.equal(calculateJigsawRank(1850).name,"ملك العروض");assert.equal(calculateJigsawRank(-1).name,JIGSAW_RANKS[0].name);
});
